---
stato: proposta
aggiornato: 2026-11-27
fonti: [SRC-02, SRC-03, SRC-04]
---
# ADR-0002 - Organizzazione del backend

Stato: Proposta
Data: 2026-11-27
Esito della chiamata: da registrare

## Contesto
Il verticale PR2 attraversa quattro bounded context. Servono un'organizzazione leggibile, esecuzione locale riproducibile e attività suddivisibili fra due persone.

## Proposta
Un monorepo con quattro applicazioni Spring Boot indipendenti per build ed esecuzione:
- backend/services/production/
- backend/services/inventory/
- backend/services/quality/
- backend/services/maintenance/

Altre aree previste: frontend/, infra/, contracts/, tests/e2e/.
Non creare queste directory come prova di funzionalità completate: verranno introdotte dai task di bootstrap.

Dentro ciascun servizio distinguere domain, application, infrastructure e api. Non imporre subito un modulo Maven separato per ogni strato.
Le dipendenze dei meccanismi tecnici non devono penetrare senza necessità nelle regole del dominio.
Usare Maven Wrapper e valutare un parent/aggregatore per uniformare le versioni, mantenendo autonomia dei servizi.
Valutare un'unica istanza PostgreSQL locale con quattro database logici, utenti distinti e migrazioni possedute dai servizi.
Mantenere REST per la riserva materiali ed eventi RabbitMQ per qualità e manutenzione.
Definire i contratti in contracts/ quando vengono introdotti, senza condividere entità JPA o modelli di dominio.
Prevedere dal primo servizio la configurazione della sicurezza; gli endpoint di business non devono risultare pubblici come scelta implicita.
Separare build dell'artefatto e configurazione locale; la demo finale richiede production mode.

## Alternative e compromessi
Repository separati aumentano autonomia ma richiedono più coordinamento di contratti, versioni e infrastruttura.
Un monolite modulare semplificherebbe l'avvio, ma non coincide con i quattro microservizi richiesti dal verticale.
Quattro server database separati isolano maggiormente l'esecuzione, aumentando il consumo locale; quattro database nello stesso server non equivalgono a tabelle condivise.
Una libreria di dominio comune ridurrebbe alcune ripetizioni ma introdurrebbe dipendenze fra contesti: non è proposta.

## Riferimento didattico verificato
Il POM della fase Docker del corso dichiara Java 25 e Spring Boot 4.1.1 (SRC-09). La sezione Docker cita Nginx per il frontend. Questi riscontri orientano la proposta e sostituiscono le ipotesi ricavate dalle prime fasi Java 21; non attestano che il bootstrap sia già provato né accettano automaticamente tutte le scelte qui elencate.
Vedere [ricognizione](../course-tooling.md) e [verifica ambienti](../tasks/TSK-01-ambiente.md).

## Da decidere
Versioni Java/Spring e plugin, conferma Maven, database e migrazioni, tecnologia dell'ingresso alle API, strategia dei contratti e convenzioni di naming.
Per la prima feature: origine dei dati simulati, controllo dei ruoli e gestione dei fallimenti.
Prima degli scambi distribuiti: riserva/rilascio, consegna degli eventi e idempotenza.
Valutare outbox solo con motivazione e impegno espliciti: non è implicitamente inclusa nel bootstrap.

## Accettazione
Registrare nella chiamata gli elementi accettati, quelli rinviati e le condizioni. Aggiornare questo ADR e la sintesi architetturale prima del prompt di bootstrap.
