---
stato: piano-operativo
aggiornato: 2026-12-04
---
# Come costruiremo ProtoForge

Questo documento spiega il percorso della webapp, dalla preparazione dei computer alla dimostrazione finale. Per ogni fase descrive il problema affrontato, il lavoro sui servizi, quello sulle schermate e il risultato da verificare insieme.

Il piano segue il [verbale](meetings/2026-11-27-verbale.md), gli [ADR accettati](adr/README.md) e i [requisiti](requirements/README.md). Integra la [ricognizione Moodle del 2 dicembre](course-updates/2026-12-02.md): Kubernetes completo, integrazione continua, livelli di test e osservabilità. Le registrazioni non sono state visionate; il corso può aggiungere altri materiali.

## Come leggere lo schema

![ProtoForge: dieci fasi lette dall'alto in basso, con i task TSK-01–TSK-20 collegati da un'unica freccia nelle corsie Backend, Frontend e Piattaforma](assets/protoforge-phases.svg)

[Apri lo schema a piena dimensione](assets/protoforge-phases.svg).

**Si legge dall'alto in basso.** Ogni riquadro grande è una fase, numerata da 1 a 10 nella colonna di sinistra insieme al suo obiettivo e all'esito da verificare. Dentro la fase ogni task occupa una riga propria: una sola freccia collega i task nell'ordine di lavoro, da TSK-01 a TSK-20, e i numeri crescono sempre scendendo.

**La colonna indica dove si lavora.** Backend comprende i servizi Spring e i loro dati; Frontend la webapp usata nel browser; Piattaforma gli ambienti, l'integrazione continua, l'infrastruttura e il deploy. Quando la freccia piega da una colonna all'altra il lavoro passa, per esempio, dall'API alla schermata che la usa. Non sviluppiamo tutto il backend e poi tutto il frontend: ogni interfaccia segue da vicino l'API che le serve.

Ogni task riporta in basso le tecnologie principali che introduce o usa. Il riquadro giallo della fase 1 è materiale condiviso, non un task. Il riquadro tratteggiato TSK-19 è un plus facoltativo, fuori dal percorso principale. Il badge sotto il nome della fase richiama la storia o il requisito interessato.

Lo schema descrive il percorso completo, non l'avanzamento. Il [registro delle attività](tasks/BOARD.md) e [STATE](../context/STATE.md) conservano stato e assegnazioni; le schede stabiliscono ciò che è autorizzato nel singolo incarico. **I numeri delle fasi non sono i numeri dei task: la fase 4 contiene TSK-04 per coincidenza, la fase 5 contiene TSK-05–08.**

| Fase | Task, nell'ordine | Corsia | Risultato |
| --- | --- | --- | --- |
| 1 · Basi condivise | [TSK-01](tasks/TSK-01-ambiente.md) | Piattaforma | Storie, lessico, decisioni e ambienti noti |
| 2 · Produzione avviata | [TSK-02](tasks/TSK-02-bootstrap-production.md) | Backend | Primo servizio costruibile e protetto |
| 3 · Prima commessa | [TSK-03](tasks/TSK-03-first-persistent-work-order.md) | Backend | Commessa creata e riletta per ID |
| 4 · Magazzino e riserva | TSK-04 | Backend | Riserva REST fra Produzione e Magazzino |
| 5 · Interfaccia e CI | TSK-05 → TSK-06 → TSK-07 → TSK-08 | Frontend, Piattaforma | Base React, commessa e riserva nel browser; build automatica |
| 6 · Lavorazioni e Qualità | TSK-09 → TSK-10 → TSK-11 | Backend, Frontend | US02 completa con eventi RabbitMQ |
| 7 · Fermi e ripristini | TSK-12 → TSK-13 | Backend, Frontend | US03 completa |
| 8 · Webapp completa | TSK-14 → TSK-15 | Frontend, Piattaforma | Login esterni e stack in Compose production mode |
| 9 · Addizionali | TSK-16 → TSK-17 → TSK-18; TSK-19 facoltativo | Backend, Piattaforma | Evidenze dei tre addizionali |
| 10 · Dimostrazione | TSK-20 | Tutte | Prova finale e documentazione coerente |

TSK-01–04 sono gli identificativi già presenti nel registro. **TSK-05–20 sono la scomposizione pianificata del lavoro restante**: vanno formalizzati nel registro e nelle rispettive schede prima della presa in carico, e non sono attività già assegnate o Pronte. I numeri seguono l'ordine dello schema; le dipendenze di ciascuna scheda stabiliscono quando un lavoro può davvero iniziare.

### I venti task in breve

| Task | Risultato | Corsia | Tecnologie principali | Prerequisiti principali |
| --- | --- | --- | --- | --- |
| TSK-01 | Inventari dei due PC e versioni comuni | Piattaforma | Java 25, Maven, Docker | Accesso ai propri computer |
| TSK-02 | Produzione costruibile, avviabile e protetta da JWT | Backend | Spring Boot, Keycloak, JWT | Versioni comuni di TSK-01 |
| TSK-03 | Commessa creata e riletta per ID, con permessi | Backend | PostgreSQL, Flyway, Postman | Bootstrap TSK-02; ADR-0004 e contratto |
| TSK-04 | Magazzino e riserva REST consistente | Backend | REST, transazioni, contratto | Commessa TSK-03; contratto Produzione/Magazzino |
| TSK-05 | Base React con navigazione, client API e login locale | Frontend | React, PKCE | Primo contratto; toolchain e gestione della sessione decise nella scheda |
| TSK-06 | Modulo e dettaglio della commessa nel browser | Frontend | React | TSK-05; contratto e API di TSK-03 |
| TSK-07 | Build e test automatici su pull request e main | Piattaforma | GitHub Actions, Testcontainers | Comandi reali di build; Docker nella pipeline |
| TSK-08 | Richiesta ed esito della riserva nel browser | Frontend | React | TSK-05/06; contratto e API di TSK-04 |
| TSK-09 | Pianificazione e completamento delle lavorazioni | Backend | JPA | Commessa; dati di risorse e macchine da definire |
| TSK-10 | Servizio Qualità ed eventi di completamento ed esito | Backend | RabbitMQ, DLQ, idempotenza | TSK-09; contratti degli eventi e identità dei pezzi |
| TSK-11 | Schermate di lavorazioni, verifiche e rilavorazione | Frontend | React | Base React; contratti di TSK-09/10 |
| TSK-12 | Servizio Manutenzione, fermi e ripristini | Backend | RabbitMQ | Contratti US03; proprietà dei dati delle macchine |
| TSK-13 | Schermate di stato macchine e ripianificazione | Frontend | React | TSK-05; contratti di TSK-12 |
| TSK-14 | Login Google/GitHub tramite Keycloak, rinnovo e uscita | Frontend | OAuth2/OIDC | Accesso locale TSK-05; configurazione dei provider |
| TSK-15 | Ingresso Nginx e stack completo in Compose production | Piattaforma | Nginx, Docker Compose | Quattro servizi, frontend e provider integrabili |
| TSK-16 | Comunicazione ulteriore, con gRPC candidato | Backend | gRPC, Protobuf | Scambio concreto scelto dal team |
| TSK-17 | Deploy Kubernetes/Minikube con rete e persistenza | Piattaforma | Minikube, kubectl | Immagini riproducibili; verticale stabile |
| TSK-18 | Servizio di terze parti non visto a lezione | Backend | API esterna | Scelta di A03 e relativo contratto |
| TSK-19 | Osservabilità su un caso concreto (plus) | Piattaforma | OpenTelemetry | Plus da concordare; non blocca il percorso |
| TSK-20 | Dimostrazione, presentazione e UML coerenti | Tutte | Postman, UML | Percorsi, interfacce, deploy e addizionali verificati |

## Prima di ogni attività: capire che cosa stiamo per fare

Presentiamo con parole concrete il problema, il motivo per cui lo affrontiamo ora, il risultato visibile e le verifiche necessarie. Spieghiamo termini nuovi e operazioni manuali nel momento in cui servono. Quando proponiamo un prompt indichiamo il livello di ragionamento e le precauzioni pertinenti.

Il responsabile concordato sviluppa il proprio piano entro i vincoli condivisi; l'altro revisiona. Per lavorare contemporaneamente servono branch e checkout separati, basati su main aggiornato. Le scelte di contratto o di architettura che coinvolgono entrambi vanno concordate prima di essere applicate.

Le novità del corso diventano prima fonti e proposte. La loro presenza in una slide non autorizza automaticamente un ampliamento del task in corso.

## 1 · Basi condivise

**Nello schema: fase 1. Materiale condiviso e TSK-01 nella corsia Piattaforma.**

**Obiettivo:** allineare storie, lessico, confini dei servizi e strumenti prima di scrivere codice. **Esito:** requisiti, decisioni e ambienti dei due PC noti a entrambi.

### Condividere il progetto

Mettiamo in comune le due storie da realizzare, il lessico del laboratorio e le responsabilità di Produzione, Magazzino, Qualità e Manutenzione. Progettazione e Commerciale forniranno i dati simulati previsti. Il requisito racconta che cosa deve accadere; un ADR spiega perché abbiamo scelto una soluzione.

Per il frontend ripartiamo dai percorsi e dai mockup della PR2: quali persone usano la webapp, quali informazioni devono vedere e quali azioni possono compiere. Prepariamo un elenco delle schermate necessarie alle storie, evitando di inventare funzioni estranee al prototipo.

### Verificare i due computer

Gli inventari TSK-01 descrivono che cosa è disponibile sui due PC e ciò che resta da verificare: Git, Java, IDE, Docker e strumenti per interrogare le API. Le evidenze sono distinte per persona; una prova su Ubuntu non certifica Windows.

Consideriamo anche la futura interfaccia: browser e strumenti di sviluppo, runtime JavaScript e gestore dei pacchetti richiesti dalla toolchain React. La disponibilità di Node non fissa da sola versioni e comandi: li stabilisce la scheda TSK-05.

### Fissare strumenti e contratti

Le versioni backend accettate sono in [ADR-0003](adr/0003-versioni-bootstrap-proposta.md): Temurin Java 25, Spring Boot 4.2.0 e Maven 3.10.2 tramite Wrapper 3.3.4. La differenza rispetto al POM didattico è stata esaminata; gli esempi successivi non cambiano questi valori senza una decisione motivata.

Per il frontend la direzione proposta è **React**. TSK-05 dovrà fissare la toolchain concreta, le versioni di Node/React, l'eventuale TypeScript, lo strumento di build, la navigazione e le convenzioni grafiche: questi dettagli non vengono dichiarati accettati dal solo schema. Definiamo come l'interfaccia parlerà con le API: campi, risposte, errori e permessi. Non occorre progettare in dettaglio tutte le schermate future: bastano accordi chiari sul primo percorso.

Prepariamo anche il modo di integrare il lavoro: branch brevi, revisione reciproca e controlli automatici. La CI è il processo che costruisce e verifica una modifica quando viene proposta. GitHub Actions è la soluzione proposta per questa repository; la configurazione concreta è TSK-07.

**Risultato:** entrambi sanno spiegare il percorso dell'utente e trovare requisiti, decisioni e fonti; il punto di partenza dei due computer è conosciuto, con assenze e differenze annotate. GitHub conserva il contesto operativo vicino al codice; Drive conserva materiali didattici e originali delle review, con collegamenti alla repository. Non serve installare subito tutte le tecnologie del corso.

## 2 · Produzione avviata

**Nello schema: fase 2. TSK-02 nella corsia Backend.**

**Obiettivo:** un primo servizio che si costruisce e si avvia allo stesso modo sui due PC, già protetto. **Esito:** build riproducibile, /health pubblico, API riservata a un ruolo.

Il bootstrap crea il primo servizio costruibile e avviabile. TSK-02 riusa lo scheletro iniziale, verifica Wrapper e plugin e prepara i due endpoint tecnici con sicurezza JWT e Keycloak locale. Le prove Linux/Windows e la revisione sono documentate nella [scheda](tasks/TSK-02-bootstrap-production.md).

**Risultato:** il primo servizio è riproducibile sui due PC. Il controllo /health indica che il processo risponde; non attesta la disponibilità di database o servizi esterni.

## 3 · Prima commessa

**Nello schema: fase 3. TSK-03 nella corsia Backend.**

**Obiettivo:** salvare davvero il primo dato di dominio, la commessa, con specifica e preventivo simulati. **Esito:** commessa creata e riletta per ID, anche dopo un riavvio.

Realizziamo la prima funzione utile: creare una commessa e leggerne i dati. Produzione riceve una richiesta, applica le regole, salva o recupera i dati e restituisce una risposta comprensibile. PostgreSQL conserva i dati; JPA collega gli oggetti Java alle tabelle. Le migrazioni descrivono come ricostruire e aggiornare lo schema: lo strumento accettato è Flyway ([ADR-0004](adr/0004-persistenza-prima-commessa-proposta.md)).

Qui definiamo anche i permessi delle operazioni di dominio. Le linee guida richiedono ruoli differenziati e annotazioni di autorizzazione: inserirle e verificarle nel compito pertinente, mantenendo i controlli del servizio anche quando un pulsante è nascosto nell'interfaccia.

**Risultato:** creazione e lettura per ID con persistenza, migrazioni e permessi. Ai test delle regole e delle API affianchiamo una prova su PostgreSQL reale isolato; Testcontainers con PostgreSQL 18.7 è accettato in ADR-0004. Restano le richieste Postman riproducibili. Il contratto offre soltanto POST e GET per ID: un elenco ricercabile richiede un successivo contratto API. La schermata della commessa è TSK-06, nella fase 5.

## 4 · Magazzino e riserva

**Nello schema: fase 4. TSK-04 nella corsia Backend.**

**Obiettivo:** far collaborare due servizi in modo sincrono, ognuno con i propri dati. **Esito:** riserva accettata o rifiutata; conflitti riproducibili.

Produzione e Magazzino collaborano per riservare i materiali richiesti dalla commessa. Magazzino diventa il secondo servizio, con i propri dati. Una chiamata REST attende un esito: riserva accettata, disponibilità insufficiente o conflitto. Leggere una quantità disponibile non equivale a prenotarla: le richieste concorrenti devono rispettare una regola consistente.

Definiamo contratto, tempi di attesa e recupero dei fallimenti, compreso l'eventuale rilascio di una riserva. Prima della consegna proviamo i due servizi con i propri dati e verifichiamo il primo avvio integrato dei componenti disponibili.

**Risultato:** una riserva reale fra due servizi, con conflitti riproducibili tramite API e Postman. I test del contratto entrano quando esiste uno scambio concreto da proteggere; non serve adottare in anticipo tutte le librerie mostrate nel corso. La schermata della riserva è TSK-08, nella fase 5.

## 5 · Interfaccia e CI

**Nello schema: fase 5. TSK-05 e TSK-06 nella corsia Frontend, TSK-07 in Piattaforma, TSK-08 di nuovo in Frontend.**

**Obiettivo:** portare nel browser le API già pronte e verificare in automatico ogni modifica. **Esito:** commessa e riserva usabili dal browser; build e test su ogni pull request.

Con due API di dominio disponibili portiamo il primo percorso nel browser e rendiamo automatica la verifica del lavoro condiviso.

**TSK-05 · Base React e login locale.** Una base avviabile e costruibile: componenti riutilizzabili, layout, navigazione fra pagine, gestione dello stato dell'interfaccia e un unico client HTTP verso le API Spring. Le props trasmettono dati ai componenti; gli hook gestiscono stato e interazioni dove servono. L'accesso locale a Keycloak deve funzionare prima delle schermate che chiamano API protette: la scheda definisce il client browser, la gestione della sessione e l'assenza di segreti nel browser. La scheda sceglie toolchain e convenzioni senza introdurre dipendenze soltanto perché popolari. *Prerequisiti:* percorsi iniziali e primo contratto.

**TSK-06 · Commessa nel browser.** Modulo di inserimento e pagina di dettaglio della commessa creata o cercata per ID, nei limiti del contratto di TSK-03. Deve mostrare caricamento, assenza di dati, errori dei campi, accesso negato e conferma del salvataggio. Si può costruire su risposte simulate del contratto e poi collegarlo alle API reali: chiudiamo il percorso verificando dal browser che una commessa creata sia rileggibile. *Prerequisiti:* TSK-05 e API di TSK-03.

**TSK-07 · Integrazione continua.** La prima pipeline costruisce e verifica ogni pull request e main, con le versioni e i comandi effettivi del progetto. L'esempio Java 21 nelle slide CI/CD illustra il processo e non sostituisce Java 25 accettato. I test PostgreSQL richiedono Docker nell'ambiente della pipeline. Non basta verificare un branch isolato da un main ormai cambiato. *Prerequisiti:* comandi di build reali, già presenti dopo TSK-03/04.

**TSK-08 · Interfaccia della riserva.** Aggiungiamo al percorso l'azione di riserva e la visualizzazione del suo esito. Se il materiale non basta o Magazzino non risponde, la schermata deve spiegare che cosa è accaduto e quali azioni sono ammesse. Non mostrare una conferma mentre il backend sta ancora decidendo; evitare che un doppio clic generi effetti indebiti. *Prerequisiti:* TSK-05/06 e API di TSK-04.

**Risultato:** commessa e riserva utilizzabili dal browser con login locale; ogni modifica proposta viene costruita e testata automaticamente.

## 6 · Lavorazioni e Qualità

**Nello schema: fase 6. TSK-09 e TSK-10 nella corsia Backend, TSK-11 in Frontend.**

**Obiettivo:** completare US02 con lavorazioni, controllo qualità ed eventuale rilavorazione tramite eventi. **Esito:** lo stesso pezzo controllato più volte; eventi duplicati senza effetti.

**TSK-09** prepara pianificazione, assegnazione e completamento delle lavorazioni in Produzione, con decisioni esplicite su operatori, macchine e relativi dati. **TSK-10** introduce il servizio Qualità e gli scambi concordati: il completamento di una lavorazione produce un evento che Qualità riceve tramite RabbitMQ. Definiamo messaggi, stati e transizioni prima di collegare i servizi. Ogni servizio conserva i propri dati e deve gestire messaggi ripetuti e fallimenti.

**TSK-11** realizza le viste delle lavorazioni da controllare e degli esiti e permette le azioni previste per il ruolo pertinente. Il responsabile della produzione mantiene la decisione sulla rilavorazione. Più controlli sullo stesso pezzo non creano nuovi manufatti: l'identità va conservata anche nelle schermate.

Gli eventi viaggiano fra servizi. Il browser legge gli stati attraverso le API; una notifica push o WebSocket sarebbe una scelta ulteriore da valutare. Stabiliamo quindi come aggiornare la vista senza rappresentare come immediatamente conclusa un'operazione asincrona.

**Risultato:** US02 completa: completamento, controllo ed eventuale rilavorazione sono dimostrabili. Proviamo duplicati, conferme di elaborazione e casi di errore. Un'eventuale outbox richiede una decisione motivata sulla finestra di guasto fra salvataggio e pubblicazione.

## 7 · Fermi e ripristini

**Nello schema: fase 7, percorso US03. TSK-12 nella corsia Backend, TSK-13 in Frontend.**

**Obiettivo:** realizzare US03: il guasto ferma la macchina, la persona decide come ripartire. **Esito:** fermo e lavori coinvolti visibili; nessun riavvio automatico.

**TSK-12**: Manutenzione registra il fermo e comunica a Produzione il cambiamento. La macchina non deve ricevere nuove assegnazioni incompatibili; i lavori interessati diventano visibili per la ripianificazione. Il ripristino permette nuove decisioni del responsabile, senza avviare automaticamente le lavorazioni.

**TSK-13**: le schermate mostrano lo stato della macchina, il motivo del fermo e i lavori coinvolti secondo il contratto. Offrono segnalazione, ripristino e decisioni consentite al ruolo effettivo. Dopo un evento, la vista deve distinguere fra informazione ricevuta, intervento ancora necessario ed esito finale.

**Risultato:** entrambi sanno seguire il percorso dal guasto alla decisione umana e spiegare i casi di eventi duplicati o vecchi. Le prove attraversano API, messaggi, persistenza e schermate coinvolte.

## 8 · Webapp completa

**Nello schema: fase 8. TSK-14 nella corsia Frontend, TSK-15 in Piattaforma. La fase chiude lavori iniziati nelle fasi precedenti.**

**Obiettivo:** unire servizi, interfaccia e accesso in un'unica webapp avviabile come in produzione. **Esito:** le due storie dal browser, con login esterni e stack completo in Compose.

Colleghiamo i percorsi delle due storie in una webapp coerente: navigazione, login, ruoli e schermate dei quattro servizi. Completiamo gli stati di attesa ed errore, la leggibilità su schermi diversi e l'uso da tastiera delle azioni principali. Verifichiamo che informazioni e permessi siano coerenti passando da una pagina all'altra.

**TSK-14 · Accesso completo.** Il disegno finale prevede Keycloak con Google e GitHub come provider esterni. Definiamo e proviamo scadenza del token, uscita e rinnovo della sessione applicativa. Il browser non custodisce segreti di client riservati; la gestione concreta del token richiede una scelta esplicita, senza presumere una modalità di memorizzazione. TSK-14 completa l'accesso locale di TSK-05: non introduce per la prima volta l'autenticazione.

**TSK-15 · Nginx e stack completo.** Nginx fornisce l'ingresso HTTP e il frontend; Compose descrive l'avvio completo in modalità production. Gli indirizzi loopback e Keycloak start-dev del bootstrap sono comodità locali da adattare al deploy. Configurazioni, reti e dati persistenti devono sopravvivere ai riavvii previsti. I primi collegamenti e le build delle immagini disponibili vanno verificati già nelle fasi precedenti: TSK-15 chiude lo stack, non lo inizia.

**Risultato:** il team avvia il verticale completo e percorre le due storie dal browser, compresi conflitti e accessi negati. I test end-to-end verificano l'intero percorso; build delle immagini, versioni e istruzioni di arresto sono riproducibili.

## 9 · Addizionali

**Nello schema: fase 9. TSK-16 e TSK-18 nella corsia Backend, TSK-17 in Piattaforma; TSK-19 tratteggiato come plus facoltativo.**

**Obiettivo:** le tre estensioni delle linee guida richieste per puntare al voto pieno. **Esito:** un'evidenza dimostrabile e spiegabile per ciascun addizionale.

Per l'obiettivo di voto pieno realizziamo i tre addizionali delle linee guida, ciascuno con evidenze proprie:
- **TSK-16 · Comunicazione ulteriore.** RabbitMQ appartiene già al nucleo: gRPC è il candidato ulteriore, da motivare su uno scambio utile.
- **TSK-17 · Kubernetes e Minikube.** Kubernetes deve conservare le stesse funzioni e gli stessi permessi del verticale, anche se la dimostrazione locale usa il sottoinsieme ammesso dalle linee guida. Prepariamo manifest, configurazione, persistenza e verifiche di sostituzione dei Pod. Minikube è esplicitamente usato nel corso; impariamo kubectl e l'ispezione del cluster, anche tramite Headlamp se utile.
- **TSK-18 · Servizio di terze parti.** Un servizio non visto a lezione, esterno o self-hosted, ancora da scegliere; Keycloak non viene contato automaticamente.

Il frontend continua a funzionare dall'indirizzo di ingresso previsto. Gli addizionali non giustificano nuove schermate prive di un caso d'uso: integriamo solo ciò che serve a mostrare l'estensione scelta.

**TSK-19 · Osservabilità** resta un plus facoltativo e non blocca il percorso: log, metriche e tracce con OpenTelemetry su un caso concreto. Outbox/SAGA, streaming gRPC, Redis con repliche e WebSocket sono altri plus da concordare; citarli nel piano non equivale ad averli realizzati.

**Risultato:** evidenze separate dei tre addizionali.

## 10 · Dimostrazione

**Nello schema: fase 10. TSK-20 occupa tutte le corsie.**

**Obiettivo:** ripetere, mostrare e spiegare il sistema realmente costruito. **Esito:** demo, presentazione e UML coerenti con il codice.

Ripetiamo l'avvio da istruzioni condivise, le due storie, gli errori e i permessi su entrambe le macchine secondo le verifiche assegnate. Dal browser mostriamo il risultato, con Postman isoliamo le API e dagli strumenti infrastrutturali spieghiamo che cosa accade dietro la schermata.

Aggiorniamo presentazione, diagrammi UML, comunicazioni RabbitMQ e istruzioni affinché descrivano l'implementazione reale. Distinguiamo ciò che è completo, simulato o fuori perimetro. La pipeline deve consentire di risalire dal risultato verificato alla versione del codice e dell'immagine usata nella demo.

**Risultato:** entrambi sanno ripetere e spiegare il percorso, compresi configurazione, guasti e compromessi. Gli slot delle review e le scadenze derivano dagli avvisi ufficiali aggiornati.

## Verifiche e consegna accompagnano tutte le fasi

Le slide del 30 novembre distinguono più livelli di prova. Usiamoli in base al comportamento da verificare:
- test delle regole isolate, per esempio un vincolo della commessa;
- test del servizio con collaboratori simulati, per controllare API e permessi;
- integrazione con infrastruttura reale isolata, per esempio PostgreSQL e poi RabbitMQ;
- verifica dei contratti quando due componenti devono continuare a capirsi;
- prove complete dal browser dopo il collegamento dei percorsi.

Postman rende ripetibile la verifica manuale delle API. Le librerie del corso — JUnit, Mockito, Spring Boot Test/MockMvc, WireMock, H2, Testcontainers, Pact e Spring Cloud Contract — hanno scopi diversi: le introduciamo quando necessarie. H2 non dimostra da solo che migrazioni e query funzionino su PostgreSQL.

La pipeline cresce con l'applicazione: prima build/test (TSK-07), poi immagini versionate e infine eventuale ambiente di prova integrato. Una consegna pronta al rilascio può mantenere una decisione umana; il deploy automatico production non è stato deliberato. Niente token reali nei log o negli export.

## Gli altri argomenti del corso

Gli esempi ufficiali servono anche a esercitare tecnologie che non hanno un ruolo utile nel verticale. Queste attività richiedono obiettivo, fonte e verifica distinti.

| Argomento | Dove prepararlo |
| --- | --- |
| Monolite, split, DDD e contratti REST | Fasi 1–4 e confronto con gli spike ufficiali |
| Java, Maven, Wrapper e Spring Boot | Fasi 1–3; versioni accettate negli ADR |
| PostgreSQL, JPA e migrazioni | Fase 3, poi dati privati di ogni servizio |
| RabbitMQ, eventi, idempotenza e fallimenti | Fasi 6–7 e verifica finale |
| React, componenti, props, hook, routing, client API e accessibilità | Fasi 5–8 (TSK-05/06/08/11/13/14); verifica finale alla 10 |
| Sicurezza, JWT, OAuth2/OIDC e provider esterni | Fasi 2–8, con permessi verificati a ogni nuova API |
| Docker, reti, volumi, Compose e Nginx | Introduzione progressiva; integrazione prima di completare tutto il dominio e chiusura con TSK-15 |
| CI/CD, test, immagini e infrastruttura versionata | Da TSK-07 alla consegna; strategie di rilascio anche come studio |
| gRPC e Protocol Buffers | Fase 9 (TSK-16) se confermato; streaming come plus o esercitazione |
| Kafka e Redis | Laboratori sugli esempi correttamente abbinati; Redis Sala richiede Ordini/Pass in versione Kafka |
| 2PC, SAGA e outbox | Studio delle transazioni distribuite; eventuale plus motivato |
| Kubernetes, Minikube, kubectl e Headlamp | Fase 9 (TSK-17) e pratica di ispezione |
| Log, metriche, tracce e OpenTelemetry | Studio nelle verifiche operative; possibile plus TSK-19 |

Questa tabella è un piano di preparazione, non una certificazione di competenze già dimostrate. La [ricognizione](course-tooling.md) distingue fonti del corso e scelte del team.

## Riprendere il lavoro e controllare nuovi materiali

Prima di una nuova attività leggiamo STATE, registro e scheda, aggiorniamo il clone e verifichiamo le dipendenze. Si torna al coordinamento quando cambiano un contratto condiviso, il perimetro o una decisione; non serve interrompere ogni normale scelta esecutiva.

Dopo nuove lezioni e prima del task successivo controlliamo Moodle e registriamo data, materiali letti e conseguenze. L'ultima [ricognizione](course-updates/2026-12-04.md) è del 4 dicembre: restano da ricontrollare la sintesi CI/CD promessa dalla docente e gli approfondimenti sull'osservabilità. Il monitoraggio non è automatico.

Lo schema e questo documento non cambiano da soli lo stato dei task: per avviare un'attività fanno fede il registro e la scheda approvata.
