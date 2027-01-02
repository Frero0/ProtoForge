---
stato: riserva-materiali-verificata-su-linux
aggiornato: 2027-01-02
---
# Ambiente di sviluppo

## Punto di partenza

Il primo servizio è in `backend/services/production/`. Build, avvio e verifiche degli accessi sono stati eseguiti sul PC Linux di Federico e sul PC Windows di Davide; le schede [TSK-02](tasks/TSK-02-bootstrap-production.md#evidenze) e [TSK-03](tasks/TSK-03-first-persistent-work-order.md#evidenze-windows-e-review-di-davide) conservano revisioni provate, comandi, esiti e limiti distinti per bootstrap e prima commessa. Le evidenze Windows di TSK-03 provengono dalle review di Davide; le conferme personali di IDE e GUI sono distinte dai test e dai runner. Gli [inventari](environments/federico.md) restano fotografie storiche, distinte dalle prove applicative.

Le versioni comuni sono quelle di [ADR-0003](adr/0003-versioni-bootstrap-proposta.md). Servono Temurin Java 25, Docker con daemon attivo, Compose v2 e accesso HTTPS ai repository delle distribuzioni. Maven viene richiamato dal Wrapper: non occorre uniformare il Maven globale. Il primo avvio può scaricare distribuzione e dipendenze. Provenienza e checksum sono in [SOURCES](../context/SOURCES.md#verifica-esecutiva-del-bootstrap-tsk-02).

Ogni persona usa il proprio clone. Leggere AGENTS, INDEX, STATE e la scheda assegnata; aggiornare main e creare un branch dedicato. Lavori simultanei richiedono checkout separati. Nell’IDE aprire il servizio e verificare manualmente il JDK del progetto e la JVM usata da Maven: entrambi Java 25. In VS Code aprire la cartella che contiene il POM del servizio e usare **Ctrl+Shift+P → Java: Configure Java Runtime**, controllando la riga production; il comando è descritto nella [guida ufficiale](https://code.visualstudio.com/docs/java/java-project#_configure-runtime-for-projects). Se la finestra è in Restricted Mode, aprire la gestione della fiducia e rendere attendibile la sola cartella del servizio conosciuta: il supporto Java deve poter importare il progetto. Nel terminale integrato verificare anche `./mvnw -version`. Il Java rilevato da un terminale esterno non certifica la configurazione dell’editor. Non versionare impostazioni personali dell’IDE.

## Costruzione e test

Dalla radice del clone:

```bash
cd backend/services/production
./mvnw -version
./mvnw -B verify help:effective-pom -Doutput=target/effective-pom.xml
```

`verify` richiede Docker attivo, avvia PostgreSQL 18.7 isolato con Testcontainers, applica Flyway e valida il mapping Hibernate; esegue i test HTTP e produce `target/production-0.0.1-SNAPSHOT.jar`, eseguibile con Java. L'effective POM resta un file generato in target, non va versionato. I test avviano un server HTTP per le chiavi pubbliche di prova e firmano JWT RSA: usano i controlli reali del resource server e non richiedono Keycloak o credenziali esterne. Le prove persistenti richiedono Docker e falliscono se non è disponibile.

Su PowerShell, dalla stessa directory, usare `.\mvnw.cmd` al posto di `./mvnw`, per esempio:

```powershell
.\mvnw.cmd -version
.\mvnw.cmd -B verify help:effective-pom '-Doutput=target/effective-pom.xml'
```

Questi comandi PowerShell, con l'argomento di output quotato, sono stati provati con successo sul PC Windows di Davide; i comandi Bash sono stati provati sul PC Linux di Federico. Non ricostruire il JAR mentre è in esecuzione: arrestarlo, costruire e poi riavviarlo.

## Keycloak locale

Dalla radice, verificare che 8180 (Keycloak), 5433 (PostgreSQL), 8080 e 9090 (Produzione, REST e gRPC) siano libere. Su Linux è stato usato `ss -ltn`; su Windows controllare con `Get-NetTCPConnection -State Listen`. Non arrestare servizi altrui per liberare porte.

```bash
docker compose -p protoforge-tsk03 -f infra/compose.yaml config --quiet
docker compose -p protoforge-tsk03 -f infra/compose.yaml up -d --wait --wait-timeout 180
docker compose -p protoforge-tsk03 -f infra/compose.yaml ps
```

Compose avvia Keycloak e PostgreSQL; `--wait` attende il controllo di disponibilità. Il servizio Java si avvia separatamente. La pagina locale è `http://localhost:8180`, il realm è `protoforge-local`, l'emittente atteso `http://localhost:8180/realms/protoforge-local`. L'immagine fissata è `quay.io/keycloak/keycloak:26.8.2`, scelta dalla pagina ufficiale e scaricata realmente: non usare latest.

Sono dati pubblici di dimostrazione: amministratore `admin-local` / `admin-local-only`; utenti `production-demo` e `viewer-demo`, entrambi con password `demo-local-only`. Solo il primo ha il ruolo realm `production`. Il client pubblico `protoforge-postman` usa Authorization Code con PKCE S256, senza client secret, password grant, implicit flow o service account. Il mapper aggiunge audience `protoforge-production` agli access token di entrambi gli utenti: l'assenza del ruolo deve dare 403, non un errore di audience.

Questa configurazione usa start-dev, HTTP e database H2 interno al container; è destinata soltanto al PC locale. La porta è pubblicata su loopback; il database applicativo è il PostgreSQL separato descritto sotto; il deploy finale resta successivo. Le credenziali dimostrative non vanno riutilizzate per account reali.

## Avvio e arresto di Produzione

Dalla directory `backend/services/production/`:

```bash
java -jar target/production-0.0.1-SNAPSHOT.jar
```

Attendere `Started ProductionApplication`. Il servizio ascolta su `127.0.0.1:8080`. Da un altro terminale:

```bash
curl http://127.0.0.1:8080/health
```

La risposta è `200` con `{"status":"UP"}`. Non descrive la disponibilità di Keycloak o PostgreSQL. La diagnostica è `GET /api/production/diagnostics`: richiede un JWT con firma, tempi, issuer e audience validi e ruolo `production` in `realm_access.roles`. L'esito ammesso è `200` con `{"service":"production"}`. La [scheda](tasks/TSK-02-bootstrap-production.md#risultati-da-verificare) definisce l'intera matrice; la [procedura Postman](../tools/postman/README.md) permette di ripeterla. Sono consentite anche le due API di commessa di TSK-03 con ruolo production; le rotte non previste vengono negate per impostazione predefinita. Il servizio non crea token e non usa sessioni o login form.

Per arrestare Java in primo piano usare Ctrl+C; è stato verificato anche SIGTERM con arresto ordinato sul PC Linux. Dalla radice, fermare e rimuovere soltanto lo stack dimostrativo:

```bash
docker compose -p protoforge-tsk03 -f infra/compose.yaml down
```

Il volume PostgreSQL viene conservato da `down`: non aggiungere `-v` o `--volumes`. Per Keycloak non ci sono volumi persistenti: `down` rimuove i dati demo contenuti nel container. Al successivo `up` il realm viene ricreato dal JSON versionato. Per applicare modifiche al JSON a un realm già importato serve ricreare lo stack; un semplice restart non sovrascrive il realm. I token ottenuti prima della ricreazione vanno sostituiti.

## Porte e configurazione personale

`infra/.env.example` elenca le variabili Compose. Per personalizzarle copiare il file in `infra/.env` (ignorato da Git) e passarlo esplicitamente con `docker compose --env-file infra/.env -f infra/compose.yaml ...`. Le alternative di porta vanno concordate localmente e provate: non sono comprese nella prova dei valori predefiniti.

| Variabile | Valore predefinito | Dove si applica |
| --- | --- | --- |
| KEYCLOAK_PORT | 8180 | Compose: porta esterna e hostname emittente |
| KEYCLOAK_ADMIN_USER / KEYCLOAK_ADMIN_PASSWORD | Valori dimostrativi sopra | Bootstrap amministratore Keycloak |
| PRODUCTION_ADDRESS | 127.0.0.1 | Ambiente del processo Java |
| PRODUCTION_PORT | 8080 | Ambiente del processo Java |
| PRODUCTION_GRPC_PORT | 9090 | Ambiente del processo Java; vedere [TSK-16](#specifica-della-commessa-con-grpc--tsk-16) |
| KEYCLOAK_ISSUER | http://localhost:8180/realms/protoforge-local | Ambiente Java; cambiare insieme alla porta Keycloak |
| PRODUCTION_AUDIENCE | protoforge-production | Ambiente Java; deve corrispondere al mapper del realm |

Le variabili in `.env` Compose non vengono automaticamente esportate nel terminale Java. Se si cambia porta, aggiornare anche issuer/baseUrl nell'ambiente Postman e negli argomenti della prova da terminale. Conservare `localhost` nell'issuer: `127.0.0.1` identifica lo stesso PC ma è una stringa issuer diversa.

## Prova riproducibile da terminale

Con Keycloak e il JAR avviati, dalla radice:

```bash
python3 tools/testing/production-smoke.py
```

Richiede Python 3 con sola libreria standard; su Windows usare l'interprete Python 3 disponibile (sul PC di Davide `python` 3.13.1; il launcher `py` non è installato). Questo requisito serve solo alla prova facoltativa da terminale, non a build o avvio Java. Lo script effettua il normale flusso Authorization Code con PKCE e login dei due utenti demo, controlla il parametro state e usa token reali solo in memoria. Gestisce i cookie Secure su localhost come un browser; non modifica Keycloak o i controlli JWT. Non usa password grant. Per porte diverse vedere `--help`. La prova grafica Postman rimane distinta.

## Passaggio di consegne

TSK-02 è conclusa dopo le prove sui due PC, l'approvazione di Davide e l'integrazione della PR #4 su main. La scheda conserva le evidenze e distingue le prove automatiche da quelle grafiche. TSK-03 realizza le due API di commessa, con evidenze e limiti nella propria scheda. Il frontend è descritto [più avanti](#base-react-e-login-locale--tsk-05); i login esterni sono nella sezione [Accesso completo](#accesso-completo--tsk-14). Le prove Windows del 2 dicembre e le conferme manuali del 3 dicembre sono recepite nella scheda TSK-03; l’applicativo e il consolidamento sono approvati e integrati tramite PR #9. La scheda registra il commit effettivo e la verifica dei contenuti; la chiusura documentale è stata approvata e integrata con PR #10 e TSK-03 è Conclusa.

## PostgreSQL e prima commessa — TSK-03

Lo stack locale usa `postgres:18.7`. Il volume `protoforge-tsk03_production-data` monta `/var/lib/postgresql`, percorso previsto dall'immagine 18. Il nome del progetto Compose separa questo volume da altri stack. Lo script `infra/postgres/10-production.sh` inizializza solo un volume nuovo: crea database `production` e ruolo `production_app` proprietario, senza SUPERUSER, CREATEDB o CREATEROLE. Il JAR usa questo ruolo; `postgres_admin` inizializza e amministra il server. Sono credenziali pubbliche esclusivamente dimostrative.

Flyway applica `V1__work_orders.sql`; Hibernate usa `ddl-auto=validate`. Non esiste un seed di commesse. Il dataset di prerequisiti ha una sola fonte, `contracts/production/work-orders-demo-data.json`: Maven lo copia nel JAR sotto `demo/`. Per cambiare la fixture ricostruire il JAR dopo averlo fermato; le commesse già salvate conservano gli snapshot originali.

| Variabile | Default | Uso |
| --- | --- | --- |
| PRODUCTION_DB_PORT | 5433 | Porta Compose su loopback |
| PRODUCTION_DB_NAME | production | Database creato al primo avvio del volume |
| PRODUCTION_DB_USER | production_app | Ruolo Compose e username Java |
| PRODUCTION_DB_PASSWORD | production-local-only | Password demo Compose e Java |
| POSTGRES_ADMIN_USER | postgres_admin | Solo inizializzazione/amministrazione Compose |
| POSTGRES_ADMIN_PASSWORD | admin-db-local-only | Solo Compose, mai nel processo Java |
| PRODUCTION_DB_URL | jdbc:postgresql://127.0.0.1:5433/production?connectTimeout=1&socketTimeout=3&cancelSignalTimeout=1 | Connessione del processo Java (valori ridotti da TSK-04) |

Le variabili Compose non vengono esportate al JAR. Se cambiano porta/nome del database, impostare anche `PRODUCTION_DB_URL` nel terminale Java; mantenere i timeout JDBC. In Bash usare `export PRODUCTION_DB_URL='jdbc:postgresql://127.0.0.1:5433/production?connectTimeout=1&socketTimeout=3&cancelSignalTimeout=1'`; in PowerShell `$env:PRODUCTION_DB_URL = 'jdbc:postgresql://127.0.0.1:5433/production?connectTimeout=1&socketTimeout=3&cancelSignalTimeout=1'`. Le password e gli utenti impostati all'inizializzazione rimangono nel volume: cambiare `.env` dopo il primo avvio non modifica i ruoli esistenti.

Con connessione predefinita il pool attende al massimo 1 secondo per una connessione; il driver limita connessione e invio della cancellazione a 1 secondo e lettura socket a 3. Questi valori, ridotti da TSK-04 per rispettare i budget della riserva, sostituiscono i 2 secondi provati in TSK-03. A processo avviato, un guasto di connessione restituisce `503 DATABASE_UNAVAILABLE`; `/health` descrive solo il processo. All'avvio senza database Flyway fallisce esplicitamente.

### Prova Linux riproducibile

Con stack e JAR avviati, dalla radice del clone:

```bash
python3 tools/testing/production-smoke.py
python3 tools/testing/work-orders-smoke.py --receipt /tmp/tsk03-receipt.json
```

La prima prova conserva le regressioni tecniche; la seconda usa login PKCE con i due utenti demo e verifica 201/200/400/401/403/404/409/415/422, creando due codici nuovi. La ricevuta contiene solo ID e snapshot demo: non contiene token e non va committata. Scegliere un percorso nuovo a ogni nuova prova; lo script rifiuta la sovrascrittura. Per rileggerla, anche dopo la scadenza del vecchio token:

```bash
python3 tools/testing/work-orders-smoke.py --receipt /tmp/tsk03-receipt.json --read
```

Per verificare la persistenza: fermare il JAR con Ctrl+C, quindi dalla radice:

```bash
docker compose -p protoforge-tsk03 -f infra/compose.yaml stop postgres
docker compose -p protoforge-tsk03 -f infra/compose.yaml up -d --wait --wait-timeout 60 postgres
```

Riavviare lo stesso JAR e ripetere `--read`: gli stessi ID devono restituire gli stessi snapshot. Per provare il guasto a processo avviato, lasciare il JAR attivo, eseguire `stop postgres`, poi `--unavailable` al posto di `--read` (attesi 503 e health 200). Ripristinare con `up -d --wait --wait-timeout 60 postgres` e ripetere `--read`. `compose start --wait` non è supportato dalla versione locale: usare il comando `up` indicato. Non cancellare volumi.

Le prove automatiche verificano anche concorrenza, rollback dopo errore di scrittura delle lavorazioni, snapshot a fixture cambiata, privilegi e matrice JWT con decoder reale. Il JAR è stato avviato da `/tmp`, senza directory di fixture esterna. Evidenze e revisioni sono nella scheda TSK-03.

<a id="ripetizione-windows--da-eseguire-da-davide"></a>

### Ripetizione Windows — verificata da Davide

Le review di Davide attestano build e runner Windows il 2 dicembre 2026 e conferme personali di IDE/Postman il 3 dicembre, sul commit `60043621e3c5732ec2daa961ae8ce97f6b1607a0`. [Evidenze e limiti](tasks/TSK-03-first-persistent-work-order.md#evidenze-windows-e-review-di-davide) sono nella scheda autorevole. I comandi seguenti restano disponibili per ripetere la verifica; non sono stati rieseguiti durante il consolidamento documentale del 4 dicembre. Da un checkout del branch consegnato, con Docker Desktop attivo e porte libere, verificare Java 25 sia in IDE sia con `.\mvnw.cmd -version`. Dalla radice:

```powershell
Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -in 8080,8180,5433 }
Set-Location backend/services/production
.\mvnw.cmd -B verify help:effective-pom '-Doutput=target/effective-pom.xml'
Set-Location ../../..
docker compose -p protoforge-tsk03 -f infra/compose.yaml config --quiet
docker compose -p protoforge-tsk03 -f infra/compose.yaml up -d --wait --wait-timeout 180
java -jar '.\backend\services\production\target\production-0.0.1-SNAPSHOT.jar'
```

Da un secondo terminale PowerShell alla radice, con Python 3 disponibile:

```powershell
$receipt = Join-Path $env:TEMP ('protoforge-tsk03-' + [guid]::NewGuid().ToString() + '.json')
python tools/testing/production-smoke.py
python tools/testing/work-orders-smoke.py --receipt "$receipt"
```

Conservare il valore di `$receipt` e gli ID. Fermare il JAR con Ctrl+C nel primo terminale, riavviare PostgreSQL con gli stessi due comandi Compose della prova Linux, riavviare lo stesso JAR, poi nel secondo terminale:

```powershell
python tools/testing/work-orders-smoke.py --receipt "$receipt" --read
```

Ripetere anche `stop postgres` a JAR attivo, `--unavailable`, ripristino con `up --wait` e `--read`. Importare i JSON Postman e seguire la procedura grafica, senza considerare lo script equivalente alla GUI. Registrare commit, JVM, esito build/test (nessuno saltato), effective POM, ID, riavvio e richieste grafiche nella scheda TSK-03. I file shell di inizializzazione hanno LF tramite `.gitattributes`; non convertirli in CRLF.

## Magazzino e riserva materiali — TSK-04

Magazzino è il secondo servizio, in `backend/services/inventory/`, con database `inventory` e ruolo `inventory_app` propri sulla stessa istanza PostgreSQL di Produzione. Nessuno dei due ruoli può connettersi al database dell'altro. Produzione chiede la riserva dell'intero fabbisogno con un token applicativo ottenuto da Keycloak con client credentials; le regole sono nell'[ADR-0005](adr/0005-riserva-materiali-proposta.md) e nel [contratto](../contracts/material-reservations/README.md). Evidenze, matrice dei criteri e limiti sono nella [scheda TSK-04](tasks/TSK-04-material-reservations.md).

I comandi di questa sezione sono stati eseguiti il 6 dicembre 2026 sul PC Linux di Federico, dalla radice del worktree, con Docker attivo, Java 25 e Python 3. L’8 dicembre Davide ha ripetuto su Windows, con gli equivalenti PowerShell, build, provisioning, caricamento demo, avvio e arresto dei servizi, runner e regressione TSK-03: comandi ed esiti sono nella [scheda TSK-04](tasks/TSK-04-material-reservations.md). **IDE (VS Code, JDK 25) e GUI Postman Windows sono stati successivamente confermati da Davide**, inclusi I03 e guasto controllato; dettagli e attribuzioni nella scheda.

### Costruzione

```bash
cd backend/services/inventory
./mvnw -B verify help:effective-pom -Doutput=target/effective-pom.xml
cd ../production
./mvnw -B verify help:effective-pom -Doutput=target/effective-pom.xml
cd ../../..
```

Entrambe le build richiedono Docker (Testcontainers) e producono i JAR in `target/`. In fase `generate-resources` ciascun servizio confeziona solo la propria parte del dataset dalla fonte unica `contracts/material-reservations/material-reservations-demo-data.json`, tramite `tools/dataset/MaterialDataset.java`: ricette per Produzione, giacenze iniziali per Magazzino. Arrestare i JAR prima di ricostruirli.

### Avvio su un volume esistente, senza cancellare dati

```bash
docker compose -p protoforge-tsk04 -f infra/compose.yaml up -d --wait
python3 tools/development/provision-inventory.py --project protoforge-tsk04
```

Su Windows, in PowerShell, Davide ha provato con successo il provisioning indicando l’indirizzo IPv4 del Keycloak locale:

```powershell
python tools/development/provision-inventory.py --project protoforge-tsk04 --issuer http://127.0.0.1:8180/realms/protoforge-local
```

Sul suo PC ogni chiamata amministrativa a `localhost` richiedeva circa 2 s e il comando predefinito terminava con HTTP 401 alla scadenza del token amministrativo (60 s). `--issuer` qui serve solo al collegamento amministrativo del provisioning: i servizi continuano a usare l’issuer `localhost` configurato in Keycloak, da non cambiare. Lo script ora rinnova il token amministrativo prima della scadenza e ripete una sola volta una chiamata rifiutata con 401; questa correzione è provata su Linux con un ritardo artificiale sulle chiamate. Su Windows, alla revisione `bca1d193`, anche il comando predefinito `python tools/development/provision-inventory.py --project protoforge-tsk04`, senza `--issuer`, è riuscito con exit 0 in 39,1 s e senza HTTP 401.

Il nome del progetto Compose identifica il volume: usare sempre lo stesso nome per ritrovare gli stessi dati, oppure quello del proprio stack (il default dello script è `protoforge-bootstrap`). `infra/postgres/20-inventory.sh` crea ruolo e database solo se mancano e si ferma invece di modificare un ruolo esistente; su un volume nuovo viene eseguito anche da initdb. Lo script Python aggiorna il realm tramite le API amministrative, senza reimportarlo: crea solo il ruolo `inventory`, i client `protoforge-inventory` e `protoforge-production-service`, i permessi `inventory.read/reserve/release`, il mapper di audience e l'utente `inventory-demo` se mancano. Se trova un oggetto incompatibile si ferma senza sovrascriverlo. Si può ripetere: la seconda esecuzione non cambia nulla. Scrive il client secret e il subject del service account solo nel file privato `infra/.env.inventory` (permessi 600, ignorato da git): non stamparlo, non copiarlo in documenti, PR o export.

Due terminali alla radice:

```bash
python3 tools/development/run-service.py inventory
python3 tools/development/run-service.py production
```

`run-service.py` legge da `infra/.env.inventory` solo subject e secret e li passa al processo Java come variabili d'ambiente. Ctrl+C o SIGTERM al wrapper arrestano anche il JVM. Porte: Produzione 8080, Magazzino 8081, Keycloak 8180, PostgreSQL 5433, tutte su loopback.

**Dati demo.** Le migrazioni creano solo lo schema; le giacenze si caricano con un comando esplicito, una sola volta, su un database inventory **vuoto**:

```bash
python3 tools/development/run-service.py inventory --seed
```

Su un database con giacenze o richieste il caricamento fallisce («Caricamento demo rifiutato: database non vuoto») e le scorte non cambiano. Il comando è stato provato su un database usa e getta vuoto e poi ripetuto per osservarne il rifiuto; non è stato eseguito sul volume demo, già popolato. Non esiste reset: per ripartire da scorte note si rilasciano le riserve attive tramite Produzione.

### Prove da terminale

```bash
python3 tools/testing/material-reservations-distributed.py
python3 tools/testing/material-reservations-distributed.py --keycloak
```

Il runner richiede i JAR costruiti e i pacchetti Python `cryptography` e `jsonschema` (provati con 46.0.5 e 4.19.2). Crea un proprio container `postgres:18.7` temporaneo su porta casuale, avvia due JVM su porte libere e alla fine arresta soltanto ciò che ha creato; non usa né modifica il volume Compose. Stampa la directory dei log (`/tmp/pf-reservations-…`) e i tempi misurati (`MEASURE`).

- Senza opzioni usa un emittente JWT isolato per poter simulare guasti di identità e rete: concorrenza reale con due transazioni bloccate prima della decisione, duplicati, risposta persa dopo commit remoto, SIGKILL nelle finestre di guasto, rilascio concorrente e risposte tardive, dipendenze/database/token endpoint assenti, lock timeout, risposte malformate, fixture JAR mutata, riavvio di PostgreSQL e JVM.
- Con `--keycloak` usa il Keycloak locale reale: richiede lo stack Compose avviato e il provisioning eseguito. Ottiene token PKCE per `production-demo`, `viewer-demo` e `inventory-demo` e il token applicativo con client credentials, poi esegue riserva, replay, rifiuto, rilascio doppio, nuovo tentativo e rilettura dopo riavvio delle JVM, confrontando le giacenze.

Le regressioni di TSK-03 con login PKCE restano quelle della sezione precedente (`production-smoke.py` e `work-orders-smoke.py`), da eseguire con i JAR avviati.

### Budget di attesa e valori misurati

| Limite configurato | Valore | Misurato dal runner il 6 dicembre |
| --- | --- | --- |
| Connessione / risposta / singola chiamata HTTP a Magazzino | 1 s / 3 s / 5 s | Risposta trattenuta dopo commit remoto: 202 `DEPENDENCY_TIMEOUT` in 3,0 s |
| Token applicativo | 2 s, incluso nella chiamata | Token endpoint lento: 2,0 s; assente: 0,2 s |
| Pool JDBC / connessione / cancellazione / lettura | 1 s / 1 s / 1 s / 3 s | PostgreSQL di Produzione sospeso: 503 in 3,0 s; di Magazzino non raggiungibile: 0,2 s |
| Lock / statement PostgreSQL | 1 s / 2 s | Lock tenuto in Magazzino: 503 `DECISION_TEMPORARILY_UNAVAILABLE` in 1,0 s |
| Endpoint ordinario / reconcile | 10 s / 15 s | Magazzino arrestato: 0,01 s; reconcile con GET in timeout: 202 in 3,0 s |

Nessun retry automatico mutativo: un 202 lascia il tentativo incerto finché una persona non chiama `reconcile` con lo stesso ID. `cancelSignalTimeout=1` nell'URL JDBC è necessario: con il valore predefinito del driver (10 s) un database sospeso portava la risposta a 12 s. Se si imposta `PRODUCTION_DB_URL` o `INVENTORY_DB_URL` a mano, conservare tutti e tre i parametri di timeout.

### Postman

Export e procedura grafica sono nel [README Postman](../tools/postman/README.md#riserva-materiali--tsk-04). Gli export sono stati eseguiti da terminale con Newman 6.2.3 installato temporaneamente fuori dal repository, su un ambiente usa e getta con Keycloak reale; questo non sostituisce la prova grafica, che resta da fare e registrare a cura di chi la esegue.


## Base React e login locale — TSK-05

Il frontend è in `frontend/`: React 19.3.1, Vite 8.4.2, React Router 8.5.3 in modalità Declarative, TypeScript 6.0.3 e CSS Modules. Usa oidc-client-ts 3.5.0 con react-oidc-context 3.3.1. Versioni esatte nel manifest/lockfile; [ADR-0006](adr/0006-base-frontend-proposta.md) e [scheda TSK-05](tasks/TSK-05-react-base-local-login.md) definiscono ambito, criteri ed evidenze. Questa base non comprende schermate di commessa/riserva, CI, provider esterni o ingresso production.

### Installazione affiancata della toolchain

Servono **Node 26.15.0 e npm 12.2.3**, senza rimuovere il Node degli altri progetti. La versione Node è in `frontend/.node-version`, Node/npm esatti in `engines`; `.npmrc` rifiuta versioni incompatibili. Node 26.15.0 distribuisce npm 11.21.3: npm 12 viene installato separatamente nella sola versione gestita. Non cambiare i pin come effetto implicito di un’installazione.

Su Windows è stato usato **fnm 1.39.0**, binario ufficiale per utente, senza modificare il profilo PowerShell o il PATH persistente. Per la prima installazione, dopo conferma personale, dalla radice:

```powershell
$fnmDir = Join-Path $env:LOCALAPPDATA 'fnm'
$fnmExe = Join-Path $fnmDir 'fnm.exe'
$fnmZip = Join-Path $env:TEMP 'protoforge-fnm-v1.39.0.zip'
Invoke-WebRequest 'https://github.com/Schniz/fnm/releases/download/v1.39.0/fnm-windows.zip' -OutFile $fnmZip
$fnmHash = (Get-FileHash -LiteralPath $fnmZip -Algorithm SHA256).Hash.ToLowerInvariant()
if ($fnmHash -ne '8183bed4348cb78fdfd8abb3d1247fbeab7b2082f941363929c61e747c001e10') { throw 'Checksum fnm inatteso' }
# Se fnm è già installato, conservarlo e verificare la versione; non sovrascriverlo.
New-Item -ItemType Directory -Path $fnmDir -Force | Out-Null
if (-not (Test-Path -LiteralPath $fnmExe)) { Expand-Archive -LiteralPath $fnmZip -DestinationPath $fnmDir }
$env:FNM_DIR = $fnmDir
& $fnmExe env --shell powershell | Out-String | Invoke-Expression
& $fnmExe install (Get-Content frontend/.node-version)
& $fnmExe use (Get-Content frontend/.node-version)
$nodeDir = Split-Path (Get-Command node.exe).Source
node --version  # deve essere v26.15.0 prima di aggiornare npm
& (Join-Path $nodeDir 'npm.cmd') install --global --prefix $nodeDir npm@12.2.3 --no-audit --no-fund
npm --version
```

Il prefisso esplicito mantiene l’aggiornamento npm nella versione Node attivata da fnm. Il Node originale non viene disinstallato. [Istruzioni ufficiali fnm](https://github.com/Schniz/fnm) per installazione e attivazione su altre macchine; ciascuno registra la propria versione e non eredita una prova Windows.

In ogni nuovo terminale PowerShell di lavoro, dalla radice del clone e prima dei comandi frontend:

```powershell
$env:FNM_DIR = Join-Path $env:LOCALAPPDATA 'fnm'
$fnmExe = Join-Path $env:FNM_DIR 'fnm.exe'
& $fnmExe env --shell powershell | Out-String | Invoke-Expression
& $fnmExe use (Get-Content frontend/.node-version)
node --version
npm --version
```

Su Linux x86_64, installare per utente il binario ufficiale **fnm 1.39.0**, come nella verifica di Federico. La [release ufficiale](https://github.com/Schniz/fnm/releases/tag/v1.39.0) fornisce `fnm-linux.zip`; il digest SHA-256 sotto è quello della release, consultato il 10 dicembre 2026. Servono `curl`, `unzip` e `sha256sum`. Dalla radice del clone, in Bash:

```bash
export FNM_DIR="$HOME/.local/share/fnm"
(
  set -e
  test "$(uname -sm)" = 'Linux x86_64'
  fnm_tmp=$(mktemp -d)
  curl -fL https://github.com/Schniz/fnm/releases/download/v1.39.0/fnm-linux.zip -o "$fnm_tmp/fnm-linux.zip"
  printf '%s  %s\n' '7807664f39d39fc518da1c35ba0181e4b3267603c4b1dedeb4b5fc6ae440a224' "$fnm_tmp/fnm-linux.zip" | sha256sum --check
  unzip -q "$fnm_tmp/fnm-linux.zip" -d "$fnm_tmp"
  install -d "$FNM_DIR"
  install -m 755 "$fnm_tmp/fnm" "$FNM_DIR/fnm"
  rm "$fnm_tmp/fnm-linux.zip" "$fnm_tmp/fnm"
  rmdir "$fnm_tmp"
)
```

Il controllo del digest deve riuscire prima dell’installazione. Non eseguire lo script di installazione che aggiorna il profilo della shell. Per attivare fnm **solo nel terminale di lavoro** e installare la versione concordata:

```bash
export FNM_DIR="$HOME/.local/share/fnm"
export PATH="$FNM_DIR:$PATH"
eval "$(fnm env --shell bash)"
fnm install "$(cat frontend/.node-version)"
fnm use "$(cat frontend/.node-version)"
node --version  # deve essere v26.15.0 prima di aggiornare npm
node_prefix="$(dirname "$(dirname "$(node -p 'process.execPath')")")"
npm install --global --prefix "$node_prefix" npm@12.2.3 --no-audit --no-fund
npm --version
```

In ogni nuovo terminale Bash bastano le prime tre righe di attivazione, `fnm use "$(cat frontend/.node-version)"` e il controllo di `node --version`/`npm --version`: non occorre reinstallare. Non aggiungere queste righe a `.bashrc`, `.profile` o altri profili e non rimuovere il Node di sistema. Chiudendo il terminale termina l’attivazione locale.

Federico ha verificato su Ubuntu x86_64 l’installazione da binario fnm con digest conforme alla release, l’attivazione nel solo terminale e Node 26.15.0/npm 12.2.3, conservando Node 22.22.1/npm 9.2.0 di sistema. Ambiente, comandi effettivamente eseguiti ed esiti sulla revisione 9e652ce sono nel [rapporto Linux della scheda](tasks/TSK-05-react-base-local-login.md#evidenze-linux-di-federico--9-e-10-dicembre-2026). Le modifiche applicative successive hanno verifiche distinte; una prova precedente non certifica automaticamente il nuovo codice.

### Installazione pulita e controlli frontend

Dal clone pulito e con le versioni sopra attive, comandi uguali in Bash e PowerShell:

```text
cd frontend
npm ci --no-audit --no-fund
npm run lint
npm run typecheck
npm test
npm run build
```

`npm ci` usa il lockfile e non deve cambiarlo; controllare `git status --short` e confrontare il file prima/dopo. `npm test` è un’esecuzione singola Vitest con jsdom/Testing Library, senza Keycloak reale. `build` include il controllo tipi e produce `frontend/dist/`, ignorata da Git. Questi controlli non certificano il login nel browser. I risultati Windows e Linux sono nella scheda, separati per persona e revisione.

### Stack locale isolato e avvio

Per TSK-05 usare il progetto Compose **protoforge-tsk05**, distinto da TSK-03/04. Verificare che 5173, 8080, 8180 e 5433 siano libere; se un altro stack le usa, conservarlo e concordare l’alternativa prima di avviare. Non arrestare processi altrui per liberare le porte.

Dalla radice, in Bash o PowerShell:

```text
docker compose -p protoforge-tsk05 -f infra/compose.yaml config --quiet
docker compose -p protoforge-tsk05 -f infra/compose.yaml up -d --wait --wait-timeout 180
docker compose -p protoforge-tsk05 -f infra/compose.yaml ps
```

Vengono creati Keycloak e PostgreSQL, con il solo volume `protoforge-tsk05_production-data`. Il realm importa anche `protoforge-frontend-local`: callback `http://localhost:5173/auth/callback`, origine `http://localhost:5173`, post-logout redirect `http://localhost:5173/`, PKCE S256 e audience Produzione. Il client Postman rimane invariato. Non è necessario il provisioning Magazzino per diagnostica e smoke TSK-03.

Per costruire il JAR Produzione esistente destinato a questi smoke, dalla radice in PowerShell:

```powershell
Set-Location backend/services/production
.\mvnw.cmd -B -DskipTests package
java -jar target/production-0.0.1-SNAPSHOT.jar
```

Su Linux, stessa directory:

```bash
./mvnw -B -DskipTests package
java -jar target/production-0.0.1-SNAPSHOT.jar
```

La costruzione con `-DskipTests` non esegue i test backend: non dichiararli superati. Non modifica Spring, migrazioni o contratti. Per una verifica backend completa restano i comandi `verify` delle sezioni precedenti. PostgreSQL deve essere disponibile per l’avvio; attendere `Started ProductionApplication` e `/health` 200.

In un altro terminale, con fnm attivo, dalla radice:

```text
cd frontend
npm run dev
```

Aprire **http://localhost:5173/**, usando localhost come negli URI concordati. Vite usa porta 5173 con strictPort: se occupata fallisce, senza cambiare porta. `/api/production/` passa al proxy `http://127.0.0.1:8080`, mantenendo il percorso; da TSK-11 il proxy inoltra anche [`/api/quality/`](#proxy-di-sviluppo); non viene aggiunto CORS a Spring. Il frontend non chiama Magazzino. `npm run preview` serve soltanto a ispezionare la build: pagine e proxy delle API rispondono, ma da TSK-15 [**il login non funziona**](#indirizzi-del-frontend). Per usare l’applicazione in locale resta `npm run dev`.

### Reimport del realm su un container nuovo

Un restart non sovrascrive un realm già importato. Per reimportare il JSON aggiornato, dalla radice, ricreare **solo Keycloak del progetto TSK-05**; PostgreSQL e il suo volume restano presenti:

```text
docker compose -p protoforge-tsk05 -f infra/compose.yaml up -d --force-recreate --no-deps --wait --wait-timeout 180 keycloak
```

Il container Keycloak non ha volume persistente: il nuovo processo importa il realm dal JSON versionato. I token/sessioni precedenti non vanno riutilizzati; rifare il login. Non aggiungere `down -v`, non rimuovere volumi e non toccare i progetti TSK-03/04. Per arrestare la demo alla fine si può usare `docker compose -p protoforge-tsk05 -f infra/compose.yaml stop`: conserva container e volume; i processi Java e Vite si arrestano con Ctrl+C nei propri terminali.

### Regressione e prove nel browser

Dopo il nuovo import, con Produzione attiva, in PowerShell dalla radice:

```powershell
$receipt = Join-Path $env:TEMP ('protoforge-tsk05-' + [guid]::NewGuid().ToString() + '.json')
python tools/testing/production-smoke.py
python tools/testing/work-orders-smoke.py --receipt "$receipt"
python tools/testing/work-orders-smoke.py --receipt "$receipt" --read
```

Su Linux usare `python3`, con ricevuta nuova fuori dal repository, ad esempio un percorso generato con `mktemp -u /tmp/protoforge-tsk05-XXXXXX.json`. La ricevuta contiene solo ID/snapshot demo; gli smoke mantengono i token in memoria. Sono regressioni API reali, non conferme del frontend o di Postman grafico.

Nel browser eseguire il piano AC05-03–10 della scheda, guidando la persona un gruppo alla volta: login production-demo e diagnostica 200, link/refresh/pagina sconosciuta, uscita con sessione Keycloak chiusa e nuovo login viewer-demo (da TSK-14 la pagina «In attesa di abilitazione», prima 403), cambio inverso, token realmente scaduto oltre la tolleranza del servizio (401 senza loop), storage, PKCE e guasti separati. Gli account demo usano la password locale documentata sopra. Il nome e il ruolo mostrati sono informativi: l’autorizzazione è verificata dal backend.

User/token sono soltanto in memoria e si perdono al refresh. Lo stato temporaneo del redirect usa il default della libreria con pulizia; non confonderlo con User. Il rinnovo è automatico, un minuto prima della scadenza ([ADR-0010](adr/0010-accesso-completo-proposta.md#4-rinnovo)). Il logout acquisisce l’ID token prima della pulizia, revoca il refresh token e usa l’ID token solo come hint all’end-session, poi torna alla pagina pubblica. Keycloak non raggiungibile prima del login produce un messaggio nell’app; un’uscita remota fallita non viene mostrata come riuscita. Nessun token, codice o verificatore deve essere copiato in log, HAR, screenshot, PR o evidenze. Registrare un esito manuale solo dopo la conferma personale; la PR resta in bozza fino a tali conferme.


## Commesse nel browser — TSK-06

La [scheda TSK-06](tasks/TSK-06-work-order-form-detail.md) definisce ambito, decisioni e verifiche. Si riutilizzano toolchain, client OIDC e stack isolato della [base TSK-05](#base-react-e-login-locale--tsk-05): non servono nuove dipendenze, variabili d’ambiente o configurazioni. Versioni Node/npm, manifest e lockfile restano invariati. Attivare fnm nel solo terminale come sopra, dalla radice del nuovo checkout; i comandi seguenti funzionano in Bash e PowerShell:

```text
cd frontend
npm ci --no-audit --no-fund
npm run lint
npm run typecheck
npm test
npm run build
```

In un checkout nuovo, `npm ci` prepara le dipendenze già presenti nel lockfile. Se sono già installate sullo stesso lockfile invariato non occorre ripetere l’installazione; registrare il confronto dell’hash con la base. I test includono validazione pura, confronto dei vincoli con OpenAPI, client HTTP, esito non confermato, doppio invio, sessione e route. Le fixture sono lette direttamente da `contracts/production/` tramite import `?raw` nei soli test, senza copie o servizi reali; non fanno parte del bundle applicativo. Questi esiti non certificano la prova browser a 320 px o l’integrazione con Keycloak/PostgreSQL.

Per le prove reali, soltanto dopo il via alla sessione guidata, riutilizzare i propri container TSK-05 esistenti: nessun reimport del realm, ricreazione o rimozione di volumi. Verificare che le porte siano libere o già usate dai propri processi e avviare Produzione e Vite secondo la guida precedente. Da `frontend/`, con fnm attivo:

```text
npm run dev
```

Aprire `http://localhost:5173/commesse` per cercare un UUID completo o seguire «Nuova commessa» verso `/commesse/nuova`; il dettaglio è `/commesse/{orderId}`. Le tre route con percorsi validi richiedono la sessione e i link restano visibili al viewer: il 403 viene deciso da Produzione e non cancella la sessione. Un UUID malformato è respinto localmente prima del login con «ID non valido», senza chiamare l’API; l’allowlist del ritorno continua ad ammettere soltanto i percorsi previsti con UUID valido. Il refresh perde User in memoria e il nuovo passaggio OIDC riporta alla route ammessa, senza introdurre rinnovo dei token.

Il modulo parte vuoto; i placeholder sono soltanto esempi del contratto. Nessuna correzione automatica dei valori e nessun elenco o ricerca per codice. La conferma compare solo dopo 201 valido, poi si apre il dettaglio dell’ID restituito; il dettaglio rilegge gli snapshot dal servizio e indica UTC. Conservare il collegamento. Se rete o timeout interrompono il POST, l’esito resta non confermato e non parte un altro invio automatico: un nuovo invio può ricevere 409 e il recupero tramite codice non è disponibile. Un 400 server è generico; gli errori associati ai campi sono quelli della validazione locale.

Nel piano manuale, fermare separatamente il solo PostgreSQL della prova (servizio Compose `postgres`, con Produzione già avviata) per il 503 DATABASE_UNAVAILABLE e il solo processo Produzione per il 502 del proxy. Ripristinare gli stessi processi/container senza rimuovere dati. La diagnostica mostra lo status HTTP effettivo, anche sugli errori; senza risposta HTTP non inventa un codice. Seguire i punti 1–7 della scheda, uno alla volta con conferma personale, usando `PF-T06-W01` e codici successivi su Windows e `PF-T06-L01` su Linux. Non servono Postman o smoke backend aggiuntivi, perché le API sono invariate; non esportare HAR, screenshot o valori contenenti token.


## Integrazione continua — TSK-07

Il workflow [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) costruisce e verifica automaticamente ogni pull request verso `main` e ogni push su `main`, senza filtri sui percorsi. Decisioni, criteri ed evidenze sono nella [scheda TSK-07](tasks/TSK-07-ci-pipeline.md). Gira su runner GitHub `ubuntu-26.04`, senza segreti e con action fissate per SHA. I permessi sono in sola lettura, tranne quello di scrivere pacchetti, che ha soltanto il job `publish`.

| Job | Che cosa fa | Comandi |
| --- | --- | --- |
| `frontend` | Node da `frontend/.node-version`, poi npm 12.2.3; installazione pulita e quattro controlli; alla fine verifica che manifest, lockfile e albero di `frontend/` non siano cambiati | `npm ci --no-audit --no-fund`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` |
| `production`, `inventory` | Temurin 25.0.5.1+2 e Maven 3.10.2 dal Wrapper, controllati nel log; Testcontainers avvia `postgres:18.7` sul Docker del runner | `./mvnw -B verify` nella directory del servizio |
| `quality`, `maintenance` | Come i due precedenti, con in più `rabbitmq:4.4.2-management` avviato da Testcontainers e il confronto fra le definizioni di RabbitMQ e il contratto | `python3 tools/development/rabbitmq-definitions.py --check`, poi `./mvnw -B verify` |
| `quality` | In più avvia Gotenberg con Testcontainers, leggendo immagine e opzioni da `infra/compose.gotenberg.yaml`: circa 474 MB da scaricare | Compreso in `./mvnw -B verify` |
| `production`, `quality` | In più, prima del build, installano il [plugin gRPC di Pact](#specifica-della-commessa-con-grpc--tsk-16) | `python3 tools/development/install-pact-plugin.py` |
| `identity` | Avvia solo Keycloak da `infra/compose.yaml` ed esegue le due [prove dell'accesso](#accesso-completo--tsk-14), con provider simulati e credenziali finte | `python3 tools/testing/identity-access.py`, poi `python3 tools/testing/identity-providers-config.py` |
| `images` | Riceve JAR e frontend provati dai job precedenti, costruisce le sei immagini production senza ricompilare e le [prova](#costruire-e-provare-le-immagini) | `python3 tools/development/build-images.py --compiled`, poi `python3 tools/testing/images.py` per gruppi e `python3 tools/testing/publish-images.py`, con `--complete` e con `--simulate-desktop` |
| `ci` | Gira sempre dopo gli altri sette e fallisce se uno non è `success` (fallito, annullato o saltato) | Nessun comando di build: riassume gli esiti |
| `publish` | Solo per i push su `main` e solo dopo `ci` verde: pubblica le immagini appena provate, senza mai [sovrascrivere un'etichetta](#pubblicazione). Nelle PR è saltato | `python3 tools/development/publish-images.py` |

`ci` è l’unico check da richiedere per integrare in `main`. Sulle PR un nuovo push annulla il run precedente della stessa PR; sui push a `main` ogni run resta indipendente. Le cache conservano soltanto i download npm e, per ciascun servizio, le dipendenze Maven e la distribuzione del Wrapper: chiavi dal lockfile, dal POM e da `maven-wrapper.properties`. `node_modules`, JDK e immagini Docker non vengono messi in cache.

**Protezione di main.** Il ruleset `protezione-main` applica a `main` le regole decise in TSK-07: ogni modifica passa da una pull request con il check `ci` verde e con il branch aggiornato rispetto a `main`; force push e cancellazione sono vietati e nessuno può aggirare le regole. Le impostazioni non impongono approvazioni: la review resta una convenzione del team. Se GitHub indica il branch come arretrato, aggiornarlo da `main` (pulsante «Update branch» o merge di `main` nel branch) e attendere il nuovo run prima del merge. Configurazione trascritta nella [scheda TSK-07](tasks/TSK-07-ci-pipeline.md#run-su-main-e-protezione--13-e-14-dicembre-2026).

### Riprodurre un job in locale

I comandi sono quelli già documentati sopra e funzionano allo stesso modo sui due PC: per il frontend la [sequenza di controlli](#installazione-pulita-e-controlli-frontend) con Node/npm attivati tramite fnm; per i servizi `./mvnw -B verify` (`.\mvnw.cmd -B verify` in PowerShell) con Docker attivo. Le patch Java dei PC possono differire da quella della CI, che è fissata nel workflow. Dopo `npm ci` e i controlli, `git status --short` deve restare pulito: un lockfile modificato fa fallire il job `frontend`.

### Leggere un run rosso

Nella PR, la sezione dei check mostra `CI / ci`, i suoi sette prerequisiti e `publish`, che nelle PR è sempre saltato. Se `ci` è rosso, il suo log elenca l’esito di ogni job: aprire quello che non è `success`.
- Nel job `frontend`, il passo rosso indica il controllo: errori ESLint con file e riga, errori TypeScript, test Vitest falliti con il nome del caso, build, oppure «Lockfile e albero invariati» se un comando ha modificato file versionati.
- Nei job dei servizi, «Versioni di Java, Maven e Docker» fallisce se la JDK o Maven non corrispondono; in «Maven verify» cercare `Tests run:` e le righe `FAILURE`/`ERROR` di Surefire, con il nome della classe e del test. Se Docker non è disponibile i test di persistenza falliscono, non vengono saltati.
- Nel job `identity` l'ultima riga prima dell'errore indica il criterio e il motivo, per esempio `AC14-06 · FALLITO: …`, seguiti da file e riga della prova. Il passo «Avvisi di Keycloak in caso di errore» mostra avvisi ed errori del server, con identificativi di sessione e parametri degli indirizzi mascherati. Per ripeterlo in locale vedere i [comandi](#prove-con-provider-simulati).
- Il job `images` parte solo se sono verdi i job che gli consegnano i file: se uno fallisce, `images` risulta saltato e la causa è in quell'altro. Se fallisce lui, la riga `FALLITO: …` dice quale componente e perché; per i container riporta anche le ultime righe del loro log.
- Un job annullato o saltato rende comunque rosso `ci`, tranne `publish`, che non è fra i suoi prerequisiti: rilanciare il run dalla pagina Actions se l’annullamento non era voluto.

Correggere sul branch e fare push: il nuovo run sostituisce quello precedente della PR.

## Riserva materiali nel browser — TSK-08

La [scheda TSK-08](tasks/TSK-08-material-reservation-ui.md) definisce ambito, criteri e otto gruppi di prove personali. Dal dettaglio di una commessa si apre «Riserva materiali»: richiedere il fabbisogno è un comando esplicito, non una lettura di scorte. Il risultato apre `/commesse/{orderId}/riserve/{requestId}`; conservare questo collegamento per rilettura e F5. I due UUID sono verificati prima del login e di ogni API. Il ritorno OIDC ammette questa forma esatta oltre alle route esistenti, senza destinazioni esterne o codificate.

Si usano Node/npm e dipendenze già fissati. In un nuovo checkout attivare la versione esistente secondo la [guida della toolchain](#installazione-affiancata-della-toolchain), poi in `frontend/`:

```text
npm ci --no-audit --no-fund
npm run lint
npm run typecheck
npm test
npm run build
```

Non occorre ripetere `npm ci` se le dipendenze sono già installate sullo stesso lockfile. Registrare versioni, SHA, exit code, conteggi e hash SHA-256 del lockfile prima/dopo; manifest, pin e configurazioni restano invariati per TSK-08. I test usano le fixture originali da `contracts/material-reservations/` e `contracts/production/` tramite import `?raw` nei soli test. Non richiedono servizi reali e non certificano browser, tastiera, 320 px o commit distribuiti.

### Identità e recupero esplicito

La nuova chiave UUID viene salvata per commessa in localStorage prima del POST. Il record `protoforge.material-reservation.{orderId}` separa il comando dal collegamento all'ultimo tentativo noto. Non contiene token. Una chiave incerta senza ID si riusa soltanto su comando esplicito; quando il requestId è noto, si rilegge prima di ripetere. PENDING, UNKNOWN e RELEASE_PENDING consentono rilettura o riconciliazione manuale. RESERVED conferma la riserva e consente il rilascio totale con conferma annullabile; non verifica Magazzino né avvia lavorazioni. REJECTED e RELEASED consentono un nuovo tentativo esplicito.

Un 409 ACTIVE_RESERVATION_EXISTS **senza decision** apre il bloccante ma lascia la chiave nuova libera, senza associarle il requestId bloccante o renderla incerta, anche dopo F5. La lettura o la chiusura del bloccante non scartano quella chiave: può essere riusata dopo la chiusura. Un 409 **con decision** descrive invece il nuovo tentativo rifiutato, distinto dal bloccante. La chiave legata a un tentativo si scarta soltanto su REJECTED, RELEASED o IDEMPOTENCY_KEY_REUSED; consultare un vecchio collegamento non elimina la chiave di un altro tentativo. La storia chiusa non è recuperabile senza link: l'API non offre un elenco.

Le risposte vengono validate per stato e associazione degli ID. Un replay HTTP 200 può essere RELEASED; reconcile 200 può essere REJECTED. Rete, timeout, 502/503, altri 5xx o risposta non valida dopo un comando lasciano esito incerto e identità conservata. Nessun retry, polling o reconcile automatico. I timeout del client unico sono GET 10 s, richiesta e rilascio 15 s, reconcile 20 s; le nuove opzioni non cambiano la creazione/lettura commessa TSK-06. Le carenze mostrano richiesto e disponibile al momento della decisione, non giacenze attuali.

### Stack e prove personali

Avviare lo stack solo dopo l'indicazione di Davide per la sessione guidata. Riutilizzare il proprio progetto Compose e volume. Per le riserve servono **entrambi** i servizi e la configurazione applicativa della [guida TSK-04](#magazzino-e-riserva-materiali--tsk-04), oltre al frontend e al login locale TSK-05. Eseguire il provisioning conservativo `tools/development/provision-inventory.py --project` indicando il nome del proprio progetto; il file privato `infra/.env.inventory` resta locale. Dopo un Keycloak ricreato ripetere il provisioning e il login. Il solo riavvio di Keycloak non richiede un reimport.

Il seed `run-service.py inventory --seed` è ammesso solo su inventory vuoto, mai per ripetere le prove su dati esistenti. Usare `tools/development/run-service.py inventory` e `tools/development/run-service.py production` in due terminali, con `python3` su Linux o `python` su Windows come nella guida TSK-04; i wrapper caricano la configurazione locale. In `frontend/`, `npm run dev`, poi `http://localhost:5173`. Non avviare il solo JAR Produzione senza quella configurazione. Non rimuovere volumi né fermare processi altrui.

Seguire i punti 1–8 della scheda uno alla volta con conferma personale: route/login/F5; due commesse da 20 su SPEC-DEMO-026/1 e QUOTE-DEMO-026 per conferma e insufficienza; chiave persa e conflitto locale; UNKNOWN e recupero; rilascio pendente; permessi/sessione; guasti separati; tastiera e 320 px. **Nel punto 4, prima di fermare Magazzino rilasciare una riserva attiva o usare un'altra commessa senza tentativo attivo**: altrimenti il conflitto locale non prova l'indisponibilità remota. Gli altri rifiuti e la risposta persa restano nei test isolati. Alla fine rilasciare le riserve della propria prova, risolvendo gli stati pendenti con reconcile. Nessun token in log, file, screenshot o HAR; il browser non chiama Magazzino.

TSK-08 è integrata con PR #28; stato, decorrenza della chiusura ed evidenze distinte sono nella [scheda](tasks/TSK-08-material-reservation-ui.md#chiusura-documentale--15-dicembre-2026). Le PR successive richiedono main aggiornata e ci verde; gli aggiornamenti di branch usano merge, senza rebase o force push. Note non bloccanti della review: il token dura 300 s e Produzione ammette altri 60 s di tolleranza, quindi la prova 401 reale richiede più di 6 minuti senza ricaricare; in sviluppo React avvia due letture, la prima annullata, senza mutazioni duplicate. La storia chiusa resta recuperabile soltanto conservando il link del tentativo. Questa registrazione non assegna né avvia il task successivo.

## Pianificazione delle lavorazioni — TSK-09

TSK-09 aggiunge a Produzione l'anagrafica di macchine e operatori, il piano delle lavorazioni di una commessa, l'assegnazione e il completamento ([scheda](tasks/TSK-09-pianificazione-lavorazioni.md), [contratto](../contracts/work-planning/README.md)). La migrazione Flyway V3 crea solo tabelle vuote: l'anagrafica è simulata e letta dal dataset `contracts/work-planning/work-planning-demo-data.json`, che la build copia nel JAR (`demo/work-planning-demo-data.json`) senza copie in `src/main/resources`. Da TSK-12 la disponibilità delle macchine non è più simulata: arriva dagli eventi di [Manutenzione](#manutenzione-fermi-e-ripristini--tsk-12). Le rotte richiedono il ruolo `production`; Magazzino non viene mai chiamato dalla pianificazione.

### Build e test

```bash
cd backend/services/production
./mvnw -B verify
cd ../inventory
./mvnw -B verify
cd ../../..
```

Docker è necessario: i test usano un PostgreSQL 18.7 reale (Testcontainers). `WorkPlanDatabaseTests` prova la migrazione su database vuoto e da V2 popolata, i vincoli e le gare su due connessioni; `WorkPlanningTests` esegue via HTTP, con il decoder JWT reale, gli scenari e le gare del dataset, la matrice dei permessi, i controesempi di validazione e i guasti del database, validando ogni risposta sull'OpenAPI.

### Prova distribuita

```bash
python3 tools/testing/work-planning-distributed.py
```

Richiede i JAR di Produzione, Magazzino e Manutenzione e gli stessi pacchetti Python del runner TSK-04, di cui riusa l'impianto: PostgreSQL e RabbitMQ temporanei, tre JVM, emittente JWT isolato. Esegue i cinque scenari del dataset con Magazzino reale, fermando MC-CNC-02 con un comando di Manutenzione, e controlla le giacenze, la gara fra assegnazione e rilascio, il riavvio di JVM e PostgreSQL e l'hash del dataset nel JAR rispetto alla fonte. Non usa né modifica volumi Compose.

### Stack per la prova Postman, senza cancellare volumi

Una riserva usata dal piano resta impegnata: il percorso Postman consuma 20 AL su 30 e si esegue una volta per volume. Usare quindi un progetto Compose dedicato, che crea un volume nuovo e lascia intatti quelli esistenti:

```bash
docker compose -p protoforge-tsk09 -f infra/compose.yaml up -d --wait --wait-timeout 180
python3 tools/development/provision-inventory.py --project protoforge-tsk09
python3 tools/development/run-service.py inventory --seed
```

Il caricamento delle giacenze avviene una sola volta su database vuoto: quando il log mostra `Started InventoryApplication`, arrestarlo con Ctrl+C. Poi, in due terminali alla radice:

```bash
python3 tools/development/run-service.py inventory
python3 tools/development/run-service.py production
```

Per la cartella di persistenza: Ctrl+C sul terminale di Produzione, quindi

```bash
docker compose -p protoforge-tsk09 -f infra/compose.yaml stop postgres
docker compose -p protoforge-tsk09 -f infra/compose.yaml up -d --wait --wait-timeout 60 postgres
python3 tools/development/run-service.py production
```

Da TSK-12 la collection ferma MC-CNC-02 con un comando vero: allo stack servono anche `provision-maintenance.py` e il servizio Manutenzione, come descritto nella [sezione TSK-12](#manutenzione-fermi-e-ripristini--tsk-12).

Alla fine `docker compose -p protoforge-tsk09 -f infra/compose.yaml stop` conserva container e volume. Procedura grafica nel [README Postman](../tools/postman/README.md#pianificazione-delle-lavorazioni--tsk-09). In TSK-09 la sequenza è stata provata su Linux con un progetto usa e getta e con la collection di allora eseguita da terminale (Newman 6.2.3 installato temporaneamente fuori dal repository): 51 richieste e 112 asserzioni senza errori, compresa la rilettura dopo il riavvio di Produzione e PostgreSQL. Non sostituisce la prova grafica.

## Qualità ed eventi — TSK-10

TSK-10 aggiunge il servizio Qualità (`backend/services/quality`, porta 8082) e gli eventi che lo collegano a Produzione attraverso RabbitMQ ([scheda](tasks/TSK-10-qualita-eventi.md), [ADR-0008](adr/0008-qualita-eventi-proposta.md), contratti di [eventi](../contracts/events/README.md), [Qualità](../contracts/quality/README.md) e [rilavorazione](../contracts/rework/README.md)). I due servizi non si chiamano: chi registra un fatto salva l'evento nella propria tabella `outbox_events`, nella stessa transazione, e un componente del servizio (il *relay*) lo pubblica poco dopo. Chi riceve annota l'evento in `inbox_events`, così una seconda consegna non ha effetti. Un messaggio che non si può elaborare finisce in una coda separata, la *dead letter queue* (DLQ), dove lo esamina una persona.

### Build e test

```bash
python3 tools/development/rabbitmq-definitions.py --check
cd backend/services/production
./mvnw -B verify
cd ../inventory
./mvnw -B verify
cd ../quality
./mvnw -B verify
cd ../../..
```

Docker è necessario: i test usano PostgreSQL 18.7 e RabbitMQ 4.4.2 reali, il secondo con le definizioni versionate. Fa eccezione `H2DeduplicationTest`, che prova persistenza e deduplicazione di Qualità in memoria e parte anche senza Docker:

```bash
cd backend/services/quality
./mvnw -B test -Dtest=H2DeduplicationTest
cd ../../..
```

**Provare che il test H2 non usa Docker.** Impostare `DOCKER_HOST` su un indirizzo inesistente non basta: se trova `/var/run/docker.sock`, Testcontainers ripiega sul motore locale e un test PostgreSQL passerebbe ugualmente. La prova affidabile esegue Maven in un container senza socket di Docker e senza rete, con le dipendenze già scaricate da una build precedente in `~/.m2`:

```bash
for test in H2DeduplicationTest PostgresDeduplicationTest; do
  docker run --rm --network none --user "$(id -u):$(id -g)" -e HOME=/tmp -e MAVEN_USER_HOME=/m2 \
    -v "$HOME/.m2:/m2" -v "$PWD:/w" -w /w/backend/services/quality eclipse-temurin:25-jdk \
    ./mvnw -B -o -Dmaven.repo.local=/m2/repository test -Dtest=$test
done
```

Il comando parte dalla radice del repository. `H2DeduplicationTest` deve riuscire: 1 prova, nessun errore. `PostgresDeduplicationTest` deve fallire con `Could not find a valid Docker environment`: è il controllo che nel container Docker manca davvero.

**Test di contratto (Pact).** Chi riceve un evento dichiara in un file i campi che gli servono; chi lo pubblica dimostra di produrli. `EventConsumerPactTest` genera il file in `target/pacts` e fallisce se è diverso da quello versionato in `contracts/events/pacts/`; `EventProducerPactTest` dell'altro servizio verifica il file versionato sui messaggi salvati nella propria outbox. Se un consumatore cambia davvero ciò di cui ha bisogno, il test indica quale file copiare, da rigenerare con `./mvnw clean test` per non conservare voci precedenti: la copia si concorda come ogni modifica a un contratto.

### Prova distribuita

```bash
python3 tools/testing/quality-events-distributed.py
```

Richiede i tre JAR costruiti e, oltre a `cryptography`, il pacchetto Python `jsonschema`. Avvia tre JVM, un PostgreSQL e un RabbitMQ temporanei su porte libere ed esegue i sei scenari del dataset degli eventi con relay e listener al lavoro; poi termina Produzione con SIGKILL fra il completamento e la pubblicazione e riavvia tutto, broker compreso, con un messaggio in attesa. Dura circa due minuti e non usa volumi Compose.

### Stack locale, senza cancellare volumi

Se un altro stack occupa le porte, fermarlo con `stop`, che conserva container e volumi. Un progetto Compose dedicato crea volumi nuovi:

```bash
docker compose -p protoforge-tsk10 -f infra/compose.yaml up -d --wait --wait-timeout 180
python3 tools/development/provision-inventory.py --project protoforge-tsk10
python3 tools/development/provision-quality.py --project protoforge-tsk10
python3 tools/development/run-service.py inventory --seed
```

`provision-quality.py` crea database e utente di Qualità, ruolo `quality`, utente `quality-demo` e audience `protoforge-quality`. Serve anche su uno stack creato prima di TSK-10 e si può ripetere. Il caricamento delle giacenze avviene **dopo** la riga `Started InventoryApplication`: attendere qualche secondo, poi Ctrl+C. Per controllare che le tre righe ci siano:

```bash
docker compose -p protoforge-tsk10 -f infra/compose.yaml exec -T postgres psql -U postgres_admin -d inventory -c "SELECT * FROM material_stock"
```

Se la tabella è vuota, ripetere il comando con `--seed`. Poi, in tre terminali alla radice:

```bash
python3 tools/development/run-service.py inventory
python3 tools/development/run-service.py production
python3 tools/development/run-service.py quality
```

In PowerShell usare `python` al posto di `python3`. Porte e credenziali dimostrative sono in `infra/.env.example`. Le variabili del processo Java aggiunte da TSK-10:

| Variabile | Valore predefinito | Servizio |
| --- | --- | --- |
| QUALITY_PORT | 8082 | Qualità |
| QUALITY_DB_URL / QUALITY_DB_USER / QUALITY_DB_PASSWORD | Database `quality` sulla porta 5433 | Qualità |
| RABBITMQ_HOST / RABBITMQ_PORT | 127.0.0.1 / 5672 | Produzione e Qualità |
| PRODUCTION_BROKER_USER / PRODUCTION_BROKER_PASSWORD | `production-service` | Produzione |
| QUALITY_BROKER_USER / QUALITY_BROKER_PASSWORD | `quality-service` | Qualità |

Procedura grafica nel [README Postman](../tools/postman/README.md#qualità-ed-eventi--tsk-10). Per la cartella di persistenza, Ctrl+C sui terminali di Produzione e Qualità, quindi:

```bash
docker compose -p protoforge-tsk10 -f infra/compose.yaml stop postgres rabbitmq
docker compose -p protoforge-tsk10 -f infra/compose.yaml up -d --wait --wait-timeout 90 postgres rabbitmq
python3 tools/development/run-service.py production
python3 tools/development/run-service.py quality
```

Gli ultimi due comandi in terminali separati. Alla fine `docker compose -p protoforge-tsk10 -f infra/compose.yaml stop` conserva container e volumi.

### Interfaccia di gestione di RabbitMQ

Aprire <http://127.0.0.1:15672> con `broker-admin-local` / `admin-broker-local-only`, credenziali pubbliche della demo. Lo stesso confronto con il contratto si può fare da terminale:

```bash
python3 tools/development/rabbitmq-definitions.py --live http://127.0.0.1:15672
```

1. **Topologia.** In *Exchanges* e *Queues* controllare exchange, code, DLQ e binding indicati nel [contratto](../contracts/events/README.md).
2. **Duplicato.** Copiare il corpo dell'ultimo completamento già pubblicato:

   ```bash
   docker compose -p protoforge-tsk10 -f infra/compose.yaml exec -T postgres psql -U postgres_admin -d production -At -c "SELECT body FROM outbox_events WHERE event_type='production.operation-completed' ORDER BY id DESC LIMIT 1"
   ```

   In *Exchanges* → `protoforge.events` → *Publish message* usare routing key `production.operation-completed`, proprietà `content_type` = `application/json` e il corpo copiato. Il log di Qualità riporta `DUPLICATE`; lotto, pezzi e conteggi non cambiano.
3. **Messaggio malformato.** Pubblicare allo stesso modo il corpo `{"eventType":`. Compare in `quality.production-events.dlq` e il log di Qualità riporta `MALFORMED`; un duplicato pubblicato subito dopo viene elaborato, quindi la coda principale continua a lavorare.
4. **Broker fermo.** Fermare RabbitMQ, completare una lavorazione da Postman (risposta 200), riavviarlo: il lotto si apre da solo entro pochi secondi.

   ```bash
   docker compose -p protoforge-tsk10 -f infra/compose.yaml stop rabbitmq
   docker compose -p protoforge-tsk10 -f infra/compose.yaml up -d --wait --wait-timeout 90 rabbitmq
   ```

## Lavorazioni, verifiche e rilavorazione nel browser — TSK-11

La [scheda TSK-11](tasks/TSK-11-schermate-lavorazioni-qualita.md) definisce decisioni, messaggi, criteri e passi della prova grafica. Le schermate usano le API di TSK-09 e TSK-10 senza cambiarle.

### Schermate e uso

| Percorso | Chi la usa | Che cosa si fa |
| --- | --- | --- |
| `/commesse/{orderId}/lavorazioni` | Produzione | Assegnare macchina e operatore, riassegnare, completare con conferma |
| `/commesse/{orderId}/esiti` | Produzione | Leggere i conteggi, decidere e completare la rilavorazione, vedere «Commessa chiudibile» |
| `/qualita` | Qualità | Trovare i lotti da verificare |
| `/qualita/commesse/{orderId}` | Qualità | Riprendere i pezzi da riverificare o scegliere un pezzo per numero |
| `/qualita/commesse/{orderId}/pezzi/{pieceId}` | Qualità | Registrare l'esito e leggere lo storico |

- **Accesso.** Il menu mostra solo le voci del proprio ruolo. Le altre pagine si aprono comunque dal collegamento diretto: è il servizio a rispondere con accesso negato. Dopo il login si torna alla pagina di partenza.
- **Lavorazioni e risorse** non si aggiornano da sole: si rileggono dopo ogni comando o con Aggiorna.
- **Esiti, lotti, lotto e pezzo** si rileggono ogni 5 secondi dalla fine della lettura precedente. Se il servizio non risponde l'attesa sale a 10, 20 e 30 secondi. A scheda nascosta la lettura si ferma e riprende al ritorno. Si ferma del tutto quando il lotto è accettato o la commessa è chiudibile.
- **Esito incerto.** Se un comando non riceve una risposta certa, la pagina rilegge lo stato. Compare «Risulta registrato» se il comando era arrivato, Ripeti se la situazione è quella di partenza, nessuno dei due se è cambiata. Nessun comando si ripete da solo.
- **Intervento di un'altra persona.** Da [TSK-13](#fermi-e-ripianificazione-nel-browser--tsk-13) assegnazione e completamento inviano la versione mostrata: se nel frattempo la lavorazione è cambiata, il servizio non registra nulla e la pagina dice che cosa è cambiato. L'avviso «un'altra persona è intervenuta» resta quando il risultato c'era già.
- **Sessione.** Il token dura 5 minuti e si rinnova da solo. Se il rinnovo non riesce, le letture si fermano 20 secondi prima della scadenza; a sessione finita la pagina e il modulo restano leggibili, e dopo l'accesso il modulo va ricompilato.

### Proxy di sviluppo

`npm run dev` inoltra i percorsi `/api/production/` alla porta 8080 e `/api/quality/` alla porta 8082, dove rispondono Produzione e Qualità; la terza voce, per Manutenzione, è in [TSK-13](#terza-voce-del-proxy). Il browser vede una sola origine, `http://localhost:5173`, e non chiama Magazzino. Se un servizio è spento il proxy risponde con un errore riconoscibile e la pagina nomina il servizio giusto.

### Controlli del frontend

Eseguiti da Federico su Linux e da Davide su Windows con Node 26.15.0 e npm 12.2.3, in `frontend/`:

```bash
npm ci --no-audit --no-fund
npm run lint
npm run typecheck
npm test
npm run build
```

`lint` riporta solo l'avviso già noto in `RequireSession.tsx`. I test simulano rete e tempi e leggono esempi e scenari da `contracts/`; `src/test/plant.ts` è un trasporto simulato che applica le regole dei contratti ed è confrontato con gli scenari dei dataset. Non provano servizi reali, browser, tastiera o finestra stretta.

### Stack protoforge-tsk11 e due finestre

I comandi seguenti riprendono la [guida di TSK-10](#stack-locale-senza-cancellare-volumi) con un altro nome di progetto. Federico li ha eseguiti su Linux il 22 dicembre 2026, fino all'arresto con `stop`, e il giorno dopo ha riavviato lo stesso stack senza ripetere provisioning e seed. Davide ha usato uno stack `protoforge-tsk11` proprio su Windows il 22 dicembre, con provisioning e seed. La prova grafica Linux è completata per i passi decisi, 1–4 e 6; i passi 5 e 7–12 sono stati provati su Windows. Esiti e limiti nella [chiusura](tasks/TSK-11-schermate-lavorazioni-qualita.md#chiusura-documentale--23-dicembre-2026).

Prima fermare con `stop` lo stack che occupa le porte. Poi, dalla radice:

```bash
docker compose -p protoforge-tsk11 -f infra/compose.yaml up -d --wait --wait-timeout 180
python3 tools/development/provision-inventory.py --project protoforge-tsk11
python3 tools/development/provision-quality.py --project protoforge-tsk11
python3 tools/development/run-service.py inventory --seed
```

`--seed` si usa una volta sola, su Magazzino vuoto; dopo la riga `Started InventoryApplication` fermare con Ctrl+C. Poi quattro terminali, i primi tre dalla radice e l'ultimo in `frontend/`:

```bash
python3 tools/development/run-service.py inventory
python3 tools/development/run-service.py production
python3 tools/development/run-service.py quality
npm run dev
```

Aprire `http://localhost:5173` in **due finestre**: una normale con `production-demo` e una privata con `quality-demo`. Due schede della stessa finestra condividono l'accesso a Keycloak, quindi non bastano. Commesse da creare e passi sono nella [scheda](tasks/TSK-11-schermate-lavorazioni-qualita.md#operazioni-manuali-previste).

Dopo un riavvio del PC bastano di nuovo `up` e i quattro terminali: provisioning e `--seed` non si ripetono, perché container e volumi si conservano.

Alla fine, Ctrl+C sui terminali e `docker compose -p protoforge-tsk11 -f infra/compose.yaml stop`, che conserva container e volumi.

## Manutenzione, fermi e ripristini — TSK-12

TSK-12 aggiunge il servizio Manutenzione (`backend/services/maintenance`, porta 8083), con cui il personale di Manutenzione registra fermi e ripristini delle macchine ([scheda](tasks/TSK-12-manutenzione-fermi.md), [ADR-0009](adr/0009-manutenzione-fermi-proposta.md), contratti di [Manutenzione](../contracts/maintenance/README.md), [eventi](../contracts/events/README.md#eventi-di-manutenzione) e [macchine ferme](../contracts/machine-stoppages/README.md)). Produzione lo viene a sapere con un evento su RabbitMQ e aggiorna la propria copia dello stato delle macchine.

### Build e test

```bash
python3 tools/development/rabbitmq-definitions.py --check
cd backend/services/maintenance
./mvnw -B verify
cd ../production
./mvnw -B verify
cd ../../..
```

Docker è necessario: i test usano PostgreSQL 18.7 e RabbitMQ 4.4.2 reali. In Manutenzione `StoppageApiTests` esegue via HTTP scenari, permessi, controesempi e gare del contratto; `EventPublicationTests` prova la pubblicazione degli eventi. In Produzione `MachineConsumptionTests` prova la ricezione, `MachineStoppageTests` i comandi del piano con le macchine ferme e le gare fra evento e comando. I due eventi hanno un file Pact, `contracts/events/pacts/production-maintenance.json`, con la stessa procedura di [TSK-10](#qualità-ed-eventi--tsk-10): `MachineEventConsumerPactTest` lo genera in Produzione ed `EventProducerPactTest` lo verifica in Manutenzione.

### Prova distribuita

```bash
python3 tools/testing/machine-events-distributed.py
```

Richiede i JAR di Produzione e Manutenzione e i pacchetti Python `cryptography` e `jsonschema`. Avvia due JVM, un PostgreSQL e un RabbitMQ temporanei su porte libere ed esegue i sei scenari di `contracts/events/machine-events-demo-data.json`: fermo e ripianificazione, duplicati, eventi fuori ordine, messaggi non elaborabili, broker fermo, database di Produzione non raggiungibile. Poi termina Manutenzione con SIGKILL fra la registrazione e la pubblicazione e riavvia tutto con due messaggi in attesa. Magazzino e Qualità non partono: la riserva dei materiali è scritta nel database temporaneo. Dura circa un minuto e mezzo e non usa volumi Compose.

### Stack locale, senza cancellare volumi

Un progetto Compose dedicato crea volumi nuovi. Se un altro stack occupa le porte, fermarlo prima con `stop`, che conserva container e volumi.

```bash
docker compose -p protoforge-tsk12 -f infra/compose.yaml up -d --wait --wait-timeout 180
python3 tools/development/provision-inventory.py --project protoforge-tsk12
python3 tools/development/provision-quality.py --project protoforge-tsk12
python3 tools/development/provision-maintenance.py --project protoforge-tsk12
```

`provision-maintenance.py` crea database e utente di Manutenzione, ruolo `maintenance`, utente `maintenance-demo` (password `demo-local-only`) e audience `protoforge-maintenance` sui client Postman e frontend. Si può ripetere: ciò che esiste già viene controllato, non sostituito.

**Stack creato prima di TSK-12.** Aggiornati i file dal repository, si conservano dati, code e messaggi così, sostituendo il nome del progetto:

```bash
docker compose -p protoforge-tsk12 -f infra/compose.yaml up -d --wait --wait-timeout 180
docker compose -p protoforge-tsk12 -f infra/compose.yaml restart rabbitmq
docker compose -p protoforge-tsk12 -f infra/compose.yaml up -d --wait --wait-timeout 90
python3 tools/development/provision-maintenance.py --project protoforge-tsk12
python3 tools/development/rabbitmq-definitions.py --live http://127.0.0.1:15672
```

Il primo comando ricrea il container di PostgreSQL, che riceve lo script e le variabili nuove, sullo stesso volume. Il riavvio di RabbitMQ è necessario: il broker importa le definizioni soltanto all'avvio e `up` da solo non lo riavvia, perché cambia il contenuto del file e non la configurazione del container. L'ultimo comando conferma che coda, utente e permessi nuovi ci sono.

### Avvio dei servizi

Le giacenze demo si caricano una volta sola, su Magazzino vuoto. Quando il log riporta `Started InventoryApplication` attendere qualche secondo, poi Ctrl+C:

```bash
python3 tools/development/run-service.py inventory --seed
```

I servizi non si chiamano fra loro per i fermi, quindi non devono essere accesi tutti insieme. **Avvio scaglionato**, per un PC con poca memoria: un servizio per volta, controllando prima la memoria disponibile (`free -m` su Linux), e al massimo due accesi.

1. Per creare le commesse e riservare i materiali servono Magazzino e Produzione, in due terminali:

   ```bash
   python3 tools/development/run-service.py inventory
   python3 tools/development/run-service.py production
   ```

2. Finite le riserve, Ctrl+C su Magazzino e nello stesso terminale:

   ```bash
   python3 tools/development/run-service.py maintenance
   ```

Se Produzione è spenta mentre si registra un fermo, l'evento resta nella coda `production.maintenance-events` e viene applicato al riavvio. Se è spento RabbitMQ, il fermo riesce comunque e l'evento parte alla ripresa del broker. Qualità non serve.

Porte e credenziali dimostrative sono in `infra/.env.example`. Le variabili del processo Java aggiunte da TSK-12:

| Variabile | Valore predefinito |
| --- | --- |
| MAINTENANCE_ADDRESS / MAINTENANCE_PORT | 127.0.0.1 / 8083 |
| MAINTENANCE_DB_URL / MAINTENANCE_DB_USER / MAINTENANCE_DB_PASSWORD | Database `maintenance` sulla porta 5433 |
| MAINTENANCE_BROKER_USER / MAINTENANCE_BROKER_PASSWORD | `maintenance-service` |
| MAINTENANCE_RELAY_ENABLED | `true`; con `false` gli eventi restano nella tabella `outbox_events` |

`RABBITMQ_HOST`, `RABBITMQ_PORT` e `KEYCLOAK_ISSUER` valgono come per gli altri servizi.

### Postman, riavvio e arresto

Procedura grafica nel [README Postman](../tools/postman/README.md#manutenzione-fermi-e-ripristini--tsk-12). Per la cartella di persistenza, Ctrl+C sui servizi accesi, quindi:

```bash
docker compose -p protoforge-tsk12 -f infra/compose.yaml stop postgres rabbitmq
docker compose -p protoforge-tsk12 -f infra/compose.yaml up -d --wait --wait-timeout 90 postgres rabbitmq
python3 tools/development/run-service.py production
python3 tools/development/run-service.py maintenance
```

Gli ultimi due comandi in terminali separati. Alla fine `docker compose -p protoforge-tsk12 -f infra/compose.yaml stop` conserva container e volumi.

Per provare a mano duplicati e messaggi non elaborabili vale la procedura dell'[interfaccia di gestione](#interfaccia-di-gestione-di-rabbitmq), con questi nomi: routing key `maintenance.machine-stopped` e `maintenance.machine-restored`, coda `production.maintenance-events`, DLQ `production.maintenance-events.dlq`, esiti nel log di Produzione. Il corpo di un evento già pubblicato si legge così:

```bash
docker compose -p protoforge-tsk12 -f infra/compose.yaml exec -T postgres psql -U postgres_admin -d maintenance -At -c "SELECT body FROM outbox_events ORDER BY id DESC LIMIT 1"
```

I comandi di questa sezione sono stati provati su Linux con un progetto Compose usa e getta e porte diverse, e le collection da terminale con Newman installato fuori dal repository. Con il nome `protoforge-tsk12` è stata svolta la [prova guidata](tasks/TSK-12-manutenzione-fermi.md#prova-guidata-su-linux--26-dicembre-2026); stato dei dati e riapertura dello stack sono nella [chiusura](tasks/TSK-12-manutenzione-fermi.md#stack-protoforge-tsk12).

## Fermi e ripianificazione nel browser — TSK-13

La [scheda TSK-13](tasks/TSK-13-schermate-fermi-ripianificazione.md) definisce decisioni, messaggi, criteri e passi della prova grafica. Le schermate usano le API di TSK-09 e TSK-12 senza cambiarle.

| Percorso | Chi la usa | Che cosa si fa |
| --- | --- | --- |
| `/manutenzione` | Manutenzione | Vedere lo stato delle macchine e i fermi aperti |
| `/manutenzione/macchine/{machineId}` | Manutenzione | Registrare il fermo o il ripristino con conferma, leggere lo storico |
| `/macchine-ferme` | Produzione | Vedere quali macchine sono ferme, la lavorazione coinvolta e le alternative |
| `/commesse/{orderId}/lavorazioni` | Produzione | In più rispetto a TSK-11: lavorazioni «da ripianificare», scelta già compilata, controllo di versione |

- **Aggiornamento.** Le prime tre pagine si rileggono da sole con le [regole di TSK-11](#schermate-e-uso). Il piano no: si usa Aggiorna.
- **Ritardo.** Manutenzione registra subito; Produzione lo viene a sapere con un evento. Nessuna pagina può confermare che l'evento sia arrivato: lo si vede quando la macchina compare in Macchine ferme.
- **Fermo e ripristino sono definitivi.** Prima dell'invio una conferma mostra macchina, numero, motivo e testo.
- **Ripianificare.** Scegliere un'alternativa apre il piano già compilato e non invia nulla. Si assegna solo dal piano.
- **Controllo di versione.** Assegnazione e completamento inviano `If-Match` con la versione mostrata. Se la lavorazione è cambiata il servizio risponde 412 e non registra nulla.

### Terza voce del proxy

`npm run dev` inoltra anche `/api/maintenance/` alla porta 8083, dove risponde Manutenzione. Il client di Manutenzione può chiamare solo quel prefisso e gli altri due client non possono usarlo.

### Controlli di TSK-13

I quattro comandi sono quelli dei [controlli del frontend](#controlli-del-frontend), eseguiti su Linux con Node 26.15.0 e npm 12.2.3. Il trasporto simulato `src/test/plant.ts` applica anche le regole di Manutenzione, delle macchine ferme e di `If-Match`, ed è confrontato con gli otto scenari dei due dataset.

### Stack protoforge-tsk13 e avvio scaglionato

I comandi di questa sezione sono stati eseguiti su Linux il 26 dicembre 2026, dalla costruzione dei JAR all'arresto con `stop`. Su questo stack si sono svolte la prova manuale parziale e le prove automatizzate della revisione: esiti, stato dei dati e riapertura sono nella [chiusura](tasks/TSK-13-schermate-fermi-ripianificazione.md#chiusura-documentale--26-dicembre-2026).

Servono Keycloak, PostgreSQL e RabbitMQ, poi Magazzino solo per le riserve, Produzione e Manutenzione. Qualità resta spenta, ma il suo provisioning serve: crea l'utente `quality-demo`. Fermare con `stop` lo stack che occupa le porte, poi costruire i JAR uno alla volta, dalla radice:

```bash
(cd backend/services/inventory && ./mvnw -B -DskipTests package)
(cd backend/services/production && ./mvnw -B -DskipTests package)
(cd backend/services/maintenance && ./mvnw -B -DskipTests package)
```

Lo stack e le giacenze, una volta sola:

```bash
docker compose -p protoforge-tsk13 -f infra/compose.yaml up -d --wait --wait-timeout 180
python3 tools/development/provision-inventory.py --project protoforge-tsk13
python3 tools/development/provision-quality.py --project protoforge-tsk13
python3 tools/development/provision-maintenance.py --project protoforge-tsk13
python3 tools/development/run-service.py inventory --seed
```

Dopo `Started InventoryApplication` attendere qualche secondo e fermare con Ctrl+C. Poi un servizio Java alla volta, controllando prima la memoria con `free -m`, e mai più di due accesi insieme:

1. Magazzino e Produzione, in due terminali, e `npm run dev` in `frontend/`. Si creano le commesse e si riservano i materiali.

   ```bash
   python3 tools/development/run-service.py inventory
   python3 tools/development/run-service.py production
   ```

2. Finite le riserve, Ctrl+C su Magazzino e nello stesso terminale:

   ```bash
   python3 tools/development/run-service.py maintenance
   ```

Se i servizi si avviano da un worktree diverso dal clone in cui è stato eseguito il provisioning, aggiungere a `run-service.py inventory` e `production` l'opzione `--config <clone>/infra/.env.inventory`: è il file privato scritto dal provisioning. Nella prova i servizi sono stati avviati così.

Aprire `http://localhost:5173` in **due finestre**: una normale con `production-demo` e una privata con `maintenance-demo`. Commesse, passi e valori da confrontare sono nella [scheda](tasks/TSK-13-schermate-fermi-ripianificazione.md#operazioni-manuali-previste).

Alla fine, Ctrl+C sui terminali e `docker compose -p protoforge-tsk13 -f infra/compose.yaml stop`, che conserva container e volumi.

## Accesso completo — TSK-14

La [scheda TSK-14](tasks/TSK-14-accesso-completo.md) e l'[ADR-0010](adr/0010-accesso-completo-proposta.md) definiscono decisioni, criteri ed evidenze; esiti, limiti e seguiti sono nella [chiusura](tasks/TSK-14-accesso-completo.md#chiusura-documentale--26-dicembre-2026). Si entra con gli utenti di prova oppure, se configurati, con Google e GitHub. Chi entra per la prima volta non ha ruoli: attende che un amministratore gliene assegni uno.

**Prima di tutto: Keycloak non ha un volume.** Utenti aggiunti, ruoli assegnati, collegamenti e provider vivono nel suo container. Si conservano con `stop` e una nuova accensione; si **perdono** se il container viene ricreato: con `down`, con `--force-recreate`, quando la configurazione in Compose è cambiata oppure quando **`up` parte da una cartella diversa** da quella in cui lo stack è nato, per esempio un altro clone o worktree. In quel caso vanno ripetuti provisioning, provider e ruoli.

### Stack protoforge-tsk14

Comandi eseguiti su Linux il 26 dicembre 2026. Fermare con `stop` lo stack che occupa le porte. Dalla radice, costruire i JAR uno alla volta:

```bash
(cd backend/services/inventory && ./mvnw -B -DskipTests package)
(cd backend/services/production && ./mvnw -B -DskipTests package)
(cd backend/services/quality && ./mvnw -B -DskipTests package)
(cd backend/services/maintenance && ./mvnw -B -DskipTests package)
```

Creare lo stack, una volta sola:

```bash
docker compose -p protoforge-tsk14 -f infra/compose.yaml up -d --wait --wait-timeout 180
python3 tools/development/provision-inventory.py --project protoforge-tsk14
python3 tools/development/provision-quality.py --project protoforge-tsk14
python3 tools/development/provision-maintenance.py --project protoforge-tsk14
python3 tools/development/run-service.py inventory --seed
```

Dopo `Started InventoryApplication` attendere qualche secondo e fermare con Ctrl+C. Poi un servizio per terminale, controllando prima la memoria con `free -m` e tenendone accesi al massimo due:

```bash
python3 tools/development/run-service.py inventory
python3 tools/development/run-service.py production
python3 tools/development/run-service.py maintenance
python3 tools/development/run-service.py quality
```

Il frontend si avvia con `npm run dev` da `frontend/`, dopo l'[installazione](#installazione-pulita-e-controlli-frontend). Per guardare solo accesso, attesa e uscita bastano Keycloak e il frontend: senza servizi le altre pagine dicono che il servizio non risponde.

Alla fine fermare i servizi con Ctrl+C e lo stack con il primo comando. Il secondo lo riaccende, **dalla stessa cartella in cui è stato creato**: provisioning, `--seed` e provider non si ripetono.

```bash
docker compose -p protoforge-tsk14 -f infra/compose.yaml stop
docker compose -p protoforge-tsk14 -f infra/compose.yaml up -d --wait --wait-timeout 180
```

### Durate della sessione

Il file del realm fissa: token di accesso 5 minuti, inattività 30 minuti, durata massima 8 ore, refresh token valido una sola volta. Keycloak legge il file **solo quando crea il realm**: uno stack nato prima di TSK-14 conserva le durate precedenti anche se riavviato. Ricreare il container le applica, con la perdita di dati descritta sopra.

### Provider Google e GitHub

Chi non ha le credenziali non deve fare nulla: la pagina di Keycloak non mostra pulsanti di provider e si entra con gli utenti di prova.

1. Creare le applicazioni presso [Google](tasks/TSK-14-accesso-completo.md#1-applicazione-google) e [GitHub](tasks/TSK-14-accesso-completo.md#2-applicazione-github). Basta anche una sola.
2. Preparare il [file locale](tasks/TSK-14-accesso-completo.md#3-file-locale) `infra/.env.identity-providers` e compilarlo con un editor. Git lo ignora.
3. Con Keycloak avviato, dalla radice:

   ```bash
   python3 tools/development/provision-identity-providers.py
   ```

4. Aprire la pagina di accesso: compaiono i pulsanti dei provider configurati.

- Lo script si può ripetere: client ID e segreto vengono riscritti dal file. Un provider tolto dal file resta nel realm; si elimina dalla console.
- Se un provider esistente ha altre impostazioni diverse dalle attese, lo script le nomina e si ferma senza modificare nulla.
- Non stampa segreti e non li accetta come argomenti. `--config` indica un altro file, `--issuer` un'altra porta.
- Se si lavora in un worktree, tenere il file nel clone principale e indicarlo con `--config <clone>/infra/.env.identity-providers`: eliminando il worktree non si perde.

Comandi e accesso sono stati provati su Linux il 26 dicembre 2026, prima con credenziali finte e poi con i veri Google e GitHub.

Se dopo la scelta dell'account Keycloak mostra «Unexpected error when authenticating with identity provider», controllare nel file che ID e segreto non siano scambiati o incompleti, poi rieseguire lo script.

### Assegnare un ruolo

I ruoli si assegnano dalla console di Keycloak, `http://localhost:8180/admin/`, con l'[amministratore locale](#keycloak-locale). I passi sono nella [scheda](tasks/TSK-14-accesso-completo.md#6-assegnare-un-ruolo). `production`, `quality` e `maintenance` aprono le rispettive pagine; `inventory` permette solo letture dirette di Magazzino e lascia la persona in attesa.

La persona sceglie poi «Controlla di nuovo» e non rifà il login. Un ruolo tolto smette di valere con il token successivo, al massimo dopo 5 minuti.

### Uso: sessione, rinnovo e uscita

| Situazione | Che cosa succede |
| --- | --- |
| Pagina aperta | Il token si rinnova da solo un minuto prima della scadenza. Moduli e letture non cambiano |
| Rinnovo non riuscito | Un avviso; nuovi tentativi ogni 5 secondi finché il token vale. Le letture si fermano 20 secondi prima della scadenza |
| Sessione finita: 8 ore, 30 minuti di inattività o 401 | La pagina resta leggibile e copiabile, ma non invia più nulla. «Accedi di nuovo» riporta alla stessa pagina **con il modulo vuoto**: copiare prima ciò che serve |
| Più schede dello stesso browser | Condividono la sessione: uscire da una chiude anche le altre, che lo scoprono al rinnovo successivo |
| Uscita | Chiude ProtoForge e Keycloak. L'account Google o GitHub **resta aperto** nel browser: su un PC condiviso va chiuso a parte |
| Ricaricare la pagina | Il token è solo in memoria: si ripassa da Keycloak, che di norma non chiede la password se la sessione è aperta |

### Prove con provider simulati

Due script creano ciò che serve e alla fine lo rimuovono, controllando che il realm sia tornato allo stato iniziale. Usano solo la libreria standard di Python e non contattano Google o GitHub. **Si rifiutano di partire se il realm contiene già provider**, per non toccare una configurazione reale: usare quindi un progetto Compose usa e getta, con la porta 8180 libera.

```bash
docker compose -p protoforge-tsk14-prove -f infra/compose.yaml up -d --wait --wait-timeout 180 keycloak
python3 tools/testing/identity-access.py
python3 tools/testing/identity-providers-config.py
docker compose -p protoforge-tsk14-prove -f infra/compose.yaml down
```

| Script | Che cosa prova | Durata su Linux |
| --- | --- | --- |
| `identity-access.py` | Primo accesso, collegamento degli account, ruoli, rinnovo, durata massima, uscita | Circa 20 secondi |
| `identity-providers-config.py` | Script dei provider e accesso senza credenziali | Circa 5 secondi |

Vanno eseguiti uno dopo l'altro, non insieme: lavorano sullo stesso realm. Ogni riga riporta il criterio e l'esito; al primo fallimento lo script si ferma, pulisce ed esce con errore. Se viene interrotto bruscamente, l'esecuzione successiva rimuove prima i resti. `down` riguarda soltanto questo progetto, che contiene il solo Keycloak: non usarlo sugli altri stack.

## Immagini e configurazione production — TSK-15

La [scheda TSK-15](tasks/TSK-15-stack-production.md) e l'[ADR-0011](adr/0011-stack-production-proposta.md) definiscono decisioni, criteri ed evidenze; esiti, limiti e seguiti sono nella [chiusura](tasks/TSK-15-stack-production.md#chiusura-documentale--29-dicembre-2026). Un'**immagine** è un pacchetto pronto da eseguire, con il programma e tutto ciò che gli serve. Questa sezione descrive le sei immagini, la loro configurazione e il [comando che accende lo stack completo](#stack-production-completo).

### Indirizzi del frontend

| Come si avvia | Applicazione | Keycloak | Client |
| --- | --- | --- | --- |
| `npm run dev` | `http://localhost:5173` | `http://localhost:8180/realms/protoforge-local` | `protoforge-frontend-local` |
| File compilati da `npm run build` | Origine della pagina aperta | Stessa origine, percorso `/identity/realms/protoforge` | `protoforge-frontend` |

I file compilati non contengono indirizzi: la stessa immagine funziona ovunque la si apra. Le pagine non hanno un fondo pagina e non indicano l'ambiente, né con `npm run dev` né nei file compilati: [decisione del 31 dicembre 2026](tasks/TSK-24-redesign-interfaccia.md#chiusura-documentale--31-dicembre-2026).

`npm run preview` serve i file compilati su `http://localhost:5173`, quindi cerca Keycloak sotto `/identity` di quell'indirizzo, dove non c'è. Premendo «Accedi con Keycloak» compare «Keycloak non è raggiungibile oppure il login non è riuscito». È il comportamento atteso: per usare l'applicazione serve `npm run dev`.

### Le sei immagini

Un `Dockerfile` per componente in `infra/images/`. Il nome è `ghcr.io/frero0/protoforge-<componente>` e l'etichetta è il commit completo: `latest` non esiste.

| Immagine | Contenuto | Porta interna | Utente |
| --- | --- | --- | --- |
| `production`, `inventory`, `quality`, `maintenance` | Java 25 di Temurin e il JAR del servizio, copiato e non ricompilato | 8080, 8081, 8082, 8083 | 10001 |
| `frontend` | Nginx e i file compilati: pagine, API, accesso e console di Keycloak. Non parte senza certificato e chiave in `/run/secrets` | 8443 per l'ingresso, 9443 per la console, entrambe HTTPS | 101 |
| `keycloak` | Stessa versione dello stack locale, già preparata per PostgreSQL, controllo di salute e percorso `/identity` | 8080; salute su 9000, `/identity/health/ready` | 1000 |

Certificati, realm e segreti non sono nelle immagini: li fornisce lo stack all'avvio. Il file `.dockerignore` elenca ciò che **può** entrare nella costruzione: tutto il resto, compresi file di ambiente e `.git`, resta fuori.

### Configurazione production dei servizi

L'immagine attiva il profilo Spring `production`, cioè il file `application-production.properties` del servizio. Un servizio avviato fuori dai container non lo legge e si comporta come sempre, in ascolto su `127.0.0.1`.

Il profilo non ha valori predefiniti di sviluppo. Se un valore manca o è vuoto il servizio non parte e scrive, per esempio, `Configurazione production incompleta, valori mancanti: QUALITY_DB_PASSWORD`.

| Valore | Servizi | Significato |
| --- | --- | --- |
| `KEYCLOAK_ISSUER` | Tutti | Indirizzo **pubblico** di Keycloak, quello scritto nei token |
| `KEYCLOAK_JWKS_URI` | Tutti | Indirizzo **interno** da cui scaricare le chiavi di firma |
| `<SERVIZIO>_DB_HOST` | Tutti | Solo il nome della macchina: porta, database e tempi massimi di attesa sono fissati nel profilo, così non si perdono riscrivendo l'indirizzo |
| `<SERVIZIO>_DB_PASSWORD` | Tutti | Password del database |
| `RABBITMQ_HOST`, `<SERVIZIO>_BROKER_PASSWORD` | Tutti tranne Magazzino | Broker |
| `INVENTORY_URL`, `INVENTORY_TOKEN_URL`, `INVENTORY_CLIENT_SECRET` | Produzione | Chiamate a Magazzino |
| `INVENTORY_SERVICE_SUBJECT` | Magazzino | Identificativo con cui Produzione si presenta |
| `PRODUCTION_GRPC_TARGET` | Qualità | Nome e porta di Produzione per la [specifica della commessa](#specifica-della-commessa-con-grpc--tsk-16) |

`<SERVIZIO>` è `PRODUCTION`, `INVENTORY`, `QUALITY` o `MAINTENANCE`. Ogni valore può arrivare da una variabile d'ambiente oppure da un file con lo stesso nome in `/run/secrets/`: per i segreti si usa il file, che `docker inspect` non mostra.

### Costruire e provare le immagini

Servono Docker, Java 25 e Node attivato [come sopra](#installazione-affiancata-della-toolchain). Su Linux:

```bash
python3 tools/development/build-images.py
python3 tools/testing/images.py
```

La seconda prova richiede anche `openssl` e Chrome o Chromium raggiungibili dal PATH. In PowerShell si scrive `python` al posto di `python3`. Con Docker Desktop:

| Comando | Che cosa esegue su Windows |
| --- | --- |
| `python tools/development/build-images.py` | Tutto: le sei immagini |
| `python tools/testing/images.py` | Tutti i gruppi |
| `python tools/testing/publish-images.py` | Nove casi su dodici. I tre che inviano davvero a un registro si provano su Linux e in CI: vedere [Pubblicazione](#pubblicazione) |

Sul PC di Davide la costruzione è durata circa 4 minuti e la prova delle immagini 3 e mezzo. La costruzione ha lasciato liberi 842 MiB partendo da 3318: chiudere prima i programmi non necessari.

- Il primo comando **rifiuta un albero con modifiche**, anche solo con file nuovi: l'etichetta indicherebbe un codice diverso. Compila i quattro JAR senza eseguirne i test e il frontend, uno alla volta, poi costruisce le immagini. Non pubblica nulla. Con `--compiled` riusa i file già compilati.
- Il secondo prova le immagini del commit corrente. Crea rete e container con un nome proprio, ne accende al massimo un servizio Java alla volta e alla fine rimuove tutto. Con `--only` si sceglie un gruppo: `contenuto`, `pagine`, `ingresso`, `login`, `servizi`, `keycloak`. `ingresso` prova percorsi vietati, errori, ripetizioni e intestazioni di Nginx davanti a servizi finti.
- L'avviso «legacy builder is deprecated» compare se Docker non ha buildx: la costruzione funziona lo stesso.

La CI prova le immagini con JAR che hanno superato i test nella stessa esecuzione; qui i JAR vengono dalla costruzione locale dello stesso commit. Le immagini locali servono per provare e rivedere, non per pubblicare. Per eliminarle: `docker image rm` con i nomi stampati alla fine.

### Stack production completo

Un solo programma, uguale su Linux e Windows, prepara e accende gli otto container di `infra/production/compose.yaml`. Compose non si usa direttamente: il programma sceglie immagini, cartella dei segreti e reti. Chi parte da zero segue la [guida passo per passo](#guida-dal-pc-vuoto-allo-stack-acceso); qui c'è il riepilogo.

| Comando | Che cosa fa |
| --- | --- |
| `python3 tools/production/stack.py segreti` | Crea i segreti interni che mancano e dice che cosa resta da aggiungere a mano |
| `… controlla` | Elenca in una volta sola tutto ciò che impedisce l'avvio |
| `… avvia --commit <commit completo>` | Controlla, accende e termina quando tutto è sano. Il commit resta registrato: dopo basta `avvia`, che si può sempre ripetere |
| `… stato` | Mostra commit delle immagini e salute di ogni container |
| `… scorte` | Carica le scorte iniziali, una volta sola, con lo stack acceso |
| `… ferma` | Ferma i container; dati, utenti e ruoli restano |
| `… backup` | Copia i cinque database in `infra/production/backups/`. Lo stack si ferma per meno di un minuto e riparte da solo |
| `… ripristina --copia <cartella> --progetto <nome nuovo>` | Crea uno stack nuovo da una copia. Non tocca mai uno stack esistente |

`--progetto` cambia il nome dello stack e `--segreti` la cartella dei segreti: valgono per tutti i comandi. Per `avvia` e `ripristina`, `--autorita` indica il certificato di un'autorità locale che il PC non riconosce già e `--rete` cambia l'intervallo delle reti interne. Per `backup`, `--destinazione` indica un'altra cartella. Servono le porte 443 e 9443 libere e circa 4 GiB di memoria disponibile. L'applicazione è su `https://localhost`, la console su `https://localhost:9443`.

I provider di accesso si configurano con lo stesso script dello sviluppo, che chiede la password dell'amministratore senza mostrarla:

```bash
python3 tools/development/provision-identity-providers.py --production --admin <il proprio utente amministratore>
```

Le prove non toccano lo stack definitivo:

| Comando | Che cosa prova | Durata su Linux |
| --- | --- | --- |
| `python3 tools/testing/production-checks.py` | Segreti, controllo preliminare, avviso sulla memoria e versioni uguali allo stack locale, senza Docker | 3 secondi |
| `python3 tools/testing/production-stack.py` | Uno stack usa e getta acceso da zero: reti, accesso, US02, US03, specifica della commessa, riavvio, guasti, memoria, backup e ripristino | Con `--part operation` o `--part copies` da 3 a 4 minuti ciascuna; senza `--part`, tutte le fasi insieme |
| `python3 tools/testing/realm-parity.py --project <progetto>` | Realm production uguale a quello dello stack locale acceso, salvo le differenze elencate nel file. Aggiunge al realm locale ruoli e utenti degli script di sviluppo | Pochi secondi |

Su Windows `production-checks.py` richiede circa 6 minuti e `production-stack.py --part operation` circa 15: 909 secondi il 2 gennaio 2027, con 21 fasi riuscite su 21. La parte `copies` usa segnali e permessi di Linux: su Windows non va eseguita.

**Uscita verso Internet.** Con Docker Engine su Linux esce soltanto Keycloak, per gli accessi con Google e GitHub. Con Docker Desktop il blocco di Nginx **non è garantito**: può uscire anche lui, nessun altro. Il limite è accettato perché Nginx inoltra soltanto verso i servizi interni indicati nella sua configurazione; i dettagli sono nella [scheda](tasks/TSK-15-stack-production.md#revisione-di-davide-della-pr-b--28-e-29-dicembre-2026).

### Guida: dal PC vuoto allo stack acceso

Lo **stack** è l'insieme degli otto programmi di ProtoForge, ciascuno in un **container**, cioè un ambiente isolato gestito da Docker. Alla fine l'applicazione si apre su `https://localhost`, solo da questo PC.

**Come leggere i comandi.** Si scrivono in un terminale aperto nella cartella della repository. Su Windows, in PowerShell, scrivere `python` al posto di `python3`. Le parti fra `<` e `>` si sostituiscono con il proprio valore, senza quei segni. Se un comando dice che cosa non va, correggere e ripeterlo: ripetere non fa danni.

**Che cosa è già stato provato.** Accanto a ogni passo c'è uno di questi segni:

- **[Provato]**: eseguito su Linux il 28 e 29 dicembre 2026, su stack di prova o sullo stack definitivo. Esiti e autori sono nella scheda: [prove del 28](tasks/TSK-15-stack-production.md#b7-accessi-reali-browser-e-quadro-dei-criteri) e [quadro finale](tasks/TSK-15-stack-production.md#esito-dei-criteri).
- **[Non provato]**: nessuno lo ha ancora eseguito.
- **[Anche Windows]**: eseguito anche da Davide su Windows 11 con Docker Desktop, il 28 e 29 dicembre 2026. Senza questo segno, su Windows il passo **non** è provato.

#### 1. Installare ciò che serve

1. Installare Git, Docker e Python 3.12 o più recente. Su Windows Docker si installa con Docker Desktop. **[Non provato]**
2. Avviare Docker.
3. Controllare: `git --version`, `docker compose version`, `python3 --version`. *Risultato:* tre numeri di versione. **[Provato]**
4. Chiudere i programmi che non servono: lo stack richiede circa 4 GiB di memoria libera. Con Docker Desktop conta la memoria assegnata a Docker nelle sue impostazioni.

#### 2. Preparare i segreti

I **segreti** sono password e chiavi interne. Li crea il programma: non serve conoscerli.

1. Eseguire:

   ```bash
   python3 tools/production/stack.py segreti
   ```

   *Risultato:* l'elenco dei file creati in `infra/production/secrets/`, senza i valori, e ciò che resta da aggiungere. **[Provato]** **[Anche Windows]**
2. Controllare che Git non li veda: `git status --short --ignored`. *Risultato:* compare `!! infra/production/secrets/`; `!!` significa «ignorato». **[Provato]**

Non copiare questi file in chat, nelle PR o nelle schermate.

#### 3. Creare il certificato

Il **certificato** permette al browser di aprire `https://localhost` senza avvisi. Lo crea **mkcert**, che registra su questo PC un'autorità valida solo qui. **[Provato: tutto questo punto]** su Ubuntu 26.04, con Chrome e con Firefox installato come snap. **[Anche Windows]** con Chrome

1. Installare mkcert dalla [pagina ufficiale](https://github.com/FiloSottile/mkcert#installation). Su Linux serve anche `certutil`, dal pacchetto `libnss3-tools`. Su Ubuntu 26.04 bastano `sudo apt update` e `sudo apt install mkcert libnss3-tools`.
2. Chiudere i browser ed eseguire `mkcert -install`, senza `sudo` davanti. *Risultato:* mkcert dice che l'autorità locale è installata. Può chiedere la password del PC.
3. Creare il certificato:

   ```bash
   mkcert -cert-file infra/production/secrets/localhost.pem -key-file infra/production/secrets/localhost-key.pem localhost
   ```

   *Risultato:* due file nuovi nella cartella dei segreti.
4. Ripetere `python3 tools/production/stack.py segreti`: rende i due file leggibili ai container. *Risultato:* «nessuno sostituito».
5. Riaprire il browser.

La cartella mostrata da `mkcert -CAROOT` contiene la chiave dell'autorità: non copiarla e non portarla su un altro PC.

#### 4. Scegliere la password del primo amministratore

Serve una volta sola, per entrare nella **console**, la pagina da cui si gestiscono utenti e ruoli.

1. Creare con un editor il file `infra/production/secrets/primo-amministratore/KEYCLOAK_ADMIN_PASSWORD`, **senza estensione**. Con VS Code: `code infra/production/secrets/primo-amministratore/KEYCLOAK_ADMIN_PASSWORD`. **[Provato]** con un editor
2. Scrivere una riga con almeno 12 caratteri, senza spazi, lettere accentate, `$` o `\`. Salvare.
3. Ripetere `python3 tools/production/stack.py segreti`. *Risultato:* non viene più chiesto nulla. **[Provato]**

#### 5. Accendere lo stack

1. Aggiornare la repository e leggere il commit di `main`:

   ```bash
   git fetch origin
   git rev-parse origin/main
   ```

   *Risultato:* 40 cifre e lettere. Indicano quali immagini usare: esistono quando la CI di quel commit è verde, compreso il job `publish`. **[Provato]** Prima del merge si usano invece [immagini costruite sul PC](#costruire-e-provare-le-immagini), con il loro commit.
2. Controllare senza accendere nulla:

   ```bash
   python3 tools/production/stack.py controlla --commit <commit completo>
   ```

   *Risultato:* «Controllo riuscito». Altrimenti compare l'elenco completo di ciò che manca. **[Provato]**
3. Accendere:

   ```bash
   python3 tools/production/stack.py avvia --commit <commit completo>
   ```

   *Risultato:* in circa mezzo minuto, più il tempo di scaricare le immagini la prima volta, «Stack acceso: ogni container è sano». Il commit resta registrato: dopo basta `avvia`. **[Provato]**, anche scaricando le immagini pubblicate, senza accesso al registro. **[Anche Windows]** con immagini costruite sul PC, in circa un minuto
4. Aprire `https://localhost`. *Risultato:* la pagina di ProtoForge, senza avvisi sul certificato. **[Provato]** con Chrome e Firefox. **[Anche Windows]** con Chrome

#### 6. Creare il proprio amministratore

Il primo amministratore è provvisorio. L'ordine conta: eliminarlo solo dopo aver provato il proprio. **[Provato: tutto questo punto]** nella console, con un browser guidato in automatico

1. Aprire `https://localhost:9443`. Entrare con utente `primo-amministratore` e la password del punto 4. *Risultato:* la console di Keycloak, realm `master`.
2. Aprire **Users**, poi **Add user**. Scrivere un nome utente e scegliere **Create**.
3. Nella scheda **Credentials** scegliere **Set password**, togliere **Temporary** e salvare.
4. Nella scheda **Role mapping** scegliere **Assign role** e assegnare il ruolo di realm **admin**.
5. Uscire e rientrare con il proprio utente. In **Manage realms** aprire `protoforge`, poi **Users**. *Risultato:* la pagina si apre senza errori.
6. Tornare al realm `master`, **Users**, ed eliminare `primo-amministratore`. Controllare bene il nome.
7. Uscire e provare a entrare con `primo-amministratore`. *Risultato:* accesso rifiutato.
8. Eliminare il file `KEYCLOAK_ADMIN_PASSWORD` del punto 4. Lo stack si riaccende anche senza.

#### 7. Aggiungere Google e GitHub

Facoltativo: senza, lo stack funziona ma nessuno può registrarsi da sé.

1. Creare le due applicazioni con gli [indirizzi della scheda](tasks/TSK-15-stack-production.md#2-applicazioni-google-e-github-nuove). Su GitHub il campo dell'indirizzo di ritorno si chiama **Redirect URI**. **[Provato]**
2. Aprire con un editor `infra/production/secrets/identity-providers.env` e compilare i valori. Per un solo provider lasciare vuoti quelli dell'altro.
3. Eseguire, con il nome del proprio amministratore:

   ```bash
   python3 tools/development/provision-identity-providers.py --production --admin <nome utente>
   ```

   Chiede la password senza mostrarla. *Risultato:* `Provider google: creato` e lo stesso per GitHub. **[Provato]**
4. Aprire `https://localhost` ed entrare con uno dei due. *Risultato:* «In attesa di abilitazione». **[Provato]** con entrambi
5. Nella console, realm `protoforge`, **Users**, aprire il nuovo utente. In **Role mapping** assegnare `production`, `quality` o `maintenance`. **[Provato]** **[Anche Windows]** con un utente di prova
6. Nella pagina di attesa scegliere «Controlla di nuovo». *Risultato:* si entra, senza rifare l'accesso. **[Provato]**

#### 8. Caricare le scorte

```bash
python3 tools/production/stack.py scorte
```

*Risultato:* «Scorte iniziali caricate». Si fa una volta sola: la seconda viene rifiutata senza cambiare nulla. **[Provato]** **[Anche Windows]**

#### 9. Fermare e riaccendere

- Fermare: `python3 tools/production/stack.py ferma`. *Risultato:* «Stack fermo». Dati, utenti e ruoli restano. **[Provato]** **[Anche Windows]**
- Riaccendere: `python3 tools/production/stack.py avvia`. *Risultato:* di nuovo «Stack acceso». **[Provato]** **[Anche Windows]**
- Controllare: `python3 tools/production/stack.py stato`. *Risultato:* otto righe con «sano». **[Provato]** **[Anche Windows]**

Se il PC si riavvia con lo stack acceso, i container ripartono da soli insieme a Docker: aspettare qualche minuto e controllare con `stato`. **[Provato]**

Non usare `docker compose down -v` su questo stack: **cancella dati, utenti e ruoli**.

#### 10. Fare una copia

1. Con lo stack acceso, eseguire:

   ```bash
   python3 tools/production/stack.py backup
   ```

   *Risultato:* «Copia completata», con il nome di una cartella in `infra/production/backups/`, e lo stack di nuovo acceso. Per meno di un minuto l'applicazione non risponde. **[Provato]** **[Anche Windows]**
2. Se dice che ci sono **eventi in attesa**, aspettare qualche secondo e ripetere: sono messaggi non ancora arrivati fra i servizi. Se nomina una coda che finisce in `.dlq`, un messaggio è stato scartato e va esaminato prima. **[Provato]**

La copia contiene email, segreti dei provider e chiavi di firma. Resta su questo PC: non si invia e non si allega. **Da sola non basta**: conservare in un posto privato anche una copia di `infra/production/secrets/`.

#### 11. Ripristinare una copia

Il ripristino crea **uno stack nuovo** accanto a quello di partenza, che resta com'è. I due usano gli stessi indirizzi, quindi se ne accende uno alla volta. **[Provato: tutto questo punto]** **[Anche Windows]** il ripristino e il ritorno allo stack di partenza, non il resto

1. Fermare lo stack acceso: `python3 tools/production/stack.py ferma`.
2. Ripristinare, scegliendo un nome mai usato:

   ```bash
   python3 tools/production/stack.py ripristina --copia infra/production/backups/<nome della copia> --progetto protoforge-prova-1
   ```

   *Risultato:* «Contenuto dei cinque database uguale alla copia», poi «Ripristino completato». L'applicazione è allo stesso indirizzo, con gli stessi utenti.
3. Se si interrompe, ripetere lo stesso comando: ricomincia da capo senza toccare altri stack.
4. Per tornare allo stack di partenza:

   ```bash
   python3 tools/production/stack.py ferma --progetto protoforge-prova-1
   python3 tools/production/stack.py avvia
   ```

5. Uno stack **ripristinato** che non serve più si può eliminare, con tutti i suoi dati. Controllare due volte il nome: **non deve essere `protoforge-production`**.

   ```bash
   docker compose -p protoforge-prova-1 down --volumes
   ```

#### 12. Passare a una versione più recente

1. Fare una [copia](#10-fare-una-copia): i dati aggiornati non tornano alla versione precedente.
2. Aggiornare la repository e leggere il nuovo commit, come al [punto 5](#5-accendere-lo-stack).
3. Eseguire `python3 tools/production/stack.py avvia --commit <nuovo commit>`. *Risultato:* «Stack acceso», con gli stessi dati. Le reti nuove nascono da sole. **[Provato]** fra due versioni con lo stesso schema dei dati, anche con una rete in più e sullo stack definitivo; **[Non provato]** con una versione che lo cambia

#### Problemi comuni

| Che cosa si legge o si vede | Che cosa fare |
| --- | --- |
| «la porta 443 è già occupata dallo stack …» | Fermare quello stack con `ferma --progetto <nome>`. **[Provato]** |
| «la porta 443 è già occupata da un altro programma» | Chiudere il programma che la usa. Per trovarlo: `sudo ss -ltnp 'sport = :443'` su Linux, `Get-NetTCPConnection -LocalPort 443` in PowerShell. Lo stesso vale per 9443. **[Provato]** il messaggio |
| «Il certificato … non è riconosciuto da Python» | Eseguire `mkcert -install` e ripetere. Se non basta, aggiungere `--autorita` seguito dal percorso di `rootCA.pem`, nella cartella mostrata da `mkcert -CAROOT`. **[Provato]** `--autorita` con un'autorità di prova |
| Il browser avvisa che il sito non è sicuro | Non proseguire. Chiudere e riaprire il browser dopo `mkcert -install`. Firefox e i browser installati come snap possono avere un archivio proprio: aggiungere `rootCA.pem` dalle impostazioni dei certificati, oppure usare un altro browser. Su Ubuntu 26.04 Chrome e Firefox snap non hanno mostrato avvisi; Chromium snap non è stato provato. **[Non provato]** il rimedio |
| «localhost.pem è scaduto» | Ricreare il certificato come al [punto 3](#3-creare-il-certificato), poi `ferma` e `avvia`. **[Provato]** il messaggio |
| «Attenzione, memoria …» | È un avviso: l'avvio prosegue. Chiudere programmi o, con Docker Desktop, assegnare più memoria a Docker. Se un container si ferma, `stato` mostra «memoria esaurita». **[Provato]** l'avviso, in una simulazione |
| «Lo stack non è partito» | Leggere le righe sotto: dicono quale container non parte e mostrano la fine del suo log. Corretto il problema, ripetere `avvia`. **[Provato]** |
| «Lo stack … ha già dei dati, che si aprono solo con i segreti originali» | Un file dei segreti è andato perso. Rimetterlo dalla propria copia. Senza copia, quello stack non si riaccende. **[Provato]** il messaggio |
| «INVENTORY_CLIENT_SECRET non è quello dello stack copiato» | La cartella dei segreti non è quella di quando è stata fatta la copia. Rimettere quella di allora, oppure indicarla con `--segreti`. **[Provato]** |
| Con lo stack acceso non si raggiunge più un altro PC, una stampante o la VPN | La rete del PC può usare gli indirizzi `10.213.x`, gli stessi delle reti interne dello stack. Guardare i propri con `ip route` su Linux o `Get-NetRoute` in PowerShell. Se compare `10.213`, scegliere un altro intervallo privato e non usato: `python3 tools/production/stack.py avvia --rete 10.99`. Si fa una volta, i dati restano. **[Provato]** il cambio di intervallo |
| Dimenticata la password del proprio amministratore | Un altro amministratore può cambiarla dalla console. Se non ce n'è un altro, ripristinare non aiuta: la copia contiene le stesse password. Creare subito un secondo amministratore evita il problema |

### Pubblicazione

La fa soltanto il job `publish`, dopo un push su `main`. A mano non si pubblica.

Un'etichetta già presente nel registro **non si sovrascrive mai**. Il job chiede prima al registro quali delle sei esistono, poi invia solo le mancanti; nel log si leggono «Pubblicata» oppure «Esisteva già, non modificata» e, alla fine, l'impronta di ciascuna. Se una risposta non è certa, per un errore di rete, di accesso o di permesso, il job fallisce prima di inviare qualcosa.

Se il job si interrompe a metà, dalla pagina Actions scegliere **Re-run failed jobs**: completa ciò che manca con le stesse immagini, conservate per un giorno.

Le regole si provano in circa quindici secondi, senza toccare il registro vero:

```bash
python3 tools/testing/publish-images.py
```

I casi sono dodici. Tre inviano davvero le immagini a un registro usa e getta, creato e rimosso dalla prova e aperto solo su `127.0.0.1`. Gli altri nove usano un piccolo server che fa le veci del registro e annota le richieste.

**Con Docker Desktop i tre casi con un invio non si eseguono.** Lì il motore di Docker lavora in una macchina virtuale, dove `127.0.0.1` non è quello del PC: non raggiunge il registro di prova. La prima riga dice che cosa dichiara il motore e quale ramo si segue. Per ciascun caso escluso si legge «non eseguito con Docker Desktop: si prova su Linux e in CI» e il riepilogo finale dice `Casi riusciti: 9. Non eseguiti: 3. PROVA NON COMPLETA.` Il comando termina comunque senza errore. Non serve cambiare la configurazione di Docker né aprire il registro alla rete.

Con `--complete`, usato dalla CI, un caso non eseguito è invece un errore. Con `--simulate-desktop`, solo su Linux, si prova questo comportamento facendo dichiarare a Docker di essere Docker Desktop, nelle forme conosciute, oppure un motore Linux: è una simulazione e non sostituisce la prova su Windows.

## Specifica della commessa con gRPC — TSK-16

Riferimenti: [scheda](tasks/TSK-16-comunicazione-grpc.md), [ADR-0012](adr/0012-comunicazione-grpc-proposta.md), [contratto](../contracts/work-order-specification/README.md). Produzione e Qualità realizzano la lettura e la pagina del pezzo la mostra, anche nello [stack production](#stack-production-completo).

**Come funziona.** Il browser chiede a Qualità `GET /api/quality/work-orders/{orderId}/specification`; Qualità la chiede a Produzione in gRPC, con il token della stessa persona. Avviando i due servizi sullo stesso PC non serve configurare nulla.

| Variabile | Valore predefinito | Servizio |
| --- | --- | --- |
| PRODUCTION_GRPC_ADDRESS | 127.0.0.1 | Produzione: indirizzo su cui ascolta |
| PRODUCTION_GRPC_PORT | 9090 | Produzione: porta gRPC, oltre alla 8080. Se è occupata il servizio **non parte** |
| PRODUCTION_GRPC_TARGET | 127.0.0.1:9090 | Qualità: indirizzo e porta di Produzione; cambia insieme ai precedenti |

**Nello stack production** i due valori sono già in Compose e non si cambiano. Qualità e Produzione condividono la rete `work-order-specification`, con loro due soltanto. Lì Produzione ha anche il nome `production-grpc`, che nelle altre reti non esiste: ascolta su quel nome, quindi solo da quella parte. La 9090 non è pubblicata sul PC e Nginx non la inoltra. `PRODUCTION_GRPC_TARGET` è obbligatoria: senza, Qualità non parte e lo dice. Senza `PRODUCTION_GRPC_ADDRESS`, invece, Produzione parte ma ascolta solo su sé stessa e la specifica risulta non disponibile.

Qualità si avvia e lavora anche con Produzione spenta: solo questa lettura risponde 503 `SPECIFICATION_UNAVAILABLE`, e riprende da sola. La causa è nel log di Qualità, alla riga «Specifica non disponibile».

**Codice generato.** Durante il build, Produzione e Qualità ricavano le classi Java dall'unico file `.proto`, in `contracts/work-order-specification/`. Finiscono in `target/generated-sources/protobuf` e non si versionano. Se l'IDE non le trova, eseguire `./mvnw -B compile` nella cartella del servizio.

### Test di contratto della specifica

I test usano il plugin protobuf/gRPC di Pact, un programma a parte. **Si installa una volta per PC**, prima del build di Produzione e Qualità, dalla radice della repository:

```bash
python3 tools/development/install-pact-plugin.py
```

In PowerShell usare `python`. Lo script scarica una versione fissa, ne controlla l'impronta e la mette in `.protoforge/pact-plugins`, nella cartella dell'utente. Senza plugin i test di contratto gRPC falliscono e indicano questo comando. Vanno eseguiti con Maven, che imposta la cartella del plugin e vieta l'invio di statistiche: avviati dall'IDE possono fermarsi con un messaggio che lo ricorda.

Per eseguire soltanto le prove gRPC, in `backend/services/production` o in `backend/services/quality`:

```bash
./mvnw -B test '-Dtest=Grpc*Test,Specification*Test*,ProductionOff*'
```

**Rigenerare il file Pact.** Se cambia ciò che Qualità usa, o il file `.proto`, `SpecificationConsumerPactTest` fallisce e indica quale file copiare. Dalla radice della repository:

```bash
cp backend/services/quality/target/grpc-pacts/quality-production.json contracts/work-order-specification/pacts/
```

La cartella non è `target/pacts`, dove il file degli eventi fra gli stessi due servizi ha lo stesso nome.

Il file dice anche che la chiamata porta un token: al suo posto c'è la scritta `TOKEN-DELLA-PERSONA`. Non sostituirla mai con un token, nemmeno di prova.

Per togliere il plugin, cancellare la cartella `.protoforge` dell'utente.

### Prova con processi reali della specifica

```bash
python3 tools/testing/work-order-specification-distributed.py
```

Richiede Docker, i JAR di Produzione, Qualità e Magazzino già costruiti e i pacchetti Python `cryptography` e `jsonschema`. Avvia i tre servizi, un PostgreSQL e un RabbitMQ temporanei su porte libere, esegue gli scenari del [dataset](../contracts/work-order-specification/work-order-specification-demo-data.json) e alla fine chiude solo ciò che ha creato. Dura circa un minuto e non usa stack o volumi esistenti.

Prova Produzione spenta, lenta, con il database spento e che rifiuta il token; conta le chiamate che le arrivano e cerca i token usati nei log. La prima riga indica la cartella dei log, che resta dopo la prova. Come funziona e che cosa non dimostra è nella [scheda](tasks/TSK-16-comunicazione-grpc.md#runner-con-processi-reali).

Con `--jar-qualita FILE` usa un altro JAR di Qualità: serve a controllare che un difetto messo apposta faccia fallire la prova.

Le richieste Postman sono nella [collection di Qualità](../tools/postman/README.md#specifica-della-commessa--tsk-16).

### Dimostrazione della specifica

Cinque passi, circa dieci minuti, sullo stack di sviluppo; il passo 4 usa lo stack production. **Provati su Linux** il 2 gennaio 2027: i passi 1, 2, 3 e 5 con il browser automatizzato e poi da Federico, il passo 4 da Federico sullo stack definitivo. **Non provati** i comandi di Windows: di quelli per grpcurl sono stati controllati solo la sintassi e il passaggio degli argomenti. Esiti nella [scheda](tasks/TSK-16-comunicazione-grpc.md#chiusura-documentale--2-gennaio-2027).

**Prima di cominciare.** Servono lo [stack di sviluppo](#stack-protoforge-tsk14) acceso, Produzione, Qualità e frontend avviati, e un lotto aperto con tre pezzi da verificare. Se manca, con `production-demo`:

1. creare una commessa da 20 pezzi con specifica `SPEC-DEMO-026`, revisione 1, e preventivo `QUOTE-DEMO-026`; con Magazzino acceso, riservare i materiali;
2. completare le due lavorazioni. Il lotto si apre da solo dopo qualche secondo e Magazzino si può fermare.

Ogni prova usa due pezzi: la stessa commessa basta per dieci. I comandi partono dalla radice della repository. Dove non è indicato altro, in PowerShell cambia solo `python` al posto di `python3`.

**1. La specifica accanto alla verifica.** In `http://localhost:5173` entrare come `quality-demo`, aprire **Qualità**, il lotto e un pezzo. Sopra il modulo si leggono tolleranze, materiale, titolo, ID e revisione. Scegliere **Respinto**, difetto **Dimensione fuori tolleranza**, e registrare: lo stato diventa «Respinto, attende Produzione».

**2. Produzione spenta.** Premere Ctrl+C nel terminale di Produzione, tornare al lotto e aprire un altro pezzo. Compare «Specifica non disponibile» con «Riprova». Scegliere **Accettato** e registrare: la verifica riesce lo stesso. Riaccendere Produzione:

```bash
python3 tools/development/run-service.py production
```

Dopo la riga `Started ProductionApplication` premere **Riprova**: la specifica compare, senza riavviare Qualità.

**3. Contratto e codice generato.** Aprire `contracts/work-order-specification/work-order-specification-v1.proto`: una funzione, e ogni campo con il proprio numero. Poi:

```bash
git ls-files '*.proto'
ls backend/services/quality/target/generated-sources/protobuf/it/protoforge/specification/v1
git ls-files '*WorkOrderSpecificationsGrpc.java'
```

Il primo comando mostra un solo file, il secondo sei classi Java, il terzo **nulla**: il codice generato esiste soltanto sul PC, dopo il build.

**4. Rete dedicata.** Solo con lo stack production acceso e aggiornato a una versione che contiene TSK-16; prima la rete non esiste:

```bash
docker network inspect protoforge-production_work-order-specification --format '{{range .Containers}}{{println .Name}}{{end}}'
```

*Atteso:* due soli nomi, `protoforge-production-production-1` e `protoforge-production-quality-1`. Il comando è uguale in PowerShell.

**5. Una chiamata gRPC diretta.** Si usa [grpcurl](https://github.com/fullstorydev/grpcurl) **1.9.4**, un solo programma che legge il file `.proto` e chiama il servizio. Si installa una volta per PC, nella cartella dell'utente; l'impronta si controlla prima di aprire il file. Su Linux:

```bash
mkdir -p ~/.protoforge/grpcurl
curl -fsSL -o ~/.protoforge/grpcurl/grpcurl.tar.gz https://github.com/fullstorydev/grpcurl/releases/download/v1.9.4/grpcurl_1.9.4_linux_x86_64.tar.gz
echo "97e13d58d2733a0e62cd2571d1d5f0c02823f0d25282f08bddedf1ad9c5d1736  $HOME/.protoforge/grpcurl/grpcurl.tar.gz" | sha256sum -c - && tar -xzf ~/.protoforge/grpcurl/grpcurl.tar.gz -C ~/.protoforge/grpcurl grpcurl
```

In PowerShell, **non provato**:

```powershell
$cartella = "$HOME\.protoforge\grpcurl"
New-Item -ItemType Directory -Force $cartella | Out-Null
Invoke-WebRequest -UseBasicParsing https://github.com/fullstorydev/grpcurl/releases/download/v1.9.4/grpcurl_1.9.4_windows_x86_64.zip -OutFile "$cartella\grpcurl.zip"
if ((Get-FileHash "$cartella\grpcurl.zip").Hash -eq '412dbe98dc6f3fddfbdc15db061768495d3b4c6ee24de998c83c36f79857680d') { Expand-Archive -Force "$cartella\grpcurl.zip" $cartella } else { 'Impronta diversa: non usare il file' }
```

L'ID della commessa è nell'indirizzo della pagina del pezzo, dopo `/qualita/commesse/`. Il secondo comando entra in Keycloak come la persona indicata e tiene il token in una variabile, **senza mostrarlo**. Su Linux:

```bash
COMMESSA=<ID della commessa>
export PROTOFORGE_TOKEN="$(python3 -c "import runpy; print(runpy.run_path('tools/testing/production-smoke.py')['get_token']('http://localhost:8180/realms/protoforge-local', 'quality-demo'))")"
echo "{\"work_order_id\": \"$COMMESSA\"}" | ~/.protoforge/grpcurl/grpcurl -plaintext -expand-headers -H 'authorization: Bearer ${PROTOFORGE_TOKEN}' -import-path contracts/work-order-specification -proto work-order-specification-v1.proto -d '@' 127.0.0.1:9090 protoforge.production.specification.v1.WorkOrderSpecifications/GetWorkOrderSpecification
```

In PowerShell, **non provato**:

```powershell
$commessa = '<ID della commessa>'
$env:PROTOFORGE_TOKEN = python -c "import runpy; print(runpy.run_path('tools/testing/production-smoke.py')['get_token']('http://localhost:8180/realms/protoforge-local', 'quality-demo'))"
('{"work_order_id": "' + $commessa + '"}') | & "$HOME\.protoforge\grpcurl\grpcurl.exe" -plaintext -expand-headers -H 'authorization: Bearer ${PROTOFORGE_TOKEN}' -import-path contracts/work-order-specification -proto work-order-specification-v1.proto -d '@' 127.0.0.1:9090 protoforge.production.specification.v1.WorkOrderSpecifications/GetWorkOrderSpecification
```

*Atteso con `quality-demo`:* i sei campi della specifica. Ripetere gli ultimi due comandi con `production-demo` al posto di `quality-demo`: `Code: PermissionDenied`, «Ruolo quality mancante». Il token dura 5 minuti: se scade, la risposta è `Unauthenticated` e basta rifare i due comandi. Alla fine toglierlo dal terminale con `unset PROTOFORGE_TOKEN`, in PowerShell `Remove-Item Env:PROTOFORGE_TOKEN`.

**Non aggiungere `-v` o `-vv`:** grpcurl scriverebbe a schermo anche l'intestazione con il token. Non stampare la variabile.

#### Quattro domande da saper affrontare

- **Perché gRPC qui e REST altrove?** REST serve al browser, che lo parla direttamente, e alla riserva dei materiali, già fatta così. Questa è una domanda interna fra due servizi, con risposta immediata: gRPC ha un contratto obbligatorio, da cui si genera il codice, e gli errori di forma si vedono già compilando. È anche il meccanismo in più chiesto dall'addizionale A01; non è stato scelto perché REST non bastasse.
- **Che cosa succede se si riusa un numero di campo?** In rete viaggia il numero, non il nome. Se il 6 oggi è «tolleranze» e domani diventa «note», chi non è aggiornato mostra le note al posto delle tolleranze, **senza errori**. Per questo un campo nuovo prende un numero nuovo e quelli tolti si dichiarano `reserved`.
- **Perché la specifica non è nell'evento?** L'evento annuncia un fatto, «la lavorazione è finita»; la specifica è un documento di Produzione, che serve solo a chi verifica. Chiedendola al momento funziona anche per i lotti già aperti e il contratto degli eventi non cambia. Il prezzo è che con Produzione spenta la specifica non si vede, ma la verifica si registra lo stesso.
- **Che cosa dimostra il token e che cosa no?** Dimostra che Keycloak l'ha rilasciato a quella persona, che nessuno l'ha modificato, che non è scaduto, che è destinato anche a Produzione e che la persona ha il ruolo `quality`. **Non** dimostra che a chiamare sia Qualità: chi avesse quel token e raggiungesse la 9090 otterrebbe la stessa risposta. Non cifra nemmeno il collegamento. Per questo nello stack production la porta si apre solo sulla rete dedicata, e la cifratura fra servizi è rimandata a TSK-17.

## Rapporto di collaudo con Gotenberg — TSK-18

Gotenberg trasforma in PDF la pagina del rapporto. In sviluppo sta in un file Compose separato: chi non lavora al rapporto può non accenderlo. Oggi nessun servizio lo usa ancora: Qualità elenca i lotti finiti e controlla le richieste di rapporto, ma risponde 503 REPORT_UNAVAILABLE al posto del PDF. Piano e stato nella [scheda](tasks/TSK-18-rapporto-collaudo.md#piano-dellincaricato).

```bash
docker compose -f infra/compose.gotenberg.yaml up -d --wait
docker compose -f infra/compose.gotenberg.yaml stop
```

Risponde su `http://127.0.0.1:3000`; `GOTENBERG_PORT` cambia la porta. Non conserva nulla.

**Prova e misure.** Lo script accende container propri, con una porta scelta dal sistema, e li elimina alla fine. Con `--pdf` lascia due PDF di esempio in una cartella fuori dalla repository. Su Windows il comando è `python`.

```bash
python3 tools/testing/gotenberg-trial.py --pdf ~/protoforge-rapporto-prova
```

**Test di Qualità.** `GotenbergTrialTest` avvia la stessa immagine e legge il testo del PDF. Fa parte di `./mvnw -B verify`; da solo:

```bash
cd backend/services/quality
./mvnw -B test -Dtest=GotenbergTrialTest
```
