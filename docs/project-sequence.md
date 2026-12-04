---
stato: piano-operativo
aggiornato: 2026-12-04
---
# Come costruiremo ProtoForge

Questo documento spiega il percorso della webapp, dalla preparazione dei computer alla dimostrazione finale. Per ogni fase descrive il problema affrontato, il lavoro sui servizi, quello sulle schermate e il risultato da verificare insieme.

Il piano segue il [verbale](meetings/2026-11-27-verbale.md), gli [ADR accettati](adr/README.md) e i [requisiti](requirements/README.md). Integra la [ricognizione Moodle del 2 dicembre](course-updates/2026-12-02.md): Kubernetes completo, integrazione continua, livelli di test e osservabilità. Le registrazioni non sono state visionate; il corso può aggiungere altri materiali.

## Come leggere la mappa

![Percorso di ProtoForge: un’unica sequenza di fasi, con lavori collegati e prerequisiti a lato](assets/protoforge-project-map.svg)

[Apri la mappa a piena dimensione](assets/protoforge-project-map.svg).

**Leggi la colonna di sinistra dall’alto verso il basso.** Le frecce blu hanno un solo significato: passare alla fase successiva del percorso descritto in questo documento. Dalle basi 00–02 si scende a TSK-02, poi a TSK-03 e alla riserva materiali TSK-04; si prosegue con lavorazioni/Qualità, Manutenzione, webapp completa, addizionali e dimostrazione. Non ci sono diramazioni da interpretare.

**A destra trovi i lavori collegati e i prerequisiti della stessa fase, senza frecce.** Per esempio, nella fase 03 sono riportati TSK-05 per la base React e TSK-07 per la CI: non sono passi alternativi a TSK-02. TSK-05 richiede percorsi, contratto e toolchain definiti; TSK-07 richiede comandi reali di build e l’infrastruttura necessaria alle prove. Nelle fasi successive ogni riquadro a destra richiama l’interfaccia e le condizioni pertinenti.

Le frecce ordinano **la lettura delle fasi**, non definiscono tutte le dipendenze esecutive fra i task. Il frontend può iniziare con dati dimostrativi conformi al contratto; ogni percorso va poi verificato con le API reali. CI, test, sicurezza e avvio integrato crescono durante il progetto; la fase 08 chiude l’integrazione dell’intera webapp. TSK-19 resta un plus facoltativo, distinto dai tre addizionali. Per l’avvio di ciascuna attività valgono i prerequisiti della tabella seguente e della scheda operativa.

I numeri delle fasi 00–10 e gli identificativi TSK hanno significati distinti. Le intestazioni e i richiami «Riferimento nel disegno» delle sezioni discorsive qui sotto corrispondono alle stesse fasi rappresentate nella mappa.

La mappa descrive un percorso previsto. Il [registro delle attività](tasks/BOARD.md) e [STATE](../context/STATE.md) conservano avanzamento e assegnazioni; le schede stabiliscono ciò che è autorizzato nel singolo incarico. **Le fasi 00–10 non sono i task. TSK-04 riguarda soltanto la riserva materiali nella fase 05; le fasi 06–10 richiedono task successivi distinti.**

| Fase del disegno | Servizi e backend | Frontend React | Verifiche e consegna |
| --- | --- | --- | --- |
| 00–02 · Preparare le basi | TSK-01, confini e ADR | Percorsi e mockup; toolchain da fissare in TSK-05 | Ambienti e contratti |
| 03 · Avviare le basi | TSK-02, bootstrap di Produzione | TSK-05, base React e accesso locale | TSK-07, prima CI |
| 04 · Gestire la commessa | TSK-03, creazione/lettura per ID | TSK-06, modulo e dettaglio | Contratto, Postman e browser |
| 05 · Riservare i materiali | TSK-04, riserva REST | TSK-08, richiesta ed esito materiali | Conflitti e due servizi reali |
| 06 · Lavorazioni e Qualità | TSK-09, lavorazioni; TSK-10, Qualità ed eventi | TSK-11, lavorazioni, verifiche e rilavorazioni | Identità dei pezzi, eventi ed errori |
| 07 · Fermi e ripristini | TSK-12, Manutenzione e US03 | TSK-13, macchine e ripianificazione | Eventi vecchi/duplicati e decisioni umane |
| 08 · Usare tutta la webapp | TSK-15, ingresso e stack completo | TSK-14, provider esterni e sessione completa | Percorsi end-to-end e riavvio |
| 09 · Addizionali | TSK-16, comunicazione ulteriore; TSK-17, Kubernetes; TSK-18, servizio terzo | Interfaccia già costruita, verificata sul nuovo ingresso | TSK-19, eventuale osservabilità come plus distinto |
| 10 · Dimostrare e spiegare | TSK-20, consegna finale | TSK-20, dimostrazione dei percorsi | Due storie, documenti ed evidenze |

TSK-01–04 conservano gli identificativi già presenti nel registro. **TSK-05–20 sono una proposta di scomposizione futura**, da formalizzare nel registro e nelle schede prima della presa in carico: non sono attività già assegnate o Pronte. Lo stato di TSK-03 resta quello del registro e della PR #7; questa revisione del piano non ne cambia i prerequisiti.

I numeri dei task identificano le attività, mentre le dipendenze determinano quando iniziarle. Per esempio, TSK-05 può preparare React dopo la definizione del primo contratto, anche prima dell'esecuzione di TSK-04. Non rinumeriamo TSK-04 solo per inserire un lavoro frontend.

## I task dopo TSK-04

Questa tabella rende visibile il lavoro ancora da preparare. I risultati possono essere ulteriormente suddivisi quando si scrive la scheda; i numeri futuri non sostituiscono il registro operativo.

| ID proposto | Risultato da realizzare | Dipendenze principali |
| --- | --- | --- |
| TSK-05 | Base React: componenti, layout, navigazione, client API e login locale Keycloak | Percorsi iniziali e primo contratto; toolchain/versioni e modalità di sessione definite nella scheda |
| TSK-06 | Modulo di creazione e dettaglio della commessa per ID, con stati di attesa ed errore | TSK-05; contratto TSK-03, poi API reale per la verifica dal browser |
| TSK-07 | CI con build e test automatici sulle PR e su main | Comandi reali di build; Docker disponibile per i test PostgreSQL quando introdotti |
| TSK-08 | Interfaccia della riserva: richiesta, conferma, conflitto e indisponibilità | TSK-05/06 e contratto/API di TSK-04 |
| TSK-09 | Pianificazione e completamento delle lavorazioni in Produzione | Prima commessa, disponibilità/compatibilità delle risorse e contratti pertinenti da definire |
| TSK-10 | Servizio Qualità, eventi di completamento/esito e ciclo di rilavorazione | TSK-09, contratti degli eventi, identità dei pezzi e strategia contro i duplicati |
| TSK-11 | Schermate delle lavorazioni, verifiche e decisioni di rilavorazione | Base React e contratti di TSK-09/10 |
| TSK-12 | Servizio Manutenzione, fermi/ripristini e collaborazione con Produzione | Contratti US03, proprietà dei dati delle macchine e regole di ripianificazione |
| TSK-13 | Schermate di stato macchine, segnalazione/ripristino e decisioni umane | TSK-05 e contratti di TSK-12 |
| TSK-14 | Completamento dell'accesso React: Google/GitHub tramite Keycloak, rinnovo/uscita e permessi | Accesso locale TSK-05; contratti di sessione e configurazione provider |
| TSK-15 | Frontend costruito, ingresso Nginx e stack completo in Compose production mode | Componenti e percorsi integrabili, poi completamento dei quattro servizi e dei provider |
| TSK-16 | Meccanismo di comunicazione ulteriore, con gRPC come candidato motivato | Scambio concreto scelto dal team; RabbitMQ resta nel nucleo |
| TSK-17 | Deploy Kubernetes/Minikube e verifica di rete e persistenza | Immagini e configurazione riproducibili; verticale stabile |
| TSK-18 | Integrazione utile con un servizio terzo non visto a lezione | Scelta esplicita di A03 e relativo contratto; Keycloak non contato automaticamente |
| TSK-19 | Eventuale osservabilità su un caso concreto | Plus da concordare; non necessario per iniziare la prima commessa |
| TSK-20 | Prova finale delle due storie, documentazione e presentazione coerenti | Percorsi di dominio, interfacce e deploy verificati; addizionali dichiarati con evidenze |

Frontend, CI e infrastruttura crescono durante il progetto. TSK-15 chiude lo stack completo, ma i primi collegamenti e le build delle immagini disponibili vanno verificati prima. Lo stesso vale per il login: l'accesso locale precede la prima API protetta dal browser; TSK-14 completa i provider esterni, non introduce per la prima volta l'autenticazione.

## Prima di ogni attività: capire che cosa stiamo per fare

Presentiamo con parole concrete il problema, il motivo per cui lo affrontiamo ora, il risultato visibile e le verifiche necessarie. Spieghiamo termini nuovi e operazioni manuali nel momento in cui servono. Quando proponiamo un prompt indichiamo il livello di ragionamento e le precauzioni pertinenti.

Il responsabile concordato sviluppa il proprio piano entro i vincoli condivisi; l'altro revisiona. Per lavorare contemporaneamente servono branch e checkout separati, basati su main aggiornato. Le scelte di contratto o di architettura che coinvolgono entrambi vanno concordate prima di essere applicate.

Le novità del corso diventano prima fonti e proposte. La loro presenza in una slide non autorizza automaticamente un ampliamento del task in corso.

## 00 · Condividere il progetto

**Riferimento nel disegno: fase 00, basi condivise.**

Mettiamo in comune le due storie da realizzare, il lessico del laboratorio e le responsabilità di Produzione, Magazzino, Qualità e Manutenzione. Progettazione e Commerciale forniranno i dati simulati previsti. Il requisito racconta che cosa deve accadere; un ADR spiega perché abbiamo scelto una soluzione.

Per il frontend ripartiamo dai percorsi e dai mockup della PR2: quali persone usano la webapp, quali informazioni devono vedere e quali azioni possono compiere. Prepariamo un elenco delle schermate necessarie alle storie, evitando di inventare funzioni estranee al prototipo.

**Risultato:** entrambi sanno spiegare il percorso dell'utente e trovare requisiti, decisioni e fonti. GitHub conserva il contesto operativo vicino al codice; Drive conserva materiali didattici e originali delle review, con collegamenti alla repository.

## 01 · Verificare i due computer

**Riferimento nel disegno: fase 01.**

Gli inventari TSK-01 descrivono che cosa è disponibile sui due PC e ciò che resta da verificare: Git, Java, IDE, Docker e strumenti per interrogare le API. Le evidenze sono distinte per persona; una prova su Ubuntu non certifica Windows.

Consideriamo anche la futura interfaccia: browser e strumenti di sviluppo, eventuale runtime JavaScript e gestore dei pacchetti richiesto dal framework che sceglieremo. La scelta del frontend non è già implicita nella disponibilità di Node: prima si decide lo strumento, poi si fissano versioni e comandi nel task pertinente.

**Risultato:** un punto di partenza conosciuto, con assenze e differenze annotate. Non serve installare subito tutte le tecnologie del corso.

## 02 · Fissare strumenti e contratti

**Riferimento nel disegno: fase 02.**

Le versioni backend accettate sono in [ADR-0003](adr/0003-versioni-bootstrap-proposta.md): Temurin Java 25, Spring Boot 4.2.0 e Maven 3.10.2 tramite Wrapper 3.3.4. La differenza rispetto al POM didattico è stata esaminata; gli esempi successivi non cambiano questi valori senza una decisione motivata.

Per il frontend il piano ora indica esplicitamente **React**, come direzione richiesta per l'interfaccia. TSK-05 dovrà fissare la toolchain concreta, le versioni di Node/React, l'eventuale TypeScript, lo strumento di build, la navigazione e le convenzioni grafiche. Questi dettagli non vengono dichiarati accettati dalla sola mappa. Definiamo come l'interfaccia parlerà con le API: campi, risposte, errori e permessi. Non occorre progettare in dettaglio tutte le schermate future: bastano accordi chiari sul primo percorso.

Prepariamo anche il modo di integrare il lavoro: branch brevi, revisione reciproca e controlli automatici. La CI è il processo che costruisce e verifica una modifica quando viene proposta. GitHub Actions è la soluzione proposta per questa repository; la configurazione concreta richiede un'attività dedicata.

**Risultato:** le persone possono lavorare su servizi e schermate senza dover interpretare accordi sottintesi. La configurazione concreta di React va formalizzata nella scheda frontend; migrazioni e dati della prima commessa seguono le decisioni e la preparazione di TSK-03.

## 03 · Avviare Produzione e la base React

**Riferimento nel disegno: fase 03. TSK-02 per Produzione; TSK-05 proposto per React; TSK-07 proposto per CI.**

Il bootstrap crea il primo servizio costruibile e avviabile. TSK-02 riusa lo scheletro iniziale, verifica Wrapper e plugin e prepara i due endpoint tecnici con sicurezza JWT e Keycloak locale. Le prove Linux/Windows e la revisione sono state completate; TSK-02 è conclusa e integrata su main, con evidenze nella [scheda](tasks/TSK-02-bootstrap-production.md).

TSK-05 propone una base React avviabile e costruibile: componenti riutilizzabili, layout, navigazione fra pagine, gestione dello stato dell'interfaccia e client HTTP verso le API Spring. Le props trasmettono dati ai componenti; gli hook gestiscono stato e interazioni dove servono. La scheda sceglierà toolchain e convenzioni senza introdurre dipendenze soltanto perché popolari.

L'accesso locale a Keycloak deve funzionare prima delle schermate che chiamano API protette. TSK-05 comprende quindi la configurazione del client browser e del percorso di sviluppo, con una scelta esplicita sulla gestione della sessione e senza segreti nel browser. Dati simulati di contratto permettono di costruire le schermate in anticipo; il collegamento reale resta da verificare. Questo lavoro ha una propria consegna e non amplia il bootstrap TSK-02 o il backend TSK-03.

Proponiamo di introdurre qui, o al più tardi all'avvio della fase 04, la prima pipeline di build e test. Deve richiamare le versioni e i comandi effettivi del progetto. L'esempio Java 21 nelle slide CI/CD illustra il processo e non sostituisce Java 25 accettato.

**Risultato:** il primo servizio è riproducibile sui due PC. La base dell'interfaccia e la CI, quando assegnate, hanno una consegna separata. Il controllo /health indica che il processo risponde; non attesta la disponibilità di database o servizi esterni.

## 04 · Gestire la commessa

**Riferimento nel disegno: fase 04. TSK-03 per le API; TSK-06 proposto per l'interfaccia React.**

Realizziamo la prima funzione utile: creare una commessa e leggerne i dati. Produzione riceve una richiesta, applica le regole, salva o recupera i dati e restituisce una risposta comprensibile. PostgreSQL conserva i dati; JPA collega gli oggetti Java alle tabelle. Le migrazioni descrivono come ricostruire e aggiornare lo schema: lo strumento va scelto esplicitamente.

TSK-06 comprende un modulo React di inserimento e la pagina di dettaglio della commessa creata o cercata per ID. Il contratto iniziale di TSK-03 offre soltanto POST e GET per ID: un elenco ricercabile richiede un successivo contratto API e non viene promesso da queste due operazioni. Deve mostrare caricamento, assenza di dati, errori dei campi, accesso negato e conferma del salvataggio. Si può costruire su risposte simulate del contratto e poi collegarlo alle API reali. Chiudiamo il percorso verificando dal browser che una commessa creata sia rileggibile.

Qui definiamo anche i permessi delle operazioni di dominio. Le linee guida richiedono ruoli differenziati e annotazioni di autorizzazione: inserirle e verificarle nel compito pertinente, mantenendo i controlli del servizio anche quando un pulsante è nascosto nell'interfaccia.

**Risultato:** un primo percorso utilizzabile. TSK-03 conserva il proprio perimetro di backend/persistenza/Postman; la consegna della fase completa comprende anche il lavoro frontend assegnato. Ai test delle regole e delle API affianchiamo una prova su PostgreSQL reale isolato; Le scelte di Testcontainers e migrazioni seguono l'ADR e il contratto preparati in TSK-03. Restano le richieste Postman riproducibili.

## 05 · Riservare i materiali

**Riferimento nel disegno: fase 05. TSK-04 per la riserva REST; TSK-08 proposto per le schermate React.**

Produzione e Magazzino collaborano per riservare i materiali richiesti dalla commessa. Una chiamata REST attende un esito: riserva accettata, disponibilità insufficiente o conflitto. Leggere una quantità disponibile non equivale a prenotarla: le richieste concorrenti devono rispettare una regola consistente.

Con TSK-08 aggiungiamo ai componenti React del percorso concordato l'azione di riserva e la visualizzazione del suo esito. Se il materiale non basta o Magazzino non risponde, la schermata deve spiegare che cosa è accaduto e quali azioni sono ammesse. Non mostrare una conferma mentre il backend sta ancora decidendo; evitare che un doppio clic generi effetti indebiti.

Definiamo contratto, tempi di attesa e recupero dei fallimenti, compreso l'eventuale rilascio di una riserva. Prima della consegna proviamo i due servizi con i propri dati e verifichiamo il primo avvio integrato dei componenti disponibili.

**Risultato:** una riserva reale e osservabile dall'interfaccia, con conflitti riproducibili. I test del contratto entrano quando esiste uno scambio concreto da proteggere; non serve adottare in anticipo tutte le librerie mostrate nel corso.

## 06 · Lavorazioni e Qualità

**Riferimento nel disegno: fase 06. TSK-09 proposto per lavorazioni; TSK-10 per Qualità; TSK-11 per React.**

TSK-09 prepara pianificazione e completamento delle lavorazioni, con decisioni esplicite su operatori, macchine e relativi dati. TSK-10 introduce il servizio Qualità e gli scambi concordati. Il completamento di una lavorazione produce un evento che Qualità può ricevere tramite RabbitMQ. Definiamo messaggi, stati e transizioni prima di collegare i servizi. Ogni servizio conserva i propri dati e deve gestire messaggi ripetuti e fallimenti.

TSK-11 realizza in React le viste delle lavorazioni da controllare e degli esiti e permette le azioni previste per il ruolo pertinente. Il responsabile della produzione mantiene la decisione sulla rilavorazione. Più controlli sullo stesso pezzo non creano nuovi manufatti: l'identità va conservata anche nelle schermate.

Gli eventi viaggiano fra servizi. Il browser legge gli stati attraverso le API; una notifica push o WebSocket sarebbe una scelta ulteriore da valutare. Stabiliamo quindi come aggiornare la vista senza rappresentare come immediatamente conclusa un'operazione asincrona.

**Risultato:** completamento, controllo ed eventuale rilavorazione sono dimostrabili. Proviamo duplicati, conferme di elaborazione e casi di errore. Un'eventuale outbox richiede una decisione motivata sulla finestra di guasto fra salvataggio e pubblicazione.

## 07 · Gestire fermi e ripristini

**Riferimento nel disegno: fase 07, percorso US03. TSK-12 proposto per Manutenzione; TSK-13 per React.**

Manutenzione registra il fermo e comunica a Produzione il cambiamento. La macchina non deve ricevere nuove assegnazioni incompatibili; i lavori interessati diventano visibili per la ripianificazione. Il ripristino permette nuove decisioni del responsabile, senza avviare automaticamente le lavorazioni.

TSK-13 realizza le schermate React che mostrano lo stato della macchina, il motivo del fermo e i lavori coinvolti secondo il contratto. Offre segnalazione, ripristino e decisioni consentite al ruolo effettivo. Dopo un evento, la vista deve distinguere fra informazione ricevuta, intervento ancora necessario ed esito finale.

**Risultato:** entrambi sanno seguire il percorso dal guasto alla decisione umana e spiegare i casi di eventi duplicati o vecchi. Le prove attraversano API, messaggi, persistenza e schermate coinvolte.

## 08 · Usare tutta la webapp

**Riferimento nel disegno: fase 08. TSK-14 proposto per completare login/sessione React; TSK-15 per lo stack completo. La fase chiude lavori iniziati nelle fasi 02–07.**

Colleghiamo i percorsi delle due storie in una webapp coerente: navigazione, login, ruoli e schermate dei quattro servizi. Completiamo gli stati di attesa ed errore, la leggibilità su schermi diversi e l'uso da tastiera delle azioni principali. Verifichiamo che informazioni e permessi siano coerenti passando da una pagina all'altra.

Il disegno finale prevede Keycloak con Google e GitHub come provider esterni. Definiamo e proviamo scadenza del token, uscita e rinnovo della sessione applicativa nel task di autenticazione del frontend. Il browser non custodisce segreti di client riservati; la gestione concreta del token richiede una scelta esplicita, senza presumere una modalità di memorizzazione.

Nginx fornisce l'ingresso HTTP e il frontend; Compose descrive l'avvio completo in modalità production. Gli indirizzi loopback e Keycloak start-dev del bootstrap sono comodità locali da adattare al deploy. Configurazioni, reti e dati persistenti devono sopravvivere ai riavvii previsti.

**Risultato:** il team avvia il verticale completo e percorre le due storie dal browser, compresi conflitti e accessi negati. I test end-to-end verificano l'intero percorso; build delle immagini, versioni e istruzioni di arresto sono riproducibili.

## 09 · Realizzare gli addizionali

**Riferimento nel disegno: fase 09. TSK-16/17/18 proposti per i tre addizionali; TSK-19 eventuale plus di osservabilità.**

Per l'obiettivo di voto pieno dettagliamo i tre addizionali delle linee guida: un ulteriore meccanismo di comunicazione, Kubernetes/Minikube e un servizio di terze parti non visto a lezione. RabbitMQ appartiene già al nucleo: gRPC è il candidato ulteriore da motivare su uno scambio utile. Il servizio terzo A03 è ancora da scegliere e Keycloak non viene contato automaticamente.

Kubernetes deve conservare le stesse funzioni e gli stessi permessi del verticale, anche se la dimostrazione locale usa il sottoinsieme ammesso dalle linee guida. Prepariamo manifest, configurazione, persistenza e verifiche di sostituzione dei Pod. Minikube è esplicitamente usato nel corso; impariamo kubectl e l'ispezione del cluster, anche tramite Headlamp se utile.

Il frontend continua a funzionare dall'indirizzo di ingresso previsto. Gli addizionali non giustificano nuove schermate prive di un caso d'uso: integriamo solo ciò che serve a mostrare l'estensione scelta.

**Risultato:** evidenze separate dei tre addizionali. Outbox/SAGA, streaming gRPC, Redis con repliche, WebSocket e osservabilità restano plus da concordare. Per l'osservabilità valutiamo log, metriche e tracce con OpenTelemetry su un caso concreto; citarlo nel piano non equivale ad averlo realizzato.

## 10 · Dimostrare e spiegare

**Riferimento nel disegno: fase 10. TSK-20 proposto per la consegna e la dimostrazione finale.**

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

La pipeline cresce con l'applicazione: prima build/test, poi immagini versionate e infine eventuale ambiente di prova integrato. Una consegna pronta al rilascio può mantenere una decisione umana; il deploy automatico production non è stato deliberato. Niente token reali nei log o negli export.

## Gli altri argomenti del corso

Gli esempi ufficiali servono anche a esercitare tecnologie che non hanno un ruolo utile nel verticale. Queste attività richiedono obiettivo, fonte e verifica distinti.

| Argomento | Dove prepararlo |
| --- | --- |
| Monolite, split, DDD e contratti REST | Fasi 00–05 e confronto con gli spike ufficiali |
| Java, Maven, Wrapper e Spring Boot | Fasi 01–04; versioni accettate negli ADR |
| PostgreSQL, JPA e migrazioni | Fase 04, poi dati privati dei servizi |
| RabbitMQ, eventi, idempotenza e fallimenti | Fasi 06–07 e verifica finale |
| React, componenti, props, hook, routing, client API e accessibilità | TSK-05/06/08/11/13/14 proposti nelle fasi 03–08; verifica finale alla 10 |
| Sicurezza, JWT, OAuth2/OIDC e provider esterni | Fasi 03–08, con permessi verificati a ogni nuova API |
| Docker, reti, volumi, Compose e Nginx | Introduzione progressiva; integrazione prima di completare tutto il dominio e chiusura alla 08 |
| CI/CD, test, immagini e infrastruttura versionata | Dalle fasi 03–04 alla consegna; strategie di rilascio anche come studio |
| gRPC e Protocol Buffers | Fase 09 se confermato; streaming come plus o esercitazione |
| Kafka e Redis | Laboratori sugli esempi correttamente abbinati; Redis Sala richiede Ordini/Pass in versione Kafka |
| 2PC, SAGA e outbox | Studio delle transazioni distribuite; eventuale plus motivato |
| Kubernetes, Minikube, kubectl e Headlamp | Fase 09 e pratica di ispezione |
| Log, metriche, tracce e OpenTelemetry | Studio nelle verifiche operative; possibile plus alla 09 |

Questa tabella è un piano di preparazione, non una certificazione di competenze già dimostrate. La [ricognizione](course-tooling.md) distingue fonti del corso e scelte del team.

## Riprendere il lavoro e controllare nuovi materiali

Prima di una nuova attività leggiamo STATE, registro e scheda, aggiorniamo il clone e verifichiamo le dipendenze. Si torna al coordinamento quando cambiano un contratto condiviso, il perimetro o una decisione; non serve interrompere ogni normale scelta esecutiva.

Dopo nuove lezioni e prima del task successivo controlliamo Moodle e registriamo data, materiali letti e conseguenze. L'ultima ricognizione è del 2 dicembre: sono ancora da ricontrollare la sintesi CI/CD promessa dalla docente, gli approfondimenti sull'osservabilità e gli slot delle review. Il monitoraggio non è automatico.

La conclusione verificata di TSK-02 soddisfa la dipendenza dal bootstrap. Per iniziare TSK-03 fanno fede il registro e la preparazione della PR #7 approvata e integrata: questo aggiornamento del piano non ne cambia lo stato e non ne amplia le API.

Riferimenti React consultati il 2 dicembre 2026: [concetti iniziali](https://react.dev/learn) e [creazione di un'applicazione](https://react.dev/learn/creating-a-react-app). Sono fonti per preparare il frontend, non una scelta automatica di framework, versioni o librerie.

