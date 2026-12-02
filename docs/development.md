---
stato: bootstrap-verificato
aggiornato: 2026-12-02
---
# Ambiente di sviluppo

## Punto di partenza

Il primo servizio è in `backend/services/production/`. Build, avvio e verifiche degli accessi sono stati eseguiti sul PC Linux di Federico e sul PC Windows di Davide; la [scheda TSK-02](tasks/TSK-02-bootstrap-production.md#evidenze) conserva revisioni provate, comandi, esiti e limiti distinti. Gli [inventari](environments/federico.md) restano fotografie storiche, distinte dalle prove applicative.

Le versioni comuni sono quelle di [ADR-0003](adr/0003-versioni-bootstrap-proposta.md). Servono Temurin Java 25, Docker con daemon attivo, Compose v2 e accesso HTTPS ai repository delle distribuzioni. Maven viene richiamato dal Wrapper: non occorre uniformare il Maven globale. Il primo avvio può scaricare distribuzione e dipendenze. Provenienza e checksum sono in [SOURCES](../context/SOURCES.md#verifica-esecutiva-del-bootstrap-tsk-02).

Ogni persona usa il proprio clone. Leggere AGENTS, INDEX, STATE e la scheda assegnata; aggiornare main e creare un branch dedicato. Lavori simultanei richiedono checkout separati. Nell’IDE aprire il servizio e verificare manualmente il JDK del progetto e la JVM usata da Maven: entrambi Java 25. In VS Code aprire la cartella che contiene il POM del servizio e usare **Ctrl+Shift+P → Java: Configure Java Runtime**, controllando la riga production; il comando è descritto nella [guida ufficiale](https://code.visualstudio.com/docs/java/java-project#_configure-runtime-for-projects). Se la finestra è in Restricted Mode, aprire la gestione della fiducia e rendere attendibile la sola cartella del servizio conosciuta: il supporto Java deve poter importare il progetto. Nel terminale integrato verificare anche `./mvnw -version`. Il Java rilevato da un terminale esterno non certifica la configurazione dell’editor. Non versionare impostazioni personali dell’IDE.

## Costruzione e test

Dalla radice del clone:

```bash
cd backend/services/production
./mvnw -version
./mvnw -B verify help:effective-pom -Doutput=target/effective-pom.xml
```

`verify` esegue i test HTTP e produce `target/production-0.0.1-SNAPSHOT.jar`, eseguibile con Java. L'effective POM resta un file generato in target, non va versionato. I test avviano un server HTTP per le chiavi pubbliche di prova e firmano JWT RSA: non richiedono Docker, Keycloak o credenziali esterne e usano i controlli reali del resource server.

Su PowerShell, dalla stessa directory, usare `.\mvnw.cmd` al posto di `./mvnw`, per esempio:

```powershell
.\mvnw.cmd -version
.\mvnw.cmd -B verify help:effective-pom '-Doutput=target/effective-pom.xml'
```

Questi comandi PowerShell, con l'argomento di output quotato, sono stati provati con successo sul PC Windows di Davide; i comandi Bash sono stati provati sul PC Linux di Federico. Non ricostruire il JAR mentre è in esecuzione: arrestarlo, costruire e poi riavviarlo.

## Keycloak locale

Dalla radice, verificare che 8180 (Keycloak) e 8080 (Produzione) siano libere. Su Linux è stato usato `ss -ltn`; su Windows controllare con `Get-NetTCPConnection -State Listen`. Non arrestare servizi altrui per liberare porte.

```bash
docker compose -f infra/compose.yaml config --quiet
docker compose -f infra/compose.yaml up -d --wait --wait-timeout 180
docker compose -f infra/compose.yaml ps
```

Compose avvia solo Keycloak; `--wait` attende il controllo di disponibilità. Il servizio Java si avvia separatamente. La pagina locale è `http://localhost:8180`, il realm è `protoforge-local`, l'emittente atteso `http://localhost:8180/realms/protoforge-local`. L'immagine fissata è `quay.io/keycloak/keycloak:26.8.2`, scelta dalla pagina ufficiale e scaricata realmente: non usare latest.

Sono dati pubblici di dimostrazione: amministratore `admin-local` / `admin-local-only`; utenti `production-demo` e `viewer-demo`, entrambi con password `demo-local-only`. Solo il primo ha il ruolo realm `production`. Il client pubblico `protoforge-postman` usa Authorization Code con PKCE S256, senza client secret, password grant, implicit flow o service account. Il mapper aggiunge audience `protoforge-production` agli access token di entrambi gli utenti: l'assenza del ruolo deve dare 403, non un errore di audience.

Questa configurazione usa start-dev, HTTP e database H2 interno al container; è destinata soltanto al PC locale. La porta è pubblicata su loopback; non introduce il database applicativo né il deploy finale. Le credenziali dimostrative non vanno riutilizzate per account reali.

## Avvio e arresto di Produzione

Dalla directory `backend/services/production/`:

```bash
java -jar target/production-0.0.1-SNAPSHOT.jar
```

Attendere `Started ProductionApplication`. Il servizio ascolta su `127.0.0.1:8080`. Da un altro terminale:

```bash
curl http://127.0.0.1:8080/health
```

La risposta è `200` con `{"status":"UP"}`. Non descrive la disponibilità di Keycloak o di dipendenze future. La diagnostica è `GET /api/production/diagnostics`: richiede un JWT con firma, tempi, issuer e audience validi e ruolo `production` in `realm_access.roles`. L'esito ammesso è `200` con `{"service":"production"}`. La [scheda](tasks/TSK-02-bootstrap-production.md#risultati-da-verificare) definisce l'intera matrice; la [procedura Postman](../tools/postman/README.md) permette di ripeterla. Le altre richieste vengono negate per impostazione predefinita. Il servizio non crea token e non usa sessioni o login form.

Per arrestare Java in primo piano usare Ctrl+C; è stato verificato anche SIGTERM con arresto ordinato sul PC Linux. Dalla radice, fermare e rimuovere soltanto lo stack dimostrativo:

```bash
docker compose -f infra/compose.yaml down
```

Non ci sono volumi persistenti del database Keycloak: `down` rimuove i dati demo contenuti nel container. Al successivo `up` il realm viene ricreato dal JSON versionato. Per applicare modifiche al JSON a un realm già importato serve ricreare lo stack; un semplice restart non sovrascrive il realm. I token ottenuti prima della ricreazione vanno sostituiti.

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

Richiede Python 3 con sola libreria standard; su Windows usare l'interprete Python 3 disponibile (per esempio `py -3`). Questo requisito serve solo alla prova facoltativa da terminale, non a build o avvio Java. Lo script effettua il normale flusso Authorization Code con PKCE e login dei due utenti demo, controlla il parametro state e usa token reali solo in memoria. Gestisce i cookie Secure su localhost come un browser; non modifica Keycloak o i controlli JWT. Non usa password grant. Per porte diverse vedere `--help`. La prova grafica Postman rimane distinta.

## Passaggio di consegne

TSK-02 è conclusa dopo le prove sui due PC, l'approvazione di Davide e l'integrazione della PR #4 su main. La scheda conserva le evidenze e distingue le prove automatiche da quelle grafiche. Frontend, database di Produzione, migrazioni e login esterni restano alle attività successive. TSK-03 richiede ancora scheda, assegnazione e decisioni pertinenti prima della presa in carico.
