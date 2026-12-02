---
stato: accettata
aggiornato: 2026-11-27
fonti: [SRC-03, SRC-04, SRC-09, SRC-12]
---
# ADR-0002 - Organizzazione del backend

Stato: Accettata per le decisioni organizzative e tecniche elencate; parametri aperti indicati separatamente.
Data: 2026-11-27
Esito: [verbale di avvio](../meetings/2026-11-27-verbale.md).

## Contesto
Il verticale PR2 comprende quattro bounded context e due sviluppatori. Servono responsabilità distinte e un ambiente riproducibile.
La chiamata conferma ultima PR2 avanzata e Giovanni come riferimento per manutenzione.

## Decisione
Un monorepo con quattro applicazioni autonome:
- backend/services/production/
- backend/services/inventory/
- backend/services/quality/
- backend/services/maintenance/

Dentro ogni servizio distinguere domain, application, infrastructure e api, senza imporre un modulo separato per ogni strato.
Usare Maven e Maven Wrapper; fissare versione del wrapper e plugin dopo la verifica degli ambienti.
Usare PostgreSQL con una sola istanza locale iniziale, quattro database e utenti distinti. Ogni servizio possiede i propri dati e le proprie transazioni; nessun accesso alle tabelle altrui.
Usare REST per la riserva materiali e RabbitMQ per gli eventi di qualità e manutenzione.
Adottare Nginx per ingresso HTTP/frontend e Docker Compose per un ambiente locale riproducibile, introducendo i componenti quando necessari ai task.
Predisporre Spring Security come resource server JWT e i ruoli dal primo incremento pertinente. Il disegno finale usa Keycloak, OAuth2/OIDC, Google e GitHub.
Progettazione e Commerciale forniscono dati simulati controllati. Solo endpoint tecnici esplicitamente previsti possono essere pubblici.
Prima TSK-01 per ambienti/versioni, poi bootstrap di Produzione con build, avvio, verifica tecnica minima e sicurezza concordata; il risultato deve essere riproducibile su entrambe le macchine.

## Conseguenze
Servizi autonomi per responsabilità e dati; non condividere entità JPA o regole di dominio.
Le aree frontend/, infra/, contracts/ e tests/e2e/ restano l'organizzazione documentata da introdurre con i task, non componenti già realizzati.
Un eventuale parent/aggregatore Maven è ancora una scelta esecutiva da motivare nel bootstrap.
Le migrazioni devono essere riproducibili; il verbale non seleziona Flyway o un altro prodotto.
La sicurezza cresce per incrementi senza rendere pubbliche le API di business per omissione. La demo finale richiede Compose in production mode.
Ogni responsabile coordina il proprio task; la revisione resta reciproca.

## Alternative considerate
Repository separati aumentano il coordinamento di versioni e contratti.
Un monolite modulare semplifica l'avvio ma non coincide con i quattro servizi del verticale scelto.
Quattro server database aumentano l'isolamento operativo e il consumo locale; quattro database nello stesso server mantengono la proprietà distinta dei dati.

## Parametri ancora aperti
- Java 25 è indicato nel verbale. Per Spring Boot, il verbale riporta 4.2 attribuendolo al POM Docker; SRC-09 documenta 4.1.1. Verificare la fonte/versione in TSK-01 e registrare l'esito prima del pin. Non correggere il verbale o installare una versione diversa implicitamente.
- Versioni esatte di wrapper e plugin, framework frontend, strumento delle migrazioni.
- Origine/forma dei dati simulati e perimetro esatto dello smoke di sicurezza del primo servizio.
- Contratti REST/eventi, riserva/rilascio, fallimenti e idempotenza nei rispettivi task.
- gRPC e Kubernetes sono obiettivi successivi da dettagliare; la dicitura “gRPC/rabbit” non aggiunge automaticamente una seconda comunicazione. Servizio terzo A03 da scegliere; outbox/SAGA non incluse automaticamente.

## Verifica
Inventari locali e versioni motivate in TSK-01; build e avvio reali in TSK-02; prima feature persistita e verifiche API/Postman in TSK-03.
Un documento approvato non prova che software e ambiente siano già funzionanti.

## Riscontro del 1 dicembre 2026

La sintesi TSK-01 ha riletto la fonte originale: l'attribuzione storica di 4.2 al POM didattico non è confermata alla revisione citata. Risultati e limiti sono in [SOURCES](../../context/SOURCES.md#verifica-delle-versioni-del-1-dicembre-2026). Il backend iniziale esiste già, ma non costituisce bootstrap verificato e la sua struttura non sostituisce la decisione sui quattro servizi.

La scelta dei parametri è formalizzata in [ADR-0003](0003-versioni-bootstrap-proposta.md), **Accettata** da Federico e Davide il 1 dicembre 2026. Le prove del bootstrap sono registrate in TSK-02; le altre decisioni di questo ADR e il verbale storico restano conservati.
