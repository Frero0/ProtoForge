---
stato: concordato
aggiornato: 2026-12-19
---
# Eventi fra Produzione e Qualità: contratto concordato per TSK-10

Un evento è un messaggio che racconta un fatto già avvenuto e salvato. Questo contratto descrive i tre eventi con cui Produzione e Qualità si informano a vicenda, la topologia di RabbitMQ che li trasporta e le regole di chi li riceve.

È concordato nell'[accordo del team del 19 dicembre 2026](../../docs/adr/0008-qualita-eventi-proposta.md#accordo-del-team-del-19-dicembre-2026) registrato nell'ADR-0008 Accettata, che conserva motivazioni e alternative. Assegnazione e stato sono nel [registro](../../docs/tasks/BOARD.md), criteri e verifiche nella [scheda TSK-10](../../docs/tasks/TSK-10-qualita-eventi.md).

- [AsyncAPI 3.0](events-v1.asyncapi.json): canali, operazioni, JSON Schema degli eventi e, in `x-topology`, la topologia.
- [Dataset](events-demo-data.json): esempi, controesempi e scenari.
- Le API che originano o mostrano questi fatti: [pianificazione](../work-planning/README.md), [Qualità](../quality/README.md), [esiti e rilavorazione](../rework/README.md).

## I tre eventi

| Evento | Pubblica | Riceve | Quando | Effetto |
| --- | --- | --- | --- | --- |
| `production.operation-completed` | Produzione | Qualità | A ogni lavorazione completata | Con `lastOperation` vero apre il lotto; altrimenti viene solo registrato |
| `quality.inspection-recorded` | Qualità | Produzione | A ogni verifica registrata | Aggiorna la proiezione degli esiti |
| `production.rework-completed` | Produzione | Qualità | Al completamento della rilavorazione di un pezzo | Il pezzo torna AWAITING_REINSPECTION |

Ripetere un comando già registrato non genera un nuovo evento.

## Busta comune

| Campo | Significato |
| --- | --- |
| `eventId` | UUID dell'evento. Resta lo stesso se l'evento viene ripubblicato: è la chiave contro i duplicati |
| `eventType` | Nome dell'evento, uguale alla chiave di instradamento |
| `eventVersion` | Versione del formato, intero; ora 1. Non compare nella chiave |
| `occurredAt` | Istante UTC del fatto, non dell'invio |
| `producer` | `production` oppure `quality` |
| `aggregateType`, `aggregateId` | L'oggetto a cui il fatto si riferisce |
| `aggregateVersion` | Versione di quell'oggetto: riconosce un evento superato |
| `correlationId` | Lega gli eventi dello stesso flusso; qui è l'ID della commessa |

| Evento | `aggregateType` | `aggregateId` | `aggregateVersion` |
| --- | --- | --- | --- |
| operation-completed | `work-operation` | `{workOrderId}:{sequence}` | `operationVersion` |
| inspection-recorded | `piece` | ID del pezzo | numero della verifica |
| rework-completed | `piece-rework` | ID del pezzo | numero della verifica respinta |

L'aggregato del completamento è la lavorazione perché ogni lavorazione conta le proprie versioni: in PF-026 CUT si completa alla 3 e DRILL alla 2, senza che la seconda sia superata.

Sul messaggio AMQP, `content_type` è `application/json`, `message_id` ripete `eventId`, `type` ripete `eventType` e la consegna è persistente. Fa fede il corpo.

## Topologia

```text
protoforge.events (topic)
 ├─ production.operation-completed ─┐
 ├─ production.rework-completed ────┴─► quality.production-events ──► Qualità
 └─ quality.inspection-recorded ──────► production.quality-events ──► Produzione

protoforge.dlx (direct)
 ├─ quality.production-events ──► quality.production-events.dlq
 └─ production.quality-events ──► production.quality-events.dlq
```

Le code sono durevoli, di tipo quorum, con limite di 5 riconsegne. `x-topology` contiene argomenti, binding, utenti e permessi: l'esecuzione ne ricava il file di definizioni che RabbitMQ importa all'avvio. I servizi non creano exchange o code.

| Utente | Può scrivere | Può leggere | Può configurare |
| --- | --- | --- | --- |
| `production-service` | Su `protoforge.events`, solo i due eventi di Produzione | `production.quality-events` | Nulla |
| `quality-service` | Su `protoforge.events`, solo `quality.inspection-recorded` | `quality.production-events` | Nulla |
| `broker-admin-local` | Tutto | Tutto, comprese le DLQ | Tutto; serve per l'interfaccia di gestione locale |

## Chi pubblica: outbox

Il messaggio si scrive nella tabella outbox con la stessa transazione del fatto. Un relay interno legge le righe non pubblicate con `FOR UPDATE SKIP LOCKED`, pubblica con flag *mandatory* e attende la conferma del broker. Segna la riga come pubblicata solo se la conferma è positiva **e** il messaggio non è tornato indietro: per un messaggio senza coda di destinazione RabbitMQ manda sia il ritorno sia una conferma positiva.

Con il broker fermo, un messaggio restituito o una conferma negativa, la riga resta e viene ritentata con attesa crescente, senza scadenza. La consegna è **almeno una volta**: sono possibili duplicati e, con più relay o dopo un ritentativo, un ordine diverso da quello dei fatti.

## Chi riceve: ordine dei controlli

Un consumatore per coda elabora un messaggio alla volta. Vince il primo controllo che decide:

| # | Controllo | Risultato |
| --- | --- | --- |
| 1 | JSON non leggibile, tipo sconosciuto, `eventVersion` assente o non intera. Solo se la versione è supportata, anche campi non conformi al suo formato | DEAD_LETTERED, MALFORMED |
| 2 | `eventVersion` sconosciuta | DEAD_LETTERED, UNSUPPORTED_VERSION |
| 3 | `eventId` già nell'inbox | DUPLICATE: solo ACK |
| 4 | `aggregateVersion` minore dell'ultima elaborata per lo stesso aggregato | SUPERSEDED: registrato, nessun effetto |
| 5 | Stesso fatto già applicato con un altro `eventId` (stesso `completionId`, `inspectionId` o `reworkId` e stesso contenuto) | ALREADY_APPLIED: registrato, nessun effetto |
| 6 | Fatto incoerente con i dati locali o con i [vincoli fra campi](#vincoli-che-gli-schemi-non-esprimono) | DEAD_LETTERED, INCONSISTENT_FACT |
| 7 | Altrimenti | APPLIED, oppure RECORDED se l'evento va solo registrato |

La versione si legge prima di validare gli altri campi: un evento di versione 2 è UNSUPPORTED_VERSION, non MALFORMED, anche se i suoi campi non rispettano il formato della versione 1.

Inbox ed effetti si salvano nella **stessa transazione**; l'ACK parte dopo il commit. Se il consumatore si ferma fra commit e ACK, il messaggio torna e risulta DUPLICATE. Vincoli univoci su `completionId`, ID del pezzo e numero di verifica proteggono anche da due consumatori concorrenti.

Sono incoerenti, per esempio, un lotto già aperto con quantità diversa, un pezzo fuori dall'intervallo della commessa, una rilavorazione di una verifica che non risulta respinta o una verifica successiva alla prima senza rilavorazione completata in Produzione.

**Errori temporanei.** Database irraggiungibile o lock non ottenuto: 3 tentativi in tutto, con attese di 1 s e 3 s, poi DLQ con motivo RETRIES_EXHAUSTED. I rifiuti dei punti 1, 2 e 6 vanno in DLQ al primo tentativo, perché ripeterli non cambia il risultato. Se il processo cade durante l'elaborazione è il broker a contare le riconsegne.

I motivi sono scritti nei log del servizio con `eventId`, quando leggibile. Nell'intestazione `x-death` RabbitMQ indica coda e causa tecnica del rifiuto, non questi codici.

**Dalla DLQ** nessuno legge automaticamente. Corretta la causa, una persona ripubblica il messaggio su `protoforge.events` con la chiave originale dall'interfaccia di gestione; l'inbox evita doppi effetti. Una ripubblicazione a mano è accettata con qualsiasi `eventId` valido, perciò l'accesso amministrativo al broker va trattato come un permesso di scrittura.

## Identità dei pezzi

L'ID segue [ADR-0007 §8](../../docs/adr/0007-pianificazione-lavorazioni-proposta.md#8-identità-dei-pezzi): `{codice}-P{n}`, con `n` da 1 alla quantità e un numero di cifre pari al maggiore fra 3 e le cifre della quantità. Produzione e Qualità applicano la regola ciascuna nel proprio codice. Entrambe la provano sui `pieceIdentityExamples` del [dataset di TSK-09](../work-planning/work-planning-demo-data.json) e sui `pieceIdentityCounterexamples` di questo dataset. Con quantità 20, `PF-026-P0020` non è un altro modo di scrivere `PF-026-P020`: è un ID non valido.

## Vincoli che gli schemi non esprimono

JSON Schema controlla la forma, non confronta i campi fra loro. Restano da verificare nei test:

- `aggregateId` e `aggregateVersion` coincidono con i campi del payload indicati sopra;
- `occurredAt` coincide con `completedAt` o `inspectedAt`; `correlationId` con `workOrderId`;
- `pieceId` appartiene alla commessa del payload ed è nell'intervallo della sua quantità.

I `semanticCounterexamples` sono validi per lo schema e violano una di queste regole.

## Evoluzione

Gli schemi sono chiusi **per chi pubblica**: nessun campo fuori contratto. Chi riceve ignora i campi che non conosce. Aggiungere un campo facoltativo non cambia quindi la versione; togliere un campo, renderlo obbligatorio o cambiarne il significato richiede `eventVersion` 2. In quel caso si aggiorna **prima il consumatore**, poi il produttore, altrimenti i messaggi nuovi finiscono in DLQ.

I test di contratto sono Pact a messaggi: il consumatore dichiara ciò di cui ha bisogno, il produttore dimostra di pubblicarlo. I file pact saranno versionati in `contracts/events/pacts/` durante l'esecuzione.

## Dataset e scenari

Gli identificativi degli esempi sono illustrativi, non dati da caricare. `publishCopy` indica un evento già pubblicato e ripubblicato a mano, con le eventuali modifiche in `change`.

| Scenario | Cosa dimostra |
| --- | --- |
| pf026-rejection-rework-closable | CUT e DRILL completate, lotto aperto, 19 pezzi accettati e PF-026-P020 respinto, rilavorazione, nuova verifica accettata, commessa chiudibile |
| duplicate-without-effects | Replay senza nuovo evento; relay fermato dopo la conferma; duplicati a mano |
| superseded-version | Un evento vecchio con `eventId` nuovo non riporta indietro il pezzo |
| unprocessable-to-dlq | `eventVersion` sconosciuta, corpo malformato e fatto incoerente in DLQ; campo in più tollerato; chiave senza coda restituita |
| broker-down-at-completion | Completamento riuscito con broker fermo, pubblicazione alla ripresa |
| consumer-database-down | Ripresa entro 3 tentativi; guasto più lungo, DLQ e recupero a mano |

`concurrencyScenarios` descrive le prove da fare su PostgreSQL reale: due relay insieme, lo stesso evento a due consumatori, rollback del completamento se l'outbox non si scrive.

La preparazione verifica forma, esempi, controesempi e coerenza degli scenari con le regole. Non dimostra il comportamento di RabbitMQ, dei servizi o delle librerie.
