---
stato: prima-commessa-verificata-sui-due-pc
aggiornato: 2026-12-04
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

Dalla radice, verificare che 8180 (Keycloak), 5433 (PostgreSQL) e 8080 (Produzione) siano libere. Su Linux è stato usato `ss -ltn`; su Windows controllare con `Get-NetTCPConnection -State Listen`. Non arrestare servizi altrui per liberare porte.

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

TSK-02 è conclusa dopo le prove sui due PC, l'approvazione di Davide e l'integrazione della PR #4 su main. La scheda conserva le evidenze e distingue le prove automatiche da quelle grafiche. TSK-03 realizza le due API di commessa, con evidenze e limiti nella propria scheda. Frontend e login esterni restano successivi. Le prove Windows del 2 dicembre e le conferme manuali del 3 dicembre sono recepite nella scheda TSK-03; l’applicativo e il consolidamento sono approvati e integrati tramite PR #9. La scheda registra il commit effettivo e la verifica dei contenuti; la PR separata che propone la chiusura documentale richiede ancora review e integrazione.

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
| PRODUCTION_DB_URL | jdbc:postgresql://127.0.0.1:5433/production?connectTimeout=2&socketTimeout=3 | Connessione del processo Java |

Le variabili Compose non vengono esportate al JAR. Se cambiano porta/nome del database, impostare anche `PRODUCTION_DB_URL` nel terminale Java; mantenere i timeout JDBC. In Bash usare `export PRODUCTION_DB_URL='jdbc:postgresql://127.0.0.1:5433/production?connectTimeout=2&socketTimeout=3'`; in PowerShell `$env:PRODUCTION_DB_URL = 'jdbc:postgresql://127.0.0.1:5433/production?connectTimeout=2&socketTimeout=3'`. Le password e gli utenti impostati all'inizializzazione rimangono nel volume: cambiare `.env` dopo il primo avvio non modifica i ruoli esistenti.

Con connessione predefinita il pool attende al massimo 2 secondi per una connessione; il driver limita connessione a 2 secondi e lettura socket a 3. A processo avviato, un guasto di connessione restituisce `503 DATABASE_UNAVAILABLE`; `/health` descrive solo il processo. All'avvio senza database Flyway fallisce esplicitamente.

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
