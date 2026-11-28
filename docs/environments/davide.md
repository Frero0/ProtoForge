# Inventario ambiente Davide — TSK-01-DA

Rilievo: 27 novembre 2026, circa 16:38–16:39, Europe/Rome. Eseguito tramite PowerShell 7.6.9 sul computer Windows locale di Davide, nel clone ProtoForge; non in un container o servizio remoto.

**Esito: inventario completo, da revisionare.** La disponibilità degli strumenti non certifica la compatibilità dell'intero progetto. Il motore Docker, inizialmente non raggiungibile, risponde alla nuova verifica delle 16:49; Postman non era stato rilevato il 27 novembre; il controllo successivo del 28 novembre conferma Desktop 12.38.6. Nessun programma installato o aggiornato e nessun bootstrap verificato.

## Base e conservazione del lavoro

- Attività: [TSK-01-DA](../tasks/TSK-01-DA-ambiente.md); responsabile Davide, revisore Federico.
- `git fetch origin` riuscito; `git rev-list --left-right --count main...origin/main` ha restituito `0 0`.
- Revisione di partenza di `main` e `origin/main`: `980a6b2acc5333c0fb923b3ba818de061f70c36b` (`docs: aggiunge la mappa visiva delle fasi di progetto`).
- Branch creato: `chore/davide-environment`, destinazione prevista della PR: `main`.
- `git status --porcelain=v1` iniziale vuoto: nessuna modifica tracciata o file non tracciato visibile. Erano già presenti file ignorati in `backend/target/` e `backend/HELP.md`, conservati senza modificarli. La loro presenza non viene conteggiata come build o test eseguiti in questo rilievo.
- Letti AGENTS, INDEX, STATE, registro, procedura, schede TSK-01/TSK-01-DA, ADR-0002, sviluppo, sequenza operativa e riferimenti del corso. Non rilevate istruzioni AGENTS più specifiche. CLAUDE.md contiene `@AGENTS.md`; non è stata verificata un'esecuzione di Claude Code.

## Sistema e risorse osservate

| Voce | Risultato |
| --- | --- |
| Sistema | Microsoft Windows 11 Home, versione 10.0.26300, build 26300; WSL riporta revisione Windows 10.0.26300.9974 |
| Architettura | Sistema a 64 bit; Maven rileva `amd64` |
| CPU | Intel Core i7-1260P, 12 core e 16 processori logici |
| RAM fisica | 15,63 GiB totali; 1,81 GiB liberi al momento della lettura |
| Unità C: | 475,30 GiB totali; 116,26 GiB liberi |
| Hypervisor | `HypervisorPresent=True` |
| Flag CPU via CIM | `VirtualizationFirmwareEnabled=False`, `SecondLevelAddressTranslationExtensions=False`; letture riportate come osservate, senza dedurne che la virtualizzazione sia disabilitata, dato l'hypervisor presente |
| WSL | 2.5.9.0, kernel 6.6.87.2-1; versione predefinita 2 |
| Distribuzioni WSL | `Ubuntu` predefinita e `docker-desktop`, entrambe versione 2 e stato `Stopped` |

La RAM libera è una fotografia del momento: prima di una prova con più servizi sarà utile liberare memoria e misurare nuovamente. Non è stato misurato il consumo dei container né verificata l'allocazione di risorse di Docker Desktop.

## Strumenti realmente rilevati

| Strumento | Evidenza | Limite |
| --- | --- | --- |
| Java | `java -version`: OpenJDK Temurin **25.0.5.1+2-LTS**, VM 64 bit; release 2026-11-17 | Runtime effettivo dal PATH; nessuna compilazione eseguita |
| Compilatore | `javac -version`: **25.0.5.1** | Stessa installazione Temurin di Java |
| Altro JDK | Registro applicazioni: Oracle JDK **21.0.1** | Installazione registrata, non runtime selezionato nel terminale |
| Git | `git --version`: **2.44.0.windows.1** | Fetch riuscito; accesso in scrittura al remoto non provato |
| Maven | `mvn -version`: **3.10.2**, revisione `61b8bc355f4c4325463c22aa9afe4e7811a290f8`; usa Java **25.0.5.1** Eclipse Adoptium | Versione locale; nessuna build o risoluzione dipendenze eseguita |
| Docker CLI | `docker --version`: **28.3.2**, build `578ccf6` | Client e server 28.3.2 raggiungibili alla verifica delle 16:49 |
| Compose | `docker compose version`: **v2.38.2-desktop.1** | Non avviato alcuno stack |
| Comando Compose separato | `docker-compose --version`: **v2.38.2-desktop.1** | Eseguibile presente; non certifica avvio container |
| Docker Desktop | Registro ed eseguibile: **4.43.2**, prodotto **4.43.2.199162** | Processo `Docker Desktop` non rilevato durante il controllo |
| IntelliJ IDEA | Registro: **2024.2.1**, build **242.21829.142**; eseguibile presente, prodotto **242.21829.142.0-IU** | `idea`/`idea64` assenti dal PATH; SDK del progetto, plugin e importazione Maven nell'IDE non verificati |
| VS Code | Registro ed eseguibile: **1.148.0**; comando `code` presente, processo `Code` rilevato | Estensioni Java/Spring non verificate |
| Altri IDE | Registro: PyCharm **2026.2.3**, build **262.10968.92**; directory DataGrip **2024.3.2** e WebStorm **2024.2.1** rilevate | Non aperti o collaudati; directory da sole non provano il funzionamento |
| Eclipse / Spring Tools | Nessun comando `eclipse` o voce applicazione corrispondente rilevata | Ricerca limitata al PATH e al registro applicazioni |
| Postman (rilievo del 27 novembre) | Non trovato nel PATH, nel registro applicazioni, nel menu Start o nei percorsi standard controllati; nessun processo `Postman` rilevato | Da considerare mancante per la preparazione operativa; un'eventuale copia portatile o accesso web non è stato escluso |

### Primo rilievo Docker — 16:38–16:39

`docker version --format 'Client={{.Client.Version}} Server={{if .Server}}{{.Server.Version}}{{else}}non disponibile{{end}}'` ha mostrato `Client=28.3.2 Server=non disponibile` e un errore di connessione alla pipe `dockerDesktopLinuxEngine`: `The system cannot find the file specified.`

Nel primo rilievo la CLI era presente, ma la prova del server falliva. Docker Desktop non risultava in esecuzione e WSL mostrava `docker-desktop` ferma: quadro compatibile con il motore non avviato, senza una diagnosi ulteriore. Nessun avvio forzato, cambio di contesto, download immagine o creazione di container.

### Nuova verifica Docker e Compose — 16:49 Europe/Rome

Dopo l'avvio manuale di Docker Desktop da parte di Davide, ripetuti il 27 novembre 2026 sullo stesso computer:

| Comando | Output sintetico | Codice di uscita |
| --- | --- | --- |
| `docker version --format 'Client={{.Client.Version}} Server={{if .Server}}{{.Server.Version}}{{else}}non disponibile{{end}}'` | `Client=28.3.2 Server=28.3.2` | 0 |
| `docker compose version` | `Docker Compose version v2.38.2-desktop.1` | 0 |
| `docker info --format 'OSType={{.OSType}} Architecture={{.Architecture}} CPUs={{.NCPU}} Memory={{.MemTotal}}'` | `OSType=linux Architecture=x86_64 CPUs=16 Memory=8130842624` | 0 |

Il motore Linux è ora raggiungibile; riporta 16 CPU e 8.130.842.624 byte di memoria (circa 7,57 GiB). L'errore iniziale di connessione è risolto nella nuova verifica. Compose risponde al comando di versione; non è stato avviato alcuno stack e non è stata provata l'esecuzione di container. Le letture WSL e RAM della tabella iniziale restano evidenze del primo rilievo e non sono state ripetute.

## Spring Boot e Wrapper: fonte locale e divergenza

La documentazione di ingresso ([TSK-01](../tasks/TSK-01-ambiente.md), [sviluppo](../development.md), [STATE](../../context/STATE.md)) afferma che il POM e il Wrapper non esistono ancora. Il checkout della revisione di partenza contiene invece file già tracciati:

- `backend/pom.xml`: parent `org.springframework.boot:spring-boot-starter-parent` **4.2.0**, proprietà `java.version` **25**. Questo è il valore del framework dichiarato dal POM, non una versione di plugin IDE.
- `backend/.mvn/wrapper/maven-wrapper.properties`: `wrapperVersion=3.3.4`, distribuzione Maven **3.10.2**, `distributionType=only-script`; presenti `backend/mvnw` e `backend/mvnw.cmd`.
- Commit di provenienza per POM e proprietà Wrapper: `71d40a3bd95051de3fe3fa38cd7daf4eb78507b5` (`Initialize Spring Boot backend with Java 25`), identificato con `git log -1 --format='%H %s' -- <file>`.
- `git show HEAD:backend/pom.xml` conferma **4.2.0** nel contenuto versionato. Il plugin Maven Spring Boot è dichiarato senza una versione esplicita nel blocco plugin; non è stato generato un effective POM.

Per la provenienza documentale, [SOURCES](../../context/SOURCES.md) attribuisce l'indicazione **4.2** al verbale SRC-12 e riporta **4.1.1** per il POM didattico SRC-09 alla revisione `56f2af97cc03f231205e21f19da35d83cc1ceb5f` (ultimo commit del POM riportato: `214a215e484d4b68a5b12eb63cbc47e4088a802d`). Sono riferimenti letti nella repository, non nuove verifiche delle fonti esterne.

La presenza di **4.2.0** nel POM locale non risolve da sola il confronto con SRC-09 né dimostra compatibilità. La chiusura comune di TSK-01 dovrà riconciliare documentazione e codice effettivo, confermare la fonte scelta e le versioni comuni. POM, Wrapper, ADR, STATE e documentazione comune non sono stati modificati in questa sottoattività.

## Comandi e copertura del rilievo

Eseguiti in PowerShell dalla radice del clone; i risultati sono sintetizzati sopra. Le letture non salvano identità Git, credenziali, nomi del computer o configurazioni personali nell'inventario.

```powershell
# Base e conservazione
 git status --porcelain=v1
 git branch -vv
 git rev-parse HEAD
 git fetch origin
 git rev-list --left-right --count main...origin/main
 git switch -c chore/davide-environment main
 git status --short --untracked-files=all --ignored backend

# Sistema: selezionate solo le proprietà utili riportate nella tabella
 Get-CimInstance Win32_OperatingSystem
 Get-CimInstance Win32_ComputerSystem
 Get-CimInstance Win32_Processor
 Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'"
 $PSVersionTable

# Disponibilità e versioni
 Get-Command java,javac,git,docker,docker-compose,mvn,idea,idea64,code,eclipse,postman,wsl -ErrorAction SilentlyContinue
 java -version
 javac -version
 git --version
 mvn -version
 docker --version
 docker compose version
 docker-compose --version
 docker version --format 'Client={{.Client.Version}} Server={{if .Server}}{{.Server.Version}}{{else}}non disponibile{{end}}'
 wsl --status
 wsl --version
 wsl --list --verbose

# Provenienza locale
 git ls-files backend
 git ls-files '*AGENTS.md'
 git ls-files '*compose*' '*pom.xml' '*mvnw*'
 Get-Content backend/pom.xml
 Get-Content backend/.mvn/wrapper/maven-wrapper.properties
 git show HEAD:backend/pom.xml
 git log -1 --format='%H %s' -- backend/pom.xml
 git log -1 --format='%H %s' -- backend/.mvn/wrapper/maven-wrapper.properties
```

Per le applicazioni sono state interrogate le chiavi `Uninstall` di HKLM (anche WOW6432Node) e HKCU tramite `Get-ItemProperty`, filtrando `DisplayName` per IDE, Java, Docker, Maven e Postman e selezionando nome e versione. Eseguiti anche `Get-StartApps` filtrato per Postman/IntelliJ/Eclipse/Spring/VS Code e `Get-Process` per `idea64`, `Code`, `Postman`, `eclipse`, `Docker Desktop`. Verificate con `Test-Path` le collocazioni Postman `LocalAppData/Postman`, `LocalAppData/Programs/Postman`, `ProgramFiles/Postman`; lette le versioni degli eseguibili IntelliJ, VS Code e Docker Desktop con `Get-Item` e `VersionInfo.ProductVersion`.

Non eseguiti: Maven Wrapper, build, test applicativi, avvio backend, API/Postman, avvio di container, configurazione IDE o verifica di sicurezza. I report e gli artefatti già presenti non sono stati usati come prova di esecuzioni di questa attività. Nessun Compose tracciato rilevato.

## Problemi e prossimi interventi

| Punto | Intervento utile successivo | Chi / quando |
| --- | --- | --- |
| Errore iniziale Docker risolto | Motore raggiungibile alle 16:49 dopo avvio manuale; prove di container e stack restano ai task pertinenti | Nessun ulteriore intervento richiesto per questo inventario |
| Memoria libera ridotta | Liberare memoria prima della prova e ricontrollare risorse e allocazione Docker | Davide, insieme alla prova Docker |
| Postman: assenza iniziale superata | Desktop 12.38.6 rilevato il 28 novembre; prove API non eseguite | Nessun intervento richiesto per questo inventario |
| IDE Java disponibile, configurazione non verificata | Aprire il progetto in IntelliJ e verificare SDK 25 e riconoscimento Maven nel task pertinente | Davide, prima del lavoro applicativo |
| Documenti e backend versionato divergono | Confrontare il POM locale con la fonte didattica, consolidare la scelta Boot e verificare Wrapper/plugin; aggiornare i documenti autorevoli nella sintesi comune | Federico e Davide, chiusura TSK-01 |
| Revisione e integrazione pendenti | Federico revisiona inventario ed evidenze; portare le modifiche su `main` tramite PR | Revisione reciproca, prima di dichiarare conclusa la sottoattività |

Le assenze e gli errori sono risultati del rilievo e non ne impediscono la consegna. L'ambiente operativo completo resta da verificare; TSK-01 comune e TSK-02 non vengono dichiarati conclusi o pronti da questo inventario.

## Aggiornamento Postman — 28 novembre 2026, Europe/Rome

Postman Desktop presente e in esecuzione sul computer locale di Davide. `Get-Process Postman` ha individuato l'eseguibile nella directory locale Postman, sottodirectory `app-12.38.6`. La lettura con `Get-Item` e `VersionInfo` dello stesso eseguibile restituisce **ProductVersion 12.38.6** e **FileVersion 12.38.6**. Non è stata dedotta la versione dal solo nome della directory. Nessuna installazione o modifica del programma eseguita durante il controllo.

Comandi determinanti: `Get-Process Postman | Select-Object -First 1 Path` e lettura delle proprietà `ProductVersion,FileVersion` di `(Get-Item <eseguibile individuato>).VersionInfo`. Il percorso personale completo è omesso. Il precedente rilievo negativo del 27 novembre è conservato come storico e non descrive la disponibilità attuale. Nessuna richiesta API, collection o autenticazione verificata.
