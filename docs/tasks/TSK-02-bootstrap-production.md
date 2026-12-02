---
stato_documento: concluso
aggiornato: 2026-12-02
---
# TSK-02 - Primo servizio di Produzione avviabile e protetto

TSK-02 conclusa il 2 dicembre 2026: prove richieste completate su entrambi i PC, revisione di Davide e PR #4 integrata su main. La [chiusura](#chiusura-del-2-dicembre-2026) riporta i riferimenti finali; i resoconti precedenti conservano la cronologia delle verifiche e delle pendenze poi risolte.

## Perché affrontiamo questo lavoro
Abbiamo verificato i due computer e concordato le versioni. Ora realizziamo il primo risultato applicativo: un servizio di Produzione che entrambi possano costruire, avviare e interrogare, osservando anche accessi consentiti e negati.
È la fase 3 della [sequenza](../project-sequence.md). Il compito non introduce ancora commesse, database applicativo, Magazzino o messaggi di dominio.

Federico esegue e coordina il task; Davide revisiona e ripete le prove sul proprio PC. Assegnazione e accordo sul perimetro registrati il 1 dicembre 2026. Scadenza non fissata.
Stato autorevole nel [registro](BOARD.md). Questa scheda autorizza lo sviluppo circoscritto; l'avanzamento si registra alla presa in carico.

## Riferimenti
[TSK-01](TSK-01-ambiente.md), [ADR-0002](../adr/0002-struttura-backend-proposta.md), [ADR-0003](../adr/0003-versioni-bootstrap-proposta.md), [architettura](../architecture.md), [sviluppo](../development.md), [verifiche Postman](../testing/postman.md).
Inventari: [Federico](../environments/federico.md) e [Davide](../environments/davide.md). Non sostituiscono le prove applicative di questo task.

## Base, branch e conservazione
Partire da main aggiornato e annotare lo SHA di partenza. Destinazione PR: main.
Branch di lavoro: chore/production-bootstrap. Verificare che non esista già lavoro su quel branch prima di crearlo o riutilizzarlo.
Conservare modifiche locali, branch, worktree e cartella sorella; usare un checkout separato quando serve.
Commit circoscritti e descrittivi; consegnare una PR senza integrare autonomamente su main.

## Riusare il backend iniziale
Il backend attuale contiene lo scheletro Spring, POM, wrapper e test iniziale. Riutilizzarlo e ricollocarlo in backend/services/production/, adeguando identità del servizio, package e test.
Non lasciare una seconda applicazione obsoleta nella posizione precedente. Conservare file utili e provenienza della modifica.
Organizzare api, application, domain e infrastructure in package quando ospitano contenuti reali; non inventare logica o classi vuote per riempire la struttura.

Applicare ADR-0003: Java 25 con le patch approvate, Spring Boot 4.2.0, Maven 3.10.2 tramite Wrapper 3.3.4 only-script. Plugin gestiti dal parent, senza override iniziali.
Controllare la provenienza degli script e l'integrità della distribuzione scaricata con riferimenti ufficiali; versionare l'eseguibilità di mvnw per Linux e conservare lo script Windows.
Provare il wrapper e generare l'effective POM, cioè la configurazione Maven effettiva dopo l'applicazione del parent. Registrare le versioni risolte dei plugin.
Nessun aggiornamento arbitrario di JDK, framework o Maven: un problema reale va documentato con evidenza e proposta mirata.

## La prima prova di sicurezza
Il servizio espone due richieste tecniche GET:

| Percorso | Accesso | Risposta prevista |
| --- | --- | --- |
| /health | Pubblico | 200 con JSON minimale contenente status UP; indica soltanto il processo attivo, senza dettagli interni |
| /api/production/diagnostics | Richiede JWT valido e ruolo production | 200 con JSON minimale che identifica il servizio production; non è una funzione di business |

Proteggere le altre richieste per impostazione predefinita. Il servizio usa Spring Security come resource server JWT: verifica firma, scadenza, emittente e destinatario atteso, poi applica il ruolo. Mappare esplicitamente il ruolo dal token; non presumere che i ruoli Keycloak siano già interpretati come autorità Spring.
Le credenziali della prova restano dimostrative e locali. Non pubblicare endpoint che creano token o consentono di aggirare la verifica.

### Keycloak locale e ottenimento del token
Introdurre solo le dipendenze necessarie alla prova: Keycloak locale tramite Compose e configurazione dimostrativa riproducibile, in infra/.
Scegliere una versione ufficiale dell'immagine, verificarla e fissarla con tag preciso; non usare latest. Documentare avvio, attesa di disponibilità e arresto.
Proporre realm protoforge-local, audience protoforge-production e un client pubblico per la prova manuale con Authorization Code e PKCE. Registrare la configurazione effettivamente realizzata e gli URL; usare il normale accesso tramite browser/Postman, senza introdurre password grant come scorciatoia.
Prevedere un utente dimostrativo con ruolo production e uno senza quel ruolo. Un token valido deve provenire da Keycloak; i test automatici possono usare chiavi e token generati per il test senza disabilitare i controlli in esecuzione reale.
Usare indirizzi locali e porte configurabili; verificare i conflitti prima dell'avvio e conservare servizi già in uso. Credenziali e configurazioni amministrative sono per sviluppo locale; descrivere chiaramente i limiti.
Il login Google/GitHub, il frontend e la configurazione production dell'intero sistema restano ai task successivi.

### Risultati da verificare
| Caso sulla richiesta protetta | Esito atteso |
| --- | --- |
| Token assente | 401 |
| Token malformato, firma non valida o scaduto | 401 |
| Emittente o audience errati | 401 |
| Token valido, ruolo production assente | 403 |
| Token valido e ruolo production presente | 200 |

Il controllo pubblico /health deve funzionare senza token. Per ogni prova indicare se automatica o manuale.
Provare almeno l'intero percorso reale Keycloak-servizio per token assente, token valido con ruolo e token valido senza ruolo. I test su firma, scadenza, issuer e audience devono isolare la causa verificata, senza sostituire la sicurezza con un bypass o dichiarare prove non svolte.

## Verifiche e consegna su entrambe le macchine
Consegnare comandi realmente eseguiti per wrapper, verifica/test Maven, creazione dell'artefatto, avvio e arresto del servizio. Provare anche l'artefatto costruito, non solo l'avvio dall'IDE.
I test devono verificare comportamenti utili: risposte tecniche e confine degli accessi. Un solo contextLoads non dimostra questi risultati.

Mantenere una collection Postman minima in tools/postman/, con ambiente dimostrativo e istruzioni per ottenere localmente il token. Nessun token, cookie o segreto reale negli export.
Le richieste HTTP possono essere riprodotte anche da terminale. Prima della prova grafica sul PC di Federico verificare la disponibilità attuale di Postman e spiegare l'eventuale installazione necessaria; il rilievo storico lo indicava assente.
Nell'IDE verificare Java 25 e la JVM di Maven scelta, senza modificare configurazioni personali non necessarie.

Registrare separatamente i risultati di Federico e Davide, con data, sistema, revisione provata, comandi, esiti e limiti. Un test svolto su un solo PC non certifica l'altro.
Davide deve poter ripetere build, avvio e matrice degli accessi usando i file della PR; la revisione del codice può iniziare prima, ma il task non è Concluso finché mancano le prove richieste.

## Criteri di accettazione
- Un solo servizio di Produzione nella posizione concordata, costruibile e avviabile su entrambi i PC con il wrapper approvato.
- Provenienza/integrità del wrapper e versioni effettive dei plugin documentate; permesso Linux e percorso Windows verificati.
- Due endpoint tecnici e controlli JWT/ruolo conformi alla matrice; percorso reale con Keycloak locale provato.
- Configurazione dimostrativa riproducibile, collection Postman e istruzioni complete di arresto; nessun segreto reale versionato.
- Test pertinenti ed evidenze distinte sulle due macchine. Se una prova non è eseguita, resta pendente.
- Documenti interessati allineati, PR revisionata da Davide e integrazione su main prima dello stato Conclusa.

## Piano e operazioni manuali
Ragionamento consigliato: alto. All'avvio spiegare piano, dipendenze e passaggi manuali; poi procedere per incrementi verificabili.
Ordine suggerito: riuso e wrapper, prima build, configurazione Keycloak, endpoint e controlli, prove automatiche/manuali, documentazione e ripetizione sul secondo PC.
Download delle distribuzioni e delle immagini sono necessari a queste verifiche; motivare nuove dipendenze. Prima di eventuali installazioni globali spiegare che cosa manca e l'intervento necessario.
Le operazioni di accesso nel browser, scelta del JDK nell'IDE e ripetizione su Windows richiedono la persona sul proprio PC. Non certificare quelle attività da un ambiente remoto diverso.

## Evidenze
Presa in carico di Federico il 1 dicembre 2026. Base main aggiornata: `ec27d1b6a4169df7a4e77dac67e84e68f7092aac`. Branch `chore/production-bootstrap`, checkout separato `/tmp/protoforge-tsk02`; checkout originario pulito, worktree preesistente conservato.

Piano esecutivo: ricollocare lo scheletro e verificarne wrapper/provenienza; eseguire prima build ed effective POM; introdurre Keycloak locale e configurazione JWT con ruolo esplicito; verificare matrice degli accessi e artefatto; consegnare collection, istruzioni e prove distinte. Login grafico/Postman, scelta JDK nell'IDE e ripetizione Windows restano operazioni della persona sul proprio PC. Nessuna installazione globale del backend. Durante le prove è stata autorizzata anche l’installazione locale di Postman; Newman è stato usato solo in una directory temporanea esterna al progetto.


### Incrementi consegnati

- `0625e74`: riuso e ricollocazione del backend iniziale, identità/package production, bit eseguibile Unix e checksum distribuzione Maven. Nessuna seconda applicazione lasciata in backend/.
- `2b0aa81`: endpoint tecnici, resource server JWT con ruolo realm esplicito, Keycloak locale, test HTTP e collection. La sola dipendenza applicativa aggiunta è lo starter OAuth2 resource server gestito dal parent: porta Spring Security, verifica JWT e supporto JOSE necessari alla prova. Nessun parent aggregatore, database di Produzione o contenuto fittizio negli strati ancora inutilizzati.
- Documentazione di consegna sullo stesso branch. [PR #4](https://github.com/Frero0/ProtoForge/pull/4) verso main, pronta per la revisione di Davide dopo le prove locali; nessun merge autorizzato in questo incarico.

### Prove sul PC di Federico — 1 dicembre 2026

Sistema effettivo: Ubuntu/Linux x86_64, Temurin 25.0.4.1+1. Revisione applicativa verificata: contenuti di `2b0aa81` (build e prove eseguite prima del commit, senza modifiche successive ai sorgenti Java). Provenienza e checksum sono in [SOURCES](../../context/SOURCES.md#verifica-esecutiva-del-bootstrap-tsk-02); istruzioni riproducibili in [sviluppo](../development.md) e [Postman](../../tools/postman/README.md).

| Prova realmente svolta | Esito e limite |
| --- | --- |
| `./mvnw -version` nel servizio | Maven 3.10.2, Temurin 25.0.4.1, uscita 0 |
| `MAVEN_USER_HOME=/tmp/tsk02-maven-fresh ./mvnw -version` | Download da cache nuova e controllo SHA-256 riusciti; uscita 0 |
| `./mvnw -B verify help:effective-pom -Doutput=target/effective-pom.xml` | Prima build/effective POM riusciti; ripetuti dopo l'introduzione del resource server |
| `./mvnw -B verify` sulla versione con test degli accessi | BUILD SUCCESS; 15 test, zero errori/fallimenti/saltati; JAR eseguibile prodotto |
| `docker compose -f infra/compose.yaml config --quiet` | Configurazione valida, uscita 0 |
| `docker compose -f infra/compose.yaml up -d --wait --wait-timeout 180` | Immagine 26.8.2 scaricata, realm importato e container healthy; porte libere controllate, nessun container preesistente modificato |
| `java -jar target/production-0.0.1-SNAPSHOT.jar` | Artefatto avviato su 127.0.0.1:8080, Boot 4.2.0; avvio successivo mantenuto in sessione tmux dedicata per le prove interattive |
| `python3 tools/testing/production-smoke.py` dalla radice | Token reali ottenuti con Authorization Code + PKCE: health 200; assente/malformato 401; production-demo 200; viewer-demo 403; percorso non previsto con token valido 403 |
| Collection con Newman 6.2.1, richieste 01–05 | 5 richieste, 7 asserzioni, zero fallimenti. Harness temporaneo: token ottenuti dallo stesso client PKCE e sostituiti alle auth OAuth2 solo in memoria; non è una prova del dialogo grafico Get New Access Token. Richiesta 06 non eseguita dal runner |
| Postman desktop Linux | 12.39.2 installato nell'account utente e avviato. Federico ha confermato manualmente GET /health: 200 con status UP e richiesta 04 con login production-demo: 200 dopo Use Token/Send |
| Arresto Java tramite SIGTERM del processo della prova | Uscita 143 e graceful shutdown completato, senza interrompere processi altrui |

I 15 test avviano HTTP reale e un server JWKS locale, senza mock del decoder. Provano health/diagnostica, token assente/malformato, ruolo ammesso/assente/malformato, impossibilità di usare scope come ruolo, firma errata con stesso kid, scadenza, nbf futuro, issuer errato, audience errata/assente, richiesta non prevista e metodo non consentito. Ogni token negativo mantiene valide le altre caratteristiche pertinenti.

Versioni osservate nell'effective POM, senza override:

| Plugin | Versione |
| --- | --- |
| spring-boot-maven-plugin | 4.2.0 |
| maven-clean-plugin | 3.5.0 |
| maven-resources-plugin | 3.5.0 |
| maven-compiler-plugin | 3.16.0 |
| maven-surefire-plugin | 3.6.1 |
| maven-jar-plugin | 3.5.1 |
| maven-install-plugin | 3.2.0 |
| maven-deploy-plugin | 3.2.0 |
| maven-site-plugin | 3.22.0 |

Il goal `help:effective-pom` ha risolto maven-help-plugin 3.5.2; non è un pin aggiunto al progetto. Presenza nell'effective POM non significa esecuzione dei goal deploy/install/site/clean, non richiesti in questa prova.

Durante lo sviluppo sono stati corretti l'import dell'annotazione LocalServerPort nei test e la gestione dei cookie/redirect nel client PKCE di prova. Il primo JAR è stato fermato e rilanciato dopo la ricostruzione: le prove finali riguardano il nuovo artefatto, non il processo che aveva aperto il vecchio JAR. Nessun pin di ADR-0003 è stato sostituito.

### Ripresa sul PC di Federico — 2 dicembre 2026

Ripresa da `fd502a1`, branch locale allineato al remoto dopo fetch. Conservata la modifica locale della guida Postman iniziata prima della pausa; nessuna modifica applicativa intervenuta. PR #4 ancora aperta verso main; checkout originale e file locali Postman conservati.

Verificata la procedura di arresto e ricreazione: Ctrl+C al solo Java della sessione dedicata, con graceful shutdown completato; `docker compose -f infra/compose.yaml down` terminato con uscita 0 e porte 8080/8180 libere. Quindi `docker compose -f infra/compose.yaml up -d --wait --wait-timeout 180`: nuovo container healthy e realm ricreato dalla fixture. Riavviato il JAR esistente con lo stesso comando già provato, senza ricostruzioni o cambio dei pin.

Dopo il riavvio, `python3 tools/testing/production-smoke.py` ha nuovamente completato il flusso reale PKCE: health 200; assente/malformato 401; production-demo 200; viewer-demo 403; percorso non previsto con token valido 403. Non sono stati salvati token nei file versionati. La nuova importazione invalida i token precedenti.

La prima prova grafica della richiesta 05 del 1 dicembre aveva restituito 200 e non viene registrata come esito conforme. Il 2 dicembre Federico ha ripetuto login viewer-demo e selezione del nuovo token in Postman, confermando 403 Forbidden. La distinzione grafica fra ruolo ammesso (richiesta 04, 200) e ruolo assente (richiesta 05, 403) è quindi verificata.

Federico ha inoltre eseguito graficamente le richieste 02 (token assente) e 03 (token malformato), confermando 401 Unauthorized per entrambe. È stato indicato VS Code come ambiente di lavoro: CLI delle estensioni rileva redhat.java 1.58.0 e supporto Maven 0.46.0 già installati. Nella vista Project Settings → Classpath → JDK Runtime, il progetto production mostra JavaSE-25 con JDK 25.0.4.1+1. Federico ha inoltre eseguito `./mvnw -version` nel terminale integrato di VS Code, confermando Maven 3.10.2 e Java 25.0.4.1. La cartella inizialmente aperta in Restricted Mode è stata resa attendibile per abilitare l’importazione Java; nessuna impostazione personale è versionata.

La richiesta 06 della collection è stata eseguita automaticamente con Newman 6.2.1: ottenuto un nuovo token Keycloak production-demo, verificato prima il 200 sul servizio, mantenuto lo stesso token solo in memoria fino a exp + 61 secondi, poi passato come expiredToken al runner. Risultato: 1 richiesta, 1 asserzione, zero fallimenti; 401 Unauthorized dopo la scadenza. Nessun riavvio di Keycloak fra le due richieste: la causa isolata è il tempo di validità, non firma/emittente/audience diversi. L’harness di prova temporaneo ha usato il client PKCE dello script versionato e la richiesta 06 dell’export senza salvare il token. La procedura grafica equivalente è descritta nella guida Postman; questa specifica esecuzione della 06 è automatica, non una prova grafica manuale.

A fine prove Produzione è stato arrestato con Ctrl+C e graceful shutdown completato; eseguito nuovamente Compose down con uscita 0 e porte 8080/8180 libere. I servizi dimostrativi sono spenti; fixture, file locali e applicazioni di sviluppo sono conservati.

### Consegna a Davide prima della revisione Windows

Situazione storica alla consegna iniziale, superata dalle evidenze Windows e dalla chiusura riportate sotto.

Sul PC di Federico le verifiche richieste sono completate: build/test/Wrapper del 1 dicembre; VS Code e terminale integrato, richieste Postman 01–05 manuali, richiesta 06 automatica con token realmente scaduto, arresto e ripartenza dello stack del 2 dicembre. La richiesta 06 non è stata rieseguita manualmente nella GUI. Restano le prove Windows e la revisione di Davide, quindi il task resta In revisione e TSK-03 non viene sbloccata.

Sul PC di Davide **nessuna prova applicativa TSK-02 è stata eseguita da questa attività**. Dal branch della PR deve:

1. Leggere AGENTS/INDEX/STATE e questa scheda; annotare SHA e versioni Java effettive.
2. Verificare JDK/JVM Maven nell'IDE e ripetere `mvnw.cmd -version`, build/test ed effective POM con i comandi PowerShell di sviluppo. Confrontare plugin e checksum; non cambiare pin per aggirare un errore.
3. Avviare Docker Desktop, controllare le porte, eseguire Compose e il JAR costruito localmente.
4. Importare gli export Postman e ripetere health e accessi, compreso login con entrambi gli utenti. Distinguere le prove automatiche JWT dalle richieste grafiche realmente eseguite; token scaduto da provare con causa isolata.
5. Arrestare Java e Compose e registrare esiti, limiti ed eventuali differenze Windows nella scheda.
6. Revisionare la PR. Il task potrà diventare Concluso solo dopo prove richieste, revisione e integrazione su main.

Le eventuali cartelle `.postman/` e `postman/` create localmente nel checkout originale durante l'uso grafico sono conservate, non incluse nei commit di questo task. I file versionati per le verifiche sono soltanto quelli in `tools/postman/`.

### Revisione e prove Windows di Davide — 2 dicembre 2026

Revisione PR #4 esaminata e provata: `160e302fe44f7beae52cc0ac7fdc6889d68988e2`, confermata sia dalla PR GitHub sia dal riferimento remoto al momento della presa in carico. Checkout originale sul branch `docs/tsk-01-sintesi`, inizialmente pulito, conservato insieme ai branch e ai file ignorati. Creato un worktree separato `protoforge-pr4-review`, branch locale `review/davide-tsk02`, direttamente dalla revisione consegnata: nessuna nuova implementazione da main.

Sistema: Windows 11 Home 10.0.26300, 64 bit; PowerShell; Temurin Java 25.0.5.1+2-LTS. Docker client/server 28.3.2, Compose v2.38.2-desktop.1. Il motore era inizialmente spento e successivamente raggiungibile dopo avvio di Desktop. Nessuna versione o controllo di sicurezza modificato.

Revisione statica: letti AGENTS, INDEX, STATE, registro/procedura/scheda, ADR-0001/0002/0003, architettura, guida sviluppo, convenzioni Postman, sorgenti e test pertinenti. Un solo servizio in backend/services/production; endpoint tecnici minimi; denyAll predefinito; JWT con issuer/audience configurati e ruoli realm convertiti esplicitamente; client pubblico PKCE S256 senza password grant, fixture soltanto locale e porte loopback. Test HTTP con decoder reale e chiavi locali isolano i casi negativi della scheda. Nessun bypass o funzione di dominio aggiunta durante la revisione.

| Comando / verifica automatica su Windows | Esito |
| --- | --- |
| `java -version` e `.\mvnw.cmd -version` | Java 25.0.5.1; Maven 3.10.2, uscita 0 |
| `$env:MAVEN_USER_HOME` impostato solo nel processo a una cache temporanea nuova, poi `.\mvnw.cmd -version` | Download e controllo SHA-256 Wrapper riusciti; Maven 3.10.2/Java 25.0.5.1, uscita 0 |
| Download HTTPS ZIP Maven e checksum ufficiale `.sha512`; `Get-FileHash` SHA512/SHA256 | SHA512 ufficiale corrispondente; SHA256 `7d69999d218e025cf1c14691ba748a09706e47999bd505009403cef9d757c2df`, identico alle proprietà Wrapper; non eseguita verifica PGP |
| ZIP ufficiale Wrapper 3.3.4 only-script e SHA256 dei due script | Entrambi coincidenti con gli script del checkout; hash uguali a quelli registrati in SOURCES; mvnw versionato 100755 |
| Comando PowerShell copiato da development, riga 31 della revisione esaminata | Fallisce con `Unknown lifecycle phase ".xml"`: argomento `-Doutput=target/effective-pom.xml` non quotato; verify/test e JAR erano già riusciti, output scritto erroneamente in target/effective-pom |
| `.\mvnw.cmd -B verify help:effective-pom '-Doutput=target/effective-pom.xml'` | BUILD SUCCESS, uscita 0; 15 test, zero fallimenti/errori/saltati; JAR ed effective-pom.xml prodotti |
| Effective POM | Boot plugin 4.2.0; clean 3.5.0, resources 3.5.0, compiler 3.16.0, surefire 3.6.1, jar 3.5.1, install/deploy 3.2.0, site 3.22.0; help eseguito 3.5.2. Nessun override aggiunto |
| Porte 8080/8180 e container del progetto Compose controllati prima dell'avvio | Nessun servizio preesistente rilevato sulle porte e nessuno stack omonimo da conservare |
| `docker compose -f infra/compose.yaml config --quiet` e `up -d --wait --wait-timeout 180` | Uscita 0; Keycloak healthy, realm importato; immagine 26.8.2, digest indice `sha256:7e66a96e4739239070aeaf72e4c5decf0f7f682cfc725b9f7ea2b336eaba38b3` |
| `java -jar target/production-0.0.1-SNAPSHOT.jar` | JAR Windows avviato su 127.0.0.1:8080, Boot 4.2.0; SHA256 artefatto `3f7ec289c1b77fbf193b57d13a4ba767aea0da7a50024b5e3a54d05418f82992` |
| `python tools/testing/production-smoke.py` | Uscita 0: health 200; assente/malformato 401; token production-demo 200; viewer-demo 403; percorso non previsto con token valido 403. Token reali PKCE mantenuti solo in memoria |

Problema da correggere per Federico: quotare l'argomento `'-Doutput=target/effective-pom.xml'` nel blocco PowerShell di docs/development.md:31. La correzione di sintassi è stata provata senza modificare il file della PR o i pin. Warning di Mockito/Byte Buddy sul caricamento dinamico dell'agent Java osservati durante i test; non hanno causato fallimenti e non sono stati nascosti con opzioni JVM.

Prova automatica del token realmente scaduto: lo stesso access token Keycloak production-demo ha prima ottenuto 200; conservato soltanto in memoria fino a exp + 61 secondi (attesa osservata circa 360 secondi), ha poi ottenuto 401. Nessun riavvio di Keycloak fra le due richieste, nessuna alterazione del token o dei controlli; uscita 0. Esecuzione mediante harness Python temporaneo via stdin che richiama get_token/check dello script versionato: non è una prova grafica Postman della richiesta 06 e non è un'esecuzione Newman.

Prove manuali Postman confermate da Davide il 2 dicembre, con environment ProtoForge locale (demo):

| Richiesta | Esito manuale confermato |
| --- | --- |
| 01 - Health pubblico | 200 OK |
| 02 - Diagnostica senza token | 401 Unauthorized |
| 03 - Token malformato | 401 Unauthorized |
| 04 - Ruolo production | 200 OK, login production-demo |
| 05 - Utente senza ruolo | 403 Forbidden, login viewer-demo |

Inizialmente il callback OAuth non completava il percorso; Davide riferisce un apparente blocco dei popup di Edge. Dopo aver consentito i popup, autenticazione e richieste sono riuscite. Causa riportata come osservazione della persona, non come difetto accertato del codice. Non sono stati acquisiti token o esportate configurazioni personali.

Verifica manuale VS Code confermata da Davide nel checkout separato: progetto production riconosciuto, JavaSE-25, Eclipse Adoptium 25.0.5, stato Java Ready; eseguito mvnw.cmd -version nel terminale integrato. Output del terminale integrato confermato da Davide: Apache Maven 3.10.2; Java version 25.0.5.1, vendor Eclipse Adoptium. Entrambi i controlli manuali VS Code completati. Arresto finale eseguito il 2 dicembre alle 12:18 Europe/Rome: Ctrl+C nella sola sessione Java della prova, graceful shutdown complete; Compose down con uscita 0 e porte 8080/8180 libere. Nessun servizio preesistente interrotto. Resta la correzione documentale PowerShell richiesta a Federico. Revisione REQUEST_CHANGES pubblicata sulla PR #4, ID 6149175439, ancorata a 160e302; nessuna approvazione o integrazione. TSK-02 rimane In revisione e non è dichiarata conclusa.

Valutazione dei criteri al termine delle prove Windows:

- Servizio unico, Wrapper/checksum, build/JAR, plugin effettivi: verificati automaticamente sulla revisione 160e302.
- Endpoint e matrice JWT: 15 test automatici superati, percorso reale con due utenti e token scaduto verificato automaticamente; Postman 01–05 confermate manualmente. Richiesta Postman 06 non eseguita graficamente, distinta dalla prova automatica equivalente di scadenza.
- IDE: progetto production Java Ready, JavaSE-25/Eclipse Adoptium 25.0.5 e terminale integrato Maven 3.10.2/Java 25.0.5.1 confermati manualmente da Davide; criterio soddisfatto.
- Avvio/arresto, fixture locale ed export senza token: verificati; nessuna configurazione personale versionata. Pulizia manuale confermata da Davide il 2 dicembre: eliminati entrambi i token OAuth locali; Available Tokens mostra No Tokens Available. Collection e configurazione OAuth inalterate. La variabile expiredToken non è stata usata dalla prova automatica, che conservava il token solo in memoria; nessun ulteriore controllo delle variabili personali viene dedotto dalla schermata Available Tokens.
- Completezza della guida Windows: non soddisfatta finché non viene corretta la riga 31 di development; riferimento remoto ancora 160e302 alla verifica delle 12:18.
- Approvazione e integrazione: pendenti. Revisione già pubblicata con richiesta di correzione; nessun merge o stato Conclusa. Evidenze Windows consegnate nella scheda sul branch della PR; revisione applicativa provata invariata, 160e302.

### Chiusura del 2 dicembre 2026

La correzione PowerShell è stata pubblicata nel commit `77e7140d296389cc7a07f34b115d85252e31b83f`: l'argomento `'-Doutput=target/effective-pom.xml'` è quotato e coincide con il comando già provato con successo da Davide su Windows. Il commit cambia soltanto la riga della guida; backend, infra e tools restano invariati rispetto alla revisione applicativa `160e302fe44f7beae52cc0ac7fdc6889d68988e2` provata sui due PC.

Davide ha risolto il thread della correzione e pubblicato APPROVE sulla revisione `77e7140d296389cc7a07f34b115d85252e31b83f` nella [PR #4](https://github.com/Frero0/ProtoForge/pull/4). La revisione finale conferma le prove Windows e l'assenza di ulteriori blocchi; per la sola correzione documentale non è stata ripetuta una build identica.

PR #4 integrata con squash su main nel commit `08e315a3cacbc6125dc078cff3e04718b2e6b97e`. Verificata l'identità dell'albero Git fra revisione approvata e commit integrato (`9c108c5080f7b0d6d6bfadfefe4d4ce9ea00ba10`): il contenuto consegnato coincide con quello approvato. Nessuno stato CI aggiuntivo è stato restituito dalla verifica su GitHub; non si attribuiscono alla CI le prove eseguite localmente.

I criteri applicativi sono soddisfatti dalle evidenze distinte Linux/Windows riportate sopra: Wrapper/integrità, build/test e JAR, plugin effettivi, endpoint e controlli JWT, percorso reale Keycloak con entrambi gli utenti, IDE/Postman e arresto. La scadenza reale è stata verificata automaticamente sui due PC; la richiesta 06 non viene dichiarata eseguita graficamente. Stato autorevole: Conclusa nel registro. L'allineamento dei clone locali dopo il merge resta da effettuare e non viene dedotto dall'integrazione remota.

TSK-03 non viene avviata né assegnata da questa chiusura: la dipendenza da TSK-02 è soddisfatta, mentre scheda, incarico e decisioni pertinenti vanno completati prima di renderla Pronta.
