---
stato: accettata
aggiornato: 2026-12-23
---
# ADR-0008 — Servizio Qualità ed eventi di completamento ed esito

Stato: **Accettata** il 19 dicembre 2026 da Federico e Davide; proposta iniziale della stessa data.
Attività: [TSK-10](../tasks/TSK-10-qualita-eventi.md), fase 6 «Lavorazioni e Qualità».
Base documentale: main `3bf738ccb76f6f9feae441549417daa491c46162`.

## Contesto

[US02](../requirements/US02.md) chiede che Qualità venga a sapere che una lavorazione è finita, che il personale registri la verifica dei pezzi e che Produzione conosca gli esiti, decida le rilavorazioni e sappia quando la commessa può essere chiusa (AC02-05…09). Produzione e Qualità hanno database separati ([ADR-0002](0002-struttura-backend-proposta.md)): si informano con **eventi**, cioè messaggi che raccontano un fatto già avvenuto, distribuiti da RabbitMQ.

[ADR-0007](0007-pianificazione-lavorazioni-proposta.md) ha lasciato a questo task tre cose: pubblicare il completamento, decidere come tenere insieme salvataggio e pubblicazione, implementare la regola degli ID pezzo. La [sequenza](../project-sequence.md#6--lavorazioni-e-qualità) aggiunge i test di contratto degli eventi e un test rapido su H2, che non sostituisce PostgreSQL ([ADR-0004](0004-persistenza-prima-commessa-proposta.md)).

Il problema centrale è la **finestra di guasto**. Il database e RabbitMQ non condividono una transazione: se Produzione salva il completamento e si ferma prima di pubblicare, Qualità non lo saprà mai; se pubblica prima di salvare e il salvataggio fallisce, Qualità conosce un fatto mai avvenuto.

Campi, esiti, topologia e precedenze sono nei contratti: [eventi](../../contracts/events/README.md), [Qualità](../../contracts/quality/README.md), [esiti e rilavorazione in Produzione](../../contracts/rework/README.md). Questo ADR conserva motivazioni, alternative e conseguenze.

## Accordo del team del 19 dicembre 2026

**Accettata da Federico e Davide.** Fonte: la [review di Davide](https://github.com/Frero0/ProtoForge/pull/35#pullrequestreview-6423394727), APPROVED il 19 dicembre 2026 sull'head [`0ab39e6595b6ea94128d43bfa803a87453ac58f6`](https://github.com/Frero0/ProtoForge/commit/0ab39e6595b6ea94128d43bfa803a87453ac58f6) della [PR #35](https://github.com/Frero0/ProtoForge/pull/35), insieme alla conferma di Federico registrata sotto. Sullo stesso head la CI era verde ([run 50483710198](https://github.com/Frero0/ProtoForge/actions/runs/50483710198)). L'accordo di Davide è espresso nella sua review e non viene dedotto dal solo esito tecnico.

Davide accetta le decisioni 1–8 come registrate in questo documento e i sei punti della descrizione della PR:

1. **Il pezzo nasce in Qualità alla prima verifica.** È accettato esplicitamente come precisazione di [ADR-0007 §8](0007-pianificazione-lavorazioni-proposta.md#8-identità-dei-pezzi): il completamento riguarda l'intera lavorazione e non identifica singoli pezzi. Formato, intervallo, identità e inserimento idempotente restano quelli concordati.
2. **Elenco dei lotti aperti**, GET `/api/quality/lots`: lotti con pezzi da verificare o da riverificare, ordine per `openedAt` e poi `workOrderCode`, conteggio dei pezzi mai verificati; assenza di filtri e paginazione come limite esplicito del prototipo.
3. **DLQ al primo tentativo** per messaggi malformati, versioni sconosciute e fatti incoerenti; tre tentativi per gli errori temporanei.
4. **Code quorum su un solo nodo**, per il conteggio dei fallimenti e il dead-lettering almeno una volta, senza attribuire loro alta disponibilità.
5. **La lavorazione come aggregato del completamento**, con `aggregateId` `{workOrderId}:{sequence}`.
6. **Percorsi, codici d'errore e precedenze** dei contratti di Qualità e della rilavorazione.

L'accordo comprende i limiti dichiarati nelle [conseguenze](#conseguenze).

La review contiene un rilievo non bloccante. Nel [contratto degli eventi](../../contracts/events/README.md#chi-riceve-ordine-dei-controlli) la prima riga della tabella dei controlli sembrava validare i campi prima della versione, mentre il testo sotto la tabella diceva il contrario. Ora la riga precisa che i campi si controllano solo dopo aver riconosciuto una `eventVersion` supportata. Gli esiti prescritti non cambiano.

Le modifiche successive a `0ab39e6` sono soltanto registrazioni documentali e quella correzione di testo. Decisioni, regole, percorsi, codici d'errore, scenari e dati non cambiano. OpenAPI, AsyncAPI e dataset sono identici a quelli esaminati: la parola «proposto» nelle loro descrizioni si riferisce a quel momento, mentre lo stato corrente è in questo documento e nei README.

L'accettazione riguarda decisioni e contratti; non certifica implementazione, integrazione o comportamento runtime, che appartengono all'esecuzione di TSK-10.

### Conferma di Federico (storico)

Federico ha confermato il 19 dicembre 2026 le decisioni 1–8 sotto. È la sua conferma, **non l'accordo del team**: l'accordo di Davide si registra in questo documento dopo la sua review, come per l'[ADR-0007](0007-pianificazione-lavorazioni-proposta.md#accordo-del-team-del-15-dicembre-2026). Fino ad allora decisione e contratti restano proposti. Le [scelte d'autore](#scelte-dautore) fanno parte di ciò che la review esamina.

Questo paragrafo conserva lo stato della proposta iniziale; l'accordo registrato sopra aggiorna lo stato corrente.

## Decisione accettata

### 1. Evento di completamento, lotto e pezzi

Produzione pubblica `production.operation-completed` a ogni completamento. Ogni evento ha una busta comune (identificativo, tipo, versione, istante, produttore, aggregato con versione, correlazione) e un contenuto specifico. Ripetere un completamento già registrato restituisce lo stesso risultato e **non** genera un nuovo evento.

Quando arriva l'evento con `lastOperation` vero, Qualità apre il **lotto** della commessa, con codice e quantità. Gli altri eventi vengono solo registrati: un pezzo si verifica a lavorazioni finite.

I pezzi non vengono creati in blocco. Ogni pezzo `{codice}-P{n}` nasce in Qualità alla prima verifica, con inserimento idempotente e ID controllato rispetto all'intervallo della commessa. La regola di ADR-0007 §8 è parte del contratto: Produzione e Qualità la applicano ciascuna nel proprio codice, senza librerie condivise, e i test la verificano sugli esempi del dataset. Una verifica che arriva prima dell'apertura del lotto riceve 409 LOT_NOT_OPEN.

ADR-0007 §8 dice che Qualità registra i pezzi «al primo evento che li riguarda». L'evento di completamento riguarda la lavorazione sull'intera quantità e non nomina alcun pezzo; il primo fatto che riguarda un pezzo è la sua verifica. Questa decisione precisa quella frase e non cambia formato, identità o idempotenza degli ID. Davide l'ha accettata esplicitamente nella [review](#accordo-del-team-del-19-dicembre-2026); in ADR-0007 è stata aggiunta soltanto una riga di rinvio a questo punto.

### 2. Topologia di RabbitMQ

| Elemento | Scelta |
| --- | --- |
| Exchange degli eventi | `protoforge.events`, topic, durevole; chiave di instradamento uguale a `eventType`, senza versione |
| Coda di Qualità | `quality.production-events`, con `production.operation-completed` e `production.rework-completed` |
| Coda di Produzione | `production.quality-events`, con `quality.inspection-recorded` |
| Messaggi non elaborabili | exchange `protoforge.dlx` e una DLQ per coda, con il nome della coda più `.dlq` |
| Utenti | uno per servizio, con permessi minimi, più un amministratore locale dimostrativo |

Una DLQ (dead letter queue) è la coda in cui finiscono i messaggi che il consumatore non riesce a elaborare, così non bloccano gli altri e restano ispezionabili. Una `eventVersion` sconosciuta va in DLQ: ignorarla nasconderebbe un disallineamento fra i servizi.

Topologia, utenti e permessi stanno in un **file di definizioni** versionato in `infra/`, importato da RabbitMQ all'avvio e osservabile nell'interfaccia di gestione. La preparazione lo descrive in `x-topology` nell'AsyncAPI; l'esecuzione lo crea. I servizi non dichiarano exchange o code e non hanno permesso di configurarli.

Immagine: **`rabbitmq:4.4.2-management`**, ultima patch della serie più recente al controllo del 19 dicembre 2026, con interfaccia di gestione inclusa. È un pin da provare in esecuzione, come PostgreSQL in ADR-0004: se il pull o l'avvio falliscono si riporta l'evidenza, senza cambiare serie in silenzio.

### 3. Outbox transazionale nei due servizi

L'**outbox** è una tabella del servizio in cui si scrive il messaggio da inviare, nella stessa transazione del fatto: completamento e completamento della rilavorazione in Produzione, verifica in Qualità. O si salvano entrambi o nessuno dei due. Un processo interno, il relay, legge a intervalli le righe non pubblicate con `FOR UPDATE SKIP LOCKED` (più istanze non prendono la stessa riga), pubblica e segna la riga solo dopo la conferma del broker.

Il relay usa *publisher confirms*, la conferma che RabbitMQ ha preso in carico il messaggio, e il flag *mandatory*, che restituisce i messaggi senza una coda di destinazione. Serve la coppia: per un messaggio non instradabile il broker invia il ritorno **e poi** una conferma positiva, quindi la sola conferma farebbe segnare come pubblicato un messaggio perso.

| Momento del guasto | Senza outbox | Con outbox |
| --- | --- | --- |
| Prima del commit | Nessun fatto, nessun evento, se si pubblica dopo | Uguale |
| Dopo il commit, prima della pubblicazione | **Evento perso per sempre** | La riga resta e viene pubblicata alla ripresa |
| Broker fermo | Comando fallito oppure evento perso | Il comando riesce; l'evento parte quando il broker torna |
| Dopo la conferma, prima di segnare la riga | — | L'evento viene **pubblicato di nuovo** con lo stesso `eventId` |

La finestra chiusa è la seconda riga. Restano due effetti, che il consumatore deve gestire:

- **Duplicati.** La consegna è *almeno una volta*: l'ultima riga della tabella non è eliminabile.
- **Ordine.** Con più relay, o quando una riga viene ritentata mentre le successive partono, gli eventi possono arrivare in ordine diverso dai fatti.

### 4. Consumatore

Il consumatore registra l'`eventId` in una tabella **inbox** nella stessa transazione degli effetti. Un evento ripetuto trova il proprio identificativo e non ha effetto (AC02-09). Come seconda barriera ci sono vincoli univoci naturali: `completionId`, ID del pezzo, numero di verifica del pezzo.

L'ACK, cioè la conferma a RabbitMQ che il messaggio si può eliminare, parte soltanto dopo il commit locale. Un errore viene ritentato fino a 3 tentativi con attesa crescente, poi il messaggio è rifiutato verso la DLQ. Un evento con `aggregateVersion` superata viene ignorato e registrato nell'inbox.

Rinvio: coda, utente e confronto delle versioni per gli eventi di Manutenzione sono in [ADR-0009 §4](0009-manutenzione-fermi-proposta.md#4-eventi).

### 5. Servizio Qualità

Qualità ha un database e un utente PostgreSQL propri, con lotto, pezzo, verifica, inbox e outbox.

```text
AWAITING_INSPECTION ──verifica 1──► ACCEPTED   (finale)
                    └─────────────► REJECTED ──production.rework-completed──► AWAITING_REINSPECTION
                                       ▲                                            │
                                       └────────────── verifica n+1 ────────────────┴──► ACCEPTED
```

La verifica è un PUT sul numero di verifica del pezzo, con esito ACCEPTED o REJECTED, codice difetto se REJECTED e note facoltative. Il numero deve essere quello atteso. Ripetere la stessa verifica dà 200 senza effetto; una diversa con lo stesso numero dà 409. Ogni verifica registrata pubblica `quality.inspection-recorded`. Si leggono il lotto con i pezzi e il singolo pezzo con lo storico.

### 6. Rilavorazione e commessa chiudibile

Produzione tiene una **proiezione** degli esiti per pezzo, cioè una propria copia aggiornata dagli eventi. Con ruolo `production` si registra la decisione di rilavorare un pezzo REJECTED e poi il suo completamento; il completamento pubblica `production.rework-completed` e Qualità riporta il pezzo in AWAITING_REINSPECTION, con lo stesso ID e un nuovo numero di verifica (AC02-06, AC02-07).

Produzione mostra la commessa come **chiudibile** quando i pezzi distinti accettati sono quanti la quantità richiesta: conta pezzi, non verifiche (AC02-08). Il comando di chiusura è escluso. WorkOrder e il suo contratto restano invariati, compreso lo stato CREATED; anche il contratto di work-planning resta invariato.

### 7. Accesso

Nuovo ruolo realm `quality` e utente `quality-demo`, aggiunti in esecuzione con uno script di provisioning sul modello di `tools/development/provision-inventory.py`. L'audience `protoforge-quality` viene concessa ai client Postman e frontend, così TSK-11 non tocca realm né provisioning. Le API di Qualità richiedono `quality`; `production-demo` e `viewer-demo` ricevono 403. Il responsabile della produzione legge gli esiti dalla proiezione di Produzione.

TSK-10 consegna API, eventi e Postman. TSK-11 (Davide) realizza solo le schermate, con lettura periodica e senza WebSocket, e gestisce anche il 409 RESERVATION_IN_USE.

### 8. Test

**Pact a messaggi**, guidati dal consumatore: chi riceve scrive in un file ciò di cui ha bisogno, chi pubblica dimostra di produrlo. Copre i tre eventi; i file pact sono versionati nella repository, senza broker Pact.

**H2** in modalità PostgreSQL entra solo in Qualità, per un test rapido di persistenza e deduplicazione. PostgreSQL con Testcontainers resta autorevole e copre concorrenza, SKIP LOCKED e outbox.

| Componente | Candidato | Che cosa dicono le fonti |
| --- | --- | --- |
| Pact JVM, consumatore | `au.com.dius.pact.consumer:junit5:4.7.7` | Ultima release (4 novembre 2026); richiede JDK 17+. Il README della linea 4.7 dichiara prove fino a JDK 23: **Java 25 non è dichiarato** |
| Pact JVM, produttore | `au.com.dius.pact.provider:junit5:4.7.7`; `provider:spring7` se serve il contesto Spring | Il modulo `spring7` dichiara supporto a Spring 7 e Spring Boot 4, senza citare la 4.2 |
| JUnit | Gestito da Boot 4.2.0: Jupiter 6.1.3 | I moduli Pact sono costruiti con l'API Jupiter 5.14.4: **divario di major da provare** |
| Spring AMQP | 4.2.0, gestito da Boot con `spring-boot-starter-rabbitmq` | Nessun pin proprio |
| H2 | 2.5.252, gestito da Boot | Nessun pin proprio |
| Testcontainers RabbitMQ | `testcontainers-rabbitmq` 2.0.5, dal BOM già in uso | Stessa immagine di Compose |

Sono **candidate**: la compatibilità effettiva si prova in esecuzione. Se Pact non funziona con questa combinazione si riporta l'evidenza al team, senza sostituire in silenzio lo strumento.

**Nota del 22 dicembre 2026, nome dello starter.** La tabella citava `spring-boot-starter-amqp`. In Boot 4.2.0 quell'artefatto riguarda AMQP 1.0 e non contiene `spring-rabbit`; conferme, *mandatory* e `basic.reject` appartengono ad AMQP 0-9-1, fornito da `spring-boot-starter-rabbitmq`. Davide ha confermato il nome corretto nella [review del 20 dicembre](https://github.com/Frero0/ProtoForge/pull/36#pullrequestreview-6432596350). Libreria, versione e decisioni non cambiano.

## Scelte d'autore

**Coda quorum, con un solo nodo.** In locale una coda quorum ha una sola replica e non offre alta disponibilità. La scelta dipende da altro: la coda quorum conta le consegne fallite, la classic no. I 3 tentativi vivono nella memoria del consumatore; se un messaggio fa cadere il processo, il conteggio riparte e una coda classic lo riconsegnerebbe all'infinito. Con `x-delivery-limit` 5 il broker lo porta comunque in DLQ. Le code quorum consentono inoltre il trasferimento in DLQ con garanzia *almeno una volta* (`at-least-once` con `reject-publish`), mentre quello predefinito può perdere il messaggio. Costano più disco e memoria, irrilevanti ai volumi della demo. Il consumatore non riaccoda mai un messaggio: dalla 4.3 un `basic.nack` con riaccodamento non conta per il limite.

**Errori ripetibili e definitivi.** I 3 tentativi, con attese di 1 s e 3 s, riguardano ciò che può risolversi da solo, come un database irraggiungibile o un lock non ottenuto. JSON malformato, versione sconosciuta e fatti incoerenti vanno in DLQ al primo rifiuto: ripeterli dà lo stesso risultato e ferma la coda.

**Un messaggio alla volta.** Un consumatore per coda con prefetch 1: l'ordine della coda è conservato e il limite di consegne non colpisce messaggi vicini innocenti. La correttezza non dipende da questo, perché la danno vincoli e versioni.

**Aggregato dell'evento di completamento: la lavorazione, non la commessa.** `operationVersion` è contata per lavorazione: in PF-026 CUT si completa alla versione 3 e DRILL alla 2. Con la commessa come aggregato, DRILL sembrerebbe superata e il lotto non si aprirebbe mai. Per questo `aggregateId` è `{workOrderId}:{sequence}`.

**Versione di pezzo e rilavorazione: il numero di verifica.** Cresce di uno a ogni verifica ed è già il numero che il dominio usa.

**Correlazione uguale alla commessa.** Nei tre eventi `correlationId` coincide con `workOrderId`: seguire una commessa nei log richiede un solo valore e nessuno stato in più. Un flusso futuro potrà usarne uno diverso.

**Schemi chiusi per chi pubblica, lettura tollerante per chi consuma.** Un campo facoltativo in più non cambia `eventVersion` e viene ignorato; togliere un campo o cambiarne il significato richiede la versione 2.

**Note escluse dall'evento.** `quality.inspection-recorded` porta esito e codice difetto, sufficienti per decidere; il testo libero resta in Qualità.

**Percorsi.** Qualità: `/api/quality/lots` per i lotti aperti, `/api/quality/work-orders/{orderId}/lot` e `.../pieces/{pieceId}` in lettura, `.../pieces/{pieceId}/inspections/{inspectionNumber}` per la verifica. Produzione: `/api/production/work-orders/{orderId}/quality` per la proiezione, `.../pieces/{pieceId}/reworks/{inspectionNumber}` per la decisione (PUT) e `.../completion` per il completamento (POST con `{}`). La rilavorazione è identificata dal numero della verifica respinta: c'è al massimo una decisione per ogni esito negativo e ripeterla non crea nulla.

**Elenco dei lotti aperti.** Chi ha il ruolo `quality` non può leggere le commesse da Produzione: senza un elenco dovrebbe ricevere l'ID per altra via. La rotta è compresa da subito, per decisione di Federico del 19 dicembre 2026, così TSK-11 realizza solo schermate e non modifica contratti. Mostra i lotti con pezzi da verificare o da riverificare, dal più vecchio. Un lotto con soli pezzi accettati o respinti non compare, perché Qualità non ha nulla da fare; rientra quando una rilavorazione è completata. Filtri e paginazione sono esclusi: i lotti sono al massimo quanti le commesse e ogni voce contiene conteggi, non pezzi.

**Pezzi non ancora verificati.** Il lotto elenca i pezzi registrati e conta gli altri, con primo e ultimo ID; leggere un pezzo valido mai verificato restituisce AWAITING_INSPECTION senza scrivere. Con una quantità massima di 2147483647 elencarli tutti non è possibile.

**Credenziali nel file di definizioni.** Le password degli utenti RabbitMQ compaiono come hash di credenziali dimostrative pubbliche, come quelle di `infra/.env.example`.

## Alternative considerate

- **Creare tutti i pezzi all'ultimo completamento:** fino a due miliardi di righe in una transazione, per informazioni ricavabili da codice e quantità.
- **Elenco esplicito degli ID nell'evento:** messaggio proporzionale alla quantità e regola già deterministica ripetuta come dato.
- **Topologia dichiarata dai servizi:** comoda all'avvio, ma richiede permessi di configurazione, sparge la topologia in due codici e fa dipendere le code dall'ordine di avvio: un evento pubblicato prima dell'altro servizio non avrebbe destinazione.
- **Versione nella chiave di instradamento:** una versione nuova senza binding verrebbe scartata dal broker invece di arrivare in DLQ, dove si vede.
- **Usare il completamento come outbox,** con un flag «pubblicato» sulla sua riga: mescola dominio e trasporto, va ripetuto per ogni tipo di fatto e non conserva il messaggio esatto.
- **Pubblicare dopo il commit accettando la finestra:** più semplice, ma un arresto nel momento sbagliato blocca la commessa senza tracce; la ripetizione del completamento non ripubblica.
- **Sole chiavi naturali, senza inbox:** bloccano i doppi inserimenti, ma non registrano eventi ignorati o superati e non coprono i cambi di stato, come il ritorno in AWAITING_REINSPECTION.
- **Ritentativi con code a tempo (TTL):** non fermano la coda durante l'attesa, ma aggiungono exchange e code per ogni intervallo e alterano l'ordine.
- **Verifica con POST e chiave d'idempotenza:** introduce una chiave da conservare, mentre il numero di verifica identifica già il fatto ed è significativo per la persona.
- **Registrare la sola decisione di rilavorazione:** Qualità non saprebbe quando il pezzo è pronto, oppure lo riaprirebbe prima che il lavoro sia svolto.
- **Riusare operation-completed per la rilavorazione:** descrive una lavorazione sull'intera quantità; un singolo pezzo cambierebbe il significato dell'evento e il lotto rischierebbe di riaprirsi.
- **Spring Cloud Contract:** valido, ma parte dal produttore; qui interessa fissare ciò di cui ha bisogno chi consuma. Resta disponibile per TSK-16.
- **H2 in entrambi i servizi:** Produzione usa indici univoci parziali e lock specifici di PostgreSQL; il test rapido proverebbe altro.

## Conseguenze

Produzione riceve una migrazione nuova con outbox, inbox, proiezione degli esiti e rilavorazioni, e la transazione di completamento scrive anche l'evento. Nasce un terzo servizio, con database, configurazione, job di CI e ruolo. Compose ottiene RabbitMQ con interfaccia di gestione.

Un broker fermo non impedisce di completare lavorazioni o registrare verifiche. In cambio le informazioni fra servizi sono **coerenti dopo un ritardo**: dopo una verifica Produzione può mostrare per qualche istante lo stato precedente, e TSK-11 dovrà rileggere periodicamente.

Limiti accettati:

- **Un guasto del database del consumatore più lungo dei 3 tentativi porta in DLQ anche messaggi validi.** Si recuperano ripubblicandoli dall'interfaccia di gestione, senza doppi effetti grazie all'inbox. Nessun recupero automatico.
- Outbox e inbox crescono senza pulizia; le righe non pubblicate si vedono nel database e nei log, senza allarmi.
- I completamenti registrati prima di TSK-10 non hanno riga outbox e non aprono un lotto. La dimostrazione usa commesse nuove.
- Il file di definizioni aggiunge ciò che manca ma non sovrascrive ciò che il broker ha già: cambiare gli argomenti di una coda su un volume esistente richiede di ricrearla.
- L'elenco dei lotti aperti non è paginato: la risposta cresce con le commesse in attesa di verifica. Va bene per i volumi del prototipo; con molte commesse servirà una paginazione concordata.
- Le code non hanno una lunghezza massima: in DLQ i messaggi restano finché una persona non li tratta.
- La rilavorazione non impegna macchine, operatori o materiali e non registra chi l'ha decisa; una commessa può ricevere rilavorazioni ripetute senza un massimo.

## Perimetro escluso

Frontend (TSK-11); comando di chiusura della commessa; consumo dei materiali e chiusura della riserva; Manutenzione e suoi eventi (TSK-12). Circuit breaker, timeout e fallback delle chiamate REST restano in TSK-21, Kafka e Redis in TSK-22, saga e 2PC in TSK-23. L'outbox non è una saga: garantisce che un fatto venga comunicato, non coordina né compensa operazioni su più servizi.

## Fonti tecniche lette il 19 dicembre 2026

- RabbitMQ: [release 4.4.2](https://github.com/rabbitmq/rabbitmq-server/releases/tag/v4.4.2) del 14 dicembre 2026 e [immagine ufficiale](https://hub.docker.com/_/rabbitmq), tag `4.4.2-management` presente; nessuna immagine scaricata.
- [Code quorum](https://www.rabbitmq.com/docs/quorum-queues): limite di consegne, differenza fra `basic.reject` e `basic.nack` dalla 4.3, dead-lettering *almeno una volta*.
- [Definizioni](https://www.rabbitmq.com/docs/definitions): importazione all'avvio, nessuna sovrascrittura, nessun utente predefinito su nodo vuoto.
- [Conferme](https://www.rabbitmq.com/docs/confirms): ordine fra ritorno e conferma dei messaggi non instradabili. [Permessi](https://www.rabbitmq.com/docs/access-control), compresi quelli sulle chiavi di instradamento.
- Pact JVM: [release 4.7.7](https://github.com/pact-foundation/pact-jvm/releases/tag/4_7_7), [tabella JDK](https://github.com/pact-foundation/pact-jvm/blob/v4.7.x/README.md), [modulo spring7](https://github.com/pact-foundation/pact-jvm/blob/v4.7.x/provider/spring7/README.md) e relativi POM su Maven Central.
- BOM di Spring Boot 4.2.0: versioni gestite di Spring AMQP, H2, JUnit e Testcontainers.

Nessuna nuova lettura autenticata di Moodle in questa preparazione.
