---
stato: ricognizione
aggiornato: 2026-11-27
---
# Tecnologie del corso e strumenti per la dimostrazione

## Metodo e limiti
Verificati il 27 novembre: contenuti delle sezioni Moodle TAASS 3771, POM ufficiale della fase Docker e dispense originali indicate in [SOURCES](../context/SOURCES.md), SRC-07–11.
Le registrazioni non sono state visionate; non sono state compilate tutte le versioni degli esempi. Questa ricognizione non certifica la copertura integrale di ogni lezione o domanda orale.
Distinguere obblighi delle linee guida, scelte della PR2 e strumenti presenti nel corso: un argomento spiegato non diventa automaticamente un servizio di ProtoForge.

## Riscontro e uso previsto
| Tecnologia / strumento | Riscontro nelle fonti | Applicazione o dimostrazione da preparare |
| --- | --- | --- |
| Java, Spring Boot, Maven | POM Docker SRC-09: Java 25, Boot 4.1.1, Web MVC e Data JPA | Versioni proposte per il bootstrap; verificare compatibilità e wrapper nei due ambienti. Spiegare build, package, avvio e dipendenze |
| PostgreSQL | Dipendenza nel POM; esempi Docker A pp. 18–21 | Dati posseduti dal servizio, connessioni, persistenza e isolamento. Il client SQL preciso è una scelta del team |
| REST / HTTP | Sezione REST e successive applicazioni split | Contratti, metodi, codici di stato, validazione e fallimenti; verifiche tramite Postman |
| Docker CLI, Docker Desktop, reti | Docker A pp. 9–11; Docker B pp. 6–15; sezione 9 | Build immagini, container, porte, reti, volumi, log e arresto. Desktop è interfaccia didattica, non dipendenza obbligatoria se si usa CLI |
| Docker Compose | Esempi e materiali della sezione 9 | Avvio coordinato e configurazione riproducibile; verificare i comandi quando introdotti |
| Nginx | Indicazioni sugli esempi split/frontend nella sezione 9 | Ingresso HTTP e frontend in container; asset statici, proxy e percorso della richiesta. Scelta finale da registrare |
| RabbitMQ e management UI | Sezione 11; RabbitMQ Part B p. 2, porta 15672 | Eventi del verticale; osservare exchange, queue, binding, consumer e messaggi. Capire ack, ridelivery e duplicati |
| gRPC e Protocol Buffers | Sezione 10, inclusi streaming; dispense gRPC A/B | Spiegare contratto .proto, stub e tipi di chiamata; integrazione nel progetto da deliberare oppure esempio isolato da riprodurre |
| Kafka | Sezione 11: codice di esempio logger e materiali Kafka | Conoscere topic, partizioni, offset e consumer group; decidere eventuale laboratorio separato o requisito addizionale utile |
| Redis | Sezione 12: esempio abbinato a versioni Kafka di Ordini e Pass | Studiare stato e deduplicazione nell'esempio corretto; non mischiare automaticamente branch RabbitMQ e Kafka |
| Idempotenza, outbox, 2PC/saga | Sezione 12, dispense e registrazioni indicate | Spiegare failure window e compromessi; usare le garanzie necessarie al verticale, concordando esplicitamente eventuale outbox |
| Kubernetes | Sezione 13: introduzione e parte A aggiornata al 26 novembre | Preparare concetti e dimostrazione pratica proporzionata; integrazione finale dipende dall'obiettivo di valutazione |
| Postman | Richiesta esplicita del team; non trovata una risorsa dedicata nelle sezioni lette | Usare collection riproducibili per le API effettive; [criteri](testing/postman.md). Non viene dichiarato confermato l'uso orale da parte della docente |
| Spring Security, JWT, OAuth2 / provider esterni | Linee guida progetto SRC-04; PR2 | Trattare autenticazione e autorizzazione fin dall'incremento pertinente. Keycloak è la scelta progettuale della PR2, non verificata come strumento mostrato dalla docente |
| Migrazioni DB, eventuale Flyway | Proposta di organizzazione del progetto | Scegliere e motivare; Flyway non risulta dal POM Docker ispezionato e non viene presentato come tecnologia del corso confermata |

## Versioni e dipendenze fra esempi
Le prime guide degli spike riportano Java 21; il POM della fase Docker ispezionato dichiara Java 25 / Boot 4.1.1. Conservare la provenienza quando si confrontano versioni diverse.
Moodle indica sf-infrastructure 2.0.0 da installare per determinati esempi RabbitMQ. È una dipendenza di quegli esempi, non una libreria da aggiungere automaticamente a ProtoForge.
Moodle associa Redis alle versioni Kafka di Ordini e Pass; consultare le istruzioni della specifica combinazione prima di eseguirla.

## Preparazione all'orale
Per ogni componente effettivamente usato, entrambi devono saper spiegare scopo, configurazione, contratto, un caso riuscito e un fallimento, ed eseguire la dimostrazione.
Per gli altri argomenti del corso, concordare piccoli esercizi riproducibili su branch o directory dedicati, citando la versione dell'esempio ufficiale. La loro realizzazione richiede attività assegnate; non sono già disponibili.
Postman, interfaccia RabbitMQ e CLI Docker accompagnano la demo del verticale. Un client SQL e gli strumenti di rete del browser possono aiutare l'ispezione, ma la loro marca non è prescritta dalle fonti controllate.
Non aggiungere Kafka, Redis o un'altra comunicazione al flusso principale solo per elencare più dipendenze: l'eventuale adozione deve soddisfare un requisito concordato. Lo studio pratico può usare esempi separati.

## Evidenze ancora da produrre
Nessuna collection reale, esecuzione di laboratorio o demo applicativa è ancora stata verificata. Pianificare le relative attività nel [registro](tasks/BOARD.md), con fonte, obiettivo e criteri osservabili.
