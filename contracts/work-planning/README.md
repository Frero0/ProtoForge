---
stato: concordato
aggiornato: 2026-12-23
---
# Pianificazione delle lavorazioni: contratto concordato per TSK-09

Questo contratto descrive come il responsabile della produzione organizza le lavorazioni di una commessa. Per ogni lavorazione sceglie una macchina e un operatore compatibili e disponibili; quando il lavoro è finito ne registra il completamento. Produzione governa il piano; Magazzino resta proprietario delle riserve, Qualità riceve i completamenti da TSK-10, Manutenzione governa i fermi da TSK-12.

È concordato nell'[accordo del team del 15 dicembre 2026](../../docs/adr/0007-pianificazione-lavorazioni-proposta.md#accordo-del-team-del-15-dicembre-2026) registrato nell'ADR-0007 Accettata. L'API è disponibile in Produzione da TSK-09, integrata con la [PR #33](https://github.com/Frero0/ProtoForge/pull/33). L'ADR conserva motivazioni e alternative; questo README e l'OpenAPI sono l'autorità di campi, esiti e regole. Assegnazione e stato sono nel [registro](../../docs/tasks/BOARD.md), criteri e verifiche nella [scheda TSK-09](../../docs/tasks/TSK-09-pianificazione-lavorazioni.md).

Con [TSK-12](../../docs/tasks/TSK-12-manutenzione-fermi.md) i fermi diventano reali. Le regole nuove, accettate nell'[ADR-0009](../../docs/adr/0009-manutenzione-fermi-proposta.md), sono raccolte nelle [modifiche previste](#modifiche-previste-con-tsk-12) e valgono dalla sua esecuzione; il resto del documento descrive il comportamento di TSK-09.

- [OpenAPI 3.1](work-planning-v1.openapi.json): rotte, schemi, codici HTTP ed esempi.
- [Dataset](work-planning-demo-data.json): anagrafica simulata di macchine e operatori, esempi, scenari di accettazione e controesempi.
- [Contratto della commessa](../production/README.md): invariato. WorkOrder resta CREATED e non riceve nuovi campi.
- [Contratto della riserva](../material-reservations/README.md): invariato salvo il nuovo 409 del rilascio di Produzione, concordato con lo stesso ADR.

## Risultato osservabile

Una lavorazione è una riga della specifica salvata nella commessa (TSK-03) ed è eseguita sull'intera quantità: per PF-026 sono CUT e DRILL su 20 pezzi, per PF-DEMO-005 è MILL su 5 pezzi. Ogni lavorazione è in uno di tre stati:

| Stato | Significato |
| --- | --- |
| UNASSIGNED | Nessuna macchina e nessun operatore scelti |
| ASSIGNED | Macchina e operatore scelti; la lavorazione può essere riassegnata |
| COMPLETED | Completamento registrato; stato finale |

Le lavorazioni si svolgono in ordine: è assegnabile soltanto la **prima lavorazione non completata** della commessa. Una lavorazione si assegna solo se la commessa ha una riserva materiali RESERVED. Una macchina e un operatore possono avere una sola lavorazione assegnata alla volta, anche fra commesse diverse.

| Operazione | Metodo e percorso | Successo |
| --- | --- | --- |
| Anagrafica | GET `/api/production/resources` | 200 macchine e operatori con codici, disponibilità e impegno corrente |
| Piano | GET `/api/production/work-orders/{orderId}/work-plan` | 200 una riga per lavorazione, con stato, versione, storico e completamento |
| Assegnazione | PUT `/api/production/work-orders/{orderId}/work-plan/operations/{sequence}/assignment` con `{machineId, operatorId}` | 200 lavorazione ASSIGNED, anche ripetuta |
| Completamento | POST `/api/production/work-orders/{orderId}/work-plan/operations/{sequence}/completion` con `{}` | 200 lavorazione COMPLETED, anche ripetuta |

`sequence` è il numero della lavorazione nello snapshot della commessa. Non esistono elenchi di commesse o di piani, filtri, cancellazioni o annullamenti di un'assegnazione. Le risposte arrivano dopo il commit locale. Nessuna operazione chiama Magazzino.

## Anagrafica simulata e disponibilità

Macchine e operatori sono dati inventati posseduti da Produzione, come specifiche e preventivi di TSK-03. Il dataset li descrive con identificativo stabile, nome, codici di lavorazione:

- una macchina è **compatibile** con una lavorazione se il suo elenco `operationCodes` contiene il codice della lavorazione;
- un operatore è **qualificato** se il suo elenco `qualifiedCodes` contiene quel codice.

| Macchina | Codici | Disponibilità simulata |
| --- | --- | --- |
| MC-SAW-01, MC-SAW-02 | CUT | AVAILABLE |
| MC-DRL-01 | DRILL | AVAILABLE |
| MC-CNC-01 | CUT, DRILL, MILL | AVAILABLE |
| MC-CNC-02 | DRILL, MILL | STOPPED |

| Operatore | Codici qualificati |
| --- | --- |
| OP-01 | CUT, DRILL |
| OP-02 | CUT |
| OP-03 | DRILL, MILL |
| OP-04 | MILL |
| OP-05 | CUT, MILL |

Ogni codice ha almeno due macchine compatibili e due operatori qualificati; MILL ha una sola macchina disponibile perché MC-CNC-02 è ferma. Il confronto dei codici è esatto, senza conversioni. Gli operatori sono figure di reparto, non account: nessun legame con l'utente Keycloak che usa l'API.

La fermata è **simulata**: in TSK-09 MC-CNC-02 resta STOPPED per tutto il tempo. Le regole leggono la disponibilità da una porta applicativa, implementata ora dall'adattatore del dataset. TSK-12 la sostituisce con la [proiezione dei fermi](#disponibilità-reale) di Manutenzione, che riferisce le stesse macchine per ID: il codice MACHINE_STOPPED e il campo `availability` non cambiano.

Il JSON è dataset di accettazione, non seed. Durante l'esecuzione il POM di Produzione lo confeziona nel JAR dalla stessa fonte `contracts/work-planning/`, come il dataset della commessa; nessuna copia parallela in `src/main/resources`. Le migrazioni non caricano anagrafiche né creano piani.

## Piano, versioni e storico

Il piano si legge sempre dallo snapshot salvato della commessa, mai dalla fixture. Le righe del piano vengono **create alla prima assegnazione riuscita** della commessa, nella stessa transazione e per tutte le lavorazioni dello snapshot. Prima di allora GET restituisce le lavorazioni come UNASSIGNED con versione 0 senza scrivere nulla; un'assegnazione rifiutata non lascia righe. Commesse create prima di TSK-09 funzionano allo stesso modo, senza migrazioni di dati.

Ogni lavorazione ha una `version` intera: 0 finché non è assegnata, +1 a ogni assegnazione o riassegnazione effettiva, +1 al completamento. Lo storico `assignments` contiene ogni assegnazione con macchina, operatore, istante UTC e versione raggiunta; l'ultima voce è quella corrente o quella completata. Una ripetizione senza effetto non aggiunge voci né cambia la versione.

Il campo `materialsReserved` del piano riporta lo stato locale della riserva; `nextSequence` indica la prima lavorazione non completata, null quando sono tutte completate. Il campo `currentAssignment` dell'anagrafica indica commessa e lavorazione che impegnano una risorsa, oppure null.

## Assegnazione e riassegnazione

PUT è una decisione del responsabile della produzione; il sistema non assegna né riassegna mai automaticamente.

- Lavorazione UNASSIGNED: diventa ASSIGNED con versione 1 e prima voce di storico.
- Lavorazione ASSIGNED con **la stessa coppia** macchina/operatore: 200 con lo stato attuale, nessun effetto.
- Lavorazione ASSIGNED con coppia diversa: riassegnazione, nuova voce di storico e versione +1. La risorsa sostituita torna libera nella stessa transazione; la lavorazione non impegna se stessa.
- Lavorazione COMPLETED: 409 OPERATION_ALREADY_COMPLETED.

La riserva è controllata nello **stato locale** di Produzione: serve un tentativo RESERVED della commessa secondo il contratto delle riserve. Nessuna chiamata a Magazzino avviene durante l'assegnazione. Senza tentativo, oppure con tentativo PENDING, UNKNOWN, REJECTED, RELEASE_PENDING o RELEASED, l'esito è 409 MATERIALS_NOT_RESERVED.

L'esclusività è un **vincolo reale nel database**: un indice univoco parziale per macchina e uno per operatore sulle lavorazioni ASSIGNED. Due richieste concorrenti su commesse diverse non possono entrambe riuscire; la perdente riceve 409 MACHINE_BUSY o OPERATOR_BUSY, mai 500. Non esiste un calendario: una risorsa è occupata finché la sua lavorazione non viene completata o riassegnata.

Tutte le modifiche al piano di una commessa e il rilascio della sua riserva si serializzano sulla commessa in Produzione. Questo protegge la creazione delle righe, la regola di sequenza e il rapporto con la riserva anche con più processi. Attesa di lock e statement seguono i limiti di ADR-0005 (1 s e 2 s); un lock non ottenuto è un errore tecnico, 503 DATABASE_UNAVAILABLE con rollback, non un conflitto di dominio.

## Completamento

POST registra che la lavorazione assegnata è stata eseguita sull'intera quantità. Lo registra la persona con ruolo `production`; l'operatore resta un dato del piano. Il primo completamento salva `completionId` (UUID generato da Produzione), `operationVersion`, `completedAt` in UTC, macchina e operatore dell'ultima assegnazione, e libera entrambe le risorse.

Il comando è **idempotente per stato**: su una lavorazione COMPLETED restituisce 200 con lo stesso identico completamento, senza nuova scrittura. Due completamenti concorrenti producono un solo completamento salvato. Una lavorazione UNASSIGNED dà 409 OPERATION_NOT_ASSIGNED. Non si accettano completamenti parziali né corpi diversi da `{}`.

Il completamento non controlla di nuovo riserva o disponibilità: la riserva non può essere rilasciata mentre la lavorazione è assegnata, e in TSK-09 una macchina assegnata non può fermarsi. Con i fermi reali il completamento controlla anche la macchina: vedere le [modifiche previste](#completamento-su-macchina-ferma). Da TSK-10 ogni nuovo completamento pubblica un [evento](../events/README.md); la ripetizione no.

## Rilascio della riserva bloccato dal piano

Il materiale riservato serve alle lavorazioni pianificate. Per questo il rilascio di Produzione (PUT `.../material-reservations/{requestId}/release`) riceve un nuovo esito, concordato con ADR-0007 e indicato nel [contratto delle riserve](../material-reservations/README.md#operazioni-e-risposte): se il tentativo è RESERVED e il piano della commessa ha almeno una lavorazione ASSIGNED o COMPLETED, risponde 409 RESERVATION_IN_USE con `requestId` e `stateUrl` del tentativo. Lo decide prima di salvare l'intenzione RELEASE e senza chiamare Magazzino: giacenze e tentativo restano invariati. Senza lavorazioni assegnate o completate il rilascio funziona come in TSK-04.

Assegnazione e rilascio si serializzano sulla commessa: in una gara vince uno solo dei due e l'altro riceve il proprio 409. Consumo dei materiali e chiusura della riserva dopo il completamento restano fuori da TSK-09.

## Esiti e precedenza dei controlli

Gli errori applicativi sono `application/problem+json` con `type`, `title`, `status` e codice stabile `code`; per la validazione può comparire `errors` con campo e messaggio. Problem è uno schema chiuso: nessun SQL, segreto o stack trace nel corpo. 401 e 403 mantengono il corpo del resource server, non contrattualizzato.

| HTTP | Codici |
| --- | --- |
| 400 | VALIDATION_ERROR: JSON malformato, corpo mancante, null, campi sconosciuti o mancanti, ID non conformi, UUID o sequence non validi, corpo del completamento diverso da `{}` |
| 401 / 403 | Token non valido, scaduto o con audience errata / token valido senza ruolo realm `production` |
| 404 | ORDER_NOT_FOUND, OPERATION_NOT_FOUND (sequence non presente nella commessa) |
| 409 | OPERATION_ALREADY_COMPLETED, MATERIALS_NOT_RESERVED, OPERATION_OUT_OF_SEQUENCE, MACHINE_STOPPED, MACHINE_BUSY, OPERATOR_BUSY, OPERATION_NOT_ASSIGNED |
| 415 | UNSUPPORTED_MEDIA_TYPE: comandi con Content-Type diverso da `application/json` |
| 422 | MACHINE_NOT_FOUND, OPERATOR_NOT_FOUND, MACHINE_INCOMPATIBLE, OPERATOR_NOT_QUALIFIED |
| 503 | DATABASE_UNAVAILABLE: database non raggiungibile o lock non ottenuto, con rollback |

La distinzione segue i contratti esistenti: 422 quando i riferimenti inviati non sono utilizzabili per quella lavorazione, qualunque sia lo stato del sistema; 409 quando lo stato corrente della commessa o delle risorse impedisce il comando e un'altra decisione o un cambiamento di stato può renderlo possibile.

Ordine per il PUT di assegnazione; vince il primo controllo che fallisce:

1. Firma, emittente, audience e tempi del JWT (401), poi ruolo `production` (403).
2. Content-Type (415), poi struttura del corpo e parametri di percorso (400). Fra più campi errati non si promette quale venga segnalato.
3. Commessa (404 ORDER_NOT_FOUND), poi lavorazione nello snapshot (404 OPERATION_NOT_FOUND).
4. Sotto lock della commessa: lavorazione COMPLETED (409 OPERATION_ALREADY_COMPLETED).
5. Stessa coppia già assegnata: 200 senza effetto.
6. Riserva non RESERVED nello stato locale (409 MATERIALS_NOT_RESERVED).
7. Lavorazione diversa dalla prima non completata (409 OPERATION_OUT_OF_SEQUENCE).
8. Macchina sconosciuta, poi operatore sconosciuto (422 MACHINE_NOT_FOUND, OPERATOR_NOT_FOUND).
9. Macchina incompatibile, poi operatore non qualificato (422 MACHINE_INCOMPATIBLE, OPERATOR_NOT_QUALIFIED).
10. Macchina ferma secondo la porta di disponibilità (409 MACHINE_STOPPED).
11. Macchina impegnata da un'altra lavorazione, poi operatore impegnato (409 MACHINE_BUSY, OPERATOR_BUSY). Sotto concorrenza lo stesso esito deriva dal vincolo violato al commit; se entrambe le risorse sono contese, il codice riflette il vincolo che PostgreSQL rileva per primo.

Per il POST di completamento i passi 1–3 sono identici; poi, sotto lock: COMPLETED → 200 con il completamento salvato; UNASSIGNED → 409 OPERATION_NOT_ASSIGNED; ASSIGNED → completamento. Per GET del piano: 401/403, UUID (400), commessa (404). Un chiamante senza permesso non riceve dettagli sull'esistenza della commessa.

Nel rilascio di Produzione il nuovo controllo si colloca dopo autenticazione, validazione e associazione commessa/tentativo (404) e prima delle transizioni esistenti; il dettaglio è nel [contratto delle riserve](../material-reservations/README.md#decisioni-errori-e-precedenze).

## Modifiche previste con TSK-12

Queste regole valgono dall'esecuzione di TSK-12. L'OpenAPI e il dataset sono confrontati dalla CI con il codice di Produzione e del frontend: cambiano nella [prima tappa](../../docs/tasks/TSK-12-manutenzione-fermi.md#piano-dellincaricato), insieme a quel codice, con le [modifiche elencate](#modifiche-a-openapi-e-dataset) sotto.

### Disponibilità reale

La disponibilità di una macchina è quella della proiezione che Produzione aggiorna con gli [eventi di Manutenzione](../events/README.md#eventi-di-manutenzione). Nessun evento ricevuto significa AVAILABLE: anche MC-CNC-02 è disponibile finché qualcuno non registra un fermo. `availability` in GET `/api/production/resources` mostra questo valore; piano e anagrafica non ricevono campi nuovi. Le macchine ferme con le lavorazioni coinvolte hanno una [lettura propria](../machine-stoppages/README.md).

Una macchina ferma può avere `currentAssignment` valorizzato: il fermo non toglie l'assegnazione, e macchina e operatore restano impegnati.

Ripetere la stessa coppia su una macchina ferma resta 200 senza effetto. Non è una conferma: la lavorazione resta da ripianificare.

### Completamento su macchina ferma

Completare una lavorazione ASSIGNED su una macchina ferma riceve 409 MACHINE_STOPPED, senza scritture né eventi. Se la lavorazione è già COMPLETED la ripetizione resta 200 con lo stesso completamento, qualunque sia lo stato della macchina. Un lavoro finito prima del guasto si registra dopo il ripristino.

### Controllo di versione facoltativo

Assegnazione e completamento accettano `If-Match: "<versione>"`, dove la versione è il campo `version` della lavorazione letta dal client. Serve a non decidere su una lavorazione che nel frattempo è cambiata.

- Senza intestazione nulla cambia rispetto a TSK-09.
- La forma è un solo intero fra virgolette doppie, senza zeri iniziali, da `"0"` a `"9223372036854775807"`. `*`, elenchi, valori deboli come `W/"1"`, valori senza virgolette e intestazioni ripetute ricevono 400 VALIDATION_ERROR.
- Versione diversa da quella corrente: 412 OPERATION_CHANGED, senza effetto. Il corpo è il Problem chiuso degli altri errori; il client rilegge il piano.
- Una lavorazione mai assegnata ha versione 0, anche se il piano non è ancora salvato.
- Le risposte non aggiungono `ETag`: la versione è nel corpo.

### Precedenze con TSK-12

I passi dell'[assegnazione](#esiti-e-precedenza-dei-controlli) restano nello stesso ordine, con due aggiunte:

- al passo 2, forma di `If-Match` non valida: 400;
- fra il passo 5 e il passo 6, versione diversa: 412 OPERATION_CHANGED.

Al passo 10 la macchina viene letta dalla proiezione con un lock in lettura, preso dopo quello della commessa. Creazione della riga assente, ordine dei lock e assenza di deadlock sono nell'[ADR-0009 §9](../../docs/adr/0009-manutenzione-fermi-proposta.md#9-gara-fra-evento-e-comandi).

Per il completamento, dopo i passi 1–3 e sotto il lock della commessa, vince il primo che decide:

1. COMPLETED: 200 con il completamento salvato.
2. Versione diversa da `If-Match`: 412 OPERATION_CHANGED.
3. UNASSIGNED: 409 OPERATION_NOT_ASSIGNED.
4. Macchina assegnata ferma: 409 MACHINE_STOPPED.
5. Altrimenti si registra il completamento.

### Modifiche a OpenAPI e dataset

In `work-planning-v1.openapi.json`:

| Punto | Modifica |
| --- | --- |
| PUT dell'assegnazione e POST del completamento | Parametro di intestazione `If-Match`, facoltativo, stringa con pattern `^"(0\|[1-9][0-9]{0,18})"(?![\s\S])`; risposta 412 con Problem OPERATION_CHANGED |
| POST del completamento, 409 | Codice MACHINE_STOPPED accanto a OPERATION_NOT_ASSIGNED, con esempio |
| `Problem.code` | Nuovo valore OPERATION_CHANGED |
| `Machine.availability` | Descrizione: disponibilità dalla proiezione dei fermi, non più simulata |
| Esempio `initial` di GET `/api/production/resources` | MC-CNC-02 diventa AVAILABLE; `withAssignment` resta con MC-CNC-02 ferma, per un fermo registrato |
| Descrizioni di `info` e del completamento | Aggiornate a TSK-10 e TSK-12 |

In `work-planning-demo-data.json`:

| Punto | Modifica |
| --- | --- |
| `machines` | Il campo `simulatedAvailability` esce dalle cinque macchine |
| `examples.resourcesInitial` | MC-CNC-02 diventa AVAILABLE; `resourcesWithAssignment` resta invariato |
| `examples.problems` | Nuovo OPERATION_CHANGED: `type` `about:blank`, `title` «Lavorazione cambiata», `status` 412 |
| Scenario incompatible-and-stopped-resources | Nel `setup` un fermo vero di MC-CNC-02: `recordStoppage`, numero 1, motivo PLANNED_MAINTENANCE, ricevuto da Produzione prima del passo 1 |
| `purpose` | Senza il riferimento alla disponibilità simulata |

Le regole nuove hanno scenari e gare nel [dataset delle macchine ferme](../machine-stoppages/README.md#scenari); qui non si ripetono. Cambiano insieme ai due file:

- **Produzione:** l'adattatore `SimulatedMachineAvailability`, che legge il campo rimosso; il codice OPERATION_CHANGED in dominio ed errori; `WorkPlanningTests`, che confronta l'anagrafica iniziale ed esegue gli scenari.
- **Frontend:** OPERATION_CHANGED con 412 nell'elenco dei codici di `problems.ts`, il messaggio in `problemText.ts` e il relativo test; `plant.ts` prende le macchine da `resourcesWithAssignment`, così le prove su MC-CNC-02 ferma restano valide. Nessuna schermata cambia.
- **Prove:** il runner `work-planning-distributed.py` e la collection Postman di TSK-09 registrano prima il fermo di MC-CNC-02.

## Vincoli che gli schemi non esprimono

JSON Schema verifica forma, enumerazioni e condizioni per stato, ma non confronta campi fra loro. Restano vincoli semantici da verificare nei test:

- per ASSIGNED, `version` coincide con `operationVersion` dell'ultima voce di storico; per COMPLETED, `completion.operationVersion` = `version` = ultima voce + 1;
- lo storico è in ordine strettamente crescente di versione; il completamento riporta macchina e operatore dell'ultima voce;
- le righe del piano coincidono per sequence, code e description con lo snapshot della commessa; `nextSequence` è la prima non completata; solo quella può essere ASSIGNED;
- `currentAssignment` è coerente con le lavorazioni ASSIGNED.

Il dataset contiene `validationCounterexamples` rifiutati dagli schemi e `semanticCounterexamples` validi di schema ma incoerenti per una delle regole sopra.

## Dataset e scenari

Gli scenari partono da ambiente isolato con stock iniziale di TSK-04 e creano le commesse dagli esempi di TSK-03; la riserva si ottiene con l'API di TSK-04 e una chiave nuova. I passi sono sequenziali e numerati, con HTTP, codice, stato, versione e numero di voci attesi. Riferimenti come PF026 sono alias locali degli ID restituiti: nessun UUID illustrativo è usato come seed.

| Scenario | Cosa dimostra |
| --- | --- |
| pf026-sequence-reassignment-completion | Piano iniziale, sequenza, completamento rifiutato su lavorazione non assegnata, assegnazione ripetuta senza effetto, riassegnazione con storico e risorse liberate, completamento e replay identico, commessa invariata |
| incompatible-and-stopped-resources | AC02-04: macchina incompatibile, operatore non qualificato, riferimenti sconosciuti, macchina ferma e precedenza fra questi esiti; nessuna riga creata dai rifiuti |
| materials-not-reserved | Assegnazione senza riserva, con riserva REJECTED e dopo RELEASED; nuova riserva e assegnazione riuscita |
| machine-and-operator-conflicts | Conflitti fra PF-026 e PF-DEMO-005 su MC-CNC-01 e OP-05, riassegnazione verso una risorsa occupata senza effetto, liberazione con riassegnazione e completamento |
| release-blocked-by-plan | Rilascio libero senza lavorazioni, bloccato con lavorazione assegnata e poi completata, giacenze invariate |

`concurrencyScenarios` descrive le gare da provare con transazioni realmente concorrenti su PostgreSQL: stessa macchina, stesso operatore, prima assegnazione della stessa commessa, assegnazione contro rilascio, doppio completamento. Ogni gara ammette gli esiti elencati e un invariante; nessun vincitore è prefissato. `permissions` riassume la matrice 401/403/200 sulle quattro rotte; `pieceIdentityExamples` raccoglie esempi della regola degli ID pezzo dell'ADR, che TSK-10 implementerà.

## Sicurezza

Le quattro rotte richiedono un JWT con audience `protoforge-production` e ruolo realm `production`, verificato alle rotte e ai metodi applicativi; il diniego predefinito delle altre rotte resta. Nessun nuovo ruolo, client o modifica del realm: `production-demo` può tutto, `viewer-demo` riceve 403. Nessun isolamento per singolo utente.

## Verifica e consegna futura

La preparazione verifica struttura OpenAPI, esempi positivi e negativi, incoerenze semantiche, pattern in ECMAScript e Python, coerenza di anagrafica, scenari e identità dei pezzi con i dataset di TSK-03 e TSK-04. Non dimostra comportamento runtime né prestazioni. Le prove previste, comprese quelle concorrenti su PostgreSQL e la collection Postman secondo le [convenzioni](../../docs/testing/postman.md), sono nella [scheda](../../docs/tasks/TSK-09-pianificazione-lavorazioni.md#criteri-di-accettazione).

Le evoluzioni devono preservare i consumatori introdotti o essere concordate e versionate; nessun prefisso `/v1` viene aggiunto per il solo nome del file.
