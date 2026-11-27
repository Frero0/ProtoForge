---
stato: corrente
aggiornato: 2026-11-27
---
# Stato corrente

## Fase
Preparazione documentale completata per la chiamata del 27 novembre alle 14:30, Europe/Rome.
La chiamata non è ancora verbalizzata. Non risultano implementazioni applicative, build, test automatici o ambienti di esecuzione.

## Base di collaborazione
main è il branch condiviso. Federico e Davide creano da main aggiornato branch dedicati alle attività e propongono l'integrazione su main tramite PR. Le modifiche al verbale già presenti su main restano la versione corrente.

## Decisioni già autorizzate
Organizzazione del contesto nel repository e Codex come strumento principale; CLAUDE.md importa AGENTS.md per l'uso occasionale di Claude Code.
È richiesto l'uso di Postman per verifiche e dimostrazioni delle API. Il lavoro individuale parte da attività assegnate e regole comuni, senza richiedere prompt preparati da un altro membro.
Vedere [ADR-0001](../docs/adr/0001-contesto-e-collaborazione.md).

## Base progettuale
Il verticale descritto in PR2 comprende quattro servizi di dominio e US02/US03.
Le scelte tecniche ancora proposte sono in [ADR-0002](../docs/adr/0002-struttura-backend-proposta.md).
Riferimento indicato: ultima PR2 caricata, ProtoForge_PR2_avanzato.pptx (SRC-03); Giovanni è il riferimento di manutenzione in questa versione. SRC-01 resta storico.

## Questioni da chiudere
- Obiettivo di valutazione e sequenza di eventuali requisiti addizionali.
- Versioni Java/Spring, build, persistenza, struttura dei servizi e scelta dell'ingresso alle API.
- Confine del primo incremento, politica iniziale di autenticazione/autorizzazione e dati simulati necessari.
- Disponibilità dei due ambienti locali e accesso di Davide alla repository.
- Responsabili e revisori delle prime attività.

## Verifica didattica
Ricognizione Moodle autenticata del 27 novembre: Docker/Nginx, gRPC/Protobuf, RabbitMQ, Kafka, Redis, idempotenza, transazioni distribuite e Kubernetes sono presenti nei materiali. Il POM ufficiale della fase Docker dichiara Java 25 e Spring Boot 4.1.1; è il riferimento proposto da verificare sui due ambienti, non una build già provata. Dettagli e limiti in [ricognizione](../docs/course-tooling.md).

## Prossima azione
Svolgere la chiamata usando l'[agenda](../docs/meetings/2026-11-27-agenda.md), compilare il verbale e registrare gli esiti negli ADR.
Assegnare responsabili e revisori nel [registro](../docs/tasks/BOARD.md), completare le schede e rendere pronte solo le attività con dipendenze e scelte risolte. Ciascun incaricato può quindi pianificare con il proprio strumento.
Non segnare le proposte come approvate soltanto perché il pacchetto documentale esiste.
