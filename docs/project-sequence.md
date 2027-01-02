---
stato: piano-operativo
aggiornato: 2027-01-02
---
# Come costruiremo ProtoForge

Questo documento spiega il percorso della webapp, dalla preparazione dei computer alla dimostrazione finale. Per ogni fase descrive il problema affrontato, il lavoro sui servizi, quello sulle schermate e il risultato da verificare insieme.

Il piano segue il [verbale](meetings/2026-11-27-verbale.md), gli [ADR accettati](adr/README.md) e i [requisiti](requirements/README.md). Integra la [ricognizione Moodle del 2 dicembre](course-updates/2026-12-02.md): Kubernetes completo, integrazione continua, livelli di test e osservabilità. Applica la [regola del 15 dicembre](course-updates/2026-12-15.md): ogni tecnologia mostrata a lezione ha un punto pianificato in una fase successiva. Le registrazioni non sono state visionate; il corso può aggiungere altri materiali.

## Come leggere lo schema

![ProtoForge: dieci fasi lette dall'alto in basso, con i task TSK-01–TSK-23 collegati da un'unica freccia nelle corsie Backend, Frontend e Piattaforma](assets/protoforge-phases.svg)

[Apri lo schema a piena dimensione](assets/protoforge-phases.svg).

**Si legge dall'alto in basso.** Ogni riquadro grande è una fase, numerata da 1 a 10 nella colonna di sinistra insieme al suo obiettivo e all'esito da verificare. Dentro la fase ogni task occupa una riga propria: una sola freccia collega i task, da TSK-01 alla dimostrazione TSK-20. La freccia è l'ordine di lavoro in tutto lo schema. I numeri dei task invece non indicano l'ordine e non vengono rinumerati: la successione, con i motivi, è nell'[ordine di esecuzione](#ordine-di-esecuzione).

**La colonna indica dove si lavora.** Backend comprende i servizi Spring e i loro dati; Frontend la webapp usata nel browser; Piattaforma gli ambienti, l'integrazione continua, l'infrastruttura e il deploy. Quando la freccia piega da una colonna all'altra il lavoro passa, per esempio, dall'API alla schermata che la usa. Non sviluppiamo tutto il backend e poi tutto il frontend: ogni interfaccia segue da vicino l'API che le serve.

Ogni task riporta in basso le tecnologie principali che introduce o usa. Il riquadro giallo della fase 1 è materiale condiviso, non un task. Tutti i task stanno sulla freccia: nessuno è facoltativo. Se il tempo non basta, l'[ordine di esecuzione](#ordine-di-esecuzione) indica quali si riducono. Le linee guida classificano l'osservabilità di TSK-19 fra i plus; per il team è lavoro pianificato. Il badge sotto il nome della fase richiama la storia o il requisito interessato.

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
| 9 · Addizionali | TSK-16 → TSK-18 → TSK-17 → TSK-21 → TSK-19 → TSK-23 → TSK-22 | Backend, Piattaforma | Evidenze dei tre addizionali, dell'osservabilità e delle altre tecnologie del corso |
| 10 · Dimostrazione | TSK-20 | Tutte | Prova finale e documentazione coerente |

Gli identificativi che hanno una riga nel [registro](tasks/BOARD.md) sono attività formalizzate. **Gli altri, fino a TSK-23, sono la scomposizione pianificata del lavoro restante**: vanno formalizzati nel registro e nelle rispettive schede prima della presa in carico, e non sono attività già assegnate o Pronte. I numeri non indicano l'ordine; le dipendenze di ciascuna scheda stabiliscono quando un lavoro può davvero iniziare.

### Ordine di esecuzione

Deciso da Federico il 26 dicembre 2026, con l'obiettivo della discussione nella sessione di gennaio/febbraio 2027. La data non è fissata.

**TSK-14 → TSK-15 → TSK-16 → TSK-18 → TSK-17 → TSK-21 → TSK-19 → TSK-23 → TSK-22 → TSK-20**

| Posto | Task | Perché qui |
| --- | --- | --- |
| 1–2 | TSK-14, TSK-15 | Riguardano i requisiti obbligatori aperti alla ricognizione del 26 dicembre: login esterni, realizzati con TSK-14, e stack completo, realizzato con TSK-15 |
| 3–5 | TSK-16, TSK-18, TSK-17 | Sono i tre addizionali, richiesti per puntare al 30. TSK-18 precede TSK-17 per non riscrivere i manifest |
| 6 | TSK-21 | Dopo TSK-17, per confrontare la libreria con il mesh |
| 7 | TSK-19 | Dopo la lezione che le linee guida annunciano |
| 8–9 | TSK-23, TSK-22 | Sono i task che si riducono se il tempo non basta, con una decisione registrata in quel momento |
| 10 | TSK-20 | Dimostrazione finale, con tempo riservato |

Le altre decisioni dello stesso giorno, con i motivi, sono nella [ricognizione del 26 dicembre](course-updates/2026-12-26.md#decisioni-di-federico-del-26-dicembre-2026).

### I ventitré task in breve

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
| TSK-09 | Pianificazione e completamento delle lavorazioni | Backend | JPA | Commessa TSK-03 e riserva TSK-04; anagrafica, regole e contratto in [ADR-0007](adr/0007-pianificazione-lavorazioni-proposta.md) e [contratto](../contracts/work-planning/README.md) |
| TSK-10 | Servizio Qualità ed eventi di completamento ed esito | Backend | RabbitMQ e interfaccia di gestione, DLQ, idempotenza, test di contratto degli eventi, H2 | TSK-09; decisioni in [ADR-0008](adr/0008-qualita-eventi-proposta.md); contratti di [eventi](../contracts/events/README.md), [Qualità](../contracts/quality/README.md) e [rilavorazione](../contracts/rework/README.md) |
| TSK-11 | Schermate di lavorazioni, verifiche e rilavorazione | Frontend | React | Base React; contratti di TSK-09/10; decisioni e criteri nella [scheda](tasks/TSK-11-schermate-lavorazioni-qualita.md) |
| TSK-12 | Servizio Manutenzione, fermi e ripristini | Backend | RabbitMQ | Contratti US03; anagrafica delle macchine di Produzione, riferita per ID (ADR-0007); decisioni e criteri nella [scheda](tasks/TSK-12-manutenzione-fermi.md) |
| TSK-13 | Schermate di stato macchine e ripianificazione | Frontend | React | TSK-05 e TSK-11; contratti di TSK-12; decisioni e criteri nella [scheda](tasks/TSK-13-schermate-fermi-ripianificazione.md) |
| TSK-14 | Login Google/GitHub tramite Keycloak, rinnovo e uscita | Frontend | OAuth2/OIDC | Accesso locale TSK-05; decisioni nell'[ADR-0010](adr/0010-accesso-completo-proposta.md), criteri e configurazione dei provider nella [scheda](tasks/TSK-14-accesso-completo.md) |
| TSK-15 | Ingresso Nginx e stack completo in Compose production | Piattaforma | Nginx, Docker Compose, immagini versionate dalla pipeline | Quattro servizi, frontend e provider integrabili; decisioni nell'[ADR-0011](adr/0011-stack-production-proposta.md), criteri e operazioni manuali nella [scheda](tasks/TSK-15-stack-production.md) |
| TSK-16 | Specifica della commessa letta da Qualità con gRPC e mostrata a chi verifica | Backend | gRPC, Protobuf, test di contratto | Servizio e schermate di Qualità, stack di TSK-15; decisioni nell'[ADR-0012](adr/0012-comunicazione-grpc-proposta.md), criteri nella [scheda](tasks/TSK-16-comunicazione-grpc.md) |
| TSK-17 | Deploy Kubernetes/Minikube con rete, persistenza e rilascio | Piattaforma | Minikube, kubectl, Headlamp; Istio come ultima tappa | Immagini riproducibili; verticale stabile; servizio di TSK-18 |
| TSK-18 | Rapporto di collaudo in PDF di un lotto finito, con un servizio di terze parti | Backend | Gotenberg self-hosted, estrazione del testo nelle prove | Servizio e schermate di Qualità, specifica di TSK-16, stack di TSK-15; decisioni nell'[ADR-0013](adr/0013-rapporto-collaudo-gotenberg-proposta.md), criteri nella [scheda](tasks/TSK-18-rapporto-collaudo.md) |
| TSK-19 | Osservabilità su un caso concreto | Piattaforma | OpenTelemetry | Servizi e scambi da osservare; caso scelto nella scheda; lezione annunciata dalle linee guida |
| TSK-20 | Dimostrazione, presentazione, UML, diagramma RabbitMQ e checklist dei requisiti | Tutte | Postman, UML | Percorsi, interfacce, deploy e task della fase 9 verificati |
| TSK-21 | Resilienza delle chiamate fra servizi | Backend | Resilience4j, WireMock | TSK-10; TSK-17 per il confronto con il mesh; fallback ed esiti incerti decisi nella scheda |
| TSK-22 | Laboratori Kafka e Redis sugli esempi ufficiali | Backend | Kafka, Redis | Esempi ufficiali con versione citata; Redis con Ordini/Pass in versione Kafka |
| TSK-23 | Saga, 2PC e streaming gRPC con evidenze | Backend | Saga, 2PC, gRPC streaming | Decisione sull'outbox di TSK-10; canale gRPC di TSK-16 |

## Prima di ogni attività: capire che cosa stiamo per fare

Presentiamo con parole concrete il problema, il motivo per cui lo affrontiamo ora, il risultato visibile e le verifiche necessarie. Spieghiamo termini nuovi e operazioni manuali nel momento in cui servono. Quando proponiamo un prompt indichiamo il livello di ragionamento e le precauzioni pertinenti.

Il responsabile concordato sviluppa il proprio piano entro i vincoli condivisi; ogni PR riceve una [revisione indipendente](tasks/README.md#revisione-indipendente). Per lavorare contemporaneamente servono branch e checkout separati, basati su main aggiornato. Le scelte di contratto o di architettura che coinvolgono entrambi vanno decise e motivate prima di essere applicate.

Le novità del corso diventano prima fonti e proposte. La loro presenza in una slide non autorizza automaticamente un ampliamento del task in corso.

**Regola del team del 15 dicembre 2026.** Ogni tecnologia o strumento che la docente mostra o usa a lezione sarà impiegato nel progetto. Si programma in una fase successiva, con task ed evidenza attesa, e non si anticipa nel task in corso. Restano esclusi i soli concetti senza strumento, come quelli della sezione Legacy Architectures, che sono studio per l'orale. Il punto pianificato di ogni tecnologia è nella tabella [«Gli altri argomenti del corso»](#gli-altri-argomenti-del-corso).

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

Prepariamo anche il modo di integrare il lavoro: branch brevi, revisione indipendente e controlli automatici. La CI è il processo che costruisce e verifica una modifica quando viene proposta. GitHub Actions è la soluzione proposta per questa repository; la configurazione concreta è TSK-07.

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

**Risultato:** una riserva reale fra due servizi, con conflitti riproducibili tramite API e Postman. I test del contratto entrano nei task con scambi concreti da proteggere, TSK-10 e TSK-16; le librerie del corso si introducono quando servono, non in blocco. La schermata della riserva è TSK-08, nella fase 5.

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

**TSK-09** prepara pianificazione, assegnazione e completamento delle lavorazioni in Produzione, con decisioni esplicite su operatori, macchine e relativi dati: sono nell'[ADR-0007](adr/0007-pianificazione-lavorazioni-proposta.md) e nella [scheda](tasks/TSK-09-pianificazione-lavorazioni.md). **TSK-10** introduce il servizio Qualità e gli scambi concordati: il completamento di una lavorazione produce un evento che Qualità riceve tramite RabbitMQ. Messaggi, stati e transizioni sono definiti prima di collegare i servizi, nell'[ADR-0008](adr/0008-qualita-eventi-proposta.md) e nella [scheda](tasks/TSK-10-qualita-eventi.md). Ogni servizio conserva i propri dati e deve gestire messaggi ripetuti e fallimenti.

**TSK-11** realizza le viste delle lavorazioni da controllare e degli esiti e permette le azioni previste per il ruolo pertinente. Il responsabile della produzione mantiene la decisione sulla rilavorazione. Più controlli sullo stesso pezzo non creano nuovi manufatti: l'identità va conservata anche nelle schermate. Mostra anche il nuovo rifiuto del rilascio della riserva introdotto da TSK-09. Pagine, lettura periodica e trattamento degli esiti incerti sono nella [scheda](tasks/TSK-11-schermate-lavorazioni-qualita.md). TSK-11 è Conclusa e completa la fase 6, secondo la [registrazione di chiusura](tasks/TSK-11-schermate-lavorazioni-qualita.md#chiusura-documentale--23-dicembre-2026).

**Responsabilità.** Federico è autore e Davide revisore di TSK-09, TSK-10 e TSK-11. Per TSK-11 i ruoli erano invertiti: lo scambio è concordato da Federico e Davide il 22 dicembre 2026, e la revisione ha seguito la [procedura](tasks/README.md#revisione-indipendente). Sostituisce l'indicazione «TSK-11 (Davide)» dell'[ADR-0008 §7](adr/0008-qualita-eventi-proposta.md#7-accesso), che resta come testo dell'accordo del 19 dicembre. Il contratto degli eventi non viene scritto in parallelo da entrambi. Il [registro](tasks/BOARD.md) resta autorevole per assegnazione e stato.

Gli eventi viaggiano fra servizi. Il browser legge gli stati attraverso le API; TSK-11 li aggiorna con una lettura periodica, senza notifiche push o WebSocket, e non rappresenta come immediatamente conclusa un'operazione asincrona.

**Risultato:** US02 completa: completamento, controllo ed eventuale rilavorazione sono dimostrabili. Proviamo duplicati, conferme di elaborazione e casi di errore. L'outbox chiude la finestra di guasto fra salvataggio e pubblicazione, con le motivazioni dell'ADR-0008. TSK-10 introduce anche i test di contratto degli eventi con Pact e un test rapido su H2 affiancato alla prova su PostgreSQL, che resta autorevole secondo ADR-0004. L'interfaccia di gestione di RabbitMQ serve a mostrare exchange, code e messaggi.

## 7 · Fermi e ripristini

**Nello schema: fase 7, percorso US03. TSK-12 nella corsia Backend, TSK-13 in Frontend.**

**Obiettivo:** realizzare US03: il guasto ferma la macchina, la persona decide come ripartire. **Esito:** fermo e lavori coinvolti visibili; nessun riavvio automatico.

**TSK-12**: Manutenzione registra il fermo e comunica a Produzione il cambiamento. La macchina non deve ricevere nuove assegnazioni incompatibili; i lavori interessati diventano visibili per la ripianificazione. Il ripristino permette nuove decisioni del responsabile, senza avviare automaticamente le lavorazioni. Le decisioni sono nell'[ADR-0009](adr/0009-manutenzione-fermi-proposta.md); evidenze, limiti e seguiti nella [chiusura della scheda](tasks/TSK-12-manutenzione-fermi.md#chiusura-documentale--26-dicembre-2026).

**TSK-13**: le schermate mostrano lo stato della macchina, il motivo del fermo e i lavori coinvolti secondo il contratto. Offrono segnalazione, ripristino e decisioni consentite al ruolo effettivo. Dopo un evento, la vista deve distinguere fra informazione ricevuta, intervento ancora necessario ed esito finale. Usano anche il controllo di versione aggiunto da TSK-12 ad assegnazione e completamento. Pagine, stati, conferme e trattamento dei conflitti sono nella [scheda](tasks/TSK-13-schermate-fermi-ripianificazione.md); evidenze, limiti e seguiti nella sua [chiusura](tasks/TSK-13-schermate-fermi-ripianificazione.md#chiusura-documentale--26-dicembre-2026).

**Responsabilità.** Per TSK-12 Federico è autore; Davide ha revisionato la preparazione e Federico, in una sessione separata, ha verificato l'applicativo. Il [registro](tasks/BOARD.md) resta autorevole per assegnazione e stato. Per TSK-13 Federico è autore e ha verificato preparazione e applicativo in sessioni separate; Davide non vi ha partecipato.

**Risultato:** entrambi sanno seguire il percorso dal guasto alla decisione umana e spiegare i casi di eventi duplicati o vecchi. Le prove attraversano API, messaggi, persistenza e schermate coinvolte.

## 8 · Webapp completa

**Nello schema: fase 8. TSK-14 nella corsia Frontend, TSK-15 in Piattaforma. La fase chiude lavori iniziati nelle fasi precedenti.**

**Obiettivo:** unire servizi, interfaccia e accesso in un'unica webapp avviabile come in produzione. **Esito:** le due storie dal browser, con login esterni e stack completo in Compose.

Colleghiamo i percorsi delle due storie in una webapp coerente: navigazione, login, ruoli e schermate dei quattro servizi. Completiamo gli stati di attesa ed errore, la leggibilità su schermi diversi e l'uso da tastiera delle azioni principali. Verifichiamo che informazioni e permessi siano coerenti passando da una pagina all'altra.

**TSK-14 · Accesso completo.** Il disegno finale prevede Keycloak con Google e GitHub come provider esterni. Definiamo e proviamo scadenza del token, uscita e rinnovo della sessione applicativa. Il browser non custodisce segreti di client riservati; utente e token restano in memoria. Primo accesso senza ruoli, collegamento degli account, rinnovo, sessione finita e uscita sono decisi nell'[ADR-0010](adr/0010-accesso-completo-proposta.md); criteri e operazioni manuali sono nella [scheda](tasks/TSK-14-accesso-completo.md); evidenze, limiti e seguiti nella sua [chiusura](tasks/TSK-14-accesso-completo.md#chiusura-documentale--26-dicembre-2026). La configurazione production dell'autenticazione passa a TSK-15. TSK-14 completa l'accesso locale di TSK-05: non introduce per la prima volta l'autenticazione.

**TSK-15 · Nginx e stack completo.** Nginx fornisce l'ingresso in HTTPS su `https://localhost` e il frontend; Compose descrive l'avvio completo in modalità production. Gli indirizzi loopback e Keycloak start-dev del bootstrap sono comodità locali da adattare al deploy. Configurazioni, reti e dati persistenti devono sopravvivere ai riavvii previsti. I primi collegamenti e le build delle immagini disponibili vanno verificati già nelle fasi precedenti: TSK-15 chiude lo stack, non lo inizia. Riceve anche i [seguiti di TSK-14](tasks/TSK-14-accesso-completo.md#seguiti) su Keycloak, indirizzi, HTTPS, client dei provider e utenti di prova. Le scelte sono nell'[ADR-0011](adr/0011-stack-production-proposta.md); la [scheda](tasks/TSK-15-stack-production.md) divide il lavoro in due PR, prima le immagini e poi lo stack, e contiene memoria misurata, criteri e operazioni manuali; evidenze, limiti e seguiti sono nella sua [chiusura](tasks/TSK-15-stack-production.md#chiusura-documentale--29-dicembre-2026).

**Risultato:** il team avvia il verticale completo e percorre le due storie dal browser, compresi conflitti e accessi negati. I test end-to-end verificano l'intero percorso; build delle immagini, versioni e istruzioni di arresto sono riproducibili.

**Responsabilità.** Per TSK-14 Federico è autore e ha verificato la preparazione in una sessione separata; Davide ha revisionato l'applicativo, dalla PR #49. Per TSK-15 Federico è autore e Davide ha revisionato preparazione e applicativo, PR #51, #52 e #54. Il [registro](tasks/BOARD.md) resta autorevole per assegnazione e stato.

## 9 · Addizionali

**Nello schema: fase 9. TSK-16, TSK-18, TSK-21, TSK-22 e TSK-23 nella corsia Backend; TSK-17 e TSK-19 in Piattaforma.** I task sono descritti nell'[ordine di esecuzione](#ordine-di-esecuzione).

**Obiettivo:** le tre estensioni delle linee guida richieste per puntare al voto pieno, poi le tecnologie del corso non ancora usate nelle fasi precedenti. **Esito:** un'evidenza dimostrabile e spiegabile per ciascun task.

Per l'obiettivo di voto pieno realizziamo i tre addizionali delle linee guida, ciascuno con evidenze proprie, in quest'ordine:

1. **TSK-16 · Comunicazione ulteriore.** RabbitMQ appartiene già al nucleo: il meccanismo in più è **gRPC**. Chi verifica un pezzo può respingerlo per le dimensioni e deve vedere le tolleranze, che stanno nella commessa: Qualità le chiede a Produzione e le mostra sopra il modulo. Se Produzione è spenta, la verifica si registra lo stesso. Scelte nell'[ADR-0012](adr/0012-comunicazione-grpc-proposta.md), scambio nel [contratto](../contracts/work-order-specification/README.md), criteri, tappe ed evidenze nella [scheda](tasks/TSK-16-comunicazione-grpc.md#chiusura-documentale--2-gennaio-2027).
2. **TSK-18 · Servizio di terze parti.** Keycloak non viene contato automaticamente: serve un servizio in più, non visto a lezione. È **Gotenberg**, un programma che trasforma una pagina HTML in un PDF, acceso da noi in un container. Quando tutti i pezzi di una commessa sono accettati, Qualità lo usa per creare il rapporto di collaudo, con la specifica e tutte le verifiche. Se Gotenberg è spento manca solo il rapporto: le verifiche si registrano lo stesso. Scelte nell'[ADR-0013](adr/0013-rapporto-collaudo-gotenberg-proposta.md), rotte e guasti nel [contratto](../contracts/inspection-report/README.md), criteri e tappe nella [scheda](tasks/TSK-18-rapporto-collaudo.md). Precede TSK-17, così i manifest Kubernetes comprendono già questo container.
3. **TSK-17 · Kubernetes e Minikube.** Kubernetes deve conservare le stesse funzioni e gli stessi permessi del verticale, anche se la dimostrazione locale usa il sottoinsieme ammesso dalle linee guida. Prepariamo manifest, configurazione, persistenza e verifiche di sostituzione dei Pod. Minikube è esplicitamente usato nel corso; ispezioniamo il cluster e i Pod con kubectl e con Headlamp. Oltre a Deployment, Service, Ingress, ConfigMap/Secret e volumi persistenti, il task usa StatefulSet per i componenti con stato e almeno un Job o CronJob con uno scopo reale. Dimostra sul cluster le strategie di rilascio mostrate a lezione (blue/green, canary, shadow, feature flag): come realizzarle è decisione della scheda.
   - **Prima il deploy, poi Istio.** Il deploy è l'addizionale e si chiude per primo. L'ultima tappa installa Istio, un service mesh, cioè uno strato di rete che controlla le chiamate fra servizi senza cambiarne il codice, e dimostra un circuit breaker fra Produzione e Magazzino.
   - **Se le risorse del PC non bastano** resta il confronto documentato fra mesh e libreria, con il motivo.

Il frontend continua a funzionare dall'indirizzo di ingresso previsto. Gli addizionali non giustificano nuove schermate prive di un caso d'uso: integriamo solo ciò che serve a mostrare l'estensione scelta.

Seguono, in quest'ordine, i task che applicano la [regola del 15 dicembre](#prima-di-ogni-attività-capire-che-cosa-stiamo-per-fare) alle tecnologie del corso non ancora usate:

4. **TSK-21 · Resilienza.** Quando un servizio rallenta, chi lo chiama non deve restare bloccato né propagare il guasto. Con Resilience4j applichiamo timeout, retry limitati soltanto alle operazioni idempotenti, bulkhead, circuit breaker e fallback, partendo dalla chiamata Produzione→Magazzino e proseguendo con le interazioni introdotte da TSK-10. WireMock simula un Magazzino lento o in errore. Evidenza attesa: prove riproducibili del circuito che si apre, passa a semiaperto e si richiude, e di nessun retry su operazioni non idempotenti. Segue TSK-17 e ne completa il confronto fra libreria e mesh sulla stessa chiamata. Restano decisioni della scheda: quale fallback è accettabile per il business; se l'esito incerto della riserva diventa uno stato in attesa con risposta 202 e job di ripetizione idempotente, che modificherebbe il contratto di TSK-04; se e come il browser legge l'esito in seguito, modificando l'interfaccia di TSK-08.
5. **TSK-19 · Osservabilità.** Log, metriche e tracce con OpenTelemetry su un caso concreto scelto nella scheda. Evidenza attesa: una richiesta seguita fra almeno due servizi, con tracce, log e metriche correlati. Le linee guida classificano l'osservabilità fra i plus; per il team è un task previsto. Si svolge dopo la lezione che le linee guida annunciano.
6. **TSK-23 · Transazioni distribuite e streaming gRPC.** Saga e 2PC non trovano posto in TSK-10, che introduce già un servizio, gli eventi, la deduplicazione e la decisione sull'outbox: aggiungervi compensazioni ne allargherebbe il perimetro senza che US02 lo richieda. Il 2PC richiede inoltre un coordinatore su più database, mentre ogni servizio possiede i propri dati. Lo streaming gRPC resta qui: lo scambio di TSK-16 è una sola domanda con una sola risposta e non ne ha bisogno ([ADR-0012](adr/0012-comunicazione-grpc-proposta.md#3-tipo-di-chiamata)). Evidenza attesa: una saga con compensazione dimostrata, un 2PC con i suoi limiti e una chiamata gRPC in streaming. Se usare un percorso del verticale o un esempio dedicato è decisione della scheda. *Proposta da valutare, non una decisione presa:* usare come caso reale della saga la chiusura della commessa con il consumo dei materiali, che oggi non ha un task assegnato.
7. **TSK-22 · Kafka e Redis.** Laboratori riproducibili sugli esempi ufficiali, in branch o directory dedicati, con la versione dell'esempio citata. Redis si esercita con l'esempio Ordini/Pass in versione Kafka, senza mischiarlo con i branch RabbitMQ. Evidenza attesa: istruzioni di avvio ed esiti osservati, cioè topic, partizioni, offset e consumer group per Kafka, stato e deduplicazione per Redis. Si aggiungono due prove: Redis condiviso fra più repliche e un consumer Kafka scalato con una chiave di partizione. Sono studio ed evidenza di laboratorio: **non si presentano come plus del progetto**. Entrano nel flusso principale solo se un requisito concordato lo richiede; la collocazione in branch o directory si decide nella scheda.

**Plus su cui puntiamo:** outbox, già realizzata in TSK-10; Istio con circuit breaker, in TSK-17; osservabilità, in TSK-19. Non aggiungiamo WebSocket, che rifarebbero la lettura periodica appena realizzata, né un servizio non Spring, per il costo. Citare una tecnologia nel piano non equivale ad averla realizzata.

**Se il tempo non basta** si riducono TSK-22 e TSK-23, con una decisione registrata in quel momento; il tempo di TSK-20 resta riservato.

**Risultato:** evidenze separate dei tre addizionali e di ciascun task successivo.

## 10 · Dimostrazione

**Nello schema: fase 10. TSK-20 occupa tutte le corsie.**

**Obiettivo:** ripetere, mostrare e spiegare il sistema realmente costruito. **Esito:** demo, presentazione e UML coerenti con il codice.

Ripetiamo l'avvio da istruzioni condivise, le due storie, gli errori e i permessi su entrambe le macchine secondo le verifiche assegnate. Dal browser mostriamo il risultato, con Postman isoliamo le API e dagli strumenti infrastrutturali spieghiamo che cosa accade dietro la schermata.

Aggiorniamo presentazione, diagrammi UML, comunicazioni RabbitMQ e istruzioni affinché descrivano l'implementazione reale. Distinguiamo ciò che è completo, simulato o fuori perimetro.

Le linee guida chiedono due consegne precise, che TSK-20 comprende in modo esplicito:
- la **checklist dei requisiti**, da compilare prima della discussione;
- il **diagramma RabbitMQ** con exchange, code e binding key, cioè le chiavi che indirizzano ogni messaggio alla sua coda.

TSK-20 ha tempo riservato: se il tempo non basta si riducono TSK-22 e TSK-23, non la dimostrazione.

La pipeline deve consentire di risalire dal risultato verificato alla versione del codice e dell'immagine usata nella demo.

**Risultato:** entrambi sanno ripetere e spiegare il percorso, compresi configurazione, guasti e compromessi. Gli slot delle review e le scadenze derivano dagli avvisi ufficiali aggiornati.

## Verifiche e consegna accompagnano tutte le fasi

Le slide del 30 novembre distinguono più livelli di prova. Usiamoli in base al comportamento da verificare:
- test delle regole isolate, per esempio un vincolo della commessa;
- test del servizio con collaboratori simulati, per controllare API e permessi;
- integrazione con infrastruttura reale isolata, per esempio PostgreSQL e poi RabbitMQ;
- verifica dei contratti quando due componenti devono continuare a capirsi;
- prove complete dal browser dopo il collegamento dei percorsi.

Postman rende ripetibile la verifica manuale delle API. Le librerie del corso — JUnit, Mockito, Spring Boot Test/MockMvc, WireMock, H2, Testcontainers, Pact e Spring Cloud Contract — hanno scopi diversi: le introduciamo nel task in cui servono, non in blocco. JUnit, Mockito, MockMvc e Testcontainers sono già in uso; H2 e Pact sono usati da TSK-10; TSK-16 usa Pact con il plugin per gRPC; Spring Cloud Contract non si usa, per un'[eccezione motivata](course-tooling.md#eccezione-del-2-gennaio-2027-spring-cloud-contract); WireMock è pianificato in TSK-21. H2 non dimostra da solo che migrazioni e query funzionino su PostgreSQL.

La pipeline cresce con l'applicazione: prima build/test (TSK-07), poi immagini versionate (TSK-15) e infine eventuale ambiente di prova integrato. Una consegna pronta al rilascio può mantenere una decisione umana; il deploy automatico production non è stato deliberato. Niente token reali nei log o negli export.

## Gli altri argomenti del corso

Secondo la [regola del 15 dicembre](#prima-di-ogni-attività-capire-che-cosa-stiamo-per-fare), ogni tecnologia mostrata a lezione ha qui una fase, un task e un'evidenza attesa. Quelle senza un ruolo utile nel verticale si impiegano in laboratori riproducibili sugli esempi ufficiali, con obiettivo, fonte e verifica distinti. I concetti senza strumento sono studio per l'orale, nell'ultima riga.

| Argomento | Fase e task | Evidenza attesa |
| --- | --- | --- |
| Monolite, split, DDD e contratti REST | Fasi 1–4 (TSK-01–TSK-04) | Confronto con gli spike ufficiali; contratti versionati e verificati con Postman |
| Java, Maven, Wrapper e Spring Boot | Fasi 1–3 (TSK-01–TSK-03) | Versioni accettate negli ADR e build sui due PC |
| PostgreSQL, JPA e migrazioni | Fase 3 (TSK-03), poi ogni servizio | Dati privati di ogni servizio, provati su PostgreSQL reale |
| RabbitMQ e interfaccia di gestione, eventi, idempotenza e fallimenti | Fasi 6–7 (TSK-10, TSK-12) e verifica finale | Duplicati senza effetti, DLQ e topologia osservate nell'interfaccia |
| Outbox | Fase 6 (TSK-10) | Finestra di guasto fra salvataggio e pubblicazione chiusa e dimostrata, con i limiti dell'ADR-0008 |
| React, componenti, props, hook, routing, client API e accessibilità | Fasi 5–8 (TSK-05/06/08/11/13/14); verifica finale alla 10 | Percorsi delle due storie dal browser |
| Sicurezza, JWT, OAuth2/OIDC e provider esterni | Fasi 2–8 (TSK-02, TSK-03, TSK-05, TSK-14) | Permessi verificati a ogni nuova API; login esterni |
| Docker CLI e Desktop, reti, volumi, Compose e Nginx | Introduzione progressiva, chiusura in fase 8 (TSK-15) | Stack completo in Compose production che sopravvive ai riavvii |
| CI, JUnit, Mockito, Spring Boot Test/MockMvc e Testcontainers | Fase 5 (TSK-07), poi ogni task | `ci` verde su ogni pull request |
| H2 | Fase 6 (TSK-10) | Test rapido affiancato, non sostitutivo, alla prova su PostgreSQL |
| Pact e Spring Cloud Contract | Fasi 6 e 9 (TSK-10 per gli eventi, TSK-16 per il canale ulteriore) | Test di contratto fra produttore e consumatore; Pact per gli eventi di TSK-10, Pact con il plugin per gRPC in TSK-16; Spring Cloud Contract non si usa, per l'[eccezione del 2 gennaio 2027](course-tooling.md#eccezione-del-2-gennaio-2027-spring-cloud-contract) |
| WireMock | Fase 9 (TSK-21) | Magazzino simulato lento o in errore nelle prove di resilienza |
| Immagini versionate e consegna continua | Fase 8 (TSK-15) | Immagini costruite dalla pipeline e riconducibili al commit; deploy production automatico non deliberato |
| gRPC e Protocol Buffers | Fase 9 (TSK-16) | Specifica della commessa letta da Qualità in Produzione, con contratto `.proto` |
| Streaming gRPC | Fase 9 (TSK-23) | Una chiamata in streaming dimostrata |
| Kubernetes, Minikube, kubectl, Headlamp; StatefulSet, Ingress, Job e CronJob | Fase 9 (TSK-17) | Verticale nel cluster, Pod ispezionati, sostituzione dei Pod senza perdita di dati |
| Strategie di rilascio: blue/green, canary, shadow, feature flag | Fase 9 (TSK-17) | Rilascio dimostrato sul cluster; modalità decise nella scheda |
| Service mesh e Istio: sidecar, VirtualService, DestinationRule, outlier detection | Fase 9 (TSK-17, ultima tappa; confronto completato in TSK-21) | Istio installato e un circuit breaker dimostrato fra Produzione e Magazzino; se le risorse del PC non bastano, confronto documentato e motivato |
| Log, metriche, tracce e OpenTelemetry | Fase 9 (TSK-19) | Una richiesta seguita fra servizi con tracce, log e metriche correlati |
| Timeout, retry, bulkhead, circuit breaker, fallback e Resilience4j; esito incerto con stato in attesa e 202 | Fase 9 (TSK-21) | Circuito aperto, semiaperto e richiuso in prove riproducibili; decisioni di business registrate; confronto fra libreria e mesh |
| Kafka | Fase 9 (TSK-22) | Laboratorio sull'esempio ufficiale con versione citata: topic, partizioni, offset e consumer group; consumer scalato con chiave di partizione |
| Redis | Fase 9 (TSK-22) | Laboratorio su Ordini/Pass in versione Kafka: stato e deduplicazione; Redis condiviso fra più repliche |
| Saga e 2PC | Fase 9 (TSK-23) | Compensazione di una saga e limiti del 2PC dimostrati |
| Legacy Architectures: monitor transazionali, RPC, CORBA/RMI, middleware a messaggi, ESB, SOA e Web Services, Java EE/EJB; Agile, lean e DevOps | Studio per l'orale | Collegare l'evoluzione storica alle scelte di ProtoForge |

Questa tabella è un piano, non una certificazione di competenze già dimostrate. La [ricognizione](course-tooling.md) distingue fonti del corso e scelte del team.

## Riprendere il lavoro e controllare nuovi materiali

Prima di una nuova attività leggiamo STATE, registro e scheda, aggiorniamo il clone e verifichiamo le dipendenze. Si torna al coordinamento quando cambiano un contratto condiviso, il perimetro o una decisione; non serve interrompere ogni normale scelta esecutiva.

Dopo nuove lezioni e prima del task successivo controlliamo Moodle e registriamo data, materiali letti e conseguenze. L'ultima [ricognizione completa](course-updates/2026-12-26.md) è del 26 dicembre; un [controllo del 2 gennaio](../context/SOURCES.md#controllo-di-moodle-del-2-gennaio-2027) non ha trovato sezioni nuove. Restano da ricontrollare le lezioni di gennaio, previste fino all'11, la sintesi CI/CD, la lezione sull'osservabilità e le date d'esame. Ogni tecnologia nuova va collocata in una fase e in un task successivi, secondo la regola del team. Il monitoraggio non è automatico.

Lo schema e questo documento non cambiano da soli lo stato dei task: per avviare un'attività fanno fede il registro e la scheda approvata.
