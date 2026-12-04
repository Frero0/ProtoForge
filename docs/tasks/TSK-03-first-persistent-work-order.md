---
stato_documento: chiusura-registrata
aggiornato: 2026-12-04
---
# TSK-03 — Prima commessa persistita e Postman

## Risultato e riferimenti

Dopo il bootstrap tecnico realizziamo il primo comportamento utile: il responsabile della produzione crea una commessa e la rilegge tramite ID. Il salvataggio sopravvive al riavvio del servizio e del database locale con volume conservato. Le specifiche, la loro revisione, le quantità e le lavorazioni descrittive sono identificabili.

Il task corrisponde alla fase **04 · Gestire la commessa** della [sequenza](../project-sequence.md) e all'incremento T03 della [roadmap](../roadmap.md). Copre il primo passo di [US02, AC02-01](../requirements/US02.md), non l'intera storia. Assegnazione e stato esecutivo sono nel [registro](BOARD.md).

Riferimenti:
- [ADR-0002](../adr/0002-struttura-backend-proposta.md) e [ADR-0003](../adr/0003-versioni-bootstrap-proposta.md), accettati.
- [ADR-0004](../adr/0004-persistenza-prima-commessa-proposta.md), accettato il 2 dicembre 2026.
- [Contratto, semantica e dataset](../../contracts/production/README.md), concordati il 2 dicembre 2026.
- [Convenzioni Postman](../testing/postman.md) e [avvio corrente](../development.md).
- [Ricognizione del corso del 2 dicembre](../course-updates/2026-12-02.md): permessi delle nuove API, PostgreSQL reale e coordinamento con una futura CI.

## Preparazione del 2 dicembre e dipendenze (storico)

TSK-02 è conclusa e integrata; roadmap e sequenza sono su main tramite PR #5. L'assegnazione di TSK-03 è confermata nel registro il 2 dicembre.

Scheda, contratto, dataset e ADR-0004 sono concordati. L'accordo esplicito è registrato nell'ADR; la review della PR #7 ha richiesto due correzioni di navigazione, affrontate nella revisione successiva senza cambiare la sostanza tecnica.

**TSK-03 è Pronta per la presa in carico dal main contenente la preparazione approvata e integrata.** Finché la PR #7 rimane aperta, non avviare l'implementazione dal suo branch documentale. Nessuna API, migrazione, configurazione PostgreSQL o test applicativo viene realizzato dalla sola preparazione.

Prima di iniziare:
1. Verificare che la revisione finale della preparazione abbia ottenuto esito positivo e sia integrata su main.
2. Aggiornare in sicurezza il clone locale, conservando modifiche e worktree esistenti.
3. Creare il branch applicativo da quel main e annotarne la base effettiva.
4. Registrare il piano e portare l'attività In corso alla presa in carico.

Una nuova pubblicazione del corso richiede un confronto mirato; non cambia automaticamente le versioni accettate. Se emerge un problema di compatibilità durante l'esecuzione, registrarlo e risolverlo nel perimetro del task prima di dichiarare la consegna verificata.

## Ambito

Componenti interessati:
- Produzione in `backend/services/production/`: strati domain/application/infrastructure/api, contratto HTTP, mapping JPA, migrazioni e dati dimostrativi.
- Infrastruttura locale in `infra/`: aggiunta del solo PostgreSQL necessario, volume e configurazione del database di Produzione; Keycloak esistente conservato.
- `contracts/production/`, `tools/postman/` e documenti pertinenti, allineati al comportamento effettivamente verificato.

La prima commessa ha creazione e lettura per ID. Le lavorazioni sono descrizioni ordinate della specifica salvata, non attività già pianificate o avviate. Non si creano i singoli manufatti e non si dichiarano conformità o chiusure.

Riserve materiali, Magazzino, Qualità, Manutenzione, broker/eventi, frontend, Nginx, provider esterni e deploy completo appartengono agli incrementi successivi. La CI è da pianificare in un'attività distinta: non è una dipendenza tecnica della prima API e non va aggiunta implicitamente a questa scheda.

## Branch e allineamento

| Uso | Branch/base | Operazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-03-preparazione`, da main `75335489a7c2e0358a81750d499d2e8e30986492` | PR verso main; niente codice applicativo |
| Esecuzione di TSK-03 | `feat/production-work-orders`, da main aggiornato dopo PR #7 | Creato alla presa in carico; PR verso main senza merge |
| Base applicativa effettiva | `16fa818601ad37dc8fe15f9bfd74e6612f8a85d2` | origin/main aggiornato il 2 dicembre; worktree isolato `/tmp/protoforge-tsk03`, branch `feat/production-work-orders`; PR #8 esclusa |

L'incaricato può scegliere un altro nome coerente registrandolo qui. Prima di ogni cambio di branch controllare stato, branch, remote e worktree. Aggiornare i riferimenti e un main locale pulito con avanzamento lineare; se diverge o contiene lavoro, conservarlo e risolvere la situazione senza reset distruttivi o push forzati. Non certificare il clone di un'altra persona.

Il lavoro remoto di preparazione non aggiorna i clone dei due PC. La nuova sessione applicativa deve eseguire questo controllo prima di creare il branch. Non continuare a sviluppare sui branch già integrati di TSK-02 o della roadmap.

## Criteri di accettazione

| ID | Risultato osservabile | Verifica prevista |
| --- | --- | --- |
| AC03-01 | Creazione autorizzata restituisce 201, Location e ID; GET legge quantità, specifica/revisione, preventivo e lavorazioni salvati | Test HTTP con PostgreSQL e percorso Postman |
| AC03-02 | Dati conservati dopo riavvio del JAR e di PostgreSQL con volume mantenuto | Prova reale locale; ID e commit annotati, nessun token registrato |
| AC03-03 | Schema ricostruibile da database vuoto e riavvio senza riesecuzioni distruttive; JPA valida il risultato delle migrazioni | Integrazione con le migrazioni effettive e due avvii sullo stesso schema |
| AC03-04 | Dati incoerenti, quantità/formati non validi, riferimenti sconosciuti o non utilizzabili sono rifiutati senza scritture parziali | Casi 400/422 e verifica dello stato del database |
| AC03-05 | Codice già usato restituisce 409; due creazioni concorrenti non salvano due commesse con lo stesso codice | Vincolo database e prova concorrente su PostgreSQL |
| AC03-06 | UUID malformato restituisce 400; UUID valido ma assente restituisce 404; contenuto POST non supportato restituisce 415 | Test delle API e richieste Postman pertinenti |
| AC03-07 | Le nuove rotte distinguono 401, 403 e consentito, con autorizzazione di metodo attiva; controlli JWT e diniego predefinito preservati | Test JWT con decoder reale sulle nuove rotte e regressioni dei test tecnici; login reale con production-demo e viewer-demo |
| AC03-08 | GET restituisce gli snapshot persistiti, senza ricostruirli da una fixture modificata | Prova mirata del confine fra lettura persistita e adattatore simulato |
| AC03-09 | Database indisponibile a servizio avviato produce errore 503 comprensibile; dati e segreti non compaiono nel corpo | Prova controllata di indisponibilità/ripristino con attesa limitata; /health resta controllo del processo |
| AC03-10 | Il secondo dataset con quantità 5 è utilizzabile; PF-026/20 non sono vincoli universali | Creazione/rilettura del secondo esempio e fixture non approvata/rifiutata |
| AC03-11 | Produzione usa il proprio database e un ruolo non superutente; volume e connessione sono configurabili | Controllo configurazione, privilegi e prova su database isolato |
| AC03-12 | JAR e verifica completa funzionano su Linux e Windows, con comandi e limiti riproducibili | Wrapper/build/test/effective POM e avvio sui due PC; esiti separati |
| AC03-13 | Collection aggiornata ed export puliti consentono di ripetere i casi assegnati sull'altro PC | Importazione e prove grafiche pertinenti sui due ambienti, distinte da runner automatici |

Il numero di test non è fissato in anticipo. Devono dimostrare i comportamenti richiesti, non rispecchiare le classi. Le prove PostgreSQL saltate per Docker assente non soddisfano i criteri. I 15 test tecnici di TSK-02 sono una base di regressione, non il totale atteso dopo l'incremento.

## Piano dell'incaricato

Presa in carico Federico, 2 dicembre 2026. Piano esecutivo: verificare BOM e immagine; aggiungere database/ruolo e migrazioni; implementare dominio, adattatore, transazione e API protette; testare contratto e guasti su PostgreSQL; provare JAR e persistenza Linux; aggiornare Postman e istruzioni Windows; commit e PR draft verso main per le verifiche manuali residue. Sequenza:
1. Verificare istruzioni, accordi accettati, clone e base; spiegare il percorso e registrare il piano.
2. Controllare dipendenze gestite dal BOM e immagine PostgreSQL, poi preparare database isolato e migrazioni.
3. Realizzare regole, adattatore dei prerequisiti simulati e salvataggio atomico; proteggere il codice con vincolo univoco.
4. Esporre le due API, mappare errori e applicare permessi di metodo oltre ai controlli HTTP.
5. Verificare il comportamento con PostgreSQL reale e regressioni JWT; confezionare un JAR autonomo con le fixture.
6. Aggiornare guida e collection, eseguire prove locali riproducibili e passare a Davide per Windows e review.
7. Portare l'attività In revisione e integrare soltanto dopo esito positivo; registrare la chiusura senza inventare prove non svolte.

Sono scelte esecutive dell'incaricato classi, package coerenti con gli strati, organizzazione delle tabelle, nomi delle migrazioni, tecnica di inclusione delle fixture nell'artefatto e struttura dei test. Non richiedono un'approvazione per ogni file. Le modifiche al contratto o alle decisioni condivise richiedono invece coordinamento.

## Operazioni manuali

- Entrambi: verificare Docker attivo, porte disponibili e Java 25 nell'IDE e nella JVM Maven; non interferire con servizi o database già in uso.
- Federico: guida la prima esecuzione Linux, gli eventuali login interattivi in Postman e la verifica dei dati dopo il riavvio.
- Davide: riproduce build/avvio e casi Postman pertinenti sul proprio Windows e revisiona la consegna.
- L'incaricato prepara export e istruzioni; chi prova registra ciò che ha effettivamente eseguito. Una prova automatica o Linux non certifica un'azione grafica o Windows.
- Arrestare il JAR prima di ricostruirlo; per verificare la persistenza mantenere il volume. Non eseguire cancellazioni di volumi come normale arresto.

Nessun nuovo comando di avvio è dichiarato eseguibile da questa scheda: i comandi correnti sono quelli della guida già verificata. TSK-03 deve aggiornare la guida con i nuovi comandi solo dopo averli provati, comprese quotature PowerShell.

## Evidenze e passaggio di consegne

### Revisioni e ambiente Linux

Presa in carico e piano in `58d632a`; infrastruttura in `07b3b11`; implementazione e test in `9237f9aaca9c1099fdef9dbac36ec389c09db90b`; script PKCE ed export in `f877edff96e4e1a0ca88c41362c7dce1578d0f09`. Base completa nella tabella sopra. I vecchi riferimenti alla preparazione non sono blocchi correnti: PR #7 integrata, PR #8 esclusa dalla base e dalle dipendenze.

Il checkout originale su main contieneva directory `.postman/` e `postman/` non tracciate: conservate. Esecuzione nel worktree isolato `/tmp/protoforge-tsk03`. Prima dell’avvio nessun container attivo e porte 8080/8180/5433 libere; usato progetto Compose `protoforge-tsk03`. Java Temurin 25.0.4.1+1, Maven Wrapper 3.10.2, Docker Engine 29.1.3. Nessun servizio altrui fermato e nessun volume cancellato.

### Verifica tecnica iniziale

Letta la documentazione ufficiale [Boot 4.2, inizializzazione](https://docs.spring.io/spring-boot/4.2/how-to/data-initialization.html), [Testcontainers](https://docs.spring.io/spring-boot/4.2/reference/testing/testcontainers.html) e [coordinate gestite](https://docs.spring.io/spring-boot/4.2/appendix/dependency-versions/coordinates.html), che identifica la linea 4.2.0. Aggiunti starter JPA/Flyway, modulo PostgreSQL Flyway, driver runtime, Testcontainers e supporto test Security; tutti senza override di versione. Il dataset è incluso tramite risorse Maven, senza nuova dipendenza di runtime dedicata.

Effective POM generato con `./mvnw -B verify help:effective-pom -Doutput=target/effective-pom.xml`:

| Componente | Versione risolta |
| --- | --- |
| Spring Data JPA | 4.2.0 |
| Hibernate ORM | 7.4.15.Final |
| Jakarta Persistence API | 3.2.0 |
| PostgreSQL JDBC | 42.7.14 |
| Flyway core / PostgreSQL | 12.11.0 |
| Testcontainers PostgreSQL / JUnit Jupiter | 2.0.5 |

`docker pull postgres:18.7` riuscito. Digest effettivo `sha256:64c8b0d31e4ab6ea665e8426ea406a94bf52de3c05b3a4a8bf713704eefa9328`. Server avviato realmente: `PostgreSQL 18.7 (Debian 18.7-1.pgdg13+5)` su x86_64. Nessun pin sostituito. Compose mantiene il tag accettato; il digest qui identifica l’immagine provata.

Tentato accesso web a Moodle TAASS 3771: URL non accessibile dallo strumento, nessun accesso autenticato attestato in questa esecuzione. Non è stato possibile confrontare nuove pubblicazioni con la ricognizione del 2 dicembre; controllo corso pendente, senza modifiche dedotte allo stack.

### Matrice Linux dei criteri

Le prove automatiche e JAR sotto si riferiscono al codice `9237f9a`; il runner e gli export al contenuto `f877edf`. I login_hint della collection sono stati aggiornati in `fba7b3c`; le successive prove grafiche usano quelle impostazioni con login interno. Il codice del JAR resta quello indicato. Le prove Windows sulla revisione completa approvata sono recepite separatamente sotto. Le conferme grafiche Linux sono quelle personali di Federico; i confronti integrali del runner non sono attribuiti alla richiesta 11.

| Criterio | Evidenza Linux effettiva | Esito e limite |
| --- | --- | --- |
| AC03-01 | Suite HTTP PostgreSQL e script Keycloak reale: POST 201, Location, ID, GET 200 identico | Superato automatico/terminale; GUI Linux 07/08 confermate 201/200, test verdi |
| AC03-02 | Due ID sotto, arresto JAR con SIGTERM, stop/up PostgreSQL con volume conservato, secondo avvio dello stesso JAR e confronto integrale | Superato Linux da terminale e GUI dopo riavvio JAR/DB; per la seconda commessa la GUI 11 controlla stato e quantità |
| AC03-03 | Migrazione su DB vuoto Testcontainers e volume locale nuovo; secondo avvio JAR: Flyway “Schema public is up to date”, Hibernate validate | Superato Linux |
| AC03-04 | Tipi, null/obbligatori/sconosciuti, limiti int32, formati, prerequisiti assenti/rifiutati/incoerenti; conteggio invariato. Vincolo temporaneo sulla tabella lavorazioni forza un errore reale e verifica rollback della commessa | Superato automatico, incluso 500 imprevisto non mascherato da 503; casi GUI 400/422 verdi |
| AC03-05 | POST duplicato 409; due richieste concorrenti sincronizzate: una 201, una 409; una riga e due lavorazioni nel DB | Superato PostgreSQL; GUI Linux 09 confermata 409, test verdi |
| AC03-06 | UUID malformato 400, valido assente 404, text/plain 415 con Problem | Superato automatico, script reale e GUI 400/404/415 verde |
| AC03-07 | 15 regressioni TSK-02 più JWT reali sulle nuove rotte; diniego diretto dei metodi senza autenticazione e con viewer; login PKCE production/viewer sul JAR | Superato automatico/terminale; GUI Linux 04 production 200, 05 viewer 403 e due rifiuti 403 sulle nuove API confermati; GUI 401 senza token e JWT scaduti verdi |
| AC03-08 | Adattatore restituisce nuova specifica alle creazioni successive; GET dell’ID precedente conserva tutti i valori originari | Superato automatico con PostgreSQL, solo prerequisiti simulati |
| AC03-09 | Container Testcontainers in pausa e poi ripristinato; GET e POST 503, attesa complessiva <11s; health 200, 400/401/403/422 preservati. JAR reale con stop/up PostgreSQL: 503, poi 200 identico | Superato Linux automatico/terminale e GUI 503/ripristino; corpo senza SQL/credenziali/stack |
| AC03-10 | Creazione e rilettura quantità 5, revisione 2, altre fixture rifiutate; più commesse possono usare lo stesso preventivo | Superato; GUI Linux 10/11 confermate 201/200, test verdi |
| AC03-11 | Runtime e test usano production_app: rolsuper/rolcreatedb/rolcreaterole false; CREATE DATABASE/ROLE e lettura pg_authid negate nei test. Volume e connessione configurabili | Superato valori Linux provati; personalizzazioni non certificate |
| AC03-12 | Verify: 25 test, 0 errori/fallimenti/saltati, JAR da /tmp e effective POM. Fonte dataset identica ai byte nel JAR | Linux superato; Windows/IDE recepiti nella sezione dedicata |
| AC03-13 | JSON ispezionati senza segreti, token/cookie/risposte salvate; Newman 20 richieste e 36 asserzioni, 0 errori. Federico conferma importazione grafica di entrambi gli export e ambiente selezionato | Runner e percorso grafico Linux confermati verdi; Windows recepito separatamente |

Nella prima suite sono emersi 415 mascherato da 403 nel dispatch errore e rollback su connessione chiusa non tradotto in 503. Correzioni verificate dalla suite completa sopra. I dispatch ERROR interni sono permessi per rendere gli errori; richieste dirette a rotte non previste restano negate. Il 503 classifica solo indisponibilità/connessione, non violazioni di integrità generiche.

### Prova reale di persistenza Linux

JAR costruito prima del primo avvio, nessuna ricostruzione mentre attivo. SHA256 artefatto `9e8a4abbd16c948aaa83948c4517d9b5bcd9f9403bfc0f134f47fca9f8d0c694`; dataset JAR/fonte identico SHA256 `ceabd443265f93118aeb32403be8e3fa042eeb7c0ba53085da88ebc290647daf`. Avvio da `/tmp`, con percorso assoluto al JAR, senza dipendere dalla directory contracts esterna.

`production-smoke.py` supera health, diagnostica 401/malformato/200 production/403 viewer e diniego altra rotta con Keycloak reale. `work-orders-smoke.py --receipt /tmp/tsk03-receipt.json` crea e rilegge:

| Quantità | ID | Codice demo |
| --- | --- | --- |
| 20 | `8394a2d0-0f16-4205-8c87-c280ee0cc5e6` | `SMOKE-398915AB753A40DA89E2` |
| 5 | `4d7eb387-cb3d-4a2c-ae1d-dab6a461af3b` | `SMOKE-BEFAB882E8B945CFA9EC` |

Ricevuta solo locale, senza token. PostgreSQL fermato a JAR attivo: `--unavailable` restituisce due 503 e health 200. Ripristino: `--read` restituisce due 200 con confronto integrale. Poi JAR arrestato ordinatamente, PostgreSQL nuovamente stop/up sul volume `protoforge-tsk03_production-data`, stesso JAR riavviato: `--read` nuovamente 200 e snapshot identici. Log locali `/tmp/tsk03-jar-first.log` e `/tmp/tsk03-jar-restart.log`; suite in `/tmp/tsk03-final-tests.log`, runner in `/tmp/tsk03-newman.log`. Non si versionano log contenenti dettagli tecnici o ricevute.

Il runner Newman 6.2.3 è stato installato solo in `/tmp/protoforge-tsk03-newman`; non è una dipendenza del progetto. Ha eseguito la cartella normale escludendo i due casi JWT scaduto, che richiedono un token prima valido lasciato scadere, e la cartella di guasto, eseguita separatamente con lo script reale. Token demo ottenuti con PKCE e passati al runner solo in memoria, nessun export di ambiente valorizzato. Il runner non certifica la GUI.

### Prove grafiche Linux di Federico

Importati i due export e selezionato l’ambiente demo locale. Login PKCE nella finestra interna di Postman, con Authorize using browser disattivato e callback HTTPS `/v1/callback`: questa modalità evita il ritorno da Firefox rimasto in attesa. I token sono rimasti nei valori locali dell’ambiente; nessun export valorizzato acquisito nel repository.

| Percorso GUI | Esiti confermati |
| --- | --- |
| 04 production / 05 viewer | 200 / 403 |
| 07 creazione / 08 rilettura / 09 duplicato | 201 / 200 / 409, test verdi |
| 10 secondo esempio / 11 rilettura quantità 5 | 201 / 200, test verdi |
| Casi 400/422/404/415 e 401 senza token | Stati attesi e test verdi |
| Due casi 403 sulle nuove API | 403, test verdi |
| JWT realmente scaduto POST/GET | 401, test verdi; token prima valido lasciato scadere e tolleranza superata |
| PostgreSQL fermato a JAR attivo / health | 503 / 200, test verdi |
| Ripristino database e riavvio JAR / 08 / 11 | 200 / 200 / 200, test verdi, ID conservati |

ID creati dalla GUI e riletti dopo il riavvio: `b8639c3e-4d7a-4437-b5be-46017d2deb7f` (quantità 20) e `ae417d61-24d9-4d65-8dae-217da6f9eba2` (quantità 5). Per la prova finale è stato fermato il solo PostgreSQL, mantenendo Keycloak e JAR; dopo il 503 grafico il JAR è stato arrestato ordinatamente e riavviato sul database ripristinato, senza ricostruire l’artefatto o cancellare il volume. Il caso di ripristino e 08 confrontano integralmente lo snapshot della prima commessa con quello conservato nell’ambiente. La richiesta 11 verifica 200 e quantità 5, senza confronto integrale del secondo snapshot: per entrambe le commesse quel confronto è attestato dal runner Python, distinto dalla conferma personale di persistenza nella GUI. Log tecnico locale del nuovo avvio: `/tmp/tsk03-jar-gui-restart.log`.

Durante la diagnosi della 05 un token etichettato viewer-demo conteneva in realtà preferred_username production-demo e ruolo production: il 200 non rappresentava un errore nei permessi. Ripetizione autonoma PKCE dei due utenti: 200 production / 403 viewer. I login_hint distinti precompilano il login, senza assegnare ruoli. Durata access token demo misurata: 300 secondi. Le prime richieste con copie scadute o variabili vuote sono state rifiutate/saltate; dopo aggiornamento delle variabili locali i casi sopra sono stati ripetuti e confermati verdi. Una prova saltata non è conteggiata come riuscita.

### Evidenze Windows e review di Davide

Revisione applicativa completa `60043621e3c5732ec2daa961ae8ce97f6b1607a0`, base `16fa818601ad37dc8fe15f9bfd74e6612f8a85d2`. Fonti lette nel consolidamento del 4 dicembre:

- [Prima review COMMENTED del 2 dicembre](https://github.com/Frero0/ProtoForge/pull/9#pullrequestreview-6155922378): review del codice e prove automatiche Windows già svolte; IDE e percorso grafico ancora pendenti a quella data.
- [Review finale APPROVED del 3 dicembre](https://github.com/Frero0/ProtoForge/pull/9#pullrequestreview-6173491816): stesso head ricontrollato, prove automatiche confermate senza ripeterle inutilmente, conferme personali Windows di Davide che risolvono le pendenze precedenti; AC03-01–AC03-13 soddisfatti nell’ambito concordato.

La prima review resta parte della cronologia; il suo elenco di pendenze non descrive più lo stato corrente. Le evidenze Windows seguenti sono recepite da queste fonti, non sono nuove prove eseguite dal PC Linux nel consolidamento. Le prove automatiche e i controlli dell’artefatto sono riportati nella prima review; IDE e azioni grafiche sono conferme personali di Davide nella finale.

Ambiente riportato: Windows 11 Home amd64 build 26300, Temurin 25.0.5.1+2, Wrapper/Maven 3.10.2, Docker Desktop 4.43.2 / Engine 28.3.2, Compose v2.38.2-desktop.1; Python 3.13.1 tramite `python`, launcher `py` assente; Postman 12.38.6. Patch Java distinta da Linux, senza cambi alla linea 25 accettata. Porte inizialmente libere, nessun container attivo e nessun servizio estraneo fermato.

| Criteri | Evidenza Windows recepita | Esito e provenienza |
| --- | --- | --- |
| AC03-01, AC03-10 | Creazione e rilettura quantità 20 e 5, Location e snapshot; più commesse possono usare il preventivo simulato | Test HTTP e runner Python riportati; 07–11 e relativi stati confermati personalmente in GUI |
| AC03-02 | Stessi ID dopo ripristino e ulteriore riavvio di PostgreSQL e dello stesso JAR, senza rebuild, volume conservato | Runner Python: confronto integrale di entrambi gli snapshot. GUI: persistenza di entrambe confermata; 11 controlla solo 200/quantità 5 |
| AC03-03 | PostgreSQL 18.7 reale Testcontainers, Flyway e Hibernate validate; versione 1 dello schema conservata al riavvio | Verify e avvii riportati nella prima review |
| AC03-04, AC03-06 | Validazione, prerequisiti, assenza di scritture parziali, UUID 400/404, media 415; aggiunti controlli di JSON concatenato/contenuto successivo e quantità 20.0 respinti con 400 | Suite/controlli HTTP riportati; rifiuti previsti confermati anche nella GUI |
| AC03-05 | Duplicato 409, vincolo e concorrenza PostgreSQL, rollback dopo errore reale nelle lavorazioni | Suite e review del codice; duplicato 409 confermato in GUI |
| AC03-07 | Firma, tempi, issuer, audience, ruoli e diniego predefinito; autorizzazione di metodo; precedenza su validazione/dati. Scadenza naturale di token prima valido oltre exp + 60s | Test e controllo automatico con JWT reale riportati; 04/05, nuove API senza token/viewer e JWT scaduti confermati in GUI |
| AC03-08 | GET legge dati persistiti indipendenti dall’adattatore modificato | Suite PostgreSQL e review del confine transazionale |
| AC03-09 | Solo PostgreSQL fermato a JAR attivo: due 503, health 200; ripristino: due 200 e snapshot identici | Runner Python riportato; guasto, health e ripristino confermati personalmente anche in GUI |
| AC03-11 | Runtime production_app senza SUPERUSER/CREATEDB/CREATEROLE; schema e dati propri, script LF e volume conservati | Controlli riportati nella prima review, senza cancellazione di volumi |
| AC03-12 | Verify/effective POM e JAR autonomo da directory esterna; Java 25 nell’IDE VS Code per production e nel terminale integrato, Maven 3.10.2 | Build: 25 test, 0 fallimenti/errori/saltati. IDE/terminale confermati personalmente nella finale |
| AC03-13 | Importazione e ambiente demo conservando la copia precedente, Client ID corretto come da guida, percorso grafico completo e pulizia finale di token/cookie/variabili temporanee | Importazione riportata nella prima review; esecuzione e pulizia confermate personalmente nella finale. Nessun Newman su Windows |

Effective POM dichiarato coerente con le versioni risolte sopra e senza override. Il primo tentativo di verify fu fermato da un 401 Docker Hub su Ryuk: non è una verifica applicativa superata. Dopo il ripristino dei pull è stata eseguita la verify completa; il package preliminare con test saltati servì soltanto a ispezionare l’artefatto, prima della verifica completa e dell’avvio.

Davide riporta la stessa immagine/digest PostgreSQL, lo stesso SHA256 JAR e lo stesso hash del dataset già registrati nella sezione Linux; dataset nel JAR identico byte per byte alla fonte e script di inizializzazione LF conservati. Sono riscontri dell’artefatto riportati nella review, non una nuova build effettuata in questo consolidamento.

Gli script `production-smoke.py` e `work-orders-smoke.py` sono stati eseguiti con PKCE reale e token solo in memoria. ID Windows del runner: `d5bae088-a5fe-428d-b4c4-51b4fa252237` (20) e `ae066240-fc04-4ce6-98e8-06c40693d262` (5). Entrambi gli snapshot sono stati confrontati integralmente dopo guasto/ripristino e dopo riavvio JAR/DB. La verifica grafica 11 è più limitata: il suo esito verde non prova da solo l’identità integrale del secondo snapshot. Nessun Newman è stato eseguito su Windows; il runner Newman registrato sopra appartiene soltanto a Linux.

I tentativi preliminari con autenticazione da correggere o token scaduti non sono conteggiati come riusciti. I due 400 iniziali menzionati durante quei tentativi non sono stati diagnosticati separatamente e non attestano un rifiuto viewer: tale rifiuto è provato dai successivi 403 confermati. I casi richiesti sono stati ripetuti con gli esiti attesi.

<a id="consolidamento-documentale-del-4-dicembre-e-prossimo-controllo"></a>

### Consolidamento documentale del 4 dicembre (storico precedente al merge)

Alla consegna del consolidamento, la [PR #9](https://github.com/Frero0/ProtoForge/pull/9) era draft e TSK-03 In revisione. L’approvazione allora disponibile riguardava `60043621e3c5732ec2daa961ae8ce97f6b1607a0`; il nuovo head `a1ddfd36148539e8cdf690b0bf94f55aefe542fc` richiedeva ancora controllo positivo. Questa era la condizione precedente all’approvazione finale e al merge registrati sotto.

Piano del consolidamento, conservato come storico: consolidare le evidenze e correggere solo la documentazione corrente; pubblicare il nuovo SHA e diff per il controllo finale. Dopo approvazione su quello SHA, ricontrollare remoto, review/thread, controlli e compatibilità con main, rendere la PR pronta e fare squash vincolato allo SHA controllato. Verificare contenuti integrati e parent, registrando il commit effettivo di main. Solo allora aprire la chiusura documentale; PR #8 resta separata e non è una dipendenza. Le fasi successive di allineamento e preparazione TSK-04 attendono le review e integrazioni previste.

Il checkout originale conserva le directory Postman non tracciate. Il worktree temporaneo di esecuzione non esiste più; per il consolidamento è usato `/tmp/protoforge-tsk03-consolidamento`, senza rimuovere le vecchie registrazioni Git. I riferimenti ai log temporanei sopra restano evidenze storiche: non se ne attesta la disponibilità attuale. Nessuna operazione su JAR, servizi o volumi in questo consolidamento.

Verifica di invarianza rispetto all’applicativo approvato: modifiche ammesse solo ai Markdown di scheda, BOARD, STATE, indice, sviluppo, architettura e procedura Postman. `backend/`, `infra/`, `contracts/`, `tools/testing/` ed export JSON Postman devono restare identici, inclusi modi file. Alberi Git di riferimento:

| Percorso | Tree Git a 6004362 |
| --- | --- |
| backend | `4a26781e53574f7e80f51e9e313046d763996ac3` |
| infra | `00552a01bc38e314ac8835e74fe42fafb07cabe7` |
| contracts | `66a772e4fb915e54d03f4da633f567cfbb8f16aa` |
| tools/testing | `45f4bc21f740aaf729d9d94c7d6f5e0779b1ae86` |

Controllo documentale eseguito: diff limitato ai sette Markdown previsti, invarianza dei percorsi applicativi ed export, 83 collegamenti locali/anchor e 15 tabelle verificati, blocchi codice chiusi e diff senza errori di whitespace. Il confronto degli alberi Git viene confermato sul commit pubblicato. Nessuna nuova build o prova applicativa: il cambiamento è esclusivamente documentale.

Il controllo Moodle autenticato resta aperto, distinto dall’accettazione applicativa: nessuna nuova ricognizione attestata oltre quella del 2 dicembre. Prima di proporre Pronta la futura TSK-04 occorre valutarne esplicitamente l’effetto sulle dipendenze; le proposte non diventano decisioni accettate automaticamente.

### Integrazione applicativa verificata il 4 dicembre

La [review finale APPROVED di Davide](https://github.com/Frero0/ProtoForge/pull/9#pullrequestreview-6187417324) riguarda `a1ddfd36148539e8cdf690b0bf94f55aefe542fc`, coincidente con l’head effettivo della PR al controllo prima del merge. Approva il solo consolidamento rispetto all’applicativo già approvato, conserva la cronologia delle due review Windows e conferma l’identità di tutti gli altri blob e modi file. Non aggiunge nuove prove applicative.

Ricontrollati sul remoto: PR aperta, review riferita allo SHA corretto, nessun thread di review, main invariato alla base attesa, compatibilità CLEAN. Main non aveva protezione né regole attive e non risultavano check obbligatori; il controllo disponibile GitGuardian Security Checks era completato SUCCESS sullo stesso head. Nessun blocco aggirato. La PR è stata resa pronta e le condizioni sono state ricontrollate prima dello squash, eseguito con expected_head_sha uguale allo SHA approvato. Nessuna eliminazione di branch o worktree.

| Riscontro | Valore verificato |
| --- | --- |
| PR applicativa | [#9 integrata con squash](https://github.com/Frero0/ProtoForge/pull/9) |
| Head finale approvato e integrato | `a1ddfd36148539e8cdf690b0bf94f55aefe542fc` |
| Commit effettivo su main | `cde258bf430dafb60efe96b0edeee51f60d67800` |
| Unico parent del commit di main | `16fa818601ad37dc8fe15f9bfd74e6612f8a85d2` |
| Tree dell’head approvato e del commit integrato | `d8dd7bb1ddb0e5013ce7b22ebc4dd16a5087dccb` |

Dopo il merge, fetch di main e confronto integrale dei contenuti: alberi identici e diff vuoto tra commit integrato e head approvato. Verificato anche l’unico parent; lo stato merged della PR non è stato usato da solo come prova dell’integrazione. Codice, configurazioni, migrazioni, fixture, contratti, script ed export restano quelli verificati e approvati. Nessuna build ripetuta né intervento su JAR, servizi o volumi per questa integrazione.

<a id="chiusura-documentale-proposta-e-consegna-a-davide"></a>

### Proposta di chiusura documentale (storico prima del merge #10)

Base effettiva del branch `docs/tsk-03-chiusura`: main aggiornato `cde258bf430dafb60efe96b0edeee51f60d67800`, dopo verifica del merge. Checkout separato `/tmp/protoforge-tsk03-chiusura`; conservati clone principale, directory Postman locali, branch e worktree precedenti.

La [PR di chiusura documentale #10](https://github.com/Frero0/ProtoForge/pull/10) propone nel registro e in STATE la registrazione Conclusa di TSK-03, avendo criteri soddisfatti, review e integrazione applicativa verificate. La registrazione di chiusura è un aggiornamento documentale separato, ancora In revisione e non ancora integrato su main. Le matrici e le evidenze sopra restano valide e distinte: Linux/Windows, test automatici, runner e conferme personali; il confronto integrale del secondo snapshot appartiene al runner Python e non alla sola richiesta grafica 11. Nessun Newman attribuito a Windows.

Ambito della chiusura: solo Markdown di BOARD, STATE, scheda, indice, sviluppo e architettura per registrare review/merge e correggere i riferimenti correnti. Controlli documentali eseguiti: diff limitato ai sei Markdown previsti, 78 collegamenti locali/anchor, 15 tabelle, blocchi codice e whitespace senza errori. Invarianza dei percorsi applicativi rispetto alla base; il controllo di tutti i blob e modi file viene confermato sul commit consegnato. Nessuna nuova prova applicativa necessaria o eseguita. Davide controlla il nuovo head e la coerenza con il main integrato; questa PR non viene integrata senza la review pertinente.

PR #8 resta separata: la sua review e integrazione seguiranno nel piano, senza bloccare TSK-03. TSK-04 non è iniziata né dichiarata Pronta; il controllo Moodle autenticato resta aperto e distinto, senza nuova esecuzione attestata. L’allineamento dell’altro PC dovrà essere verificato da chi lo esegue, non è certificato qui.

### Chiusura documentale integrata e stato finale

TSK-03 è **Conclusa**. La registrazione proposta nella sezione storica precedente è stata approvata da Davide nella [review 6187681852](https://github.com/Frero0/ProtoForge/pull/10#pullrequestreview-6187681852) e integrata con [PR #10](https://github.com/Frero0/ProtoForge/pull/10). Le frasi di quella proposta relative a review/integrazione ancora pendenti descrivono il momento precedente al merge, non una pendenza attuale.

| Riscontro del 4 dicembre | Valore verificato |
| --- | --- |
| Head approvato PR #10 | `3c4a647442aed7db1a42639b86094e56d6e6e7a2` |
| Commit squash della chiusura su main | `f21074ea8f27b6070abb5d9107e4a3abeeda47a0` |
| Unico parent | `cde258bf430dafb60efe96b0edeee51f60d67800` |
| Tree del commit integrato e dell’head approvato | `4a1dce47b3e60e9d46355ba1986f97457b61b940` |

Ricontrollati head remoto e approvazione sullo stesso SHA, nessun thread aperto, compatibilità CLEAN e GitGuardian SUCCESS riferito all’head esatto; nessuna regola o check obbligatorio attivo su main. Squash vincolato allo SHA approvato, seguito da fetch, controllo dell’unico parent e confronto integrale: diff vuoto e tree identici. Nessuna build o prova applicativa ripetuta; nessun intervento su servizi o volumi.

Main del clone locale di Federico aggiornato con fast-forward a `f21074e`, con file tracciati puliti e 66 elementi delle directory Postman locali conservati per contenuto e modo. Branch e worktree esistenti non eliminati. Questo riscontro vale soltanto per tale PC.

Il controllo post-merge ha rilevato frasi correnti residue che presentavano ancora la PR #10 come In revisione/non integrata: la correzione riguarda esclusivamente la loro sostituzione con lo stato effettivo e la qualificazione della proposta precedente come storico. Non riapre TSK-03 e non cambia l’applicativo né il corpo delle evidenze. Moodle autenticato resta aperto; PR #8 resta separata; TSK-04 resta non avviata e non Pronta.
