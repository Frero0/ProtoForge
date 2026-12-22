---
stato_documento: conclusa
aggiornato: 2026-12-22
---
# TSK-10 — Servizio Qualità ed eventi di completamento ed esito

## Risultato e riferimenti

Nella fase 6 «Lavorazioni e Qualità» della [sequenza](../project-sequence.md#6--lavorazioni-e-qualità), TSK-10 segue il piano delle lavorazioni di TSK-09 e precede le schermate di TSK-11. Introduce il servizio Qualità e gli eventi con cui Produzione e Qualità si informano a vicenda.

Al termine si potrà seguire una commessa fino in fondo tramite API. Quando l'ultima lavorazione è completata, Qualità apre il lotto; il personale verifica i pezzi; Produzione vede gli esiti, decide la rilavorazione di un pezzo respinto e mostra la commessa come chiudibile quando tutti i pezzi sono accettati. Un messaggio ripetuto non cambia nulla e un broker fermo non fa perdere informazioni.

Termini usati qui:

- **Evento:** messaggio che racconta un fatto già salvato. **Broker:** RabbitMQ, che lo conserva in una coda finché il destinatario non lo elabora.
- **Outbox:** tabella in cui il servizio scrive l'evento insieme al fatto, per pubblicarlo dopo. **Inbox:** tabella degli eventi già elaborati, che riconosce i duplicati.
- **DLQ:** coda dei messaggi che non è stato possibile elaborare.
- **Proiezione:** copia locale di dati altrui, aggiornata dagli eventi.

Riferimenti: [US02, AC02-05…09](../requirements/US02.md), [architettura](../architecture.md); ADR accettati [0002](../adr/0002-struttura-backend-proposta.md), [0003](../adr/0003-versioni-bootstrap-proposta.md), [0004](../adr/0004-persistenza-prima-commessa-proposta.md) e [0007](../adr/0007-pianificazione-lavorazioni-proposta.md); [ADR-0008 Accettata](../adr/0008-qualita-eventi-proposta.md) per le decisioni di questo task. Contratti: [eventi](../../contracts/events/README.md), [Qualità](../../contracts/quality/README.md), [esiti e rilavorazione](../../contracts/rework/README.md).

Responsabile e autore **Federico**, revisore **Davide**; assegnazione e stato autorevoli nel [registro](BOARD.md). Applicativo approvato e integrato con PR #36 in 6f96e8f. TSK-10 è **Conclusa nella presente registrazione**, con evidenze Linux e Windows attribuite nella [chiusura documentale](#chiusura-documentale--22-dicembre-2026). Prima dell'integrazione di questa PR documentale la registrazione è proposta; con l'integrazione diventa corrente, senza PR di stato successive.

## Ambito

L'esecuzione applicativa, dopo l'integrazione della preparazione, comprende:

- **Servizio Qualità** in `backend/services/quality/`, con la struttura degli altri servizi: lotto, pezzi, verifiche, inbox e outbox, quattro rotte compreso l'elenco dei lotti aperti, job di CI.
- **Produzione:** evento a ogni completamento, outbox e relay, inbox, proiezione degli esiti, decisione e completamento della rilavorazione, tre rotte, nuova migrazione.
- **Infrastruttura locale:** RabbitMQ con interfaccia di gestione in Compose, file di definizioni ricavato da `x-topology`, database e utente PostgreSQL di Qualità anche su un volume già popolato.
- **Accesso:** script di provisioning per ruolo `quality`, utente `quality-demo` e audience `protoforge-quality` sui client Postman e frontend.
- **Verifiche:** test automatici, file pact, test rapido su H2, collection Postman e [guida di sviluppo](../development.md) con i comandi provati.

## Esclusioni

La preparazione modifica soltanto documenti e contratti: nessun codice applicativo, migrazione, modifica a infrastruttura, realm o frontend.

L'esecuzione esclude:

- schermate e 409 RESERVATION_IN_USE nel browser (TSK-11);
- comando di chiusura della commessa, consumo dei materiali e chiusura della riserva;
- Manutenzione e i suoi eventi (TSK-12);
- tecnologie pianificate in altre fasi: resilienza (TSK-21), Kafka e Redis (TSK-22), saga e 2PC (TSK-23).

I contratti della commessa, della riserva e della pianificazione restano invariati; WorkOrder resta CREATED. Magazzino non cambia.

## Dipendenze e decisioni

TSK-03, TSK-04 e TSK-09 sono Concluse: commessa, riserva e completamento con identificativo, versione e istante sono disponibili.

Le decisioni, accettate da Federico e Davide il 19 dicembre 2026, sono nell'[ADR-0008](../adr/0008-qualita-eventi-proposta.md#accordo-del-team-del-19-dicembre-2026) con motivazioni e alternative.

| Tema | Decisione |
| --- | --- |
| Completamento | Evento a ogni completamento; con `lastOperation` Qualità apre il lotto; replay senza evento |
| Pezzi | Creati in Qualità alla prima verifica, ID di ADR-0007 §8 applicati da ciascun servizio |
| Topologia | Exchange topic, una coda per consumatore, DLQ, permessi minimi; file di definizioni importato all'avvio |
| Pubblicazione | Outbox in entrambi i servizi, relay con SKIP LOCKED, conferme e *mandatory*; consegna almeno una volta |
| Ricezione | Inbox nella transazione degli effetti, vincoli univoci, ACK dopo il commit, 3 tentativi, poi DLQ |
| Lotti aperti | Elenco dei lotti con pezzi da verificare o da riverificare, dal più vecchio, senza filtri né paginazione |
| Verifica | PUT con numero atteso; identica 200, diversa 409 |
| Rilavorazione | Decisione e completamento in Produzione; stesso ID e nuovo numero di verifica; commessa chiudibile, non chiusa |
| Accesso | Ruolo `quality`, utente `quality-demo`, audience `protoforge-quality` |
| Test | Pact a messaggi; H2 solo in Qualità; PostgreSQL autorevole |

**Punti sottoposti alla review e accettati da Davide:**

1. La precisazione di ADR-0007 §8: il pezzo nasce alla prima verifica, che è il primo fatto che lo riguarda. In ADR-0007 è stata aggiunta soltanto una riga di rinvio.
2. Le [scelte d'autore](../adr/0008-qualita-eventi-proposta.md#scelte-dautore), in particolare code quorum, errori definitivi in DLQ senza ritentativi e percorsi delle API.
3. L'elenco dei lotti aperti, GET `/api/quality/lots`: quali lotti compaiono e l'assenza di paginazione. Con questa rotta TSK-11 non modifica contratti.
4. Le commesse completate prima di TSK-10 non hanno eventi e non aprono un lotto.

## Branch

| Uso | Branch e base | Destinazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-10-preparazione`, da origin/main `3bf738ccb76f6f9feae441549417daa491c46162`, verificato con fetch il 19 dicembre 2026 | PR verso main, review di Davide; Pronta decorre dall'integrazione |
| Esecuzione applicativa | `feat/tsk-10-qualita-eventi`, da origin/main `9dfc0cf9237641fc93c6f6f945f1410262b5352a`, dopo l'integrazione della preparazione; head approvato `9b068a2e9d131dac70ca4b6f47c44c3e8de53031` | PR verso main con `ci` verde e branch aggiornato |
| Chiusura documentale | `docs/tsk-10-chiusura`, da origin/main `6f96e8f31153791b2c2880bed2c019a0af96cbbb`, dopo il merge applicativo verificato | PR verso main; Conclusa decorre dall'integrazione della chiusura |

Worktree separato dal clone principale. Il revisore segue la [procedura](README.md#ruolo-del-revisore) e non modifica il branch dell'autore.

## Criteri di accettazione

Esiti e prove di ogni criterio, distinti fra Linux e Windows, sono nella [chiusura documentale](#chiusura-documentale--22-dicembre-2026). Gli scenari sono nei dataset degli [eventi](../../contracts/events/events-demo-data.json) (E), di [Qualità](../../contracts/quality/quality-inspections-demo-data.json) (Q) e della [rilavorazione](../../contracts/rework/rework-demo-data.json) (R). «PostgreSQL reale» e «RabbitMQ reale» indicano Testcontainers con migrazioni e definizioni effettive.

| ID | Risultato osservabile | Verifica prevista |
| --- | --- | --- |
| AC10-01 | AC02-05: completamento e verifica aggiornano entrambi i servizi tramite eventi conformi agli schemi, senza accessi ai database altrui | E pf026-rejection-rework-closable con i due servizi e RabbitMQ reale; Postman |
| AC10-02 | Fatto ed evento insieme o nessuno dei due; il replay del completamento non aggiunge eventi | E duplicate-without-effects, gara completion-rollback; righe outbox contate nel database |
| AC10-03 | Il lotto si apre solo con `lastOperation` vero, con codice e quantità; gli altri completamenti sono registrati | E pf026-rejection-rework-closable, passi 1–8 |
| AC10-04 | Finestra dell'outbox: con broker fermo il completamento riesce e l'evento parte alla ripresa; un arresto fra commit e pubblicazione non perde l'evento; un messaggio restituito non risulta pubblicato | E broker-down-at-completion; arresto del servizio dopo il commit; chiave senza coda |
| AC10-05 | Verifica prima dell'apertura: 409 LOT_NOT_OPEN; pezzi solo nell'intervallo della commessa, secondo gli esempi condivisi, in entrambi i servizi | Q inspection-before-lot e piece-identity; `pieceIdentityExamples` e `pieceIdentityCounterexamples` |
| AC10-06 | AC02-06: pezzo respinto con codice difetto e commessa non chiudibile; verifica ripetuta 200 senza effetto, diversa 409, numero inatteso 409 | Q inspection-idempotency-and-conflicts; E pf026-rejection-rework-closable |
| AC10-07 | AC02-07: PF-026-P020 rilavorato conserva l'ID e riceve la verifica 2; i pezzi restano 20 | E pf026-rejection-rework-closable; Q reinspection; R rework-decision-and-completion |
| AC10-08 | AC02-08: chiudibile solo con tutti i pezzi distinti accettati; WorkOrder resta CREATED | R closable-counts-pieces; E pf026-rejection-rework-closable |
| AC10-09 | AC02-09: lo stesso evento ripetuto non cambia dati, conteggi o outbox | E duplicate-without-effects, con arresto del relay dopo la conferma |
| AC10-10 | Un evento con versione superata è registrato e ignorato | E superseded-version |
| AC10-11 | Versione sconosciuta, corpo malformato e fatto incoerente vanno in DLQ senza fermare i messaggi successivi | E unprocessable-to-dlq con RabbitMQ reale |
| AC10-12 | ACK dopo il commit; 3 tentativi con attesa crescente, poi DLQ; un messaggio che fa cadere il processo non gira all'infinito; recupero a mano senza doppi effetti | E consumer-database-down; arresto fra commit e ACK; limite di riconsegne |
| AC10-13 | Concorrenza: ogni riga outbox presa da un solo relay; un solo effetto con due consumatori; una sola verifica, decisione o completamento per numero; nessun 500 | Tutti i `concurrencyScenarios` su PostgreSQL reale, con transazioni sovrapposte e senza vincitore prefissato |
| AC10-14 | Permessi ed errori: 401/403 secondo le matrici, anche su risorse inesistenti; Problem chiuso; precedenza dei contratti | Decoder JWT reale; `permissions`, controesempi e R unknown-order-and-piece; Postman con i tre utenti |
| AC10-15 | Topologia importata dal file versionato e uguale a `x-topology`; ogni utente del broker può fare solo ciò che gli serve | Confronto con l'API di gestione; tentativi negati: creare una coda, pubblicare un evento altrui, leggere la coda dell'altro |
| AC10-16 | Pact: i consumatori generano i file per i tre eventi, i produttori li verificano; una modifica incompatibile fa fallire il test | File in `contracts/events/pacts/` uguali a quelli rigenerati in CI; prova con un campo rimosso |
| AC10-17 | H2 in Qualità: test rapido di persistenza e deduplicazione, senza Docker | Stesso caso ripetuto su PostgreSQL; differenze fra i due annotate qui |
| AC10-18 | Nulla di ciò che esiste si rompe: contratti e test di TSK-03, TSK-04 e TSK-09 verdi; migrazioni e provisioning ripetibili su dati esistenti | Regressioni; migrazione di Produzione popolata; provisioning eseguito due volte |
| AC10-19 | Consegna riproducibile: build, test e JAR su Linux e Windows, `ci` verde, collection ed environment Postman puliti, prove grafiche registrate | Prova grafica Linux di Federico e prova Windows di Davide, descritte sotto |
| AC10-20 | Elenco dei lotti aperti: solo lotti con pezzi da verificare o da riverificare, dal più vecchio, con conteggi che comprendono i pezzi mai verificati; nessuna scrittura; 200 con elenco vuoto; 403 per `production-demo` e `viewer-demo` | Q open-lots-list e inspection-before-lot; `permissions`; database invariato dopo la lettura; Postman |

## Piano dell'incaricato

**Presa in carico del 19 dicembre 2026.** Branch `feat/tsk-10-qualita-eventi` da origin/main `9dfc0cf9237641fc93c6f6f945f1410262b5352a`, verificato con fetch: è il merge della preparazione (PR #35), quindi contiene questa scheda, l'ADR-0008 Accettata e i contratti concordati. Worktree dedicato, separato dal clone principale.

Piano esecutivo per tappe. A ogni tappa seguono commit, push e aggiornamento di questa tabella, così il lavoro si può riprendere da qualunque punto.

| Tappa | Contenuto | Stato |
| --- | --- | --- |
| 1. Prove iniziali | Immagine RabbitMQ con definizioni ricavate da `x-topology` e controllate con l'API di gestione; Pact a messaggi minimo, consumatore e produttore, con Java 25, Boot 4.2.0 e JUnit 6 | Fatto, entrambe riuscite: [esiti](#prove-iniziali--19-dicembre-2026) |
| 2. Infrastruttura e accesso | RabbitMQ in Compose, database e utente di Qualità anche su volume popolato, provisioning di ruolo, utente e audience | Fatto: [esiti](#infrastruttura-e-accesso--19-dicembre-2026) |
| 3. Outbox di Produzione | Migrazione, evento nella transazione del completamento, relay con SKIP LOCKED, conferme e ritorni, finestra di guasto | Fatto: `EventPublicationTests`, 9 prove su PostgreSQL e RabbitMQ reali. L'arresto del processo si prova con il runner distribuito, tappa 6 |
| 4. Servizio Qualità | Consumatore con inbox, lotto, pezzi, verifiche, outbox, quattro rotte, sicurezza | Fatto: `backend/services/quality`, 35 prove su PostgreSQL, RabbitMQ e H2; [scelte](#servizio-qualità--19-dicembre-2026) |
| 5. Esiti e rilavorazione in Produzione | Consumatore con inbox, proiezione, decisione, completamento con evento, tre rotte | Fatto: `ReworkTests`, `OutcomeConsumptionTests` e migrazione V4 su dati popolati; [scelte](#esiti-e-rilavorazione-in-produzione--19-dicembre-2026) |
| 6. Contratti, gare e consegna | Pact dei tre eventi, H2, gare su PostgreSQL reale, CI, regressioni, Postman, guida | Fatto: [criteri ed esiti](#criteri-ed-esiti-automatici--19-dicembre-2026), [prova grafica Linux](#prova-grafica-linux--20-dicembre-2026) e [prova Windows di Davide](#revisione-di-davide-e-prova-windows--20-dicembre-2026) |
| 7. Correzioni della revisione | Test H2 senza Docker, attesa limitata dopo il riavvio del broker in `EventPublicationTests` e dopo il ripristino del database nel runner; scadenza forzata e misura dell'attesa crescente nei test con il solo orologio della JVM | Fatto: [correzioni](#correzioni-della-revisione--21-dicembre-2026), approvate da Davide il 22 dicembre su `9b068a2` |

Ordine suggerito dalla preparazione:

1. **Provare subito ciò che è incerto:** pull e avvio dell'immagine RabbitMQ con le definizioni; Pact JVM con Java 25, Boot 4.2.0 e JUnit 6. Se una prova fallisce, riportarla al team prima di proseguire.
2. Infrastruttura locale e provisioning, senza cancellare volumi.
3. Outbox e relay in Produzione, con le prove sulla finestra di guasto.
4. Servizio Qualità: consumatore, lotto, verifiche, outbox.
5. Proiezione e rilavorazione in Produzione.
6. Pact, H2, gare, CI, Postman, guida e prove sui due sistemi.

Nuove dipendenze previste e motivate nell'[ADR-0008](../adr/0008-qualita-eventi-proposta.md#8-test): starter RabbitMQ (`spring-boot-starter-rabbitmq`), Pact JVM, H2 e Testcontainers RabbitMQ; le ultime tre solo nei test.

## Operazioni manuali previste

**Linux, Federico.** Con lo stack avviato e una commessa nuova:

1. In Postman: lavorazioni completate, elenco dei lotti aperti, lotto, verifiche, pezzo respinto, rilavorazione, nuova verifica, commessa chiudibile; poi errori e permessi con `quality-demo`, `production-demo` e `viewer-demo`.
2. Nell'interfaccia di gestione di RabbitMQ: exchange, code, binding e DLQ corrispondono al contratto.
3. Pubblicare a mano un **duplicato** di un evento già elaborato: nessun effetto su lotto, pezzi e conteggi.
4. Pubblicare a mano un **messaggio malformato**: compare nella DLQ e la coda principale continua a lavorare.
5. Fermare RabbitMQ, completare una lavorazione, riavviarlo: l'evento arriva.

**Windows, Davide in revisione.** Build, test e JAR, avvio dello stack, collection importata dagli export e controllo della topologia; esiti nella PR, registrati qui dall'autore.

Una collection eseguita in sequenza non dimostra la concorrenza né la finestra dell'outbox: servono i test automatici. Un test saltato perché manca Docker non soddisfa un criterio.

## Evidenze e passaggio di consegne

### Preparazione documentale — 19 dicembre 2026

Base verificata con fetch: origin/main `3bf738ccb76f6f9feae441549417daa491c46162`; nessuna PR aperta. Clone principale e suoi file non tracciati non toccati.

- [x] Scheda, revisione di partenza e piano.
- [x] ADR-0008 Proposta e indice degli ADR.
- [x] Contratto degli eventi: README e AsyncAPI.
- [x] Contratti REST di Qualità e della rilavorazione: README e OpenAPI.
- [x] Dataset, scenari e verifiche di coerenza.
- [x] Registro, stato, indice, sequenza, roadmap, riga dell'evento di rilavorazione nell'architettura e dicitura superata nel contratto di work-planning.

Verifiche eseguite, con validatori installati fuori dal progetto:

| Controllo | Esito |
| --- | --- |
| AsyncAPI 3.0.0 con `@asyncapi/parser` 3.6.6 | Valida. Un solo avviso: esiste la 3.1.0; la 3.0 è la versione scelta |
| Due OpenAPI 3.1 con openapi-spec-validator 0.9.0 | Valide |
| Esempi contro gli schemi | Validi: 6 nell'AsyncAPI, 60 nelle OpenAPI, 44 nei dataset |
| Controesempi | 56 rifiutati dagli schemi; 25 incoerenze semantiche valide di schema e rilevate dai controlli fra campi |
| Topologia | `x-topology` conforme al proprio schema; ogni chiave raggiunge una sola coda, ogni coda la propria DLQ; permessi sufficienti alle operazioni di ciascun servizio e non oltre |
| Scenari | 14 scenari, 180 passi, rieseguiti da un simulatore delle regole dei README; 398 valori attesi alterati uno alla volta, tutti rilevati |
| Gare REST | 4, provate nei due ordini di serializzazione |
| Pattern | 7, stesso risultato in Python ed ECMAScript su 103 stringhe, con fine riga e maiuscole |
| Coerenza con TSK-03 e TSK-04 | Codici, quantità 20 e 5, ID d'esempio della commessa |
| Coerenza con TSK-09 | Campi del completamento, `sequence`, codici e versioni finali di CUT e DRILL, macchine e operatori compatibili; tutti i `pieceIdentityExamples`, più 5 ID fuori regola |

**Aggiunta dell'elenco dei lotti aperti.** Dopo la prima pubblicazione della PR, sull'head `d71908f`, Federico ha deciso di includere GET `/api/quality/lots` nel contratto. Nell'OpenAPI di Qualità si aggiungono la rotta e gli schemi OpenLots e OpenLot; un confronto strutturale conferma che rotte e schemi precedenti sono identici. Nel dataset entrano lo scenario open-lots-list, due letture in inspection-before-lot, gli esempi e 9 controesempi. I controlli sono stati tutti ripetuti: la tabella riporta gli esiti aggiornati.

**Che cosa non dimostra.** Il simulatore applica le regole scritte, non il codice dei servizi. Non sono stati provati RabbitMQ, immagine, importazione delle definizioni, permessi effettivi, outbox, concorrenza su PostgreSQL, migrazioni, provisioning e Postman. Le versioni sono lette dalle fonti ufficiali: la compatibilità di Pact JVM con Java 25, Boot 4.2 e JUnit 6 **non è dichiarata dalle fonti consultate** e resta da provare. Build e test non eseguiti in locale, perché nessun codice cambia; la CI li esegue sulla PR.

Prossimo punto alla consegna della preparazione: review di Davide sulla PR e registrazione del suo accordo nell'ADR-0008; dopo l'integrazione, presa in carico applicativa da main aggiornato.

### Revisione di Davide e accordo — 19 dicembre 2026

[Review di Davide](https://github.com/Frero0/ProtoForge/pull/35#pullrequestreview-6423394727) **APPROVED** il 19 dicembre 2026 sull'head `0ab39e6595b6ea94128d43bfa803a87453ac58f6` della [PR #35](https://github.com/Frero0/ProtoForge/pull/35), con base main `3bf738ccb76f6f9feae441549417daa491c46162`. Sullo stesso head il [run CI 50483710198](https://github.com/Frero0/ProtoForge/actions/runs/50483710198) era verde per `ci`, frontend, production e inventory. Nessun rilievo bloccante.

Davide ha accettato le decisioni 1–8 e i sei punti della descrizione della PR, compresa in modo esplicito la precisazione di ADR-0007 §8 sul pezzo creato alla prima verifica. La registrazione è nell'[ADR-0008](../adr/0008-qualita-eventi-proposta.md#accordo-del-team-del-19-dicembre-2026).

| Rilievo non bloccante | Recepimento |
| --- | --- |
| Nel README degli eventi, la riga 1 della tabella «Chi riceve: ordine dei controlli» metteva i campi non conformi prima del controllo di `eventVersion` | La riga precisa che i campi si controllano solo con una versione supportata; la frase sotto la tabella dice che un evento di versione 2 è UNSUPPORTED_VERSION anche se non rispetta il formato della versione 1. Esiti, scenari e dataset invariati |

**Verifiche indipendenti dichiarate da Davide**, distinte da quelle dell'autore riportate sopra:

- worktree separato, nessuna modifica al repository; diff di 20 file documentali e contrattuali; `git diff --check` pulito;
- AsyncAPI valida con parser 3.6.6 e due OpenAPI valide con openapi-spec-validator 0.9.0; 41 schemi controllati e `x-topology` conforme;
- 64 esempi dei documenti e 44 dei dataset validi; 56 controesempi rifiutati, più 6 casi negativi costruiti da lui;
- 5 `pieceIdentityExamples` coincidenti con la regola e 5 ID fuori regola rifiutati; aggregato, versione, correlazione e istanti controllati sui 7 eventi d'esempio;
- 51 passi ricontrollati con un modello proprio delle regole: percorso PF-026, lotti aperti e commessa chiudibile; controllati anche gli esiti descritti per duplicati, versione superata, DLQ e broker fermo.

Limiti dichiarati da Davide: nessuna build locale, RabbitMQ, outbox, concorrenza su PostgreSQL, provisioning, Pact o Postman. L'approvazione non certifica il comportamento runtime.

**Controlli dell'autore dopo la registrazione.** OpenAPI, AsyncAPI e dataset identici a `0ab39e6`. Ripetuti con gli stessi esiti esempi, controesempi e scenari. Sulla riga corretta sono stati provati tre casi: versione 2 con campi non conformi, UNSUPPORTED_VERSION; versione 1 con campi non conformi e versione non intera, MALFORMED. Collegamenti e ancore risolti, `git diff --check` pulito. Head finale e relativa CI sono riportati nella PR.

I commit successivi a `0ab39e6` sono registrazioni documentali e la correzione di testo: l'approvazione finale richiede la verifica di Davide del nuovo head. Dall'integrazione della preparazione TSK-10 è Pronta e la presa in carico applicativa parte da main aggiornato.

### Prove iniziali — 19 dicembre 2026

Svolte su Linux, con Temurin 25.0.4.1 e Docker attivo, prima di scrivere codice applicativo. I progetti di prova sono rimasti fuori dalla repository.

| Prova | Esito |
| --- | --- |
| Immagine | `rabbitmq:4.4.2-management` scaricata e avviata; digest `sha256:55a4d0c7057da93a9888eaba861745a673c863b6fd161e2bb01f0de4802c1df5` |
| Definizioni | `infra/rabbitmq/definitions.json` generato da `x-topology` con `tools/development/rabbitmq-definitions.py` e importato all'avvio; `--live` lo confronta con il broker attraverso l'API di gestione: uguali vhost, 3 utenti con permessi, 2 exchange, 4 code e 5 binding. Con una coda in più il confronto fallisce |
| Permessi | Con `production-service` il broker rifiuta la creazione di una coda, la pubblicazione di `quality.inspection-recorded`, la lettura della coda di Qualità e della DLQ; gli utenti dei servizi non entrano nell'API di gestione |
| Conferme e ritorni | Chiave senza coda: il messaggio torna indietro **e** arriva una conferma positiva, come previsto dall'ADR-0008 |
| Pact a messaggi | `consumer:junit5` e `provider:junit5` 4.7.7 funzionano con Java 25, Boot 4.2.0 e Jupiter 6.1.3: il consumatore genera il file V4, il produttore lo verifica; togliendo `quantity` dal messaggio la verifica fallisce. Il modulo `spring7` non serve |

Due accorgimenti emersi dalle prove:

- un comando `rabbitmq-diagnostics` eseguito come root mentre il broker parte crea il cookie Erlang con il proprietario sbagliato e il broker non si avvia: l'healthcheck di Compose non deve usarlo come root;
- Pact JVM invia statistiche anonime d'uso se non si imposta `pact_do_not_track`: nei test va impostato.

**Nome dello starter.** L'ADR-0008 §8 indica Spring AMQP 4.2.0 «gestito da Boot con `spring-boot-starter-amqp`». In Boot 4.2.0 quell'artefatto è lo starter generico per AMQP 1.0 (client Qpid ProtonJ2) e non contiene `spring-rabbit`. Conferme, flag *mandatory* e `basic.reject`, decisi nell'ADR, appartengono al protocollo AMQP 0-9-1, che Boot fornisce con `spring-boot-starter-rabbitmq`: Spring AMQP 4.2.0 e client `com.rabbitmq:amqp-client` 5.37.1, entrambi gestiti dal BOM. Le prove sopra su conferme e permessi usano quest'ultimo. Libreria, versione e decisioni non cambiano; cambia il nome dell'artefatto scritto nell'ADR. Federico ha confermato il 19 dicembre l'uso di `spring-boot-starter-rabbitmq`; il testo dell'ADR non è stato modificato e il punto è sottoposto a Davide nella review.

### Infrastruttura e accesso — 19 dicembre 2026

Provati su Linux con un progetto Compose usa e getta, su porte diverse da quelle abituali; nessun volume esistente toccato. Lo stack `protoforge-tsk09` era già fermo.

| Prova | Esito |
| --- | --- |
| Volume già popolato | Stack avviato con il Compose di main e popolato con Magazzino e una riga di controllo; poi Compose di questo branch e provisioning. Database `quality` di `quality_app` creato, riga di controllo e altri database intatti |
| Provisioning ripetuto | Prima esecuzione: ruolo `quality`, utente `quality-demo` e audience sui client `protoforge-postman` e `protoforge-frontend-local` creati. Seconda: tutto già presente, nessuna modifica |
| Separazione dei database | `quality_app` non si connette a `production` e `production_app` non si connette a `quality`; nessun privilegio amministrativo |
| Volume nuovo | `30-quality.sh` eseguito da initdb e poi ripetuto a mano |
| Broker ricreato | Container RabbitMQ ricreato sullo stesso volume: topologia ancora uguale al contratto, messaggio in coda conservato |

### Servizio Qualità — 19 dicembre 2026

`./mvnw -B verify` in `backend/services/quality`: 35 prove riuscite, nessuna saltata. Le classi: `InspectionApiTests` (HTTP con decoder JWT reale e PostgreSQL), `EventConsumptionTests` (listener reale su RabbitMQ e PostgreSQL), `BrokerTopologyTest`, `EventReaderTest`, `PieceIdentityTest`, e lo stesso caso di deduplicazione su H2 e su PostgreSQL.

Scelte dell'incaricato, dove il contratto non dice altro:

- Una nota con il carattere NUL o con un surrogato isolato riceve 400 VALIDATION_ERROR: PostgreSQL non può salvarla.
- Due consumatori con lo stesso fatto sotto `eventId` diversi: il secondo attende il primo, poi registra ALREADY_APPLIED oppure ripete il tentativo. Una prova ha mostrato che, leggendo prima la chiave naturale e poi gli altri dati, il secondo poteva finire in DLQ come INCONSISTENT_FACT. La chiave naturale ora si legge per ultima e si valuta per prima.
- In caso di arresto del servizio il listener ha 25 secondi per finire il messaggio in corso, attese fra i tentativi comprese; oltre, RabbitMQ lo riconsegna.

### Esiti e rilavorazione in Produzione — 19 dicembre 2026

`./mvnw -B verify` in `backend/services/production`: 101 prove riuscite, nessuna saltata, comprese quelle di TSK-03, TSK-04 e TSK-09. La migrazione V4 aggiunge solo tabelle vuote: su un database con piano e completamenti di TSK-09 ogni riga resta uguale e i completamenti passati non hanno evento, quindi non aprono un lotto.

Scelte dell'incaricato, dove il contratto non dice altro:

- Lo stato del pezzo non è salvato: deriva dall'ultimo esito e dalla sua rilavorazione, così non può contraddirli.
- La riga del pezzo è il lock comune a esiti, decisioni e completamenti. Esiste solo dal primo esito: una decisione contemporanea al suo arrivo riceve 201 oppure 409 OUTCOME_NOT_AVAILABLE, secondo chi finisce prima.
- Una verifica è attesa se è la prima, oppure se segue l'ultima e la rilavorazione è completata in Produzione. Le altre vanno in DLQ come INCONSISTENT_FACT, come indica il contratto.

### Contratti, gare e consegna — 19 dicembre 2026

Svolte su Linux con Temurin 25.0.4.1, Maven 3.10.2 e Docker attivo. Nessuna prova è stata saltata.

| Prova | Esito |
| --- | --- |
| `./mvnw -B clean verify` in Produzione | 106 prove riuscite |
| `./mvnw -B clean verify` in Qualità | 40 prove riuscite |
| `./mvnw -B clean verify` in Magazzino, non modificato | 4 prove riuscite |
| `quality-events-distributed.py` | Tre JVM, PostgreSQL e RabbitMQ reali: i sei scenari E, SIGKILL fra commit e pubblicazione, riavvio di tutto con un messaggio in coda |
| `material-reservations-distributed.py`, `work-planning-distributed.py`, `production-smoke.py` | Riusciti: regressioni di TSK-04, TSK-09 e TSK-03 con processi reali |
| Collection Postman da terminale | Newman 6.2.3, installato temporaneamente fuori dalla repository, su uno stack nuovo avviato con i comandi della guida: 62 richieste e 109 asserzioni senza errori, poi 3 richieste e 6 asserzioni dopo il riavvio di Produzione, Qualità, PostgreSQL e RabbitMQ. Token presi con il login reale di Keycloak. Non sostituisce la prova grafica |
| Passi della guida per l'interfaccia di gestione, ripetuti via API | Duplicato: `DUPLICATE` e lotto invariato; malformato: in DLQ e coda principale ancora al lavoro; broker fermo: completamento 200 e lotto aperto alla ripresa. Non sostituisce il controllo visivo |
| `H2DeduplicationTest` con Docker irraggiungibile | Riuscito, ma la prova non era valida: Testcontainers aveva ripiegato sul socket locale di Docker. Vedi la [revisione](#revisione-di-davide-e-prova-windows--20-dicembre-2026) e la [nuova prova](#correzioni-della-revisione--21-dicembre-2026) |

**Pact.** I due file in `contracts/events/pacts/` coprono i tre eventi: `quality-production.json` per i due completamenti, `production-quality.json` per l'esito, accettato e respinto. Il consumatore legge il messaggio con il proprio lettore reale; il produttore fornisce il corpo salvato nella propria outbox. `PactSensitivityTest` toglie e rinomina, uno alla volta, ogni campo dichiarato, e cambia `eventVersion`: la verifica fallisce sempre; con un campo in più riesce.

**H2 e PostgreSQL.** La migrazione di Qualità è la stessa e il caso di deduplicazione dà lo stesso risultato. Differenze:

- H2 richiede opzioni apposite: modalità PostgreSQL, nomi in minuscolo, valori nulli ordinati per ultimi come in PostgreSQL;
- le impostazioni di sessione sui tempi massimi (`lock_timeout`, `statement_timeout`) non esistono in H2 e nel test sono sostituite;
- l'indice parziale sulle righe da pubblicare, usato in Produzione, non è supportato da H2: Qualità usa un indice intero;
- gare, lock, relay concorrenti e guasti si provano soltanto su PostgreSQL: H2 non li dimostra.

**Runner esistenti.** Quello di TSK-04, riusato da TSK-09, ora indica a Produzione una porta del broker irraggiungibile: così non legge le code di uno stack locale acceso. Quello di TSK-09 verificava che V3 fosse l'ultima migrazione; ora verifica che sia applicata, perché V4 la segue.

### Criteri ed esiti automatici — 19 dicembre 2026

«Distribuito» indica `quality-events-distributed.py`. Le classi sono nei test del servizio indicato: P per Produzione, Q per Qualità.

| Criterio | Che cosa lo prova | Esito |
| --- | --- | --- |
| AC10-01 | Distribuito: scenario pf026-rejection-rework-closable, eventi validati sugli schemi, accessi ai database altrui rifiutati; collection | Riuscito |
| AC10-02 | P `EventPublicationTests`: replay, completamenti concorrenti, rollback con outbox non scrivibile; Distribuito: duplicate-without-effects | Riuscito |
| AC10-03 | Q `EventConsumptionTests`: lotto solo con l'ultima lavorazione, in qualsiasi ordine; Distribuito, passi 1–8 | Riuscito |
| AC10-04 | P `EventPublicationTests`: broker fermo e messaggio restituito; Distribuito: broker-down-at-completion e SIGKILL fra commit e pubblicazione | Riuscito |
| AC10-05 | Q `InspectionApiTests`: inspection-before-lot e piece-identity; `PieceIdentityTest` in P e Q | Riuscito |
| AC10-06 | Q `InspectionApiTests`: inspection-idempotency-and-conflicts; Distribuito; collection 11–18 | Riuscito |
| AC10-07 | Distribuito: PF-026-P020, 20 pezzi; Q `InspectionApiTests`: reinspection; P `ReworkTests`: rework-decision-and-completion | Riuscito |
| AC10-08 | P `ReworkTests`: closable-counts-pieces; Distribuito; collection 31–34 | Riuscito |
| AC10-09 | Distribuito: duplicate-without-effects, con SIGKILL di Produzione dopo la conferma del broker; Q `EventConsumptionTests` | Riuscito |
| AC10-10 | Distribuito: superseded-version; Q `EventConsumptionTests`; P `OutcomeConsumptionTests` | Riuscito |
| AC10-11 | Distribuito: unprocessable-to-dlq; Q `EventConsumptionTests`; P `OutcomeConsumptionTests` | Riuscito |
| AC10-12 | Distribuito: consumer-database-down; Q `EventConsumptionTests`: ACK dopo il commit, riconsegna, limite di riconsegne, recupero a mano; P `OutcomeConsumptionTests` | Riuscito |
| AC10-13 | I sette `concurrencyScenarios` su PostgreSQL reale. relay-race e completion-rollback: P `EventPublicationTests`; same-event-two-consumers: Q `EventConsumptionTests`, P `OutcomeConsumptionTests`; le due gare sulla prima verifica: Q `InspectionApiTests`; rework-decision-race e rework-completion-race: P `ReworkTests` | Riuscito |
| AC10-14 | Q `InspectionApiTests` e P `ReworkTests`, con decoder JWT reale: matrici, validazione e precedenza; collection 40–60 con i tre utenti | Riuscito |
| AC10-15 | Q `BrokerTopologyTest`: confronto con l'API di gestione e tentativi negati; `rabbitmq-definitions.py --live` sullo stack; [controllo visivo](#prova-grafica-linux--20-dicembre-2026) del 20 dicembre | Riuscito |
| AC10-16 | `EventConsumerPactTest`, `EventProducerPactTest` e `PactSensitivityTest` in P e Q | Riuscito |
| AC10-17 | Q `H2DeduplicationTest` e `PostgresDeduplicationTest`, stesso caso; dal 21 dicembre il test H2 da solo in un container senza Docker, con il test PostgreSQL come controllo | Non soddisfatto su `c61aef1`: il test H2 avviava PostgreSQL ([revisione](#revisione-di-davide-e-prova-windows--20-dicembre-2026)). Riuscito dopo la [correzione](#correzioni-della-revisione--21-dicembre-2026); differenze annotate sopra |
| AC10-18 | Prove di TSK-03, TSK-04 e TSK-09 in P, runner esistenti, V4 su dati popolati in P `WorkPlanDatabaseTests`, provisioning ripetuto alla tappa 2 | Riuscito |
| AC10-19 | Build, test, JAR e collection da terminale su Linux; job `quality` aggiunto al check `ci`; [prova grafica Linux](#prova-grafica-linux--20-dicembre-2026) di Federico; [prova Windows](#revisione-di-davide-e-prova-windows--20-dicembre-2026) di Davide | Riuscito su Linux e su Windows; le due fragilità emerse su Windows sono [corrette](#correzioni-della-revisione--21-dicembre-2026) |
| AC10-20 | Q `InspectionApiTests`: open-lots-list, ordinamento, lotto di dimensione massima, permessi; collection 09 e 36 | Riuscito |

### Prova grafica Linux — 20 dicembre 2026

Svolta da Federico sull'applicativo di `2b2b507`, con lo stack Compose `protoforge-tsk10` avviato secondo la guida su volumi nuovi e i tre JAR già costruiti. Tutti i passi sono riusciti e non sono emersi difetti. Le richieste di Postman sono state inviate una per una. Le colonne distinguono ciò che è stato visto nelle interfacce dai controlli fatti da terminale su database, code e log.

| Passo | Visto da Federico nelle interfacce | Controlli da terminale |
| --- | --- | --- |
| 1. Percorso completo in Postman | 79 test riusciti, 0 falliti: lotto aperto e in elenco, pezzo 2 respinto, in rilavorazione, da riverificare e accettato alla verifica 2, commessa prima non chiudibile e poi chiudibile | Commessa `PF-T10-935B7825`: un lotto da 5, 5 pezzi accettati, 6 verifiche e una rilavorazione in Qualità; gli stessi 6 esiti in Produzione, senza la nota interna; `WorkOrder` in stato CREATED. Outbox: 2 righe in Produzione e 6 in Qualità, pubblicate al primo tentativo. Inbox: 2 in Qualità e 6 in Produzione, tutte APPLIED. Code e DLQ vuote |
| 2. Persistenza ed errori e permessi | Test verdi. Persistenza: tre 200. Errori e permessi, con i tre utenti: 401, 403, 404, 400 e 415 sulle 21 richieste previste | Prima della cartella di persistenza riavviati Produzione, Qualità, PostgreSQL e RabbitMQ: dati identici. Dopo le due cartelle database ancora identici, riga per riga |
| 3. Topologia in RabbitMQ | I due exchange con i cinque binding, le quattro code quorum vuote, gli argomenti e il consumatore di `production.quality-events` | `rabbitmq-definitions.py --live`: tutto uguale a `x-topology`, compresi gli argomenti di `quality.production-events`, non aperti nell'interfaccia |
| 4. Duplicato pubblicato a mano | «Message published.», quattro code a 0 | Qualità registra DUPLICATE, tentativo 1. Database identici: lotto, pezzi, conteggi e outbox invariati. L'inbox conserva la sola riga originale APPLIED |
| 5. Messaggio malformato | «Message published.»; un messaggio in `quality.production-events.dlq` con corpo `{"eventType":`, motivo `rejected`, coda di origine `quality.production-events` | Qualità registra MALFORMED, tentativo 1. Un duplicato valido pubblicato subito dopo via API è elaborato: la coda principale continua a lavorare. Database identici |
| 6. Completamento con RabbitMQ fermo | 01 e 02 con 201, 03 con 200, 06 con 200 COMPLETED | A broker fermo la riga outbox è salvata e non pubblicata, dopo 5 tentativi, e il lotto non esiste. RabbitMQ riavviato: evento pubblicato al sesto tentativo, pochi secondi dopo, APPLIED in Qualità e lotto di `PF-T10-B48511E4` aperto |

Annotazioni e limiti:

- **Duplicato e inbox.** Come prevede il [contratto](../../contracts/events/README.md), un duplicato riceve solo l'ACK e non aggiunge righe all'inbox: lo prova la riga DUPLICATE nel log.
- **Primo tentativo del passo 4 non valido.** Nell'interfaccia le code erano a 0, ma né i contatori di RabbitMQ né il log di Qualità riportavano un messaggio. La causa non è stata accertata; è stato ripetuto compilando da capo il modulo *Publish message* e ha dato l'esito in tabella.
- **Console di Postman.** Un solo errore, relativo al caricamento di un componente dell'interfaccia di Postman: non riguarda le API.
- **DLQ.** Il messaggio malformato è rimasto nella DLQ dello stack locale, dove si è conservato anche al riavvio del broker.
- La prova in sequenza non dimostra concorrenza e finestre di guasto, coperte dai test automatici. La prova Windows resta da fare.

### Revisione di Davide e prova Windows — 20 dicembre 2026

[Review](https://github.com/Frero0/ProtoForge/pull/36#pullrequestreview-6432596350) di Davide con richiesta di modifiche su `c61aef19ef48c1692f389895097b428a4c4d6ac2`, base main `9dfc0cf`, svolta in un checkout separato senza scrivere sul branch. Le evidenze Linux restano quelle registrate da Federico e non sono attribuite alla prova Windows.

**Rilievo bloccante, AC10-17.** `H2DeduplicationTest` richiedeva comunque Docker: la pulizia delle tabelle in `DeduplicationCase` passava da `QualityDatabase`, il cui campo statico avvia PostgreSQL in Testcontainers. Eseguito da solo, con il classpath della suite e Docker non accessibile, il test falliva in `DeduplicationCase.isolate` con `ExceptionInInitializerError` (`Could not find a valid Docker environment`): 1 avviato, 1 fallito. La suite completa verde con Docker nascondeva la dipendenza. La riga «`H2DeduplicationTest` con Docker irraggiungibile: riuscito» della [tappa 6](#contratti-gare-e-consegna--19-dicembre-2026) non era quindi valida: Testcontainers aveva ripiegato sul motore locale.

**Osservazioni non bloccanti.**

- `EventPublicationTests`: il primo `verify` di Produzione su Windows ha dato 106 prove con 1 fallimento, nell'asserzione subito dopo il riavvio del broker (attesa 0 righe da pubblicare, trovata 1). La ripetizione completa sullo stesso head è riuscita. Proposta: attendere il recupero con un limite, rispettando i tentativi del relay.
- `quality-events-distributed.py`: il runner originale supera i primi cinque scenari e si ferma in consumer-database-down, passo 7, con 503 `DATABASE_UNAVAILABLE` al posto di 404, subito dopo la riapertura delle connessioni. In una diagnosi separata, con le stesse attese del dataset e solo un'attesa limitata della disponibilità HTTP, completa i 12 passi, la prova SIGKILL e il riavvio completo. Il runner originale non è registrato come interamente verde su Windows.
- ADR-0008 §8: Davide conferma e accetta `spring-boot-starter-rabbitmq` come starter corretto per Boot 4.2.0, dopo aver controllato BOM, POM effettivo e dipendenze (starter, `spring-boot-rabbitmq`, `spring-rabbit` 4.2.0). Il nome nell'ADR si corregge nella chiusura documentale, come concordato; non blocca la PR.

**Prova Windows.** Windows 11, Temurin 25.0.5.1, Maven Wrapper 3.10.2, Docker disponibile.

| Prova | Visto da Davide | Verificato da Davide con controlli da terminale |
| --- | --- | --- |
| Build, test e JAR | — | Ultimi `verify` completi: Produzione 106, Qualità 40, Magazzino 4 prove, nessun fallimento, errore o prova saltata; tre JAR prodotti. Il fallimento precedente di Produzione e il test H2 isolato sono riportati sopra |
| Stack | — | Stack nuovo `protoforge-pr36-windows` avviato secondo la guida, provisioning ripetuto due volte, tre JAR avviati |
| Topologia | Nella gestione di RabbitMQ: quattro code quorum vuote, comprese le due DLQ; `protoforge.events` topic con tre binding; `protoforge.dlx` direct con due binding verso le DLQ | Confronto via API: 1 vhost, 3 utenti, 3 permessi, 2 permessi topic, 2 exchange, 4 code e 5 binding uguali a `x-topology`; stessi elementi controllati anche nell'interfaccia |
| Runner distribuito | — | Riusciti PF-026, duplicati, versione superata, messaggi non elaborabili in DLQ e completamento con broker fermo; consumer-database-down come descritto sopra |
| Collection Postman | Run eseguiti e schermate confermate: percorso principale 79 riusciti, 0 falliti, 0 saltati; errori e permessi con i tre utenti 30, 0, 0; persistenza dopo il riavvio 6, 0, 0 | Import di collection ed environment, token dei tre utenti demo con il normale flusso locale, lettura dei riepiloghi. Il primo tentativo della cartella persistenza ha ricevuto tre 401 per token scaduti; ripetuto con token nuovi, dà il risultato in tabella |
| Database e riavvio | — | Commessa `PF-T10-0EC14DF3`: cinque pezzi accettati, sei verifiche, una rilavorazione, `WorkOrder` ancora CREATED. Outbox 2/2 pubblicate in Produzione e 6/6 in Qualità; inbox 2 in Qualità e 6 in Produzione, tutte APPLIED. Dopo il riavvio dei tre servizi, di PostgreSQL e di RabbitMQ, con i volumi conservati, le righe dei tre database sono identiche, anche dopo il replay finale |
| Revisione del codice | — | Outbox, inbox e confini transazionali, relay, conferme e ritorni, tentativi e ordine delle validazioni, identità del pezzo, rotte, errori e permessi, migrazioni e provisioning, Pact e controprova, export Postman, job CI. Nessun altro rilievo bloccante; export senza token né segreti |

A fine prova servizi e stack fermati senza rimuovere volumi; token dell'environment svuotati. CI dell'head revisionato verde, compresi `quality` e `ci`.

### Correzioni della revisione — 21 dicembre 2026

Svolte da Federico sullo stesso branch, a partire da `c61aef1`, con main ancora a `9dfc0cf`. Criteri, contratti e decisioni non cambiano. Linux con Temurin 25.0.4.1 e Docker attivo, salvo dove indicato.

| Rilievo | Commit | Correzione | Prova |
| --- | --- | --- | --- |
| Bloccante, AC10-17: il test H2 avviava PostgreSQL | `a536e8e` | La pulizia delle tabelle passa a `QualityTables`, che non dipende da Testcontainers. `QualityDatabase` resta solo ai test PostgreSQL. Caso e asserzioni uguali sui due database | Il test H2 da solo in un container senza Docker, con il test PostgreSQL come controllo: vedi sotto |
| `EventPublicationTests`, verifica subito dopo il riavvio del broker | `5c44285` | Dopo il riavvio il test richiama il relay finché la riga è pubblicata, con un limite di 60 secondi. Il relay riprova solo le righe scadute, quindi l'attesa crescente resta quella del servizio. Asserzioni finali invariate | Il test da solo, ripetuto 10 volte con broker e PostgreSQL reali: 10 riuscite. Su Linux la pubblicazione è sempre riuscita al primo tentativo dopo il riavvio |
| Runner, consumer-database-down: 503 subito dopo il ripristino del database | `ce829d5` | Riaperte le connessioni, il runner attende fino a 30 secondi che la lista dei lotti di Qualità risponda 200 prima dei passi successivi. Attese del dataset invariate | `quality-events-distributed.py` completo con processi reali: i sei scenari, SIGKILL fra commit e pubblicazione e riavvio di tutto, riusciti |

**Prova che il test H2 non usa Docker.** La sola variabile `DOCKER_HOST` verso un socket inesistente, con la strategia del client forzata sulle variabili d'ambiente e senza file di configurazione dell'utente, non basta: in quella configurazione `PostgresDeduplicationTest` è riuscito, perché Testcontainers ha trovato comunque `/var/run/docker.sock`. Su questo PC non si può nascondere il socket a un processo senza privilegi; la prova usa quindi un container senza socket di Docker e senza rete, con lo stesso codice e le dipendenze già scaricate. È il comando riportato nella [guida](../development.md#qualità-ed-eventi--tsk-10):

```bash
for test in H2DeduplicationTest PostgresDeduplicationTest; do
  docker run --rm --network none --user "$(id -u):$(id -g)" -e HOME=/tmp -e MAVEN_USER_HOME=/m2 \
    -v "$HOME/.m2:/m2" -v "$PWD:/w" -w /w/backend/services/quality eclipse-temurin:25-jdk \
    ./mvnw -B -o -Dmaven.repo.local=/m2/repository test -Dtest=$test
done
```

| Codice | `H2DeduplicationTest` | `PostgresDeduplicationTest`, controllo |
| --- | --- | --- |
| `c61aef1` | 1 prova, 1 errore: `ExceptionInInitializerError` in `DeduplicationCase.isolate`, `Could not find a valid Docker environment`. È il difetto della revisione | 1 prova, 1 errore, stessa causa |
| `a536e8e` | 1 prova riuscita; nessuna riga di Testcontainers nel log | 1 prova, 1 errore: `Could not find a valid Docker environment`, nessun socket trovato |

Il container usa Temurin 25.0.5.1, la versione della CI.

**Altre prove dopo le correzioni.**

| Prova | Esito |
| --- | --- |
| `./mvnw -B clean verify` in Produzione, Qualità e Magazzino | 106, 40 e 4 prove riuscite, nessuna saltata; tre JAR prodotti |
| `material-reservations-distributed.py`, `work-planning-distributed.py` | Riusciti: regressioni di TSK-04 e TSK-09 con processi reali |
| `production-smoke.py` | Non rieseguito: richiede lo stack avviato e le correzioni non toccano codice applicativo |

**Scadenza forzata nei test — 22 dicembre 2026.** Nella [nuova review](https://github.com/Frero0/ProtoForge/pull/36#pullrequestreview-6441639830) del 21 dicembre Davide ha approvato `cfd5c1f`, dichiarando risolto il rilievo su AC10-17, con un'osservazione non bloccante su `EventPublicationTests`.

- **Osservazione.** Su Windows il primo dei due `verify` di Produzione ha dato 106 prove con 2 fallimenti, il secondo nessuno. I fallimenti erano in `aStoppedBrokerDoesNotPreventTheCompletionAndTheEventLeavesLater` (2 tentativi attesi, 1 trovato, prima del riavvio del broker) e in `aReturnedMessageIsNotPublishedEvenIfConfirmed` (nessuna riga da pubblicare attesa, 1 trovata). In una diagnosi separata di Davide, 137 righe su 500 appena forzate risultavano ancora future per la JVM.
- **Causa.** L'helper `due()` scriveva in `next_attempt_at` il `now()` di PostgreSQL, mentre il relay confronta la scadenza con `Instant.now()` della JVM. Se l'orologio del database è avanti anche di pochi millisecondi, il relay non prende la riga. È una fragilità della preparazione del test, non un difetto della pubblicazione.
- **Correzione, `d082e4e`.** `due()` scrive un istante della JVM di 5 secondi prima. Conteggi, asserzioni, attese del servizio e codice applicativo non cambiano.
- **Altri helper.** Controllate tutte le scritture di istanti nei test di Produzione e Qualità: `due()`, usato in tre prove della classe, è l'unico punto che forza una scadenza. Gli altri `now()` di PostgreSQL riempiono date di creazione o provano vincoli fra istanti dello stesso orologio. La lettura dell'attesa crescente nella stessa classe confrontava ancora i due orologi. Era stata lasciata perché arrotondata al secondo, valutazione che la review successiva ha smentito: è corretta [più sotto](#correzioni-della-revisione--21-dicembre-2026), in «Misura dell'attesa crescente».

| Prova su Linux | Esito |
| --- | --- |
| Helper precedente con 50 ms di anticipo di PostgreSQL simulati, modifica temporanea non registrata | 9 prove, 2 fallimenti: gli stessi due casi e le stesse righe della review. Senza anticipo simulato il difetto qui non si presenta, perché container e JVM usano lo stesso orologio |
| `EventPublicationTests` con la correzione, 12 esecuzioni | 12 riuscite, 9 prove ciascuna |
| `./mvnw -B clean verify` in Produzione e Qualità | 106 e 40 prove riuscite, nessuna saltata; JAR prodotti |

**Misura dell'attesa crescente — 22 dicembre 2026.** Nella [review](https://github.com/Frero0/ProtoForge/pull/36#pullrequestreview-6456634638) del 22 dicembre su `7a7b3c2` Davide ha accettato la correzione di `due()` e ha chiesto una modifica, bloccante, alla verifica dell'attesa crescente in `aStoppedBrokerDoesNotPreventTheCompletionAndTheEventLeavesLater`.

| Prova Windows di Davide su `7a7b3c2` | Esito |
| --- | --- |
| `EventPublicationTests`, 5 esecuzioni separate da 9 prove | 3 riuscite, 2 fallite: nella prima e nella quarta una prova fallita, con 3 secondi letti invece di 1 o 2. Il conteggio di due tentativi era corretto; i due errori legati a `due()` non si sono ripresentati |
| `verify` completo di Produzione e Qualità | 106 e 40 prove riuscite, nessuna saltata; JAR prodotti |

- **Causa.** La query calcolava `next_attempt_at - now()`: la scadenza viene dalla JVM, `now()` da PostgreSQL. L'arrotondamento al secondo non elimina lo scarto fra i due orologi. Il difetto è nella misura del test, non nella pubblicazione.
- **Correzione, `d12f99f`.** Il test prende un istante della JVM subito prima e uno subito dopo il secondo tentativo, legge `next_attempt_at` e verifica che cada fra i due istanti più 2 secondi, estremi inclusi. Il primo istante è troncato ai microsecondi come fa il servizio. Il conteggio di due tentativi, l'attesa di 2 secondi, le asserzioni finali e il codice applicativo non cambiano.
- **Altri confronti.** Ricontrollate scritture e letture di istanti in tutti i test di Produzione e Qualità: nessun'altra asserzione confronta un istante della JVM con uno di PostgreSQL. Le altre confrontano istanti dello stesso orologio, valori fissi o il solo formato.

| Prova su Linux | Esito |
| --- | --- |
| Orologio di PostgreSQL 1 secondo indietro, simulato | Asserzione precedente: 9 prove, 1 fallimento, con 3 secondi letti come su Windows. Asserzione nuova: 9 riuscite |
| Orologio di PostgreSQL 1 secondo avanti, simulato | Asserzione precedente: 9 riuscite, perché legge 1 secondo, ancora accettato. Asserzione nuova: 9 riuscite |
| `EventPublicationTests` con la correzione, 12 esecuzioni | 12 riuscite, 9 prove ciascuna |
| `./mvnw -B clean verify` in Produzione e Qualità | 106 e 40 prove riuscite, nessuna saltata; JAR prodotti |

Lo scarto è stato simulato in copie temporanee, non registrate, sostituendo `now()` nelle sessioni del test con una funzione che aggiunge o toglie un secondo. La conferma su Windows spetta alla nuova revisione.

### Prove ancora da fare

Nessuna: l'elenco è completo e gli esiti sono nella [chiusura documentale](#chiusura-documentale--22-dicembre-2026). Comandi e passi sono nella [guida](../development.md#qualità-ed-eventi--tsk-10) e nel [README Postman](../../tools/postman/README.md#qualità-ed-eventi--tsk-10).

- [x] Linux, Federico: le tre cartelle della collection nell'interfaccia di Postman, [20 dicembre](#prova-grafica-linux--20-dicembre-2026).
- [x] Linux, Federico: interfaccia di gestione di RabbitMQ, con topologia, duplicato, messaggio malformato e broker fermo, [20 dicembre](#prova-grafica-linux--20-dicembre-2026).
- [x] Windows, Davide in revisione: build, test e JAR, stack, collection e topologia, [20 dicembre](#revisione-di-davide-e-prova-windows--20-dicembre-2026).
- [x] Davide: conferma di `spring-boot-starter-rabbitmq` al posto del nome scritto nell'ADR-0008. Testo dell'ADR corretto con la chiusura documentale.
- [x] Davide: nuova revisione mirata delle [correzioni](#correzioni-della-revisione--21-dicembre-2026), approvata il 21 dicembre su `cfd5c1f`.
- [x] Davide: revisione della correzione sulla scadenza forzata nei test, accettata il 22 dicembre su `7a7b3c2` con richiesta di modifiche sulla misura dell'attesa crescente.
- [x] Davide: revisione della correzione sulla misura dell'attesa crescente, [approvata il 22 dicembre](https://github.com/Frero0/ProtoForge/pull/36#pullrequestreview-6458260633) su `9b068a2`, con 10 esecuzioni riuscite su 10 su Windows.

**Segnalazione di GitGuardian.** Il check esterno segnala `broker-admin-local` / `admin-broker-local-only` nei test. È la credenziale dimostrativa pubblica del broker locale, già in `infra/.env.example`: non protegge nulla e non è un segreto. Il check non è fra quelli richiesti per integrare; la segnalazione va chiusa come falso positivo da chi amministra il collegamento.

### Chiusura documentale — 22 dicembre 2026

Responsabile e autore di TSK-10 **Federico**, revisore dell'applicativo **Davide**. Il branch `docs/tsk-10-chiusura` parte da origin/main `6f96e8f31153791b2c2880bed2c019a0af96cbbb`, verificato con fetch, in un worktree separato dal clone principale. La chiusura modifica documenti e testi descrittivi dei contratti, non codice. Gli esiti sotto provengono dalle sezioni precedenti e dalle review indicate; la sola prova nuova è il `verify` dei due servizi dopo le modifiche ai JSON.

La [PR #36](https://github.com/Frero0/ProtoForge/pull/36) è approvata da Davide sull'head `9b068a2e9d131dac70ca4b6f47c44c3e8de53031` nella [review 6458260633](https://github.com/Frero0/ProtoForge/pull/36#pullrequestreview-6458260633), che dichiara risolto l'ultimo rilievo bloccante. Il [run ci 51020999209](https://github.com/Frero0/ProtoForge/actions/runs/51020999209) su quell'head è verde.

| Integrazione verificata | Valore |
| --- | --- |
| Merge (squash) su main | `6f96e8f31153791b2c2880bed2c019a0af96cbbb` |
| Genitore unico | `9dfc0cf9237641fc93c6f6f945f1410262b5352a` |
| Albero | `8e2064c84c2431dc280d51a71b79832001c86185`, identico a quello dell'head approvato |
| CI su main | [run 51040073974](https://github.com/Frero0/ProtoForge/actions/runs/51040073974) da push, verde: frontend, inventory, production, quality e ci |

Il contenuto integrato coincide con quello revisionato. TSK-10 è **Conclusa nella presente registrazione**; prima dell'integrazione di questa PR documentale la registrazione è proposta; con l'integrazione diventa corrente, senza PR di stato successive. La verifica di questa PR documentale è a cura dell'autore, perché Davide in questo momento non può svolgerla; l'applicativo resta approvato da Davide nella review 6458260633.

#### Prove e loro attribuzione

Codice applicativo, migrazioni, infrastruttura, contratti, collection e CI sono identici da `2b2b507` all'head approvato. Dopo quel commit cambiano solo test, runner degli eventi e documenti.

| Prova | Linux — Federico | Windows — Davide |
| --- | --- | --- |
| Maven Produzione (`verify`, PostgreSQL e RabbitMQ reali) | 106 prove su `2b2b507`, `7445115`, `d082e4e`, `d12f99f` e `9b068a2` | 106 prove su `c61aef1`, `cfd5c1f` e `7a7b3c2`; nei primi due casi alla seconda esecuzione |
| Maven Qualità (`verify`) | 40 prove sugli stessi head di Produzione | 40 prove su `c61aef1` e `7a7b3c2` |
| Maven Magazzino (`verify`), servizio non modificato | 4 prove su `2b2b507` e `7445115` | 4 prove su `c61aef1` |
| `H2DeduplicationTest` da solo, senza Docker | Riuscito sul codice di `a536e8e`, in un container senza socket e senza rete | Riuscito su `cfd5c1f`, con il motore Docker spento |
| `EventPublicationTests` ripetuto da solo, 9 prove per esecuzione | Correzioni intermedie: 10 su 10 con `5c44285`, 12 su 12 con `d082e4e`, 12 su 12 con `d12f99f`. Head approvato: 10 su 10 | 3 su 5 su `7a7b3c2`. Head approvato: 10 su 10 |
| Runner `quality-events-distributed.py`, con processi reali | Completo su `2b2b507` e `7445115` | Completo su `cfd5c1f`; cinque scenari su sei su `c61aef1` |
| Regressioni `material-reservations-distributed.py` e `work-planning-distributed.py` | Riuscite su `2b2b507` e `7445115` | Non dichiarate |
| Regressione `production-smoke.py` | Riuscita su `2b2b507` | Non dichiarata |
| Collection da terminale (Newman 6.2.3) | 62 richieste e 109 asserzioni, più 3 e 6 dopo il riavvio, su `2b2b507` | Non dichiarata |
| Prova grafica Postman | Tre cartelle verdi su `2b2b507`; percorso principale 79 test, 0 falliti | Tre cartelle verdi su `c61aef1`: 79, 30 e 6 test, 0 falliti |
| Topologia di RabbitMQ | Interfaccia e confronto via API su `2b2b507` | Interfaccia e confronto via API su `c61aef1` |
| Duplicato, messaggio malformato e broker fermo, a mano | Riusciti su `2b2b507` | Non previsti; stessi casi nel runner |

L'ultima verifica su Linux è quella [indipendente dell'autore](https://github.com/Frero0/ProtoForge/pull/36#issuecomment-7947445370) del 22 dicembre su `9b068a2`: delta, confronti fra orologi, 10 esecuzioni riuscite su 10 di `EventPublicationTests` e i due `verify` completi. Non sostituisce la review di Davide, che sullo stesso head ha ottenuto 10 esecuzioni riuscite su 10 su Windows. La CI esegue su Ubuntu i test Maven, i controlli del frontend e il confronto fra definizioni di RabbitMQ e contratto; non i runner, Postman o Keycloak.

**Esecuzioni fallite o non valide.** Nessuna è contata fra quelle riuscite.

| Dove e su quale head | Che cosa è successo | Seguito |
| --- | --- | --- |
| Linux, `2b2b507` | La prova del test H2 «con Docker irraggiungibile» non era valida: Testcontainers aveva ripiegato sul socket locale | Ripetuta in un container senza Docker |
| Linux, `2b2b507` | Duplicato pubblicato a mano: al primo tentativo nessun messaggio era arrivato al broker; causa non accertata | Ripetuto, riuscito |
| Windows, `c61aef1` | `H2DeduplicationTest` da solo, senza Docker: fallito, perché avviava PostgreSQL | Corretto in `a536e8e` |
| Windows, `c61aef1` | Primo `verify` di Produzione: 1 prova fallita, subito dopo il riavvio del broker | Corretto in `5c44285` |
| Windows, `c61aef1` | Runner degli eventi fermo in consumer-database-down, con 503 invece di 404 | Corretto in `ce829d5` |
| Windows, `c61aef1` | Cartella di persistenza in Postman: tre 401 con token scaduti | Ripetuta con token nuovi, riuscita |
| Windows, `cfd5c1f` | Primo `verify` di Produzione: 2 prove fallite in `EventPublicationTests` | Corretto in `d082e4e` |
| Windows, `cfd5c1f` | Primo avvio del runner interrotto prima degli scenari da `TransactionTimedOutException`, nel caricamento demo di Magazzino | Ripetuto senza modifiche, riuscito; causa non accertata |
| Windows, `7a7b3c2` | `EventPublicationTests`: 2 esecuzioni fallite su 5, attesa crescente misurata con due orologi | Corretto in `d12f99f` |

I fallimenti corretti riguardavano i test e il runner, non il comportamento dei servizi.

#### Esito dei criteri

Tutti i criteri sono verificati. «Maven» e «runner» indicano le prove della tabella precedente, eseguite da entrambi sul rispettivo sistema; le classi e gli scenari di ogni criterio sono in [Criteri ed esiti automatici](#criteri-ed-esiti-automatici--19-dicembre-2026). I numeri sono le richieste della prova grafica Postman, superate da entrambi.

| ID | Esito | Prove che lo coprono | Postman | Differenze fra Linux e Windows |
| --- | --- | --- | --- | --- |
| AC10-01 | Verificato | Runner: pf026-rejection-rework-closable, con eventi conformi agli schemi e accessi ai database altrui rifiutati | 06–08, 17–19, 25–28 | Nessuna |
| AC10-02 | Verificato | Maven Produzione: replay, gara e rollback; runner: duplicate-without-effects | 07 | Nessuna |
| AC10-03 | Verificato | Maven Qualità; runner: pf026-rejection-rework-closable, passi 1–8 | 04, 08 | Nessuna |
| AC10-04 | Verificato | Maven Produzione: broker fermo e messaggio restituito; runner: broker-down-at-completion e SIGKILL fra commit e pubblicazione | — | Linux: anche a mano, con broker fermo |
| AC10-05 | Verificato | Maven Qualità: inspection-before-lot e piece-identity; `PieceIdentityTest` nei due servizi | 05, 16, 55 | Nessuna |
| AC10-06 | Verificato | Maven Qualità: inspection-idempotency-and-conflicts; runner | 11–18 | Nessuna |
| AC10-07 | Verificato | Maven Qualità e Produzione: riverifica, decisione e completamento; runner: PF-026-P020, 20 pezzi | 17, 23–28 | Nessuna |
| AC10-08 | Verificato | Maven Produzione: closable-counts-pieces; runner | 31–34 | Nessuna |
| AC10-09 | Verificato | Maven Qualità; runner: duplicate-without-effects, con SIGKILL dopo la conferma del broker | — | Linux: anche un duplicato pubblicato a mano |
| AC10-10 | Verificato | Maven nei due servizi; runner: superseded-version | — | Nessuna |
| AC10-11 | Verificato | Maven nei due servizi; runner: unprocessable-to-dlq | — | Linux: anche un messaggio malformato pubblicato a mano |
| AC10-12 | Verificato | Maven nei due servizi: ACK dopo il commit, riconsegne e recupero a mano; runner: consumer-database-down | — | Windows: scenario del runner completo solo dopo la correzione, su `cfd5c1f` |
| AC10-13 | Verificato | Maven: i sette `concurrencyScenarios` su PostgreSQL reale | — | Nessuna |
| AC10-14 | Verificato | Maven nei due servizi, con decoder JWT reale: matrici, validazione e precedenza | 40–60 | Nessuna |
| AC10-15 | Verificato | Maven Qualità: `BrokerTopologyTest`, con i tentativi negati; confronto via API e interfaccia di RabbitMQ | — | Nessuna |
| AC10-16 | Verificato | Maven: test Pact nei due servizi e `PactSensitivityTest`; file rigenerati e confrontati anche in CI | — | Nessuna |
| AC10-17 | Verificato dopo la correzione | `H2DeduplicationTest` da solo, senza Docker, e stesso caso su PostgreSQL. Non soddisfatto su `c61aef1` | — | Linux: container senza socket; Windows: motore Docker spento |
| AC10-18 | Verificato | Maven: prove di TSK-03, TSK-04 e TSK-09 e migrazione V4 su dati popolati; provisioning ripetuto | — | Runner di regressione e provisioning su un volume già popolato solo su Linux |
| AC10-19 | Verificato | Build, test e JAR sui due sistemi, `ci` verde sull'head e su main, export puliti, prove grafiche registrate | Tutte le cartelle | Newman solo su Linux |
| AC10-20 | Verificato | Maven Qualità: open-lots-list, ordinamento e permessi | 09, 36, 42, 43 | Nessuna |

#### Correzioni documentali della chiusura

- **ADR-0008 §8:** lo starter è `spring-boot-starter-rabbitmq`, con una nota datata. Le decisioni non cambiano.
- **Contratti di eventi, Qualità e rilavorazione:** nei sei JSON «proposto» diventa concordato in `title`, `description` e `purpose`; nei tre dataset `status` passa da `proposed` ad `accepted`, come nel dataset della pianificazione. I tre documenti OpenAPI e AsyncAPI non avevano un campo di stato e non è stato aggiunto.
- **Contratto della pianificazione:** l'OpenAPI non dice più «non API già implementata», perché l'API è integrata con TSK-09.
- **Controllo:** confronto con main di tutti i 14 JSON dei contratti. Sette cambiano, solo in quei campi; tolti quelli, contenuto e ordine delle chiavi sono identici. Gli altri sette, compresi i file pact, sono identici byte per byte. Nessun test, runner o impronta dipende dai testi cambiati.
- **`./mvnw -B clean verify` su Linux dopo le modifiche:** Produzione 106 e Qualità 40 prove riuscite, nessuna saltata; JAR prodotti.

#### Seguiti e limiti

Seguiti assegnati ad altri task dalla [sequenza](../project-sequence.md#6--lavorazioni-e-qualità) e dall'[ADR-0008](../adr/0008-qualita-eventi-proposta.md#perimetro-escluso):

- **TSK-11:** schermate di lavorazioni, verifiche e rilavorazione, con lettura periodica perché gli esiti arrivano con un ritardo; spiegazione del 409 RESERVATION_IN_USE nel browser. I contratti non cambiano.
- **TSK-12:** Manutenzione e i suoi eventi.
- **TSK-21, TSK-22 e TSK-23:** resilienza delle chiamate REST, laboratori Kafka e Redis, saga e 2PC.
- **Senza un task assegnato:** comando di chiusura della commessa, consumo dei materiali e chiusura della riserva.

Limiti residui:

- **Prove non ripetute sull'head approvato.** Prove grafiche, Newman, topologia, runner e test H2 senza Docker sono sugli head indicati sopra; su Windows anche i `verify` completi, fermi a `7a7b3c2`. Le modifiche successive riguardano solo test, runner e documenti. `production-smoke.py` non è stato ripetuto dopo `2b2b507`.
- **Commesse precedenti.** Le lavorazioni completate prima di TSK-10 non hanno eventi e non aprono un lotto: la dimostrazione usa commesse nuove.
- **Giacenze demo.** Ogni percorso completo della collection impegna 5 ST su 10: se ne possono eseguire due per volume.
- **DLQ.** I messaggi si recuperano a mano, ripubblicandoli; un guasto del database del consumatore più lungo dei tre tentativi vi porta anche messaggi validi. Il messaggio malformato della prova Linux è rimasto nella DLQ dello stack locale.
- **Crescita dei dati.** Outbox e inbox non hanno pulizia né allarmi, le code non hanno una lunghezza massima e l'elenco dei lotti non è paginato.
- **Definizioni di RabbitMQ.** Il file aggiunge ciò che manca ma non aggiorna una coda già esistente con argomenti diversi.
- **Code quorum su un solo nodo:** nessuna alta disponibilità.
- **Rilavorazione.** Non impegna macchine, operatori o materiali, non registra chi l'ha decisa e non ha un numero massimo.
- **H2** non dimostra gare, lock, relay concorrenti e guasti: restano su PostgreSQL.
- **GitGuardian** segnala la credenziale dimostrativa pubblica del broker; la segnalazione va chiusa come falso positivo da chi amministra il collegamento.
- **Diciture ancora superate, fuori da questa chiusura:** gli OpenAPI della [commessa](../../contracts/production/work-orders-v1.openapi.json) e delle [riserve](../../contracts/material-reservations/material-reservations-v1.openapi.json) dicono che le API non sono implementate; [README](../../README.md) e [matrice dei requisiti](../requirements/README.md) indicano ancora realizzata la sola Produzione.

Questa chiusura non prepara né avvia TSK-11: registra solo le responsabilità previste nella [sequenza](../project-sequence.md#6--lavorazioni-e-qualità).
