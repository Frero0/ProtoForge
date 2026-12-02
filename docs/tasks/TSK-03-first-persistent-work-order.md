---
stato_documento: consegna-in-revisione
aggiornato: 2026-12-02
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

### Matrice dei criteri

Le prove automatiche e JAR sotto si riferiscono al codice `9237f9a`; il runner e gli export al contenuto `f877edf`. I login_hint della collection sono stati aggiornati in `fba7b3c`; le successive prove grafiche usano quelle impostazioni con login interno. Il codice del JAR resta quello indicato. Windows resta da provare da Davide.

| Criterio | Evidenza Linux effettiva | Esito e limite |
| --- | --- | --- |
| AC03-01 | Suite HTTP PostgreSQL e script Keycloak reale: POST 201, Location, ID, GET 200 identico | Superato automatico/terminale; GUI Linux 07/08 confermate 201/200, test verdi |
| AC03-02 | Due ID sotto, arresto JAR con SIGTERM, stop/up PostgreSQL con volume conservato, secondo avvio dello stesso JAR e confronto integrale | Superato Linux da terminale e GUI dopo riavvio JAR/DB; Windows pendente |
| AC03-03 | Migrazione su DB vuoto Testcontainers e volume locale nuovo; secondo avvio JAR: Flyway “Schema public is up to date”, Hibernate validate | Superato Linux |
| AC03-04 | Tipi, null/obbligatori/sconosciuti, limiti int32, formati, prerequisiti assenti/rifiutati/incoerenti; conteggio invariato. Vincolo temporaneo sulla tabella lavorazioni forza un errore reale e verifica rollback della commessa | Superato automatico, incluso 500 imprevisto non mascherato da 503; casi GUI 400/422 verdi |
| AC03-05 | POST duplicato 409; due richieste concorrenti sincronizzate: una 201, una 409; una riga e due lavorazioni nel DB | Superato PostgreSQL; GUI Linux 09 confermata 409, test verdi |
| AC03-06 | UUID malformato 400, valido assente 404, text/plain 415 con Problem | Superato automatico, script reale e GUI 400/404/415 verde |
| AC03-07 | 15 regressioni TSK-02 più JWT reali sulle nuove rotte; diniego diretto dei metodi senza autenticazione e con viewer; login PKCE production/viewer sul JAR | Superato automatico/terminale; GUI Linux 04 production 200, 05 viewer 403 e due rifiuti 403 sulle nuove API confermati; GUI 401 senza token e JWT scaduti verdi |
| AC03-08 | Adattatore restituisce nuova specifica alle creazioni successive; GET dell’ID precedente conserva tutti i valori originari | Superato automatico con PostgreSQL, solo prerequisiti simulati |
| AC03-09 | Container Testcontainers in pausa e poi ripristinato; GET e POST 503, attesa complessiva <11s; health 200, 400/401/403/422 preservati. JAR reale con stop/up PostgreSQL: 503, poi 200 identico | Superato Linux automatico/terminale e GUI 503/ripristino; corpo senza SQL/credenziali/stack |
| AC03-10 | Creazione e rilettura quantità 5, revisione 2, altre fixture rifiutate; più commesse possono usare lo stesso preventivo | Superato; GUI Linux 10/11 confermate 201/200, test verdi |
| AC03-11 | Runtime e test usano production_app: rolsuper/rolcreatedb/rolcreaterole false; CREATE DATABASE/ROLE e lettura pg_authid negate nei test. Volume e connessione configurabili | Superato valori Linux provati; personalizzazioni non certificate |
| AC03-12 | Verify: 25 test, 0 errori/fallimenti/saltati, JAR da /tmp e effective POM. Fonte dataset identica ai byte nel JAR | Linux superato; Windows/IDE da attestare |
| AC03-13 | JSON ispezionati senza segreti, token/cookie/risposte salvate; Newman 20 richieste e 36 asserzioni, 0 errori. Federico conferma importazione grafica di entrambi gli export e ambiente selezionato | Runner e percorso grafico Linux confermati verdi; Windows pendente |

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

ID creati dalla GUI e riletti dopo il riavvio: `b8639c3e-4d7a-4437-b5be-46017d2deb7f` (quantità 20) e `ae417d61-24d9-4d65-8dae-217da6f9eba2` (quantità 5). Per la prova finale è stato fermato il solo PostgreSQL, mantenendo Keycloak e JAR; dopo il 503 grafico il JAR è stato arrestato ordinatamente e riavviato sul database ripristinato, senza ricostruire l’artefatto o cancellare il volume. Il caso di ripristino e 08 confrontano lo snapshot con quello conservato nell’ambiente. Log tecnico locale del nuovo avvio: `/tmp/tsk03-jar-gui-restart.log`.

Durante la diagnosi della 05 un token etichettato viewer-demo conteneva in realtà preferred_username production-demo e ruolo production: il 200 non rappresentava un errore nei permessi. Ripetizione autonoma PKCE dei due utenti: 200 production / 403 viewer. I login_hint distinti precompilano il login, senza assegnare ruoli. Durata access token demo misurata: 300 secondi. Le prime richieste con copie scadute o variabili vuote sono state rifiutate/saltate; dopo aggiornamento delle variabili locali i casi sopra sono stati ripetuti e confermati verdi. Una prova saltata non è conteggiata come riuscita.

### Consegna a Davide e operazioni residue

Consegna disponibile nella [PR draft #9](https://github.com/Frero0/ProtoForge/pull/9), da `feat/production-work-orders` verso main. Il registro è In revisione; nessun merge effettuato. Le prove Linux automatiche, da terminale e grafiche sono completate nei limiti distinti sopra.

Davide deve ripetere verify/effective POM con Docker, avvio JAR, login, POST/GET/errori, riavvio e guasto/ripristino con volume mantenuto, poi revisionare codice e contratto. Usare [sviluppo e quotature PowerShell](../development.md#ripetizione-windows--da-eseguire-da-davide) e [procedura Postman](../../tools/postman/README.md#prima-commessa--tsk-03). Windows e la relativa configurazione IDE non sono attestati da Linux. Annotare SHA provato, esiti e limiti qui; non segnare Conclusa prima di review e integrazione.

Resta da ricontrollare Moodle con accesso autenticato per confrontare eventuali nuove pubblicazioni. La PR rimane draft per le verifiche di consegna Windows ancora necessarie. Il JAR e lo stack locale sono lasciati attivi dopo il ripristino, con il volume conservato; non esportare i token usati durante le prove.
