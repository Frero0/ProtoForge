---
stato: ricognizione
aggiornato: 2027-01-02
---
# Tecnologie del corso e strumenti per la dimostrazione

## Regola del team del 15 dicembre 2026

Ogni tecnologia o strumento che la docente mostra o usa a lezione sarà impiegato nel progetto. Si programma in una fase successiva della [sequenza](project-sequence.md#gli-altri-argomenti-del-corso), con task ed evidenza attesa, e non si anticipa nel task in corso. Restano esclusi i soli concetti senza strumento, come quelli della sezione Legacy Architectures, che sono studio per l'orale. La [ricognizione del 15 dicembre](course-updates/2026-12-15.md) riporta la decisione e l'esito del confronto con il piano.

Impiegare una tecnologia non significa inserirla nel flusso principale: i limiti documentati sotto restano validi.

### Eccezione del 2 gennaio 2027: Spring Cloud Contract

**Spring Cloud Contract non si usa.** È un'eccezione motivata alla regola qui sopra, decisa da Federico: si tiene solo Pact, se la docente non mostra i due strumenti da usare insieme. Le slide CI/CD, p. 20, li citano come esempi **alternativi** di formato eseguibile per i contratti guidati da chi consuma. Pact copre già i due scambi che ne hanno bisogno: gli eventi, da TSK-10, e gRPC, da TSK-16.

**La differenza, da saper spiegare all'orale.** Con Pact il contratto nasce dai test di chi consuma, che scrive ciò che gli serve; chi risponde dimostra poi di fornirlo. Con Spring Cloud Contract il contratto è un file scritto a parte, di solito accanto al codice di chi risponde: da lì si generano i test di chi risponde e un finto servizio con cui provare chi consuma.

## Aggiornamento del 26 dicembre

La [ricognizione del 26 dicembre](course-updates/2026-12-26.md) censisce gli esempi del corso su circuit breaker, Resilience4j e Istio, letti e non eseguiti, e riporta le decisioni sull'ordine dei task. La compatibilità con le versioni di ProtoForge si verifica nelle schede.

## Aggiornamento del 2 dicembre

La [nuova ricognizione](course-updates/2026-12-02.md) integra questo inventario storico con le slide Kubernetes complete e la nuova sezione CI/CD: livelli di test, GitHub Actions, Testcontainers, rilascio e osservabilità. Contiene l'impatto proposto su TSK-03 e i limiti del controllo; non modifica gli stati dei task né le decisioni accettate.

## Metodo e limiti
Verificati il 27 novembre: contenuti delle sezioni Moodle TAASS 3771, POM ufficiale della fase Docker e dispense originali indicate in [SOURCES](../context/SOURCES.md), SRC-07–11.
Le registrazioni non sono state visionate; non sono state compilate tutte le versioni degli esempi. Questa ricognizione non certifica la copertura integrale di ogni lezione o domanda orale.
Distinguere obblighi delle linee guida, scelte della PR2 e strumenti presenti nel corso: un argomento spiegato non diventa automaticamente un servizio di ProtoForge, ma riceve un task pianificato secondo la regola.

## Riscontro e uso previsto
| Tecnologia / strumento | Riscontro nelle fonti | Applicazione o dimostrazione da preparare |
| --- | --- | --- |
| Java, Spring Boot, Maven | POM Docker SRC-09: Java 25, Boot 4.1.1, Web MVC e Data JPA | Versioni proposte per il bootstrap; verificare compatibilità e wrapper nei due ambienti. Spiegare build, package, avvio e dipendenze |
| PostgreSQL | Dipendenza nel POM; esempi Docker A pp. 18–21 | Dati posseduti dal servizio, connessioni, persistenza e isolamento. Il client SQL preciso è una scelta del team |
| REST / HTTP | Sezione REST e successive applicazioni split | Contratti, metodi, codici di stato, validazione e fallimenti; verifiche tramite Postman |
| Docker CLI, Docker Desktop, reti | Docker A pp. 9–11; Docker B pp. 6–15; sezione 9 | Build immagini, container, porte, reti, volumi, log e arresto. Desktop è in uso sul PC Windows; non è una dipendenza del progetto per chi usa la CLI |
| Docker Compose | Esempi e materiali della sezione 9 | Avvio coordinato e configurazione riproducibile: infrastruttura locale nello sviluppo, stack completo in production con TSK-15 |
| Nginx | Indicazioni sugli esempi split/frontend nella sezione 9 | Ingresso HTTPS e frontend in container; asset statici, proxy e percorso della richiesta. Scelta registrata nell'[ADR-0011](adr/0011-stack-production-proposta.md) e realizzata con TSK-15 |
| RabbitMQ e management UI | Sezione 11; RabbitMQ Part B p. 2, porta 15672 | Eventi del verticale (TSK-10, TSK-12); osservare exchange, queue, binding, consumer e messaggi. Capire ack, ridelivery e duplicati |
| gRPC e Protocol Buffers | Sezione 10, inclusi streaming; dispense gRPC A/B | Contratto .proto, stub e tipi di chiamata: lettura unaria della specifica in TSK-16 ([ADR-0012](adr/0012-comunicazione-grpc-proposta.md)), streaming in TSK-23. Esempi del corso `sf-tavoli-grpc` e `sf-ordini-grpc` letti in parte e non eseguiti (SRC-40) |
| Kafka | Sezione 11: codice di esempio logger e materiali Kafka | Laboratorio pianificato in TSK-22: topic, partizioni, offset e consumer group sull'esempio ufficiale; consumer scalato con chiave di partizione. Non è un plus del progetto |
| Redis | Sezione 12: esempio abbinato a versioni Kafka di Ordini e Pass | Laboratorio pianificato in TSK-22: stato e deduplicazione nell'esempio corretto, poi Redis condiviso fra più repliche; non è un plus del progetto. Non mischiare automaticamente branch RabbitMQ e Kafka |
| Idempotenza, outbox, 2PC/saga | Sezione 12, dispense e registrazioni indicate | Idempotenza e decisione sull'outbox in TSK-10; saga e 2PC con evidenze in TSK-23. Spiegare failure window e compromessi |
| Kubernetes, Minikube, kubectl e Headlamp | Sezione 13 riletta il 2/12: PDF completo, 31 pagine, aggiornamento 30/11 | TSK-17: manifest, configurazione, storage persistente, rete, Ingress, Job/CronJob e ispezione dei Pod anche con Headlamp |
| CI/CD e GitHub Actions | Nuova sezione 14, slide del 30/11 pp. 7–12 e 22–26 | Build/test su PR e main in TSK-07; immagini versionate in TSK-15; strategie di rilascio dimostrate in TSK-17 |
| JUnit, Mockito, Spring Boot Test/MockMvc, WireMock, H2, Testcontainers | Slide CI/CD pp. 13–19 | Distinguere regole isolate, servizio e infrastruttura reale. Testcontainers/PostgreSQL da TSK-03; H2 come test rapido in TSK-10, senza sostituire PostgreSQL; WireMock in TSK-21. Non introdurre tutte le dipendenze in blocco |
| Pact e Spring Cloud Contract | Slide CI/CD pp. 20–21 | Test dei contratti negli scambi concreti fra componenti: Pact per gli eventi in TSK-10; Pact con il plugin per gRPC in TSK-16. Spring Cloud Contract **non si usa**: [eccezione del 2 gennaio 2027](#eccezione-del-2-gennaio-2027-spring-cloud-contract) |
| Log, metriche, tracce e OpenTelemetry | Slide CI/CD p. 27; osservabilità nei plus delle linee guida | TSK-19, previsto: una richiesta seguita fra servizi su un caso concreto |
| Timeout, retry, bulkhead, circuit breaker, fallback, Resilience4j | Sezione 16, slide del 10 e 11/12; esempi GitLab `circuit-breaker` (SRC-35), con circuit breaker e timeout ma senza retry, bulkhead e fallback | TSK-21, dopo TSK-17, a partire dalla chiamata Produzione→Magazzino; fallback e stato in attesa decisi nella scheda |
| Service mesh e Istio | Sezione 16, slide del 10 e 11/12; esempio GitLab `kubernetes`, versione `4.0-istio` (SRC-35) | Ultima tappa di TSK-17: Istio installato e un circuit breaker fra Produzione e Magazzino; se le risorse del PC non bastano, confronto documentato e motivato. Confronto con la libreria completato in TSK-21 |
| Postman | Richiesta esplicita del team; non trovata una risorsa dedicata nelle sezioni lette | Usare collection riproducibili per le API effettive; [criteri](testing/postman.md). Non viene dichiarato confermato l'uso orale da parte della docente |
| Spring Security, JWT, OAuth2 / provider esterni | Linee guida progetto SRC-04; PR2 | Trattare autenticazione e autorizzazione fin dall'incremento pertinente. Keycloak è la scelta progettuale della PR2, non verificata come strumento mostrato dalla docente |
| Gotenberg, servizio di terze parti | **Non visto a lezione**: è ciò che chiede l'addizionale A03 delle linee guida | Rapporto di collaudo in PDF con [TSK-18](tasks/TSK-18-rapporto-collaudo.md); scelta e alternative nell'[ADR-0013](adr/0013-rapporto-collaudo-gotenberg-proposta.md). Saper spiegare perché è di terze parti, perché non è un quinto microservizio e che cosa succede quando è spento |
| Migrazioni DB, eventuale Flyway | Proposta di organizzazione del progetto | Scegliere e motivare; Flyway non risulta dal POM Docker ispezionato e non viene presentato come tecnologia del corso confermata |

## Versioni e dipendenze fra esempi
Le prime guide degli spike riportano Java 21; il POM della fase Docker ispezionato dichiara Java 25 / Boot 4.1.1. Conservare la provenienza quando si confrontano versioni diverse.
Moodle indica sf-infrastructure 2.0.0 da installare per determinati esempi RabbitMQ. È una dipendenza di quegli esempi, non una libreria da aggiungere automaticamente a ProtoForge.
Moodle associa Redis alle versioni Kafka di Ordini e Pass; consultare le istruzioni della specifica combinazione prima di eseguirla.

## Preparazione all'orale
Per ogni componente effettivamente usato, entrambi devono saper spiegare scopo, configurazione, contratto, un caso riuscito e un fallimento, ed eseguire la dimostrazione.
Le tecnologie del corso senza un ruolo utile nel verticale si impiegano in laboratori pianificati (TSK-22, TSK-23): esercizi riproducibili su branch o directory dedicati, con la versione dell'esempio ufficiale citata. Diventano lavoro quando la scheda è pronta; non sono già disponibili. I concetti senza strumento, come quelli della sezione Legacy Architectures, restano studio per l'orale.
Postman, interfaccia RabbitMQ e CLI Docker accompagnano la demo del verticale. Un client SQL e gli strumenti di rete del browser possono aiutare l'ispezione, ma la loro marca non è prescritta dalle fonti controllate.
Kafka, Redis o un'altra comunicazione entrano nel flusso principale solo se un requisito concordato lo richiede, non per elencare più dipendenze. Altrimenti si impiegano nei laboratori pianificati, che restano evidenze distinte dal verticale.

## Evidenze ancora da produrre
Al 27 novembre nessuna collection reale, esecuzione di laboratorio o demo applicativa era stata verificata. Per gli esiti successivi consultare il [registro](tasks/BOARD.md) e le schede: l'inventario storico non sostituisce le evidenze di TSK-02 nella relativa PR. Pianificare le relative attività nel [registro](tasks/BOARD.md), con fonte, obiettivo e criteri osservabili.
