---
stato: piano-operativo
aggiornato: 2026-11-27
---
# Come costruiremo ProtoForge

Questa guida racconta il percorso che seguiremo, dalla preparazione dei computer fino alla dimostrazione finale. Serve a capire dove siamo, perché affrontiamo un certo lavoro e quale risultato ci permette di proseguire.

L'ordine è coerente con il [verbale della chiamata](meetings/2026-11-27-verbale.md), con i [requisiti del progetto](requirements/README.md) e con la [ricognizione dei materiali del corso](course-tooling.md). Il [registro delle attività](tasks/BOARD.md) indica chi svolge ciascun compito e a che punto è; la [roadmap](roadmap.md) ne conserva gli obiettivi generali.

Le tappe coprono il percorso progettuale e gli argomenti individuati nei materiali controllati il 27 novembre 2026. Non sono ancora l'elenco di ogni singola modifica al codice: suddivideremo ciascuna tappa in attività precise prima di iniziarla. Le registrazioni delle lezioni non sono state visionate integralmente, quindi la ricognizione non certifica ogni dettaglio spiegato oralmente. Eventuali nuovi materiali andranno confrontati con il piano.

## La mappa delle fasi

![Mappa di ProtoForge: preparazione, nucleo applicativo, flussi di dominio e consegna, con lavori trasversali ed esercitazioni del corso](assets/protoforge-project-map.svg)

[Apri la mappa a piena dimensione](assets/protoforge-project-map.svg).

I numeri indicano l'ordine delle fasi; i quattro rami aiutano a riconoscere i grandi momenti del progetto. La fascia azzurra raccoglie i lavori che ci accompagneranno durante lo sviluppo: interfaccia, sicurezza, verifiche e documentazione. In fondo sono separate le esercitazioni sugli altri argomenti del corso.

La mappa riassume il piano del 27 novembre 2026 e il suo punto di partenza. Lo stato operativo aggiornato resta in [STATE](../context/STATE.md) e nel [registro delle attività](tasks/BOARD.md); le spiegazioni delle singole tappe continuano qui sotto.

## Prima di ogni attività: capire che cosa stiamo per fare

Prima di proporre un prompt o avviare un lavoro, spieghiamo in modo discorsivo il problema da risolvere, perché è il momento di affrontarlo e che cosa dovrà essere visibile alla fine. Precisiamo anche che cosa deve essere già disponibile, chi se ne occupa e come verificheremo il risultato.

Se sono necessarie operazioni manuali, come aprire una pagina di configurazione o provare una richiesta in Postman, le presentiamo nel momento in cui servono, con indicazioni concrete. I termini tecnici vengono introdotti spiegandone il significato. Quando proponiamo un prompt indichiamo anche il livello di ragionamento consigliato e le precauzioni pertinenti.

Ciascun responsabile può formulare la propria richiesta e costruire il piano con il proprio strumento. Non serve ricevere un prompt preparato dall'altro componente. Le normali scelte esecutive rientrano nell'attività autorizzata; le decisioni che cambiano il progetto condiviso richiedono coordinamento.

## Il percorso, una tappa alla volta

### 0. Mettere in comune le decisioni

La base documentale è disponibile su main: contiene il verbale, le regole di lavoro e le decisioni già concordate. Questa fase serve a far trovare a entrambi lo stesso punto di partenza, anche aprendo una sessione nuova.

Il codice verrà realizzato nelle tappe successive. Un documento che descrive un comportamento non dimostra ancora che quel comportamento funzioni.

### 1. Capire che cosa abbiamo sui nostri computer

Il primo lavoro è osservare i due ambienti: sistema operativo, Java, Git, Docker e gli altri strumenti disponibili. Registriamo anche ciò che manca o non funziona. Questo evita di cominciare a sviluppare e scoprire dopo che uno dei due non riesce a eseguire il progetto.

L'attività comune è TSK-01. Le schede di [Federico](tasks/TSK-01-FE-ambiente.md) e [Davide](tasks/TSK-01-DA-ambiente.md) separano i risultati in due documenti, uno per macchina. Ciascuno controlla il proprio ambiente e l'altro ne revisiona il resoconto.

In questa tappa raccogliamo informazioni: non è necessario installare subito tutto. Il lavoro si svolge sul computer della persona interessata; un controllo svolto su un ambiente remoto non descrive automaticamente il suo PC.

### 2. Scegliere una configurazione comune

Confrontiamo i due inventari e fissiamo le versioni da usare. Dobbiamo risolvere la differenza fra Spring Boot 4.2 riportato nel verbale e 4.1.1 riportato nel POM del corso usato come riferimento. Il POM è il file che dichiara le dipendenze e la configurazione di costruzione di un'applicazione Maven.

Definiamo anche il Maven Wrapper: sono i file che permettono al progetto di richiamare una versione precisa di Maven, rendendo la costruzione più riproducibile sulle due macchine. Registriamo fonti, versioni scelte ed eventuali problemi.

Prima di passare al codice, controlliamo che le responsabilità dei quattro servizi e la proprietà dei dati siano comprensibili. È il legame con DDD: l'organizzazione del software deve riflettere attività e concetti del laboratorio. Le decisioni condivise restano negli ADR, i documenti che ne spiegano motivazioni e conseguenze.

### 3. Avviare il primo servizio di Produzione

Qui comincia il primo sviluppo applicativo, previsto da TSK-02. Prepariamo una base di Produzione che si possa costruire e avviare seguendo istruzioni ripetibili. Questo passaggio viene chiamato bootstrap.

Stabiliamo quale verifica tecnica eseguire e quale comportamento di sicurezza osservare. Gli accessi pubblici devono essere intenzionali; le future funzioni di business non diventano pubbliche per una configurazione dimenticata.

Il risultato atteso è piccolo ma concreto: entrambi devono riuscire a riprodurre costruzione e avvio. L'incaricato va ancora concordato; il task diventa pronto quando le questioni della tappa precedente e il perimetro della verifica sono risolti.

### 4. Realizzare una prima funzione utile: la commessa

Una volta avviato il servizio, realizziamo la creazione e la lettura di una commessa. È il primo percorso completo all'interno di Produzione: una richiesta entra, viene controllata, produce o legge dati e restituisce una risposta.

Qui entrano PostgreSQL e il collegamento fra oggetti Java e dati persistenti tramite JPA. Definiamo le migrazioni, cioè le modifiche versionate che permettono di ricostruire lo schema del database. Il prodotto da usare per gestirle non è ancora stato scelto: Flyway resta una proposta.

Proviamo le API anche con Postman, preparando richieste riutilizzabili e controllando risultati corretti, errori e permessi. Le API sono i punti attraverso cui un altro programma può chiedere un'operazione al servizio. La tappa corrisponde a TSK-03.

### 5. Far collaborare Produzione e Magazzino

Introduciamo Magazzino e la riserva dei materiali. Produzione invia una richiesta REST e attende un esito: deve sapere se la prenotazione è stata accettata oppure se esiste un conflitto.

La verifica della disponibilità e la prenotazione devono rispettare richieste concorrenti. Chiariamo anche come rilasciare una riserva se il lavoro successivo fallisce e come comportarci quando un servizio non risponde.

Questa fase, collegata a TSK-04, dimostra la prima collaborazione fra due servizi, ciascuno proprietario dei propri dati. Il contratto descrive quali richieste, risposte ed errori possono scambiarsi.

### 6. Aggiungere i controlli di Qualità tramite eventi

Quando una lavorazione è completata, altri componenti devono poterne conoscere l'esito senza dipendere tutti da una chiamata immediata. RabbitMQ distribuisce questi messaggi, che descrivono fatti avvenuti.

Costruiamo il percorso fra completamento, verifica della qualità, conformità ed eventuale rilavorazione. La rilavorazione riguarda lo stesso pezzo: una nuova verifica non deve aumentare il numero di manufatti.

Definiamo prima dell'integrazione che cosa succede se un messaggio arriva due volte, non viene elaborato o viene pubblicato dopo il salvataggio dei dati. Un'operazione idempotente gestisce una ripetizione senza ripetere indebitamente l'effetto. Anche la conferma di elaborazione, chiamata ACK, deve avere un momento preciso.

### 7. Gestire fermo e ripristino delle macchine

Introduciamo Manutenzione e completiamo US03. Un fermo impedisce nuove assegnazioni alla macchina e segnala i lavori da ripianificare. Il ripristino consente al responsabile di prendere nuove decisioni, senza riavviare automaticamente le lavorazioni.

Proviamo anche messaggi duplicati o ricevuti in un ordine diverso da quello atteso. Il risultato deve rispettare le regole del laboratorio anche quando le comunicazioni non arrivano nel caso ideale.

### 8. Completare l'esperienza d'uso e l'avvio dell'intero sistema

L'obiettivo è utilizzare il progetto dal frontend, cioè l'interfaccia nel browser, passando attraverso Nginx e raggiungendo i servizi corretti. Completiamo login, ruoli e accessi alle risorse. Il disegno concordato usa Spring Security, JWT e Keycloak con Google e GitHub come provider esterni.

Il JWT è un token che il servizio verifica per riconoscere identità e autorizzazioni. Keycloak gestisce il percorso di autenticazione previsto; il servizio deve comunque applicare i propri controlli.

Completiamo anche Docker Compose, che descrive come avviare insieme i componenti necessari. La dimostrazione finale richiede la configurazione prevista per l'esecuzione del progetto, distinta dalle comodità usate solo durante lo sviluppo.

Questa tappa conclude l'integrazione: frontend, sicurezza e infrastruttura iniziano già prima, con attività circoscritte. Non si rimandano tutti a quando i quattro servizi saranno terminati.

### 9. Realizzare gli addizionali concordati

Dopo un nucleo stabile, definiamo le estensioni per l'obiettivo di valutazione. La voce “gRPC/rabbit” del verbale va precisata: RabbitMQ è già usato nel nucleo. Un'eventuale integrazione gRPC deve introdurre una comunicazione ulteriore e utile. Protocol Buffers ne descrive i messaggi tramite file .proto.

Affrontiamo Kubernetes, che gestisce l'esecuzione di applicazioni in container, e Minikube come ambiente locale per esercitarlo. Va ancora scelto anche il servizio terzo A03 richiesto dalle linee guida consultate; Keycloak non si conta automaticamente per questo requisito.

Outbox e SAGA restano plus da concordare. L'outbox aiuta a collegare il salvataggio locale alla successiva pubblicazione di un evento. Una SAGA coordina una sequenza di operazioni distribuite e le eventuali compensazioni. Sceglierle richiede un caso concreto e verifiche dei fallimenti.

### 10. Preparare la dimostrazione e la discussione

Ripercorriamo le due storie, i casi di errore, gli accessi negati e l'avvio sull'altra macchina. Aggiorniamo presentazione, schemi e documenti affinché descrivano ciò che il software fa realmente.

Entrambi devono saper spiegare responsabilità, dati e comunicazioni e usare gli strumenti della demo. La preparazione all'orale accompagna lo sviluppo, mentre questa tappa serve a controllare insieme la coerenza dell'intero lavoro.

## Come copriremo gli altri argomenti del corso

Il progetto usa molte tecnologie viste a lezione, ma alcuni argomenti richiedono esercitazioni dedicate quando non hanno un ruolo utile nel percorso principale.

Per Kafka prepareremo un'attività sugli esempi ufficiali che permetta di seguire il flusso degli eventi e capire come vengono consumati. Per Redis useremo la combinazione corretta indicata nei materiali: gli esempi lo associano alle versioni Kafka di Ordini e Pass. Queste esercitazioni devono ancora essere definite e assegnate.

Lo streaming gRPC richiede una prova specifica, perché riguarda uno scambio di più messaggi nel tempo. Studieremo inoltre 2PC, il coordinamento di una transazione in due fasi, e lo confronteremo con le strategie affrontate per le operazioni distribuite. La loro presenza nel programma non equivale a una decisione di usarli tutti nel backend.

Anche gli esempi monolitici e la successiva separazione in servizi servono a comprendere le scelte architetturali. Li useremo come riferimenti didattici; ProtoForge segue il disegno a quattro servizi già concordato.

La copertura prevista può essere letta così:

| Argomento | Dove lo affrontiamo |
| --- | --- |
| Requisiti, DDD, confini e modelli del dominio | Preparazione e progettazione dei casi d'uso; documenti aggiornati durante lo sviluppo |
| Java, Spring Boot, Maven e Wrapper | Verifica degli ambienti, configurazione comune e primo servizio |
| PostgreSQL, JPA e migrazioni | Prima commessa e poi dati privati dei singoli servizi |
| REST e Postman | Prime API, riserva materiali e verifiche successive |
| RabbitMQ, messaggi duplicati e idempotenza | Qualità e Manutenzione; prove dei fallimenti |
| Docker, Compose, reti, volumi e log | Introduzione progressiva delle dipendenze e avvio dell'intero sistema |
| Nginx e frontend | Attività parallele dopo i primi contratti; integrazione completa |
| Spring Security, JWT, OAuth2/OIDC e Keycloak | Sicurezza progressiva, ruoli e login esterni; requisiti del progetto e disegno PR2 |
| gRPC, Protocol Buffers e streaming | Addizionale da definire per gRPC; esercitazione dedicata per lo streaming |
| Kafka e Redis | Esercitazioni sugli esempi ufficiali, ancora da organizzare |
| Outbox, SAGA e 2PC | Analisi delle operazioni distribuite; plus o esercitazioni secondo la scelta esplicita |
| Kubernetes e Minikube | Estensione dopo un nucleo stabile |
| Documentazione, schemi, deploy e discussione | Aggiornamento continuo e verifica finale |

Questa tabella indica dove preparare ciascun argomento, non certifica una competenza già verificata. I dettagli delle fonti e le distinzioni fra materiali del corso e scelte del team restano in [course-tooling.md](course-tooling.md).

## Strumenti pratici, controlli e lavoro in parallelo

Oltre al codice, useremo Postman per inviare richieste e osservare le risposte, l'interfaccia di gestione di RabbitMQ per seguire code e messaggi e la CLI Docker per controllare container, reti e log. Docker Desktop compare negli esempi e può offrire un'interfaccia grafica. Un client SQL e gli strumenti di rete del browser aiutano a ispezionare dati e richieste; il prodotto preciso va scelto dal team.

Prima di chiudere un incremento, verifichiamo il comportamento previsto, gli errori pertinenti, i permessi e le istruzioni per ripetere la prova. Per gli scambi fra servizi aggiungiamo le verifiche su indisponibilità e duplicati necessarie al caso. Test e documentazione crescono insieme al codice.

Le attività possono procedere in parallelo quando confini e contratti sono chiari. Ciascuno usa il proprio clone e un branch dedicato creato da main aggiornato. Il responsabile coordina il proprio compito e l'altro revisiona le modifiche prima dell'integrazione.

Le operazioni manuali future, come installare ciò che manca, configurare i provider esterni o importare una collection Postman, saranno spiegate nelle schede pertinenti. Per iniziare adesso bastano le due schede di inventario: ragionamento medio per il rilievo, alto se emerge un problema di compatibilità che richiede analisi.
