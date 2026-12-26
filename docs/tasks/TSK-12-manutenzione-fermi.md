---
stato_documento: conclusa
aggiornato: 2026-12-26
---
# TSK-12 — Servizio Manutenzione, fermi e ripristini

## Risultato e riferimenti

Nella fase 7 «Fermi e ripristini» della [sequenza](../project-sequence.md#7--fermi-e-ripristini), TSK-12 segue le schermate di US02 e precede quelle di TSK-13. Introduce Manutenzione, il quarto servizio di dominio, e sostituisce la fermata finta di TSK-09 con fermi registrati da una persona.

Al termine si potrà seguire [US03](../requirements/US03.md) tramite API. Il personale di Manutenzione ferma una macchina e ne descrive il motivo; Produzione lo viene a sapere, rifiuta nuove assegnazioni e mostra la lavorazione coinvolta con le macchine alternative; il responsabile della produzione riassegna oppure attende. Al ripristino la macchina torna utilizzabile e nulla riparte da solo. Messaggi ripetuti o vecchi non cambiano nulla.

Termini usati qui:

- **Evento:** messaggio che racconta un fatto già salvato. RabbitMQ, il **broker**, lo conserva in una coda finché il destinatario non lo elabora.
- **Outbox:** tabella in cui il servizio salva l'evento insieme al fatto, per pubblicarlo dopo. **Inbox:** tabella degli eventi già elaborati, che riconosce i duplicati.
- **DLQ:** coda dei messaggi che non è stato possibile elaborare.
- **Proiezione:** copia locale di dati altrui, aggiornata dagli eventi. Qui è lo stato delle macchine visto da Produzione.
- **Gara:** due operazioni contemporanee sullo stesso dato, di cui va definito l'esito in entrambi gli ordini.

Riferimenti: [US03, AC03-01…07](../requirements/US03.md) e AC02-04 di [US02](../requirements/US02.md); [ADR-0009 Accettata](../adr/0009-manutenzione-fermi-proposta.md) per le decisioni di questo task; ADR accettati [0002](../adr/0002-struttura-backend-proposta.md), [0004](../adr/0004-persistenza-prima-commessa-proposta.md), [0007](../adr/0007-pianificazione-lavorazioni-proposta.md) e [0008](../adr/0008-qualita-eventi-proposta.md). Contratti: [Manutenzione](../../contracts/maintenance/README.md), [macchine ferme](../../contracts/machine-stoppages/README.md), [eventi](../../contracts/events/README.md#eventi-di-manutenzione), [pianificazione](../../contracts/work-planning/README.md#fermi-reali-e-controllo-di-versione).

Responsabile e autore **Federico**; assegnazione e stato autorevoli nel [registro](BOARD.md). Davide ha revisionato la preparazione; l'applicativo è stato verificato da Federico in una sessione separata. Preparazione e applicativo sono integrati con le PR #41 e #42: TSK-12 è **Conclusa** nella [chiusura](#chiusura-documentale--26-dicembre-2026).

## Ambito

L'esecuzione applicativa, dopo l'integrazione della preparazione, comprende:

- **Servizio Manutenzione** in `backend/services/maintenance/`, con la struttura degli altri servizi: fermi, ripristini, outbox e relay, quattro rotte, job di CI.
- **Produzione:** consumatore degli eventi di Manutenzione, proiezione delle macchine, disponibilità reale, rifiuto del completamento su macchina ferma, lettura delle macchine ferme, `If-Match` facoltativo, nuova migrazione.
- **Infrastruttura locale:** coda, DLQ, utente e permessi di RabbitMQ; database e utente PostgreSQL di Manutenzione, anche su un volume già popolato.
- **Accesso:** script di provisioning per ruolo `maintenance`, utente `maintenance-demo` e audience `protoforge-maintenance` sui client Postman e frontend.
- **Frontend:** soltanto il codice OPERATION_CHANGED, il suo messaggio e il test.
- **Verifiche:** test automatici, file Pact, runner con processi reali, collection Postman e [guida di sviluppo](../development.md) con i comandi provati.

## Esclusioni

La preparazione modifica soltanto documenti e contratti: nessun codice, migrazione, infrastruttura, realm o frontend.

L'esecuzione esclude:

- schermate delle macchine e della ripianificazione, e uso di `If-Match` nel browser (TSK-13), con il relativo inoltro di `/api/maintenance` nel server di sviluppo del frontend;
- annullamento di un'assegnazione, calendari, fermi futuri, ricambi e costi;
- correzione o cancellazione di una scheda registrata;
- tecnologie di altre fasi: resilienza (TSK-21), Kafka e Redis (TSK-22), saga e 2PC (TSK-23).

Magazzino e Qualità non cambiano, salvo il test di Qualità che controlla la topologia comune del broker.

## Dipendenze e decisioni

TSK-09, TSK-10 e TSK-11 sono Concluse: assegnazione, completamento, eventi e client del frontend sono disponibili.

Le decisioni sono accettate da Federico il 23 dicembre 2026 nell'[ADR-0009](../adr/0009-manutenzione-fermi-proposta.md), con motivi, alternative scartate, limiti e [scelte d'autore](../adr/0009-manutenzione-fermi-proposta.md#scelte-dautore).

**Punti da guardare nella revisione:**

1. Una riga della proiezione che ancora non esiste va resa bloccabile prima di controllarla: vedere l'[ADR-0009 §9](../adr/0009-manutenzione-fermi-proposta.md#9-gara-fra-evento-e-comandi).
2. L'ordine degli eventi si controlla sulla proiezione e non sull'inbox, che distingue per tipo.
3. I tre `operations` degli eventi di Manutenzione entrano nell'AsyncAPI con l'esecuzione, insieme a `x-topology`.

## Branch

| Uso | Branch e base | Destinazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-12-preparazione`, da origin/main `41b8dd0c89cdb95e7d3b495accd86695023dfb74`, verificato con fetch il 23 dicembre 2026 | PR verso main; Pronta decorre dall'integrazione |
| Esecuzione applicativa | `feat/tsk-12-manutenzione`, da origin/main `4ce3ee463a6ce162c797ad8e91a41cc5da743278`, verificato con fetch il 23 dicembre 2026 | PR verso main con `ci` verde e branch aggiornato |
| Chiusura documentale | `docs/tsk-12-chiusura`, da origin/main dopo il merge applicativo verificato | PR verso main; Conclusa decorre dall'integrazione della chiusura |

Worktree separati dal clone principale. Il revisore segue la [procedura](README.md#ruolo-del-revisore) e non modifica il branch dell'autore.

## Criteri di accettazione

Gli scenari sono nei dataset di [Manutenzione](../../contracts/maintenance/maintenance-demo-data.json) (M), delle [macchine ferme](../../contracts/machine-stoppages/machine-stoppages-demo-data.json) (F) e degli [eventi di Manutenzione](../../contracts/events/machine-events-demo-data.json) (E). «PostgreSQL reale» e «RabbitMQ reale» indicano Testcontainers con migrazioni e definizioni effettive.

| ID | US03 | Risultato osservabile | Verifica prevista |
| --- | --- | --- | --- |
| AC12-01 | AC03-01 | Il fermo conserva macchina, motivo, descrizione e inizio; il ripristino lavoro svolto e fine; istanti del server | M stoppage-lifecycle; E stoppage-replanning-restoration con i due servizi e RabbitMQ reale |
| AC12-02 | AC03-06 | Stessa registrazione ripetuta: 200 senza effetto né nuovo evento, anche dopo il ripristino. Fatto ed evento insieme o nessuno dei due | M stoppage-idempotency-and-conflicts e restoration-idempotency-and-conflicts; E duplicate-machine-events e gara stoppage-rollback; righe outbox contate |
| AC12-03 | AC03-01 | Contenuto diverso, numero inatteso, fermo già aperto e ripristino senza fermo ricevono il codice previsto, secondo la precedenza | Gli stessi scenari M; combinazioni di più errori insieme |
| AC12-04 | AC03-01 | Elenco delle macchine con stato, fermo aperto e prossimo numero; storico in ordine; nessuna scrittura | M stoppage-lifecycle; database invariato dopo le letture |
| AC12-05 | — | Macchina sconosciuta 404 nelle tre rotte che la contengono; corpo o parametri non validi 400; nessuna riga creata | M unknown-machine-and-validation; `validationCounterexamples` |
| AC12-06 | AC03-06 | Due fermi, fermo e ripristino, due ripristini insieme: mai due fermi aperti, un evento per ogni 201, nessun 500. Una riga outbox è presa da un solo relay | `concurrencyScenarios` di M e gara maintenance-relay-race di E su PostgreSQL reale, senza vincitore prefissato |
| AC12-07 | AC03-02 | Con il broker fermo il fermo riesce e l'evento parte alla ripresa; un arresto dopo il commit non perde l'evento | E broker-down-at-stoppage; runner con arresto del processo |
| AC12-08 | AC03-06, AC03-07 | Duplicati ed eventi vecchi senza effetto; un ripristino senza il suo fermo è applicato; ciò che non si può elaborare va in DLQ senza fermare gli altri messaggi | E duplicate-machine-events, out-of-order-machine-events, unprocessable-machine-events, production-database-down |
| AC12-09 | AC03-02 | Ricevuto il fermo, la macchina è STOPPED nell'anagrafica e rifiuta nuove assegnazioni con 409; senza eventi è disponibile | F stopped-machine-replanning; E stoppage-replanning-restoration |
| AC12-10 | AC03-02 | Completamento su macchina ferma 409 senza evento; ripetizione su COMPLETED 200 | F stopped-machine-replanning e restoration-without-replanning; righe outbox contate |
| AC12-11 | AC03-02 | La lavorazione coinvolta compare nella lettura, resta assegnata e tiene impegnati macchina e operatore; ripetere la stessa coppia non la toglie | F stopped-machine-replanning; piano invariato dopo l'evento |
| AC12-12 | AC03-03 | Le alternative sono compatibili, disponibili e libere; la riassegnazione entra nello storico; senza alternative si attende e la riserva resta impegnata | F stopped-machine-replanning e no-alternatives |
| AC12-13 | AC03-04, AC03-05 | Dopo il ripristino la macchina è assegnabile e l'assegnazione rimasta torna valida; nessuna versione, assegnazione o completamento cambia da solo | F restoration-without-replanning; E stoppage-replanning-restoration |
| AC12-14 | AC03-02, AC03-07 | Fermo contro assegnazione e completamento, e due consumatori insieme, anche con riga della proiezione assente: solo gli esiti previsti, nessun deadlock, nessun 500 | Gare stoppage-and-assignment e stoppage-and-completion di F; gare di consumo di E, su PostgreSQL reale e nei due ordini |
| AC12-15 | AC03-03 | Senza `If-Match` nulla cambia; versione diversa 412, forma non valida 400, nelle posizioni previste; con la stessa versione vince una sola decisione | F version-check e gara same-version-two-decisions; test di TSK-09 invariati |
| AC12-16 | — | Pact: Produzione dichiara i campi che usa nei due eventi, Manutenzione dimostra di produrli; una modifica incompatibile fa fallire il test | File in `contracts/events/pacts/` uguali a quelli rigenerati in CI; prova con un campo rimosso |
| AC12-17 | — | 401/403 secondo le matrici, anche su macchine inesistenti; Problem chiuso | Decoder JWT reale; `permissions` di M e F; Postman con i quattro utenti |
| AC12-18 | — | Topologia uguale a `x-topology`; `maintenance-service` pubblica solo i due eventi, non legge e non configura; `production-service` legge le proprie due code | `rabbitmq-definitions.py --check`; API di gestione; tentativi negati |
| AC12-19 | AC03-02 | MC-CNC-02 è disponibile finché non si registra un fermo; le prove di TSK-09 usano un fermo vero; contratti e test di TSK-03, TSK-04, TSK-09, TSK-10 e TSK-11 verdi | Regressioni di servizi, frontend, runner e collection |
| AC12-20 | — | Database, definizioni del broker e provisioning si applicano a uno stack già popolato e si possono ripetere | Script eseguiti due volte su volumi esistenti; migrazione di Produzione su dati popolati |
| AC12-21 | AC03-01…07 | Consegna riproducibile: build, test e JAR, `ci` verde, collection ed environment puliti, prova guidata registrata | Prova Linux descritta sotto; altri sistemi solo se eseguiti e con chi li ha provati |

## Piano dell'incaricato

Ogni tappa si chiude con test verdi, commit, push e aggiornamento di questa tabella. L'incaricato può adattare il piano, salvo i vincoli della prima e dell'ultima tappa.

| Tappa | Contenuto | Stato |
| --- | --- | --- |
| 1. Parti confrontate dalla CI | Le tre parti rinviate da questa preparazione, con il codice che le legge: vedere [sotto](#prima-tappa-parti-confrontate-dalla-ci) | Fatta: [prove](#broker-già-popolato-e-prima-tappa--23-dicembre-2026) |
| 2. Infrastruttura e accesso | Database e utente di Manutenzione anche su volume popolato, utente del broker, provisioning di ruolo, utente e audience | Fatta: [prove](#infrastruttura-e-accesso--23-dicembre-2026) |
| 3. Servizio Manutenzione | Fermi, ripristini, letture, sicurezza, outbox e relay, gare, job di CI `maintenance` dentro `ci`; [rilievo N1](#rilievo-n1-della-preparazione) | Fatta: [prove](#servizio-manutenzione--23-dicembre-2026) |
| 4. Produzione, eventi e proiezione | Migrazione, coda nuova, inbox, versione per macchina, disponibilità reale al posto dell'adattatore | Fatta: [prove](#produzione-eventi-e-proiezione--23-dicembre-2026) |
| 5. Produzione, comandi e lettura | Lock in assegnazione e completamento, 409 sul completamento, macchine ferme, gare | Fatta: [prove](#produzione-comandi-e-lettura--23-dicembre-2026) |
| 6. Contratti e guasti | Pact dei due eventi, runner con processi reali, regressioni, collection Postman, guida | Fatta: [prove](#contratti-e-guasti--23-dicembre-2026) |
| 7. Controllo di versione | `If-Match` su assegnazione e completamento, scenario e gara dedicati | Fatta: [prove](#controllo-di-versione--23-dicembre-2026) |
| 8. Prova guidata e consegna | Prova Linux, evidenze, PR | Fatta: [verifiche finali](#verifiche-finali--23-dicembre-2026), [prova guidata](#prova-guidata-su-linux--26-dicembre-2026) e [criteri](#criteri-ed-esiti--23-dicembre-2026); PR #42 integrata, vedere la [chiusura](#chiusura-documentale--26-dicembre-2026) |

### Prima tappa: parti confrontate dalla CI

Tre parti dei contratti sono confrontate dalla CI con codice o infrastruttura. Cambiarle da sole renderebbe rossi i test, quindi questa preparazione le lascia identiche a main e ne descrive le modifiche.

| Parte | Modifiche esatte | Che cosa cambia insieme |
| --- | --- | --- |
| `x-topology` in `events-v1.asyncapi.json`, con i tre `operations` | [Eventi](../../contracts/events/README.md#topologia) | Definizioni di RabbitMQ, script che le genera, `infra/.env.example`, `BrokerTopologyTest` di Qualità |
| `work-planning-v1.openapi.json` | [Pianificazione](../../contracts/work-planning/README.md#modifiche-a-openapi-e-dataset) | Codice, messaggio e test di OPERATION_CHANGED nel frontend |
| `work-planning-demo-data.json` | [Pianificazione](../../contracts/work-planning/README.md#modifiche-a-openapi-e-dataset) | Adattatore Java della disponibilità, `WorkPlanningTests`, dati di prova del frontend, runner e collection di TSK-09 |

Nelle prime tre tappe la proiezione non esiste ancora: l'adattatore dichiara disponibili tutte le macchine e i test che richiedono MC-CNC-02 ferma usano un'implementazione di prova della porta. Dalla quarta usano un fermo vero. La prima tappa mette `If-Match` e 412 nel contratto perché il frontend ne confronta i codici; il comportamento arriva con la settima, nella stessa PR.

**Da provare subito:** l'importazione delle definizioni su un broker già avviato in passato aggiorna il permesso di lettura di `production-service`? Se non lo fa, serve un passo documentato che conservi code e messaggi. [Provato](#broker-già-popolato-e-prima-tappa--23-dicembre-2026): lo aggiorna.

### Rilievo N1 della preparazione

Nella revisione della [PR #41](https://github.com/Frero0/ProtoForge/pull/41) Davide ha rilevato che gli schemi di `description` e `workPerformed` accettano il carattere NUL e i surrogati isolati, cioè metà di una coppia Unicode, mentre il [contratto](../../contracts/maintenance/README.md#testi) richiede 400. Nella terza tappa:

- il dataset di Manutenzione riceve quattro casi: NUL e surrogato isolato, in `description` e in `workPerformed`;
- le prove dell'API li inviano e attendono 400;
- il README del contratto dice che serve un controllo oltre allo schema;
- le emoji valide restano accettate e contano come un carattere.

## Operazioni manuali previste

**Linux, Federico.** Nello stack Compose `protoforge-tsk12`, separato da quello abituale. I servizi Java si avviano **uno per volta**, controllando la memoria disponibile prima di ogni avvio, con **al massimo due accesi insieme**. Qualità resta spenta.

Commesse, fermi, ripristini e completamenti sono definitivi: non si correggono e non si annullano. In ogni passo si provano per primi, confermando il valore prima dell'invio; ripetizioni ed errori vengono dopo.

1. Senza servizi Java accesi, preparare lo stack: database, definizioni del broker, provisioning eseguito due volte.
2. Avviare Magazzino, poi Produzione. Creare PF-026 e PF-DEMO-005 e riservarne i materiali. Assegnare CUT di PF-026 a MC-SAW-01 e MILL di PF-DEMO-005 a MC-CNC-01.
3. Spegnere Magazzino e avviare Manutenzione. Registrare il fermo di MC-SAW-01; poi elenco delle macchine, ripetizione identica, contenuto diverso e numero inatteso.
4. In Produzione: macchina ferma, lavorazione coinvolta e alternative; completamento rifiutato; riassegnazione di CUT a MC-SAW-02.
5. Fermare RabbitMQ, ripristinare MC-SAW-01 e riavviare RabbitMQ: l'evento arriva, la macchina torna disponibile e nessuna lavorazione riparte.
6. Nell'interfaccia di RabbitMQ pubblicare a mano un duplicato del ripristino, il vecchio fermo con un nuovo `eventId` e un messaggio malformato: i primi due senza effetto, il terzo in DLQ.
7. Spegnere Produzione e registrare il fermo di MC-CNC-01: il messaggio attende in `production.maintenance-events`. Riaccendere Produzione: l'evento atteso in coda arriva e MILL risulta coinvolta, con MC-CNC-02 come alternativa.
8. Ripristinare MC-CNC-01: l'assegnazione di MILL torna valida con la stessa versione. Completarla: ora è accettato.
9. In Postman, permessi con `maintenance-demo`, `production-demo`, `quality-demo` e `viewer-demo`.

**Revisione.** Segue la [revisione indipendente](README.md#revisione-indipendente). Le prove su un sistema non disponibile si dichiarano non eseguite.

Una collection eseguita in sequenza non dimostra concorrenza, arresti o finestra dell'outbox: servono test automatici e runner. Un test saltato perché manca Docker non soddisfa un criterio.

## Evidenze e passaggio di consegne

### Chiusura documentale — 26 dicembre 2026

Responsabile e autore di TSK-12 **Federico**. Il branch `docs/tsk-12-chiusura` parte da origin/main `c2fa7aff0f4012b2c3fa488275ee948ab0cee55d`, verificato con fetch, in un worktree separato dal clone principale. La chiusura modifica solo documenti. Gli esiti provengono dalle sezioni seguenti e dai commenti collegati: nessuna prova è stata ripetuta per questa registrazione.

| Integrazione verificata | Valore |
| --- | --- |
| Preparazione | [PR #41](https://github.com/Frero0/ProtoForge/pull/41), squash `4ce3ee463a6ce162c797ad8e91a41cc5da743278` |
| Applicativo (squash) su main | [PR #42](https://github.com/Frero0/ProtoForge/pull/42), `c2fa7aff0f4012b2c3fa488275ee948ab0cee55d` |
| Genitore unico | `4ce3ee463a6ce162c797ad8e91a41cc5da743278` |
| Albero | `6db49e0dd78f3951dca767560b4b900a53b52e80`, identico a quello dell'head verificato `dfb6dddd41c33a6d2c8c78f44ff1ca7ca95afeba` |
| CI su main | [run 51920511915](https://github.com/Frero0/ProtoForge/actions/runs/51920511915) da push, verde: frontend, inventory, maintenance, production, quality e ci |

Il contenuto integrato coincide con quello verificato. TSK-12 è **Conclusa nella presente registrazione**; prima dell'integrazione di questa PR documentale la registrazione è proposta; con l'integrazione diventa corrente, senza PR di stato successive.

#### Prove e loro attribuzione

| Prova | Persona e sistema | Head | Esito |
| --- | --- | --- | --- |
| Revisione della sola preparazione | Davide, Windows, 23 dicembre | `c14fa7d` | [APPROVED](https://github.com/Frero0/ProtoForge/pull/41#pullrequestreview-6480902754), con il [rilievo N1](#rilievo-n1-della-preparazione) non bloccante, poi recepito |
| Implementazione e [verifiche finali](#verifiche-finali--23-dicembre-2026) | Federico, Linux, 23 dicembre | `f372f6d`, runner corretto in `b0bb86a` | Riuscite |
| [Prova guidata](#prova-guidata-su-linux--26-dicembre-2026) | Federico, Linux, 26 dicembre | `861cafe` | Riuscita. Federico ha confermato verdi anche i test delle richieste 36, 43, 46 e 55 |
| CI della PR | GitHub Actions, Ubuntu | `dfb6ddd` | [Run 51917589360](https://github.com/Frero0/ProtoForge/actions/runs/51917589360) verde |
| Verifica indipendente dell'applicativo | Federico, Linux, 26 dicembre, in una sessione separata da quella dell'implementazione | `dfb6ddd` | [APPROVATA](https://github.com/Frero0/ProtoForge/pull/42#issuecomment-8088411126), senza rilievi |

**Davide non ha verificato l'applicativo:** non era disponibile. La verifica è stata avviata dall'autore, come consente la [regola del 22 dicembre](README.md#revisione-indipendente). Ha ripetuto i test di Manutenzione, Produzione e Qualità, il frontend e due runner; ha tolto quattro protezioni una alla volta, tutte rilevate dai test, e ha aggiunto due gare temporanee, entrambe riuscite.

I criteri AC12-01…21 sono riusciti: vedere la [tabella](#criteri-ed-esiti--23-dicembre-2026).

**Conteggio delle collection.** Le 79 richieste di TSK-12 eseguite da terminale sono le 75 della collection più quattro ripetizioni delle letture in attesa di un evento; per TSK-09 sono 54 più una. Le asserzioni, 138 e 115, coincidono con quelle scritte nelle collection.

#### Limiti

- **Windows:** applicativo e prova guidata non provati.
- **Carico:** nessuna prova prolungata. Le gare verificano sovrapposizioni e ordini scelti.
- **Ritardo di propagazione.** Fra la registrazione del fermo e la sua ricezione Produzione può accettare assegnazioni e completamenti su quella macchina.
- **Lavoro finito prima del guasto:** si registra solo dopo il ripristino.
- **Nessun annullamento di un'assegnazione.** Senza alternative restano impegnati macchina, operatore e riserva fino al ripristino.
- **Ripristino in DLQ.** La macchina resta ferma per Produzione finché qualcuno non ripubblica il messaggio o non arriva un fatto più recente.
- **Scheda di fermo registrata:** non si corregge e non si cancella. Un fermo aperto per errore si chiude con un ripristino.

I motivi sono nell'[ADR-0009](../adr/0009-manutenzione-fermi-proposta.md#conseguenze).

#### Seguiti

Per **TSK-13**, da preparare e assegnare separatamente:

- schermate di fermo e ripristino, con elenco delle macchine e storico;
- lavorazioni coinvolte con le macchine alternative, e riassegnazione;
- uso di `If-Match` in assegnazione e completamento;
- inoltro di `/api/maintenance` nel server di sviluppo del frontend.

**Senza un task assegnato:**

- annullamento di un'assegnazione;
- correzione di una scheda di fermo registrata;
- recupero dei messaggi in DLQ diverso dalla ripubblicazione a mano;
- identità di chi registra fermi e ripristini;
- pulizia di storico, outbox e inbox;
- calendari, fermi futuri, ricambi e costi degli interventi;
- prova su Windows e prova di carico;
- chiusura della commessa e consumo dei materiali, già aperti con TSK-10.

La segnalazione di GitGuardian sulla credenziale dimostrativa va chiusa come falso positivo da chi amministra il collegamento.

#### Stack protoforge-tsk12

Sul PC Linux di Federico è fermo, con container e volumi conservati.

| Dato | Stato alla fine della prova |
| --- | --- |
| Commesse | `PF-T12-346880FC` da 20, con CUT e DRILL completate; `PF-T12-3603D738` da 5, con MILL completata |
| Macchine | Tutte disponibili. Un fermo di MC-SAW-01 e uno di MC-CNC-01, entrambi ripristinati |
| Giacenze libere | 10 AL, 5 ST e 6,25 kg AUX |
| Code | 3 completamenti in `quality.production-events`, che Qualità leggerà al primo avvio; il messaggio malformato in `production.maintenance-events.dlq`; le altre vuote |

**Per riaprirlo**, dalla radice di un clone aggiornato e con le porte libere:

1. `docker compose -p protoforge-tsk12 -f infra/compose.yaml up -d --wait --wait-timeout 180`. La cartella usata per la prova è stata rimossa e i container ne montavano i file: Compose li ricrea sugli stessi volumi, quindi database e code restano.
2. Ripetere `provision-inventory.py`, `provision-quality.py` e `provision-maintenance.py` con `--project protoforge-tsk12`. Keycloak non ha un volume: ricreato il container, utenti e ruoli aggiunti dal provisioning mancano.
3. Costruire i JAR e avviare i servizi come nella [guida](../development.md#manutenzione-fermi-e-ripristini--tsk-12), **senza** `--seed`.

La riapertura da un'altra cartella non è stata provata. Non usare `down -v`, che cancella i volumi. Le giacenze non bastano per un altro giro della collection: serve un progetto Compose nuovo.

Questa chiusura non prepara né assegna TSK-13. La fase 7 e [US03](../requirements/US03.md) restano incomplete finché mancano le schermate.

### Preparazione documentale — 23 dicembre 2026

Base verificata con fetch: origin/main `41b8dd0c89cdb95e7d3b495accd86695023dfb74`. Worktree separato; clone principale e suoi file non tracciati non toccati.

- [x] ADR-0009 e scheda con il piano della preparazione.
- [x] Contratti REST di Manutenzione e delle macchine ferme.
- [x] Contratto degli eventi: AsyncAPI, README e dataset.
- [x] Pianificazione: README con le modifiche previste.
- [x] Criteri, piano a tappe e operazioni manuali.
- [x] Registro, stato, indice, sequenza, roadmap, US03, architettura e glossario.
- [x] Verifiche; esito della CI e revisione nella PR.

**Verifiche eseguite su Linux**, con script esterni alla repository:

- Due OpenAPI 3.1 valide con `openapi-spec-validator` 0.9.0; AsyncAPI 3.0.0 valida con `@asyncapi/parser` 3.6.6, che segnala soltanto l'esistenza di una versione più recente della specifica.
- 72 esempi conformi agli schemi, 47 controesempi rifiutati, 20 incoerenze fra campi rilevate.
- 14 scenari, 199 passi, rieseguiti da un simulatore delle regole; 567 valori attesi alterati uno alla volta, tutti rilevati.
- 9 gare simulate nei due ordini; i tre eventi di una macchina, in tutti i 6 ordini di arrivo, danno lo stesso stato finale. Il confronto per tipo di evento, provato come controesempio, ferma di nuovo la macchina.
- Topologia prevista conforme al proprio schema, con instradamento e permessi coerenti: 6 code, 8 binding, 4 utenti. `rabbitmq-definitions.py --check` verde su quella attuale.
- ID e nomi delle macchine, codici, `sequence` e commesse coerenti con i dataset esistenti. Le tre parti rinviate sono identiche a main; le altre modifiche all'AsyncAPI sono soltanto aggiunte.
- 9 pattern con lo stesso risultato in Python ed ECMAScript su 33 stringhe.
- `./mvnw -B verify`: 106 test in Produzione e 40 in Qualità, nessuno fallito o saltato, con Temurin 25.0.4.1; la CI usa 25.0.5.1. `npm test` nel frontend: 751 test riusciti con Node 26.15.0. Eseguiti sul commit `370814f` e non ripetuti in locale: le modifiche successive riguardano documenti e il contratto di Manutenzione, che nessun test esistente legge. La CI li esegue su ogni head.
- Collegamenti e ancore risolti; `git diff --check` pulito.

**Non dimostrano** il comportamento di Manutenzione, che non esiste ancora: lock, deadlock, outbox, provisioning e permessi del broker si provano in esecuzione. Il simulatore esegue le gare in sequenza, non con transazioni sovrapposte. I test di Magazzino non sono stati eseguiti in locale.

### Broker già popolato e prima tappa — 23 dicembre 2026

Svolte su Linux con Temurin 25.0.4.1 e Docker, prima del codice applicativo. Container e volume temporanei, rimossi alla fine; nessuno stack esistente toccato.

**Domanda:** le definizioni nuove, importate su un broker che ha già quelle vecchie e dei messaggi, aggiornano il permesso di lettura di `production-service`? **Sì**, e conservano code e messaggi.

| Passo | Esito |
| --- | --- |
| Broker con le definizioni di main, 2 messaggi in `production.quality-events`, 1 in `quality.production-events`, 3 nella DLQ | `production-service` legge la coda di Qualità; su `production.maintenance-events` riceve 403 ACCESS_REFUSED |
| File delle definizioni sostituito e container solo riavviato | Stessi messaggi in ogni coda. `production-service` legge entrambe le proprie code; la DLQ resta vietata |
| Container ricreato sullo stesso volume, poi riavviato ancora | Stesso risultato; `rabbitmq-definitions.py --live` trova la topologia uguale a `x-topology`: 6 code, 8 binding, 4 utenti |

RabbitMQ importa il file a ogni avvio e sovrascrive i permessi degli utenti elencati. Serve quindi un riavvio del container: finché resta acceso usa le definizioni precedenti. Il comando è nella [guida](../development.md#manutenzione-fermi-e-ripristini--tsk-12).

**Prima tappa.** `x-topology`, `operations` e `info` dell'AsyncAPI, OpenAPI e dataset di work-planning sono cambiati insieme a definizioni, script, Produzione e frontend. L'adattatore della disponibilità dichiara disponibili tutte le macchine; i test che chiedono una macchina ferma sostituiscono la porta. Verifiche: 40 test in Qualità, dove `BrokerTopologyTest` prova anche `maintenance-service`, e 106 in Produzione; nel frontend lint, typecheck, 752 test e build.

### Infrastruttura e accesso — 23 dicembre 2026

Provati su Linux con un progetto Compose temporaneo, su porte diverse da quelle abituali, rimosso alla fine con i propri volumi.

| Prova | Esito |
| --- | --- |
| Stack già popolato | Avviato con il Compose di main, con Qualità, una riga di controllo in Produzione e un messaggio in coda; poi file di questo branch nella stessa cartella. Riga e messaggio conservati, database `maintenance` di `maintenance_app` creato |
| Solo `up -d` | PostgreSQL ricreato; RabbitMQ resta acceso con le definizioni precedenti. Dopo `restart rabbitmq` la topologia è uguale al contratto |
| Provisioning ripetuto | Prima esecuzione: database, ruolo, utente e audience sui due client creati. Seconda: tutto già presente |
| Token | Un token di esempio di `maintenance-demo`, generato da Keycloak per i due client, contiene ruolo `maintenance` e audience `protoforge-maintenance` |
| Separazione dei database | `maintenance_app` non si connette a `production` e `quality`, `production_app` non si connette a `maintenance`; nessun privilegio amministrativo |
| Volume nuovo | `40-maintenance.sh` eseguito all'inizializzazione e poi ripetuto a mano |

### Servizio Manutenzione — 23 dicembre 2026

`./mvnw -B verify` in `backend/services/maintenance` su Linux: 29 prove, nessuna fallita o saltata, con PostgreSQL 18.7 e RabbitMQ 4.4.2 reali.

| Prova | Esito |
| --- | --- |
| Scenari del dataset | I quattro scenari via HTTP, con risposte convalidate sull'OpenAPI e sulle regole aggiuntive; ogni rifiuto e ogni ripetizione lascia il database identico |
| Gare | Le quattro del dataset, ciascuna nei due ordini, con la riga della macchina assente e presente. La prima transazione si ferma prima della propria scrittura; prosegue solo quando PostgreSQL segnala che la seconda la sta aspettando |
| Sensibilità delle gare | Senza `FOR UPDATE` tutte e quattro danno un esito diverso; senza la riga creata prima, due primi fermi non si vedono. I vincoli del database impediscono comunque due fermi aperti o due numeri uguali |
| Relay | Due relay contemporanei non prendono la stessa riga; senza `SKIP LOCKED` pubblicano due volte lo stesso evento |
| N1 | I quattro casi del dataset ricevono 400. Il surrogato isolato è la seconda metà di una coppia (`\udc00`), perché `jq` non legge un file che contiene la prima; la prima metà e la coppia invertita sono provate direttamente dal test. 500 emoji sono accettate, 501 no |

### Produzione, eventi e proiezione — 23 dicembre 2026

`./mvnw -B verify` in `backend/services/production` su Linux: 115 prove, nessuna fallita o saltata.

| Prova | Esito |
| --- | --- |
| Migrazione V5 | Su un database con piano, esiti ed eventi di TSK-10 aggiunge solo la tabella vuota `machine_states`; ogni riga precedente è conservata |
| Versione per macchina | Duplicato, stesso fatto con altro `eventId`, fermo vecchio dopo il ripristino, ripristino senza il suo fermo e versione intermedia mancante, ricevuti da RabbitMQ reale: esiti uguali al contratto |
| Fatti non elaborabili | 14 messaggi in DLQ al primo tentativo, nessuna riga creata, i successivi proseguono |
| Nessun effetto sul piano | Dopo fermo e ripristino tutte le tabelle, tranne proiezione e inbox, sono identiche, con una lavorazione assegnata alla macchina |
| Due consumatori insieme | Stesso evento, stesso fatto, fermo e ripristino nei due ordini, con riga assente e presente. Senza `FOR UPDATE` il fermo vecchio sovrascrive il ripristino |
| Code separate | Un evento di Manutenzione bloccato non ritarda quelli di Qualità |

### Produzione, comandi e lettura — 23 dicembre 2026

`./mvnw -B verify` in `backend/services/production` su Linux: 130 prove, nessuna fallita o saltata.

| Prova | Esito |
| --- | --- |
| Scenari del dataset | stopped-machine-replanning, restoration-without-replanning e no-alternatives via HTTP; gli eventi non cambiano piano, storico, completamenti o riserve; letture e rifiuti lasciano il database identico, riga della macchina compresa |
| Gare fermo/assegnazione e fermo/completamento | Nei due ordini, con riga assente e presente: chi arriva secondo attende. Prima il fermo: 409 MACHINE_STOPPED e nessun evento. Prima il comando: 200, e l'assegnazione risulta subito coinvolta |
| Sensibilità | Senza `FOR SHARE` nessuno attende e il comando riesce durante il fermo; con il lock ma senza creare la riga, il primo fermo della macchina non viene visto |
| Lettura delle macchine ferme | Una sola fotografia anche se fra le due query arrivano ripristino e completamento; 401 e 403 secondo la matrice |

La gara fra due assegnazioni della stessa macchina di TSK-09 ora prepara la riga della proiezione: altrimenti la seconda transazione attende la prima sulla riga nuova, e il caso è provato a parte.

### Contratti e guasti — 23 dicembre 2026

Eseguito su Linux; runner e stack usano solo container e volumi temporanei.

| Prova | Esito |
| --- | --- |
| Pact | `production-maintenance.json` generato da Produzione e verificato da Manutenzione sui messaggi salvati nella propria outbox. Togliere o rinominare uno dei 29 campi richiesti, o cambiare `eventVersion`, fa fallire la verifica; un campo aggiunto no |
| `machine-events-distributed.py` | I sei scenari del dataset con processi reali; SIGKILL dopo il commit con il broker fermo; riavvio di JVM, PostgreSQL e RabbitMQ con due messaggi in attesa: nessun evento perso, nessun doppio effetto |
| `work-planning-distributed.py` | I cinque scenari di TSK-09 con MC-CNC-02 fermata da Manutenzione, invece della disponibilità simulata |
| `quality-events-distributed.py`, `material-reservations-distributed.py` | Senza modifiche, tutti i controlli superati |
| Collection, con Newman e i quattro utenti di Keycloak | TSK-12: 79 richieste e 138 asserzioni, comprese la cartella sul controllo di versione, aggiunta con la tappa 7, e la rilettura dopo il riavvio. TSK-09, con il fermo vero: 55 e 115. Nessun errore |
| `production-smoke.py`, `work-orders-smoke.py` | Superati, rilettura dopo il riavvio compresa |

Newman è stato installato fuori dal repository e non sostituisce la prova grafica in Postman.

### Controllo di versione — 23 dicembre 2026

`./mvnw -B verify` in `backend/services/production` su Linux: 136 prove, nessuna fallita o saltata. `WorkPlanningTests` e `PlanningRulesTest` di TSK-09 non sono stati toccati in questa tappa: senza intestazione il comportamento è lo stesso.

| Prova | Esito |
| --- | --- |
| Scenario version-check | I 17 passi via HTTP, con le posizioni previste rispetto a ripetizioni, MACHINE_STOPPED e OPERATION_ALREADY_COMPLETED |
| Forme non valide | 23 varianti, comprese intestazione ripetuta, elenco, valore debole e numero oltre il massimo: 400 su assegnazione e completamento, anche per una commessa inesistente; database identico. Nessuna risposta contiene `ETag` |
| Gara fra due decisioni sulla stessa versione | Nei due ordini: la prima riceve 200, la seconda attende e riceve 412; nello storico entra una sola decisione |
| Sensibilità | Senza il lock sulla commessa nessuna delle due riceve 412: il solo confronto non basta |

### Verifiche finali — 23 dicembre 2026

Eseguite su Linux con Temurin 25.0.4.1 e Node 26.15.0, controllando la memoria disponibile prima di ogni build. Il codice applicativo è quello del commit `f372f6d`; dopo cambia soltanto il runner `machine-events-distributed.py`, per il difetto descritto sotto.

**Classi con gare, broker o tempi, ripetute 10 volte.** Ogni esecuzione usa una JVM, un PostgreSQL e, dove serve, un RabbitMQ nuovi.

| Servizio | Classe | Prove | Esecuzioni riuscite |
| --- | --- | --- | --- |
| Manutenzione | `EventPublicationTests` | 6 | 10 su 10 |
| Manutenzione | `StoppageApiTests` | 23 | 10 su 10 |
| Produzione | `EventPublicationTests` | 9 | 10 su 10 |
| Produzione | `MachineConsumptionTests` | 7 | 10 su 10 |
| Produzione | `MachineStoppageTests` | 19 | 10 su 10 |
| Produzione | `OutcomeConsumptionTests` | 6 | 10 su 10 |
| Produzione | `ReworkTests` | 11 | 10 su 10 |
| Produzione | `WorkPlanningTests` | 21 | 10 su 10 |
| Produzione | `WorkPlanDatabaseTests` | 7 | 10 su 10 |
| Produzione | `ProductionApplicationTests` | 26 | 10 su 10 |

**Verifica completa.**

| Prova | Esito |
| --- | --- |
| `./mvnw -B verify`, un servizio alla volta | Magazzino 4, Manutenzione 32, Qualità 40, Produzione 136 prove; nessuna fallita o saltata, JAR creati |
| Frontend | lint, typecheck, 752 test e build riusciti |
| `rabbitmq-definitions.py --check` | Topologia uguale a `x-topology`: 6 code, 8 binding, 4 utenti |
| `machine-events-distributed.py` | Un fallimento, poi corretto: vedere sotto. Dopo la correzione 5 esecuzioni complete su 5: i sei scenari, SIGKILL fra commit e pubblicazione, riavvio di tutto con due messaggi in attesa |
| `work-planning-distributed.py`, `quality-events-distributed.py` | Rieseguiti perché la tappa 7 ha cambiato assegnazione e completamento: tutti i controlli superati, una esecuzione ciascuno |
| Documenti | Collegamenti e ancore risolti; `git diff --check` pulito |

**Fallimento della CI su `046785e`.** Nel [run 51357941129](https://github.com/Frero0/ProtoForge/actions/runs/51357941129) il job `maintenance` è fallito in `EventPublicationTests`. Il test pubblica tre eventi in un solo giro del relay e li aspettava in coda nell'ordine di scrittura. Il relay però li invia su più canali e RabbitMQ non garantisce l'ordine fra canali diversi: in quel run il secondo fermo, versione 3, è arrivato prima del ripristino, versione 2. L'errore era nel test e non nel servizio, perché il [contratto](../../contracts/events/README.md#che-cosa-cambia-nei-controlli) affida l'ordine alla versione. Dal commit `5462add` il test ordina i messaggi per `aggregateVersion`; i run successivi sono verdi.

**Fallimento del runner `machine-events-distributed.py`.** Nella riesecuzione finale lo scenario duplicate-machine-events si è fermato al passo 3, dove Manutenzione viene arrestata dopo la conferma del broker e prima di segnare l'evento come pubblicato. Per fermarla in quel punto il runner rallenta la marcatura con un trigger, ma lo creava dopo aver reso l'evento pubblicabile. Il relay lavora ogni 500 ms: se il suo giro cadeva fra i due comandi, l'evento era già segnato e l'arresto non aveva più nulla da interrompere. Il log di quel run lo conferma.

Ora il trigger viene creato prima; le attese sono le stesse. Con una pausa di un secondo inserita fra i due comandi l'ordine precedente fallisce e quello corretto riesce. Manutenzione non è cambiata.

**GitGuardian.** Il check esterno è rosso: segnala nel test `Broker.java` di Manutenzione la credenziale dimostrativa pubblica del broker locale, `broker-admin-local`, già in `infra/.env.example`. È la stessa segnalazione della [PR #36](https://github.com/Frero0/ProtoForge/pull/36): non protegge nulla e non è un segreto. Il check non è richiesto per integrare; la segnalazione va chiusa come falso positivo da chi amministra il collegamento. Codice e storia non cambiano per questo.

### Criteri ed esiti — 23 dicembre 2026

«Distribuito» indica `machine-events-distributed.py`. Le classi sono nei test del servizio indicato: M per Manutenzione, P per Produzione, Q per Qualità. «Collection» indica quella di TSK-12 eseguita da terminale nella tappa 6, con le richieste sul controllo di versione aggiunte nella tappa 7.

| Criterio | Che cosa lo prova | Esito |
| --- | --- | --- |
| AC12-01 | M `StoppageApiTests`: stoppage-lifecycle, istanti del server e ripristino mai precedente al fermo; Distribuito: stoppage-replanning-restoration | Riuscito |
| AC12-02 | M `StoppageApiTests`: i due scenari di idempotenza, rollback con outbox non scrivibile; M `EventPublicationTests`; Distribuito: duplicate-machine-events | Riuscito |
| AC12-03 | M `StoppageApiTests`: scenari di idempotenza e conflitti, validazione e precedenza con più errori insieme | Riuscito |
| AC12-04 | M `StoppageApiTests`: stoppage-lifecycle, database identico dopo le letture; collection 10, 17, 47 e 48 | Riuscito |
| AC12-05 | M `StoppageApiTests`: unknown-machine-and-validation, controesempi del dataset compresi i quattro di N1, nessuna riga creata; collection 78–85 | Riuscito |
| AC12-06 | M `StoppageApiTests`: le quattro gare nei due ordini, con riga assente e presente, e prova dei vincoli del database; M `EventPublicationTests`: due relay | Riuscito |
| AC12-07 | M `EventPublicationTests`: broker fermo, arresto dopo la conferma, messaggio restituito; Distribuito: broker-down-at-stoppage e SIGKILL fra commit e pubblicazione | Riuscito |
| AC12-08 | P `MachineConsumptionTests`; Distribuito: duplicate-machine-events, out-of-order-machine-events, unprocessable-machine-events, production-database-down | Riuscito |
| AC12-09 | P `MachineStoppageTests`: stopped-machine-replanning; Distribuito; collection 18 e 24 | Riuscito |
| AC12-10 | P `MachineStoppageTests`: stopped-machine-replanning e restoration-without-replanning; collection 20 e 42 | Riuscito |
| AC12-11 | P `MachineStoppageTests`: stopped-machine-replanning; P `MachineConsumptionTests`: piano e completamenti identici dopo gli eventi; collection 19 e 21 | Riuscito |
| AC12-12 | P `MachineStoppageTests`: stopped-machine-replanning e no-alternatives; collection 19, 22 e 23 | Riuscito |
| AC12-13 | P `MachineStoppageTests`: restoration-without-replanning; Distribuito; collection 34, 35 e 45 | Riuscito |
| AC12-14 | P `MachineStoppageTests`: gare fermo/assegnazione e fermo/completamento; P `MachineConsumptionTests`: due consumatori; nei due ordini, con riga assente e presente | Riuscito |
| AC12-15 | P `MachineStoppageTests`: version-check, 23 forme non valide, gara fra due decisioni; P `WorkPlanningTests` senza intestazione; collection 50–55 | Riuscito |
| AC12-16 | P `MachineEventConsumerPactTest`, M `EventProducerPactTest` e `PactSensitivityTest`; il file versionato è confrontato con quello rigenerato a ogni `verify`, anche in CI | Riuscito |
| AC12-17 | M `StoppageApiTests` e P `MachineStoppageTests`, con decoder JWT reale: matrici, anche su macchine inesistenti; collection 60–77 con i quattro utenti | Riuscito |
| AC12-18 | Q `BrokerTopologyTest`: topologia importata e tentativi negati per i tre servizi; `rabbitmq-definitions.py --check` e `--live` | Riuscito |
| AC12-19 | `verify` dei quattro servizi, test del frontend, runner e collection di TSK-09 con il fermo vero, runner di TSK-10 e TSK-04, prove rapide di TSK-03 | Riuscito |
| AC12-20 | [Prove su broker](#broker-già-popolato-e-prima-tappa--23-dicembre-2026) e [stack già popolati](#infrastruttura-e-accesso--23-dicembre-2026), provisioning ripetuto; P `WorkPlanDatabaseTests`: migrazione V5 su dati di TSK-10 | Riuscito |
| AC12-21 | Build, test e JAR riusciti in locale e in CI, `ci` verde; collection ed ambiente senza token; [prova guidata](#prova-guidata-su-linux--26-dicembre-2026) su Linux del 26 dicembre | Riuscito |

**Che cosa non dimostrano.** Le gare forzano sovrapposizioni e ordini scelti, non un carico prolungato. Nulla è stato provato su Windows. Le schermate non usano ancora fermi e `If-Match`: arrivano con TSK-13.

### Prova guidata su Linux — 26 dicembre 2026

Svolta da Federico su Ubuntu 26.04.1 con Postman 12.41.7 e l'interfaccia di RabbitMQ 4.4.2, sul commit `861cafe`. Stack Compose `protoforge-tsk12` su volumi nuovi, provisioning di Manutenzione eseguito due volte, giacenze caricate una volta. Servizi avviati uno per volta, al massimo due accesi, Qualità spenta. Tutti i passi sono riusciti e non sono emersi difetti. Le colonne distinguono ciò che Federico ha visto nelle interfacce dai controlli fatti da terminale su database, log e code.

| Passo | Visto da Federico nelle interfacce | Controlli da terminale |
| --- | --- | --- |
| 1. Commesse e assegnazioni, 01–06 | CUT su MC-SAW-01 e MILL su MC-CNC-01, versione 1 | Commesse `PF-T12-346880FC` da 20 e `PF-T12-3603D738` da 5, materiali riservati, due assegnazioni |
| 2. Fermo di MC-SAW-01, 10–17 | Due rifiuti a macchina disponibile, poi fermo numero 1; ripetizione identica, contenuto diverso e secondo fermo | I rifiuti non scrivono. Un fermo e un evento, pubblicato al primo tentativo e APPLIED in Produzione; la descrizione non è nell'evento |
| 3. Decisione di Produzione, 18–24 | Macchina ferma, CUT coinvolta con MC-SAW-02 fra le alternative, completamento rifiutato, riassegnazione | CUT su MC-SAW-02, versione 2, due voci di storico, nessun completamento prima della 36 |
| 4. Ripristino con RabbitMQ fermo, 30–36 | Ripristino con 201 a broker fermo; dopo il riavvio macchina disponibile, CUT rimasta su MC-SAW-02 e poi completata | A broker fermo evento salvato e non pubblicato dopo 4 tentativi, macchina ancora ferma in Produzione. Riavviato RabbitMQ, evento pubblicato al sesto tentativo e APPLIED |
| 5. Messaggi pubblicati a mano | «Message published» per tutti e tre; coda a 0 e DLQ a 1 | Ripristino identico DUPLICATE; primo fermo con nuovo `eventId` SUPERSEDED; corpo malformato in DLQ, MALFORMED. MC-SAW-01 resta disponibile |
| 6. Fermo di MC-CNC-01 con Produzione spenta, 40–42 | Fermo con 201 e un messaggio in `production.maintenance-events`; poi MILL coinvolta con MC-CNC-02 fra le alternative e completamento rifiutato | Un messaggio e nessun consumatore; riaccesa Produzione, evento APPLIED e coda a 0 |
| 7. Ripristino senza ripianificare, 43–49 | Stessa assegnazione con la stessa versione, completamento accettato, storico e stato finale | MILL ancora alla versione 1 dopo il ripristino, poi un solo completamento |
| 8. Controllo di versione, 50–55 | Versione superata 412, stessa coppia 200, asterisco 400, versione corrente 200 | DRILL con una sola assegnazione e un solo completamento |
| 9. Errori e permessi, 60–86 | 401, 403, 404, 400 e 415 previsti, con i quattro utenti | Nessuna riga aggiunta, nemmeno per la macchina sconosciuta |
| 10. Persistenza, 87–90 | Macchine, storico e fermi uguali a quelli salvati in 47–49; il fermo ripetuto restituisce quello esistente | Riavviati Produzione, Manutenzione, PostgreSQL e RabbitMQ: tabelle e code identiche prima, dopo il riavvio e a fine prova |

Annotazioni e limiti:

- **Ordine.** Le richieste 11 e 12 precedono il fermo e la 20 precede la riassegnazione: sono rifiuti che dipendono dallo stato di quel momento. Rispetto alle [operazioni previste](#operazioni-manuali-previste) si aggiungono il controllo di versione e la persistenza.
- **Qualità spenta.** I tre completamenti attendono in `quality.production-events`. Il messaggio malformato è rimasto nella DLQ dello stack locale.
- **Token.** Postman ha salvato per qualche minuto un token dimostrativo di `production-demo` nella propria copia locale dell'ambiente, non tracciata; è stato rimosso. Collection e ambiente versionati sono senza token e identici al commit provato.
- La prova in sequenza non dimostra concorrenza e finestre di guasto, coperte dai test automatici. Su Windows non è stata eseguita.

### Scelte dell'esecuzione

Scelte dell'autore, oltre a quelle dell'[ADR-0009](../adr/0009-manutenzione-fermi-proposta.md#scelte-dautore):

- I quattro casi di N1 stanno nei `semanticCounterexamples`, perché gli schemi li accettano. Il surrogato isolato è `\udc00`: con la prima metà di una coppia `jq` non legge più il dataset.
- In Produzione la macchina si cerca nell'anagrafica prima del confronto delle versioni, mentre la tabella del contratto la elenca fra i fatti incoerenti, dopo. L'esito è lo stesso, perché una macchina sconosciuta non ha una proiezione, e non nascono righe per macchine inesistenti.
- I due consumatori di Produzione condividono ritentativi e DLQ in una sola classe, `MessageProcessing`; le code e gli ascoltatori restano separati.
- La gara di TSK-09 fra due assegnazioni della stessa macchina prepara la riga della proiezione. Il caso senza riga è provato a parte.

Nessuna decisione dell'ADR-0009 è cambiata.
