---
stato_documento: conclusa
aggiornato: 2026-12-19
---
# TSK-09 — Pianificazione e completamento delle lavorazioni

## Risultato e riferimenti

Nella fase 6 «Lavorazioni e Qualità» della [sequenza](../project-sequence.md#6--lavorazioni-e-qualità), TSK-09 è il primo dei tre task: prepara in Produzione il lavoro che Qualità (TSK-10) e le schermate (TSK-11) useranno. Il responsabile della produzione legge il piano delle lavorazioni di una commessa, assegna a ciascuna una macchina e un operatore compatibili e disponibili, può cambiare idea finché la lavorazione non è completata e infine ne registra il completamento. Il sistema rifiuta con un motivo leggibile le scelte non ammesse e non lascia che la stessa macchina o lo stesso operatore lavorino su due lavorazioni nello stesso momento.

Il risultato è un'API di Produzione verificata, non ancora un'interfaccia né uno scambio di eventi. Una **lavorazione** è una riga della specifica salvata nella commessa (per PF-026 il taglio CUT e la foratura DRILL), eseguita sull'intera quantità. Il **piano** è l'insieme delle lavorazioni di una commessa con il loro stato. L'**anagrafica** è l'elenco simulato di macchine e operatori con i codici di lavorazione che sanno eseguire.

Riferimenti: [US02 AC02-04](../requirements/US02.md), [US03](../requirements/US03.md) per la futura fermata reale, [architettura](../architecture.md); ADR accettati [0002](../adr/0002-struttura-backend-proposta.md), [0004](../adr/0004-persistenza-prima-commessa-proposta.md) e [0005](../adr/0005-riserva-materiali-proposta.md); [ADR-0007 Accettata](../adr/0007-pianificazione-lavorazioni-proposta.md) per le decisioni di questo task. Il [contratto della pianificazione](../../contracts/work-planning/README.md), con [OpenAPI](../../contracts/work-planning/work-planning-v1.openapi.json) e [dataset](../../contracts/work-planning/work-planning-demo-data.json), definisce gli scambi; i contratti della [commessa](../../contracts/production/README.md) e della [riserva](../../contracts/material-reservations/README.md) restano validi, il secondo con la modifica additiva al rilascio concordata con l'ADR.

Responsabile e autore **Federico**, revisore **Davide**; assegnazione e stato autorevoli nel [registro](BOARD.md). Applicativo approvato e integrato con PR #33 in 2004646. TSK-09 è **Conclusa nella presente registrazione**, con evidenze Linux e Windows attribuite nella [chiusura documentale](#chiusura-documentale--19-dicembre-2026). Prima dell'integrazione di questa PR documentale la registrazione è proposta; con l'integrazione diventa corrente, senza PR di stato successive.

## Ambito

L'esecuzione applicativa, dopo l'integrazione della preparazione, comprende soltanto il servizio Produzione e i documenti pertinenti:

- Le quattro rotte del contratto: GET anagrafica, GET piano, PUT assegnazione, POST completamento, con ruolo realm `production` alle rotte e ai metodi applicativi.
- Adattatore locale dell'anagrafica dal dataset confezionato nel JAR dalla fonte `contracts/work-planning/`, come il dataset della commessa; nessuna copia in `src/main/resources`.
- Porta applicativa della disponibilità delle macchine, implementata ora dalla disponibilità simulata del dataset; TSK-12 potrà sostituirla senza toccare l'API.
- Nuova migrazione Flyway di Produzione: righe del piano, storico delle assegnazioni, completamenti, indici univoci parziali per macchina e per operatore sulle lavorazioni ASSIGNED, unicità di commessa/sequence. JPA in validate.
- Serializzazione sulla commessa per tutte le modifiche al piano e per il rilascio della riserva; controllo RESERVATION_IN_USE nel rilascio di Produzione, secondo la modifica additiva del contratto delle riserve.
- Test automatici, collection Postman secondo le [convenzioni](../testing/postman.md) e aggiornamento della [guida di sviluppo](../development.md) con i comandi effettivamente provati.

## Esclusioni

La preparazione modifica soltanto documenti e contratti: questa scheda, ADR-0007 e indice degli ADR, la cartella `contracts/work-planning/`, il rilascio di Produzione nell'OpenAPI e nel README delle riserve, BOARD, STATE, INDEX, sequenza e la ricognizione del 15 dicembre per il collegamento al forum. Nessun codice applicativo, migrazione, modifica al realm o al frontend; TSK-01–TSK-08 restano invariati.

L'esecuzione esclude: eventi, RabbitMQ e outbox (TSK-10); servizio Qualità e registrazione dei pezzi (TSK-10); interfaccia, compreso il nuovo 409 del rilascio (TSK-11); fermi reali, ripianificazione e servizio Manutenzione (TSK-12, TSK-13); legame fra operatore e utente, nuovi ruoli o client; calendari, completamenti parziali, consumo dei materiali, chiusura della commessa. Il contratto della commessa resta invariato, compreso lo stato CREATED. Magazzino non cambia. Non si anticipano tecnologie del corso pianificate in altre fasi.

## Dipendenze e decisioni

TSK-03 e TSK-04 sono Concluse: commessa con snapshot delle lavorazioni e riserva con stato locale in Produzione sono disponibili. TSK-08 è Conclusa e non è un prerequisito tecnico; il suo comportamento con il nuovo 409 è descritto sotto come seguito per TSK-11.

Le decisioni, confermate da Federico e accettate dal team il 15 dicembre 2026, sono nell'[ADR-0007](../adr/0007-pianificazione-lavorazioni-proposta.md#accordo-del-team-del-15-dicembre-2026), con motivazioni e alternative:

| Tema | Decisione |
| --- | --- |
| Anagrafica | Simulata, posseduta da Produzione, versionata in `contracts/`; Manutenzione riferirà le stesse macchine per ID |
| Compatibilità | Macchina e codici CUT/DRILL/MILL, operatore e codici qualificati; incompatibile o macchina ferma rifiutate con motivo |
| Granularità e sequenza | Lavorazione = riga della specifica sull'intera quantità; UNASSIGNED, ASSIGNED, COMPLETED; riassegnabile con storico; assegnabile solo la prima non completata |
| Esclusività | Una lavorazione assegnata per macchina e per operatore, vincolo nel database, nessun calendario, conflitti 409 |
| Riserva | Assegnazione solo con riserva RESERVED nello stato locale, senza rete; rilascio bloccato con 409 se esistono lavorazioni assegnate o completate |
| Commessa | Il piano è una risorsa nuova; WorkOrder resta CREATED |
| Completamento | Ruolo `production`, idempotente per stato, con identificativo, versione e istante UTC; nessun evento |
| Pezzi | ID deterministici dalla commessa, regola nell'ADR, implementazione in TSK-10 |
| Responsabilità | TSK-09 nel [registro](BOARD.md); TSK-10 e TSK-11 previste nella [sequenza](../project-sequence.md#6--lavorazioni-e-qualità); nessun lavoro in parallelo sul contratto degli eventi |

Scelte d'autore motivate nell'ADR e accettate nella review: percorsi e metodi, codici d'errore e loro precedenza, creazione delle righe del piano alla prima assegnazione riuscita, formato degli ID pezzo.

**Accordo del team.** Registrato nell'[ADR-0007](../adr/0007-pianificazione-lavorazioni-proposta.md#accordo-del-team-del-15-dicembre-2026) sulla review di Davide del 15 dicembre 2026, con i dettagli nelle [evidenze](#revisione-di-davide-e-accordo--15-dicembre-2026). La PR applicativa #33 è partita da main contenente questa preparazione integrata.

**Seguito per TSK-11.** Nel frontend di TSK-08 il rilascio con un 409 dal codice non riconosciuto, come RESERVATION_IN_USE, viene trattato come risposta non valida: la funzione dei comandi della riserva lo converte in un errore «risposta inattesa» con esito incerto. La persona vede «Esito incerto», il messaggio generico di risposta inattesa e HTTP 409; il rilascio non viene confermato né ripetuto automaticamente e la chiave resta conservata. Il comportamento è prudente ma impreciso, perché il rifiuto è certo e senza effetti: TSK-11 dovrà riconoscere il nuovo codice e spiegarlo. TSK-09 non modifica il frontend.

## Branch

| Uso | Branch e base | Destinazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-09-preparazione`, da origin/main `68230b52884fc6cb49b1e21f716205b35167db69`, verificato con fetch il 15 dicembre 2026 | PR verso main, review di Davide; Pronta decorre dall'integrazione |
| Esecuzione applicativa | `feat/work-planning`, da origin/main `e0e10e6ea598a7b9949fb287d93a5523de72eb28`, dopo l'integrazione della preparazione | PR verso main con `ci` verde e branch aggiornato |
| Chiusura documentale | `docs/tsk-09-chiusura`, da origin/main `2004646ab69a379ec1377780c13bcc417b471077`, dopo il merge applicativo verificato | PR verso main; Conclusa decorre dall'integrazione della chiusura |

Worktree separato dal clone principale; modifiche locali e checkout preesistenti conservati. Il branch documentale non è la base dello sviluppo. Il revisore segue la [procedura](README.md#ruolo-del-revisore) e pubblica gli esiti nella PR senza modificare il branch dell'autore.

## Criteri di accettazione

Esiti e prove di ogni criterio, distinti fra Linux e Windows, sono nella [chiusura documentale](#chiusura-documentale--19-dicembre-2026). Gli scenari e i passi citati sono nel [dataset](../../contracts/work-planning/work-planning-demo-data.json); «PostgreSQL reale» indica Testcontainers con le migrazioni effettive, come in ADR-0004.

| ID | Scenario e risultato osservabile | Verifica prevista |
| --- | --- | --- |
| AC09-01 | Piano e anagrafica leggibili: PF-026 mostra CUT e DRILL, PF-DEMO-005 mostra MILL, tutte UNASSIGNED con versione 0 dallo snapshot salvato; GET non scrive righe; anagrafica con codici, disponibilità e impegni; 404 ORDER_NOT_FOUND per UUID valido assente | Test HTTP contro OpenAPI; PostgreSQL senza righe dopo GET; Postman |
| AC09-02 | AC02-04, risorsa incompatibile: macchina incompatibile, operatore non qualificato, macchina o operatore sconosciuti danno 422 con il codice del motivo e la precedenza del contratto; nessuna riga creata | Scenario incompatible-and-stopped-resources, passi 1–6 e 8; database invariato; Postman |
| AC09-03 | AC02-04, macchina ferma: MC-CNC-02 dà 409 MACHINE_STOPPED; un'alternativa compatibile riesce. La disponibilità arriva dalla porta: sostituendone l'implementazione nei test cambia l'esito senza toccare API o regole | Scenario incompatible-and-stopped-resources, passi 7 e 10; test con implementazione alternativa della porta |
| AC09-04 | Sequenza: assegnare DRILL prima del completamento di CUT dà 409 OPERATION_OUT_OF_SEQUENCE; dopo il completamento riesce | Scenario pf026-sequence-reassignment-completion, passi 3 e 15 |
| AC09-05 | Riserva non RESERVED: senza tentativo, REJECTED, RELEASED, PENDING, UNKNOWN o RELEASE_PENDING si ottiene 409 MATERIALS_NOT_RESERVED, senza alcuna chiamata a Magazzino | Scenario materials-not-reserved; PENDING/UNKNOWN/RELEASE_PENDING con guasti controllati della dipendenza; gateway osservato senza chiamate durante l'assegnazione |
| AC09-06 | Conflitto macchina: una seconda lavorazione sulla stessa macchina dà 409 MACHINE_BUSY. Due assegnazioni realmente concorrenti di commesse diverse sulla stessa macchina: una riesce, l'altra 409, nessun 500 | Scenario machine-and-operator-conflicts; gara machine-race con due transazioni su PostgreSQL reale e barriera prima del commit, senza vincitore prefissato |
| AC09-07 | Conflitto operatore: come AC09-06 per l'operatore, 409 OPERATOR_BUSY, anche sotto concorrenza reale | Scenario machine-and-operator-conflicts; gara operator-race su PostgreSQL reale |
| AC09-08 | Riassegnazione con storico: stessa coppia senza effetto; coppia diversa aggiunge una voce e incrementa la versione; la risorsa sostituita torna libera; riassegnare verso una risorsa occupata lascia invariata l'assegnazione; la prima assegnazione concorrente crea le righe una sola volta | Scenari pf026-sequence-reassignment-completion e machine-and-operator-conflicts; gara first-assignment-race; vincoli verificati su PostgreSQL |
| AC09-09 | Completamento e replay: COMPLETED con identificativo, versione e istante UTC; ripetere restituisce lo stesso completamento senza nuova scrittura, anche in due richieste concorrenti e dopo riavvio; macchina e operatore liberati; riassegnare dà 409 OPERATION_ALREADY_COMPLETED | Scenario pf026-sequence-reassignment-completion, passi 11–14; gara completion-race; riavvio del servizio con stesso volume |
| AC09-10 | Completamento di una lavorazione non assegnata: 409 OPERATION_NOT_ASSIGNED, nessun completamento salvato | Scenario pf026-sequence-reassignment-completion, passo 4; database invariato |
| AC09-11 | Rilascio bloccato: con lavorazione assegnata o completata il rilascio dà 409 RESERVATION_IN_USE prima di salvare l'intenzione RELEASE e senza chiamare Magazzino; tentativo e giacenze invariati. Senza lavorazioni il rilascio di TSK-04 funziona. In una gara fra assegnazione e rilascio vince uno solo | Scenario release-blocked-by-plan con giacenze lette in Magazzino; gara assign-release-race su PostgreSQL; regressione dei test di rilascio di TSK-04 |
| AC09-12 | Permessi: sulle quattro rotte 401 senza token o con token non valido, scaduto o con audience errata; 403 per viewer-demo, anche su commessa inesistente; production-demo ammesso; autorizzazione di metodo attiva e diniego predefinito preservato | Test con decoder JWT reale come in TSK-03; matrice `permissions` del dataset; Postman con i due utenti demo |
| AC09-13 | Commessa invariata: GET della commessa identica prima e dopo pianificazione e completamenti, stato CREATED, nessun nuovo campo; contratto e test di TSK-03 verdi | Scenario pf026-sequence-reassignment-completion, passi 1 e 18; regressione TSK-03 |
| AC09-14 | Validazione ed errori: corpi e parametri non validi 400, Content-Type errato 415, Problem chiuso con codici stabili, precedenza dei controlli come nel contratto, nessun SQL o stack trace | Test contro OpenAPI con i `validationCounterexamples`; casi di precedenza degli scenari |
| AC09-15 | Persistenza e dataset: migrazione su database vuoto e su Produzione già popolata da TSK-03/04 senza perdere dati; piano, storico e completamenti dopo riavvio di servizio e container; JAR con il dataset dalla fonte unica; anagrafica non caricata dalle migrazioni | PostgreSQL reale; confronto dell'hash del dataset nel JAR con la fonte; riavvio dello stack locale |
| AC09-16 | Consegna riproducibile: build, test e JAR su Linux e Windows; `ci` verde; collection ed environment Postman puliti, con prove grafiche e limiti registrati | Linux: prove grafiche Postman di Federico; Windows: prove di Davide durante la review; runner, Maven e prove grafiche distinti nel rapporto |

## Piano dell'incaricato

**Presa in carico del 16 dicembre 2026.** Branch `feat/work-planning` da origin/main `e0e10e6ea598a7b9949fb287d93a5523de72eb28`, verificato con fetch: è il merge della preparazione (PR #32), quindi contiene questa scheda, l'ADR-0007 Accettata e i contratti concordati. Worktree dedicato, separato dal clone principale.

Versioni effettive gestite dal BOM di Spring Boot 4.2.0, lette con `dependency:list`: Spring Framework 7.1.0, Spring Security 7.2.0, Hibernate ORM 7.4.15.Final, Flyway 12.11.0, driver PostgreSQL 42.7.14, Jackson 3.1.8, Testcontainers 2.0.5, JUnit 6.1.3. Nessuna versione viene cambiata.

Piano esecutivo, nell'ordine:

1. **Schema.** Migrazione Flyway `V3` di Produzione con tre tabelle: righe del piano (chiave commessa/sequence, collegata alla lavorazione dello snapshot), storico delle assegnazioni e completamenti (uno per lavorazione). Indici univoci parziali per macchina e per operatore sulle righe ASSIGNED, più uno per commessa che rende esplicito «una sola lavorazione assegnata per commessa». Controlli di coerenza fra stato, versione e risorse. Entità JPA con `ddl-auto=validate`. Prove su PostgreSQL reale prima delle API: vincoli, gare con due connessioni JDBC e barriera, migrazione su database vuoto e su un database portato prima a V2 e popolato come da TSK-03/04.
2. **Anagrafica e disponibilità.** Il POM copia `contracts/work-planning/work-planning-demo-data.json` nel JAR sotto `demo/`, come il dataset della commessa; un adattatore locale legge macchine e operatori. La disponibilità passa da una porta applicativa, implementata dalla disponibilità simulata del dataset.
3. **Regole.** Un oggetto di dominio applica i controlli nell'ordine del contratto (completata, stessa coppia, riserva, sequenza, riferimenti sconosciuti, compatibilità, macchina ferma, risorse impegnate), senza Spring, con test isolati. Il servizio applicativo blocca la riga della commessa (`SELECT … FOR UPDATE`, lo stesso lock già usato dal rilascio della riserva), crea le righe del piano alla prima assegnazione riuscita e traduce la violazione degli indici parziali in MACHINE_BUSY/OPERATOR_BUSY. GET in transazioni di sola lettura.
4. **API e rilascio.** Quattro rotte con ruolo `production` nella catena di sicurezza e `@PreAuthorize` sul controller e sul servizio; Problem chiuso con i codici e i titoli del contratto. Nel rilascio della riserva, dopo l'associazione commessa/tentativo e prima di salvare l'intenzione RELEASE, il 409 RESERVATION_IN_USE quando il piano ha righe ASSIGNED o COMPLETED.
5. **Test automatici (Maven, eseguiti anche in CI).** Test HTTP con decoder JWT reale; le risposte sono validate contro gli schemi dell'OpenAPI della pianificazione con un validatore minimo di JSON Schema scritto nei test, per evitare una nuova dipendenza. Gli scenari del dataset sono interpretati automaticamente; Magazzino è sostituito da un gateway di prova con giacenze simulate, che permette anche i guasti controllati (PENDING, UNKNOWN, RELEASE_PENDING) e conta le chiamate. Le gare del dataset usano una barriera: per commesse diverse dentro la transazione, prima delle scritture; per la stessa commessa prima dell'invio, perché il lock le serializza.
6. **Prove distribuite (runner Python, non in CI).** Un nuovo runner riusa l'impianto di TSK-04 (due JVM reali, PostgreSQL usa e getta, emittente JWT isolato): ripete gli scenari con Magazzino reale validando ogni risposta contro l'OpenAPI, legge le giacenze, prova la gara assegnazione/rilascio, il riavvio di JVM e container e l'identità del dataset nel JAR con la fonte. Si rieseguono anche il runner di TSK-04 e le build di Produzione e Magazzino.
7. **Consegna.** Collection ed environment Postman della pianificazione, guida di sviluppo con i soli comandi provati, rapporto nella PR.

Nessuna nuova dipendenza, né di runtime né di test.

**Avanzamento** (aggiornato a ogni blocco concluso):

| Passo | Stato | Dove |
| --- | --- | --- |
| 1. Schema `V3__work_plans.sql` ed entità | Fatto; `WorkPlanDatabaseTests` verde (upgrade da V2 popolata, vincoli, gare JDBC) e `PlanningRulesTest` verde | `db/migration/V3__work_plans.sql`, `persistence/PlanEntities.java` |
| 2. Dataset nel JAR, anagrafica e porta | Fatto; JAR verificato con `unzip -l` | `pom.xml`, `demo/LocalResourceCatalog.java`, `demo/SimulatedMachineAvailability.java` |
| 3. Regole e servizio | Fatto; dopo la revisione le GET del piano e delle risorse leggono da un'unica istantanea (REPEATABLE READ in sola lettura) | `domain/Planning.java`, `application/WorkPlanning.java`, `persistence/JpaPlanStore.java` (traduce gli indici in MACHINE_BUSY/OPERATOR_BUSY) |
| 4. Rotte, sicurezza, Problem, RESERVATION_IN_USE | Fatto; dopo la revisione gli URL rifiutati dal firewall seguono la precedenza 401, 403, 415, 400 | `api/WorkPlanController.java`, `WorkPlanErrors.java`, `WorkPlanResponses.java`, `SecurityConfiguration.java`, `RejectedRequests.java`, `JpaMaterialStore.release` |
| 5. Test Maven | Fatto: dopo la ri-revisione `./mvnw -B verify` di Produzione 70 test, 0 saltati (`WorkPlanningTests` 21, `WorkPlanDatabaseTests` 4, `PlanningRulesTest` 3, `RejectedRequestsTest` 16, `ProductionApplicationTests` 26) | `src/test/.../WorkPlanningTests.java`, `RejectedRequestsTest.java`, `StatementPause.java`, `ContractSchema.java`, `FakeInventory.java`, `PlanningDatabase.java` |
| 6. Runner distribuito Python | Fatto: `work-planning-distributed.py` tutti PASS (5 scenari con Magazzino reale, gara assegnazione/rilascio, riavvio JVM e PostgreSQL, SHA-256 del dataset nel JAR); regressione `material-reservations-distributed.py` tutti PASS; Magazzino `verify` 4 test | `tools/testing/work-planning-distributed.py` |
| 7. Postman, guida, verifiche complete, PR | Fatto: collection eseguita da terminale su stack usa e getta (51 richieste, 112 asserzioni, 0 errori); frontend e `git diff --check` verdi; `ci` verde; percorso grafico Linux il 18 dicembre; prove Windows di Davide nella revisione del 19 dicembre | `tools/postman/work-planning*.json`, `tools/postman/README.md`, `docs/development.md` |

## Piano delle verifiche e operazioni manuali

**Automatiche.** Regole isolate per compatibilità, sequenza, stati e versioni. Test HTTP con MockMvc e decoder JWT reale contro l'OpenAPI, risposte di errore comprese. PostgreSQL reale con le migrazioni per vincoli, indici parziali, serializzazione sulla commessa e rollback. Le gare del dataset (`concurrencyScenarios`) richiedono due connessioni realmente concorrenti con una barriera: una collection sequenziale non le dimostra. Verificare anche lo stato del database e le giacenze, non soltanto il codice HTTP. Regressioni di TSK-03 e TSK-04 pertinenti. I test saltati per Docker assente non soddisfano i criteri.

**Manuali, Linux — Federico.** Sul proprio PC: stack locale avviato senza cancellare i volumi, token PKCE di `production-demo` e `viewer-demo`, nuova commessa con codice libero e ID salvato in variabile, riserva con chiave nuova. Percorso grafico in Postman: anagrafica → piano → rifiuti AC02-04 → assegnazione, ripetizione e riassegnazione → completamento e ripetizione → lavorazione successiva → rilascio bloccato → secondo ordine e conflitti → permessi. Le commesse del dataset possono già esistere: si usano codici nuovi, senza azzerare il database.

**Manuali, Windows — Davide in revisione.** Build, test e JAR sul proprio PC e ripetizione della collection importata dagli export; esiti riportati nella PR e registrati dall'autore nella scheda.

**Postman.** Collection della pianificazione ed environment con URL e dati demo, variabili vuote per token e ID creati. Ispezionare header, body, script, esempi e cookie prima di versionare. Gli export esistenti restano validi.

## Evidenze e passaggio di consegne

### Preparazione documentale — 15 dicembre 2026

Base verificata con fetch: origin/main `68230b52884fc6cb49b1e21f716205b35167db69`. Worktree e branch dedicati; clone principale e suoi file non tracciati non toccati. Contenuto: questa scheda, ADR-0007, contratto `contracts/work-planning/`, modifica additiva al rilascio nel contratto delle riserve, aggiornamenti di registro, stato, indice e sequenza.

Verifiche eseguite sulla preparazione:

- JSON validi; OpenAPI 3.1 valida per la pianificazione e per le riserve modificate, con openapi-spec-validator 0.9.0 installato temporaneamente fuori dal progetto.
- 36 esempi dell'OpenAPI della pianificazione e 76 di quella delle riserve validati contro i propri schemi JSON Schema 2020-12; 27 esempi del dataset validi; 28 controesempi di schema rifiutati; 5 incoerenze semantiche valide di schema e rilevate dai controlli fra campi.
- Anagrafica: ID unici e conformi, ogni codice con almeno due macchine compatibili, almeno una disponibile, e due operatori qualificati; una macchina ferma; codici e lavorazioni coerenti con le specifiche di TSK-03, quantità 20 e 5, ID della commessa d'esempio uguale al dataset di TSK-03.
- I 5 scenari sequenziali, 58 passi, rieseguiti da un simulatore delle regole e della precedenza con lo stock iniziale di TSK-04; le 5 gare provate in entrambi gli ordini di serializzazione. Una mutazione intenzionale di un esito atteso è stata rilevata.
- Regola degli ID pezzo verificata sugli esempi, compresi `PF-026-P020`, la quantità massima e la lunghezza di 44 caratteri.
- Pattern provati in Python e in ECMAScript, inclusi LF, CR/LF, spazi, tab e minuscole.
- Modifica additiva all'OpenAPI delle riserve, limitata al rilascio di Produzione e al Problem condiviso: codice RESERVATION_IN_USE negli enum del Problem e del 409 del rilascio; condizione del Problem su requestId e stateUrl estesa al nuovo codice; descrizioni dell'API, del rilascio e del 409; annotazione x-proposed-change; esempio del 409 passato da example a examples, con l'esempio RESERVATION_NOT_ACTIVE conservato identico e uno nuovo per RESERVATION_IN_USE. Gli altri percorsi, schemi e il dataset delle riserve sono invariati. «Additiva» indica l'estensione di esiti e schemi, non un diff di sole aggiunte né un comportamento trasparente per il client attuale, che non riconosce il codice (TSK-11).
- Frontend con Node 26.15.0 e npm 12.2.3 attivati nel solo terminale: `npm ci`, 360 test in 13 file superati, compresi quelli che leggono le fixture da `contracts/`; typecheck exit 0; lint senza errori con l'avviso già noto in RequireSession.tsx.
- Collegamenti relativi e ancore dei file toccati risolti; `git diff --check` senza segnalazioni.

Non eseguiti: build e test del backend, perché nessun codice applicativo cambia; prove Postman, Windows e di concorrenza reale, che appartengono all'esecuzione. I controlli documentali non dimostrano il comportamento runtime.

Prossimo punto alla consegna della preparazione: review di Davide sulla PR e registrazione del suo accordo nell'ADR-0007; dopo l'integrazione, presa in carico applicativa da main aggiornato.

### Revisione di Davide e accordo — 15 dicembre 2026

[Review di Davide](https://github.com/Frero0/ProtoForge/pull/32#pullrequestreview-6354939265) **APPROVED** il 15 dicembre 2026 sull'head `336fc7b2627413e640a953058e36477f811f87c2` della [PR #32](https://github.com/Frero0/ProtoForge/pull/32), con base main `68230b52884fc6cb49b1e21f716205b35167db69` ancora corrente e branch senza divergenze. Sullo stesso head il [run CI 49580694033](https://github.com/Frero0/ProtoForge/actions/runs/49580694033) era verde per `ci`, frontend, production e inventory, insieme a GitGuardian. Nessun rilievo bloccante.

Davide ha espresso l'accordo tecnico su decisioni 1–9, 409 RESERVATION_IN_USE, formato degli ID pezzo, quattro rotte, divisione fra 422 e 409 e creazione del piano alla prima assegnazione riuscita. La registrazione è nell'[ADR-0007](../adr/0007-pianificazione-lavorazioni-proposta.md#accordo-del-team-del-15-dicembre-2026).

Rilievi non bloccanti e recepimento, senza cambiare decisioni, regole, percorsi, codici d'errore, scenari o dati del dataset:

| Rilievo | Recepimento |
| --- | --- |
| 1. «Nessun altro cambiamento» dell'OpenAPI delle riserve era troppo assoluto; «additiva» va precisata | Scheda, contratto delle riserve, ADR e descrizione della PR elencano ciò che cambia: codice negli enum, condizione del Problem, descrizioni, annotazione x-proposed-change ed esempio del 409 da example a examples, con RESERVATION_NOT_ACTIVE identico. «Additiva» indica l'estensione di esiti e schemi, non un diff di sole aggiunte né un cambiamento trasparente per il client attuale (TSK-11) |
| 2. L'etichetta del collegamento al forum prometteva l'indice dei forum, mentre l'indirizzo apre il forum Annunci | Nella ricognizione del 15 dicembre l'indirizzo resta e l'etichetta diventa «Forum Annunci del corso» |

Verifiche dichiarate da Davide sul PC Windows: tre JSON validi senza chiavi duplicate; entrambe le OpenAPI 3.1 valide con openapi-spec-validator 0.9.0 fuori dal repository; 36 e 76 esempi validi, 27 esempi del dataset validi, 28 controesempi rifiutati e 5 incoerenze semantiche rilevate; 211 collegamenti e ancore risolti; `git diff --check` pulito. Ha inoltre ricalcolato a mano gli scenari principali, l'anagrafica e gli ID pezzo.

Limiti dichiarati da Davide: nessuna build o test applicativo locale, Postman, avvio di servizi, migrazione, confezionamento del JAR, gara reale su PostgreSQL o riavvio, perché l'implementazione non è nella PR; prove frontend e Linux dell'autore e controlli ECMAScript dei pattern non rieseguiti. L'approvazione non certifica comportamento runtime, integrazione o chiusura del task; un nuovo head richiede la sua verifica prima di estendere l'approvazione.

I commit successivi a `336fc7b` sono soltanto registrazioni documentali: i due recepimenti, l'accordo nell'ADR e l'aggiornamento degli stati in contratti, registro, stato e indice. JSON e OpenAPI restano validi e i controlli della preparazione sono stati ripetuti; SHA e CI del nuovo head sono riportati nella PR.

Prossimo punto: verifica di Davide del nuovo head e integrazione della preparazione, da cui TSK-09 è Pronta; poi presa in carico applicativa da main aggiornato.

### Implementazione — 16 dicembre 2026

Branch `feat/work-planning` da e0e10e6; rapporto completo, con l'esito di ogni criterio, nella PR. Verifiche eseguite su Linux (Java 25, Docker attivo, nessun test saltato):

| Verifica | Esito |
| --- | --- |
| `./mvnw -B verify` Produzione | 51 test verdi: `WorkPlanningTests` 18, `WorkPlanDatabaseTests` 4, `PlanningRulesTest` 3, `ProductionApplicationTests` 26 (regressione TSK-03/04) |
| `./mvnw -B verify` Magazzino | 4 test verdi |
| `work-planning-distributed.py` | Tutti PASS: cinque scenari con Magazzino reale, gara assegnazione/rilascio, riavvio di JVM e PostgreSQL, SHA-256 del dataset nel JAR uguale alla fonte |
| `material-reservations-distributed.py` | Tutti PASS (regressione TSK-04) |
| Collection da terminale (Newman 6.2.3 fuori dal repository) su stack Compose usa e getta con Keycloak reale | 51 richieste, 112 asserzioni, 0 errori, compresa la cartella dopo il riavvio; stack rimosso a fine prova, volumi demo intatti |
| Frontend `npm ci`, test, typecheck, lint | 360 test verdi, typecheck pulito, lint senza errori (un avviso preesistente in `RequireSession.tsx`; frontend non modificato) |

Scelte d'autore da valutare in revisione: test HTTP su porta reale anziché MockMvc, per includere filtri e firewall; Problem 400 `VALIDATION_ERROR` anche per gli URL rifiutati dal firewall di Spring Security (per esempio `%0A` in un UUID) tramite `RequestRejectedHandler`; `sequence` con zeri iniziali, segno o esponente rifiutata con 400; progetto Compose dedicato per la prova grafica, perché una riserva usata dal piano resta impegnata e il percorso consuma 20 AL su 30.

Restano: `ci` sull'head della PR, percorso grafico Linux di Federico, prove Windows di Davide in revisione.

### Prova grafica Linux — 18 dicembre 2026

Eseguita da Federico in Postman sul proprio PC Linux, con i JAR costruiti dall'head `4675762` (Produzione 51 test e Magazzino 4 test verdi prima dell'avvio). Lo stack è il progetto Compose dedicato `protoforge-tsk09`, su volume nuovo, con provisioning e caricamento delle giacenze su database vuoto; i volumi esistenti non sono stati toccati. Token PKCE di `production-demo` e `viewer-demo` copiati solo nei valori locali dell'ambiente importato. Dopo ogni cartella che modifica dati, database di Produzione e giacenze di Magazzino sono stati confrontati con l'atteso.

| Cartella | Esito |
| --- | --- |
| Percorso principale (01–26) | Tutti i test verdi. Piano: CUT COMPLETED versione 3 su MC-SAW-02 / OP-02 con storico SAW-01 → SAW-02, DRILL ASSIGNED versione 1; un solo completamento; riserva ancora RESERVED dopo i due 409 `RESERVATION_IN_USE`; commessa CREATED; riservati AL 20 e AUX 2.5 |
| Conflitti e macchina ferma (30–39) | Tutti i test verdi. MILL della seconda commessa COMPLETED versione 2 su MC-CNC-01 / OP-04; DRILL COMPLETED versione 3 su MC-DRL-01 / OP-03 con storico OP-01 → OP-03; tre completamenti, nessuna lavorazione ASSIGNED; riservati AL 20, ST 5, AUX 3.75 |
| Errori e permessi (40–52) | Tutti i test verdi: 401, 401, quattro 403, 404, quattro 400, 415; nessun dato cambiato |
| Persistenza (60–61), dopo arresto di Produzione, `stop`/`up` di PostgreSQL sullo stesso volume e nuovo avvio | Tutti i test verdi: piano identico a quello salvato in 39, stesso completamento della 20; database invariato dopo il replay |

Anomalie, nessuna attribuibile al servizio:

- Primo tentativo del percorso principale con richieste inviate una alla volta: il token di `production-demo` (300 s) è scaduto dopo la richiesta 10 e dalla 11 in poi tutte le risposte sono state 401; le richieste 01–10 avevano dato gli esiti attesi. La riserva rimasta, senza lavorazioni, è stata rilasciata da terminale tramite Produzione con un token PKCE solo in memoria (200 RELEASED, giacenze tornate a quelle iniziali); poi la cartella è stata rieseguita per intero con token nuovi. Quella commessa e il suo tentativo RELEASED restano nel volume.
- Nella ripetizione la richiesta 22 è stata inviata due volte, entrambe 409 senza scritture.
- Per la cartella Persistenza PostgreSQL è stato prima riavviato con Produzione ancora attiva, per un arresto non riuscito; la sequenza è stata poi ripetuta nell'ordine della guida prima di eseguire 60–61.
- Due riavvii del PC durante la sessione: lo stack è ripartito sullo stesso volume e il provisioning, ripetuto, non ha cambiato nulla.

Pulizia: ambiente TSK-09 eliminato e reimportato dall'export pulito, token OAuth e cookie rimossi in Postman; servizi arrestati e stack fermato con `stop`, conservando container e volume.

### Revisione di Davide e correzioni — 19 dicembre 2026

Davide ha revisionato l'head `3b05e6b` nella [review 6418372383](https://github.com/Frero0/ProtoForge/pull/33#pullrequestreview-6418372383), con esito *changes requested*: le verifiche previste e le prove Windows, compreso il percorso grafico Postman, erano verdi, ma due prove aggiuntive violavano il contratto. Le correzioni, sullo stesso branch, sono state sottoposte alla sua nuova revisione nella PR #33.

| Rilievo | Causa | Correzione |
| --- | --- | --- |
| P1, GET del piano incoerente durante una riassegnazione | Righe, storico e completamenti erano letti con query separate in READ COMMITTED: un comando poteva fare commit fra l'una e l'altra, per esempio ASSIGNED versione 7 con ultima assegnazione `operationVersion` 8 | `959d499`: le GET del piano e delle risorse usano una transazione di sola lettura REPEATABLE READ. PostgreSQL fissa l'istantanea alla prima query, senza lock e senza scritture, e una transazione di sola lettura non ha fallimenti di serializzazione da ripetere. La lista delle risorse aveva lo stesso difetto, macchine e operatori letti con due query, ed è stata corretta insieme |
| P2, il rifiuto del firewall anticipava autenticazione, ruolo e Content-Type | Il gestore degli URL rifiutati (per esempio un UUID seguito da `%0A`) rispondeva sempre 400 prima della catena di sicurezza | `a37d385`: il firewall rigoroso resta invariato e la richiesta rifiutata non raggiunge i controller. `RejectedRequests` applica l'ordine del contratto: 401 senza token o con token non valido, 403 senza ruolo `production`, 415 per PUT e POST con Content-Type diverso da JSON, poi 400 `VALIDATION_ERROR`. Usa lo stesso decoder JWT, la stessa mappatura dei ruoli e le stesse risposte 401/403 della catena, con la stessa intestazione `WWW-Authenticate` dell'URL valido corrispondente |

Regressioni aggiunte in `WorkPlanningTests`, su PostgreSQL reale. Ciascuna è stata eseguita prima della correzione, sul codice di `3b05e6b`, poi dopo:

| Test | Prima della correzione | Dopo |
| --- | --- | --- |
| `planAndResourcesAreReadFromOneSnapshot`: un hook di test (`StatementPause`) fa fare commit a una riassegnazione o a un completamento fra le query di una lettura | Fallito: ASSIGNED versione 1 con ultima assegnazione `operationVersion` 2. Con la sola lettura del piano corretta, le risorse mostravano una macchina impegnata senza l'operatore corrispondente | Verde |
| `concurrentReadsDuringReassignmentsAndCompletionsAreCoherent`: quattro lettori di piano e risorse in parallelo a 200 assegnazioni e 2 completamenti, con l'invariante del contratto verificato su ogni risposta | Fallito: 25 risposte incoerenti su 1520 letture | Verde |
| `rejectedUrlsKeepTheContractPrecedence`: UUID seguito da `%0A` su GET del piano, PUT di assegnazione e POST di completamento | Fallito: 400 dove era atteso 401 | Verde: 401 senza token e con token non validi, 403 con viewer, 415 con `text/plain` e corpo `{` o con `application/xml`, 400 con JWT production e Content-Type JSON; nessuna scrittura |

Verifiche sul nuovo head, su Linux con Java 25 e Docker attivo:

| Verifica | Esito |
| --- | --- |
| `./mvnw -B verify` Produzione | 54 test verdi, 0 saltati |
| `work-planning-distributed.py` | Tutti PASS, Magazzino reale, riavvio di JVM e PostgreSQL compresi |
| `material-reservations-distributed.py` | Tutti PASS |
| Casi del rilievo 2 con Keycloak reale, sullo stack `protoforge-tsk09` e token PKCE solo in memoria | GET del piano con `%0A`: 401 senza token o con token non valido, 403 con `viewer-demo`, 400 con `production-demo`. PUT di assegnazione con `%0A`: 401 e 403 con `text/plain`; con `production-demo` 415 per `text/plain` e corpo `{`, 400 per `application/json` e corpo `{`. Servizio arrestato e stack fermato con `stop`, volumi conservati |
| `git diff --check` | Pulito |

Collection e guida Postman non sono cambiate e nessuna loro richiesta usa un URL rifiutato dal firewall, quindi la collection non è stata rieseguita: il comportamento delle letture è coperto dai test Maven e dal runner. Magazzino e frontend non sono stati modificati né riverificati.

Limiti: la gara concorrente dipende dai tempi di esecuzione. Il fallimento prima della correzione è garantito solo dal test con l'hook. Per un utente production un URL rifiutato riceve 415 o 400 anche se non corrisponde ad alcuna rotta, dove un URL valido sconosciuto riceverebbe 403. `/health` con un URL rifiutato risponde 401 senza token.

### Ri-revisione di Davide e correzione del residuo — 19 dicembre 2026

Nella [review 6422651141](https://github.com/Frero0/ProtoForge/pull/33#pullrequestreview-6422651141), sull'head `f9964c2`, Davide ha accettato la correzione del P1, dopo aver ripetuto 160 riassegnazioni in parallelo a 240 GET senza risposte incoerenti. Ha accettato anche la precedenza del P2 e i due limiti sugli URL rifiutati: 400 o 415 per production su un URL senza rotta, 401 senza token su `/health`. L'esito è rimasto *changes requested* per un residuo del P2.

**Residuo.** Nel ramo 401 `RejectedRequests` delegava a `BearerTokenAuthenticationEntryPoint`. Per calcolare `resource_metadata`, il componente costruisce prima l'URL completo: leggeva quindi URI e query della richiesta rifiutata, contro quanto dichiarato dal gestore. Non sono stati osservati letture del corpo o aggiramenti dei permessi.

**Correzione, `22e20ba`.** L'entry point resta quello della catena, ma `resource_metadata` è calcolato solo da schema, host, porta e context path. È stata preferita a un wrapper della richiesta perché usa un punto di configurazione previsto dalla libreria e interviene sull'unica delega che leggeva l'URL. Il commento della classe elenca ora esattamente ciò che viene letto: metodo, `Authorization`, `Content-Type` e, per il challenge 401, la base del server. Firewall e precedenza non cambiano.

La guardia `RejectedRequestsTest` registra ogni accesso alla richiesta, anche da parte delle deleghe, e ammette solo quelle letture:

| Verifica | Sul codice di `f9964c2` | Dopo la correzione |
| --- | --- | --- |
| Accessi nei rami 401, 403, 415 e 400 (11 casi) | Falliti i 4 casi 401, per `getRequestURI` e `getQueryString`; verdi gli altri 7 | Verdi |
| Challenge 401 uguale a quello predefinito della catena (5 basi del server, con porte predefinite, context path e IPv6) | Verdi | Verdi |

Verifiche dopo la correzione, su Linux con Java 25 e Docker attivo:

| Verifica | Esito |
| --- | --- |
| `./mvnw -B verify` Produzione | 70 test verdi, 0 saltati, compreso `rejectedUrlsKeepTheContractPrecedence` con il confronto del challenge |
| Keycloak reale, UUID seguito da `%0A`, token PKCE solo in memoria | GET senza token o con token non valido 401 e con `viewer-demo` 403, con challenge uguale a quello dell'URL valido; GET con `production-demo` 400; PUT di assegnazione con `production-demo` 415 per `text/plain` e 400 per JSON malformato. Servizio e stack arrestati, volumi conservati |
| `git diff --check` | Pulito |

Runner distribuiti, Postman, Magazzino e frontend non sono stati rieseguiti per questa correzione, che riguarda solo la risposta agli URL rifiutati dal firewall.

### Chiusura documentale — 19 dicembre 2026

Responsabile e autore **Federico**, revisore **Davide**. Il branch `docs/tsk-09-chiusura` parte da origin/main `2004646ab69a379ec1377780c13bcc417b471077`, verificato con fetch, in un worktree separato dal clone principale. La chiusura modifica soltanto documenti e non ripete prove applicative: gli esiti sotto provengono dalle sezioni precedenti e dalle review indicate.

La [PR #33](https://github.com/Frero0/ProtoForge/pull/33) è approvata da Davide sull'head `0d58d26bfc11ce968f4975d75bce614840518012` nella [review 6422930295](https://github.com/Frero0/ProtoForge/pull/33#pullrequestreview-6422930295), senza rilievi e con il residuo del P2 risolto. Il [run ci 50471515115](https://github.com/Frero0/ProtoForge/actions/runs/50471515115) su quell'head è verde.

| Integrazione verificata | Valore |
| --- | --- |
| Merge (squash) su main | `2004646ab69a379ec1377780c13bcc417b471077` |
| Genitore unico | `e0e10e6ea598a7b9949fb287d93a5523de72eb28` |
| Albero | `51dbd5eff140dbfdd123033a33db61408568e56c`, identico a quello dell'head approvato |
| CI su main | [run 50476158377](https://github.com/Frero0/ProtoForge/actions/runs/50476158377) da push, verde: frontend, inventory, production e ci |

Il contenuto integrato coincide con quello revisionato. TSK-09 è **Conclusa nella presente registrazione**; prima dell'integrazione di questa PR documentale la registrazione è proposta e soggetta alla review di Davide. Con l'integrazione diventa corrente, senza PR di stato successive.

#### Prove e loro attribuzione

| Prova | Linux — Federico | Windows — Davide |
| --- | --- | --- |
| Maven Produzione (`verify`, PostgreSQL reale, Magazzino simulato) | 70 test, 0 saltati, sul codice di `22e20ba`, identico nell'head approvato | 70 test, 0 saltati, su `0d58d26` (review 6422930295) |
| Maven Magazzino (`verify`) | 4 test, implementazione del 16 dicembre; servizio non modificato | 4 test su `3b05e6b` (review 6418372383) |
| Runner `work-planning-distributed.py` e regressione `material-reservations-distributed.py`, con due JVM e Magazzino reale | Tutti PASS sul codice di `a37d385` | Tutti PASS su `3b05e6b` e su `f9964c2` (review 6418372383 e 6422651141) |
| Collection da terminale (Newman 6.2.3) | 51 richieste, 112 asserzioni, 0 errori, il 16 dicembre | 49 richieste, 108 asserzioni, 0 errori su `3b05e6b`; cartella Persistenza non eseguita da terminale |
| Prova grafica Postman | Quattro cartelle verdi sui JAR di `4675762` | Quattro cartelle verdi, 51 richieste e 112 asserzioni, su `3b05e6b` |
| URL rifiutati dal firewall con Keycloak reale | Verificati sul codice di `22e20ba` | Verificati su `0d58d26` |
| Letture concorrenti con due JVM, 160 riassegnazioni e 240 GET | Non eseguita in questa forma; gara equivalente nei test Maven | Nessuna risposta incoerente su `f9964c2` |

La CI esegue su Ubuntu i test Maven e i controlli del frontend, non i runner, Postman o Keycloak.

#### Esito dei criteri

Tutti i criteri sono verificati. «Maven» e «runner» indicano le prove della tabella precedente, eseguite da entrambi sul rispettivo sistema; i numeri sono le richieste della prova grafica Postman, superate da Federico su Linux e da Davide su Windows. La colonna finale riporta solo le differenze fra i due.

| ID | Esito | Prove che lo coprono | Postman | Differenze fra Linux e Windows |
| --- | --- | --- | --- | --- |
| AC09-01 | Verificato | Maven: `readsAreSideEffectFreeAndResourcesMatchTheDataset`, `initialPlanFollowsTheSnapshot`, `planAndResourcesAreReadFromOneSnapshot`, `concurrentReadsDuringReassignmentsAndCompletionsAreCoherent`; runner: scenario `pf026-sequence-reassignment-completion` | 01, 03, 14, 46 | Windows: anche 160 riassegnazioni e 240 GET con due JVM |
| AC09-02 | Verificato | Maven e runner: scenario `incompatible-and-stopped-resources`; Maven: `precedenceOfAssignmentChecks` | 09–12 | Nessuna |
| AC09-03 | Verificato | Maven e runner: scenario `incompatible-and-stopped-resources`; Maven: `availabilityComesFromThePort` | 32–33 | Nessuna |
| AC09-04 | Verificato | Maven e runner: scenario `pf026-sequence-reassignment-completion` | 07, 23 | Nessuna |
| AC09-05 | Verificato | Maven e runner: scenario `materials-not-reserved`; Maven: `uncertainOrClosedReservationsBlockAssignmentWithoutCallingInventory` per PENDING, UNKNOWN e RELEASE_PENDING | 04 | Nessuna |
| AC09-06 | Verificato | Maven e runner: scenario `machine-and-operator-conflicts`; Maven: gare `machineAndOperatorRaces` e `concurrentTransactionsCannotHoldTheSameResource` | 34 | Nessuna |
| AC09-07 | Verificato | Come AC09-06, per l'operatore | 36 | Nessuna |
| AC09-08 | Verificato | Maven e runner: scenari `pf026-sequence-reassignment-completion` e `machine-and-operator-conflicts`; Maven: `firstAssignmentRaceCreatesRowsOnce`, `assignmentReassignmentAndCompletionVersions` | 15–18, 35 | Nessuna |
| AC09-09 | Verificato | Maven e runner: scenario `pf026-sequence-reassignment-completion`; Maven: `completionRaceSavesOneCompletion`; runner: replay dopo il riavvio di JVM e PostgreSQL | 20–22, 60–61 | Nessuna |
| AC09-10 | Verificato | Maven e runner: scenario `pf026-sequence-reassignment-completion` | 08 | Nessuna |
| AC09-11 | Verificato | Maven e runner: scenario `release-blocked-by-plan` e gara fra assegnazione e rilascio (`assignReleaseRaceHasOneWinner` in Maven); runner di TSK-04 per il rilascio senza lavorazioni | 19, 24, 25 | Runner: su Linux osservato solo l'esito 200/409, su Windows entrambi gli esiti ammessi |
| AC09-12 | Verificato | Maven: `permissionsOnTheFourRoutesPrecedeValidationAndExistence`, `methodAuthorizationDeniesViewerBeforeLookup`, `rejectedUrlsKeepTheContractPrecedence`, `RejectedRequestsTest` | 40–45 | Nessuna |
| AC09-13 | Verificato | Maven e runner: scenario `pf026-sequence-reassignment-completion`; Maven: regressione `ProductionApplicationTests` | 26 | Nessuna |
| AC09-14 | Verificato | Maven: `validationErrorsAndPrecedence`, `validatorAndSemanticChecksRejectTheDatasetCounterexamples`, `rejectedUrlsKeepTheContractPrecedence`; runner: risposte conformi all'OpenAPI | 13, 46–52 | Nessuna |
| AC09-15 | Verificato | Maven: `emptyDatabaseMigratesWithIndexesAndNoData`, `upgradeFromPopulatedTsk03And04KeepsEveryRow`, `constraintsRejectInconsistentPlans`, `heldOrderLockIsATechnicalErrorWithRollback`, `databaseOutageIsBoundedAndRecovers`; runner: SHA-256 del dataset nel JAR e riavvio | 60–61 | Nessuna |
| AC09-16 | Verificato | Build, test e JAR sui due sistemi, `ci` verde sull'head e su main, collection ed environment puliti | Tutte le cartelle | Newman: su Windows senza la cartella Persistenza, superata nella prova grafica |

#### Seguiti e limiti

Seguiti assegnati ad altri task dalla [sequenza](../project-sequence.md#6--lavorazioni-e-qualità) e dall'[ADR-0007](../adr/0007-pianificazione-lavorazioni-proposta.md):

- **TSK-11:** il frontend non riconosce ancora il 409 RESERVATION_IN_USE del rilascio e lo mostra come risposta inattesa con esito incerto, come descritto nelle [dipendenze](#dipendenze-e-decisioni).
- **TSK-10:** gli ID pezzo sono decisi nell'ADR-0007 ma non implementati; TSK-09 non espone pezzi e non pubblica eventi.
- **TSK-12:** la fermata delle macchine è simulata dal dataset. La fermata reale e il suo effetto sulle lavorazioni già assegnate spettano a quel task.

Limiti residui:

- Le prove grafiche, Newman e i runner non sono stati ripetuti sull'head approvato. Le modifiche successive riguardano le letture coerenti e gli URL rifiutati dal firewall, coperte dalle prove ripetute indicate sopra.
- Nei test Maven Magazzino è simulato; il servizio reale è coperto dai runner e da Postman.
- JWT scaduti o con audience errata sono provati con token firmati nei test, non con Keycloak reale.
- La migrazione V3 non è stata applicata ai volumi demo di TSK-03, TSK-04 e TSK-05, lasciati intatti; l'aggiornamento da V2 popolata è provato su un database temporaneo.
- Una riserva usata dal piano resta impegnata e il consumo dei materiali non è nel perimetro: il percorso Postman si esegue una volta per volume.
- Un URL rifiutato dal firewall e senza rotta dà a production 400 o 415 anziché 403, e su `/health` dà 401 senza token. Davide ha accettato entrambi i comportamenti.
- Il [README del contratto](../../contracts/work-planning/README.md) conserva la dicitura della preparazione «non è un'API già disponibile». Con l'integrazione della PR #33 l'API è disponibile; la dicitura resta da aggiornare, perché questa chiusura non modifica i contratti.

Questa chiusura non assegna né avvia il task successivo.
