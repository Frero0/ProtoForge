---
stato: accettata
aggiornato: 2026-12-02
---
# ADR-0004 — Persistenza e dati simulati della prima commessa

Stato: **Accettata** da Federico e Davide il 2 dicembre 2026. L'accordo riguarda le scelte progettuali; le prove esecutive restano in TSK-03.
Attività: [TSK-03](../tasks/TSK-03-first-persistent-work-order.md).
Base della preparazione: main `75335489a7c2e0358a81750d499d2e8e30986492`.

## Contesto

TSK-02 ha reso Produzione costruibile e protetta da JWT, senza persistenza di dominio. La fase della [sequenza](../project-sequence.md) dedicata alla prima commessa introduce una commessa creabile e rileggibile. [US02, AC02-01](../requirements/US02.md) richiede specifiche e revisione, quantità e lavorazioni identificabili; Progettazione e Commerciale sono simulati.

[ADR-0002](0002-struttura-backend-proposta.md) ha già scelto PostgreSQL e proprietà distinta dei dati. Non ha scelto lo strumento delle migrazioni. Questa decisione non estende il dominio ad assegnazioni, materiali, singoli manufatti o verifiche qualità.

## Configurazione accettata

| Tema | Scelta | Motivo e limite |
| --- | --- | --- |
| Database | PostgreSQL 18.7 per l'ambiente locale e la stessa versione nei test di integrazione | Linea supportata, documentazione Flyway con PostgreSQL 18 verificato; non serve adottare la major appena uscita. Tag candidato `postgres:18.7`: disponibilità dell'immagine, digest e funzionamento da verificare in esecuzione |
| Accesso ai dati | Spring Data JPA e driver PostgreSQL; mapping nel servizio Produzione, dominio e DTO HTTP separati dalle entità persistenti | Coerente con il percorso didattico; non condividere entità o repository con gli altri servizi |
| Migrazioni | Flyway, migrazioni SQL versionate nel servizio; supporto PostgreSQL esplicito | Una sola autorità per creare/evolvere lo schema. Dipendenze compatibili con Boot 4.2.0 e versioni gestite dal suo BOM, senza override immotivati |
| Hibernate | `ddl-auto=validate` nell'avvio applicativo e nei test del database | Verifica il mapping; non modifica automaticamente lo schema. Niente `update` o `create-drop` al posto delle migrazioni |
| Verifica della persistenza | Testcontainers con PostgreSQL reale, migrazioni effettive e porta dinamica | Prova vincoli e lettura/scrittura sul database scelto; non usare H2 come sua sostituzione |
| Unità locale | Una transazione per creare commessa e snapshot delle lavorazioni | Nessuna commessa parziale se una scrittura fallisce; codice univoco anche nel database |
| Prerequisiti simulati | Dataset deterministico di specifiche approvate e preventivi accettati/rifiutati, come nel [contratto](../../contracts/production/README.md) | Il client fornisce riferimenti; il servizio verifica i prerequisiti sulla fixture, senza fidarsi di flag `approved` inviati dal chiamante |
| Stabilità della commessa | Copia persistita della specifica/revisione, del preventivo accettato e delle lavorazioni descrittive al momento della creazione | Una rilettura usa i dati salvati; non ricalcola il passato dalla fixture cambiata |
| Accesso alle nuove operazioni | Ruolo realm `production`, con controllo delle rotte e autorizzazione di metodo | Riusa il ruolo già verificato. Non introduce un nuovo modello di identità né provider esterni |

La versione 18.7 è una scelta accettata per ProtoForge, non un vincolo imposto dal corso. Se il pull o una prova di compatibilità falliscono, riportare l'evidenza e proporre un pin supportato; non cambiare silenziosamente major o stack. Patch successive nella stessa major richiedono un aggiornamento motivato e verificato.

## Dati e separazione

Introduciamo soltanto database e ruolo applicativo di Produzione, senza predisporre tabelle vuote degli altri servizi. I quattro database/utenti distinti restano il disegno finale; si introducono con i relativi task.

Il ruolo usato da Produzione non deve essere superutente né poter creare ruoli o database. Le credenziali amministrative inizializzano il database locale e non sono usate dal processo Java. Per questo primo incremento il ruolo di Produzione può eseguire le migrazioni nel solo schema di sua proprietà; separare un ulteriore ruolo di migrazione non è richiesto ora.

Compose mantiene Keycloak e aggiunge PostgreSQL con volume persistente e porta locale configurabile. Il servizio Java resta avviabile dal PC: non si anticipano immagini applicative, Nginx o il deploy finale. La guida deve spiegare quale volume conserva i dati e come arrestare lo stack senza cancellarlo. I reset distruttivi sono facoltativi, espliciti e limitati ai dati demo.

Le migrazioni di schema non creano automaticamente la commessa PF-026. La prova la crea attraverso POST e ne conserva l'ID restituito. Il [dataset](../../contracts/production/work-orders-demo-data.json) descrive i dati di accettazione simulati, non una nuova anagrafica accessibile pubblicamente.

## Alternative considerate

- Liquibase: alternativa valida per la gestione delle migrazioni, ma il primo schema non richiede un changelog articolato; è scelto SQL Flyway per mantenere visibile ciò che viene applicato a PostgreSQL.
- DDL generato o aggiornato da Hibernate: rapido per una prova, ma non fornisce la storia controllata delle migrazioni richiesta dal progetto.
- Solo database in memoria nei test: riduce la dipendenza da Docker ma non verifica il comportamento PostgreSQL.
- Specifica completa liberamente inviata dal client: evita fixture, ma non dimostra i prerequisiti di approvazione e accettazione.
- Altri servizi reali o stub HTTP per i dati simulati: anticipano componenti non necessari alla prima commessa. Usiamo un adattatore locale sostituibile, senza inventare contratti distribuiti.

## Compatibilità e dipendenze esecutive

Java 25, Boot 4.2.0, Maven 3.10.2 e Wrapper 3.3.4 restano quelli di ADR-0003. Prima di aggiungere dipendenze, leggere la documentazione della linea effettiva e rilevare dal BOM/effective POM le versioni risolte di JPA, driver, Flyway e Testcontainers. Per Boot 4.2 la documentazione indica lo starter Flyway e il modulo PostgreSQL dedicato; non copiare coordinate o package da tutorial di un'altra major.

L'integrazione Testcontainers richiede Docker raggiungibile. Le prove persistenti devono fallire o essere dichiarate non eseguite quando manca il daemon: un test saltato non soddisfa l'accettazione. I test HTTP tecnici possono essere isolati dal database se continuano a verificare davvero firma, tempi, issuer, audience e ruoli.

La documentazione rende plausibile la scelta; non certifica la compatibilità della combinazione applicativa. Download, build, migrazioni, test e avvio su Linux/Windows appartengono all'esecuzione di TSK-03.

## Accordo del 2 dicembre 2026

Federico ha confermato configurazione, [contratto API](../../contracts/production/work-orders-v1.openapi.json) e dataset. Davide ha espresso lo stesso accordo tecnico nella [review della PR #7](https://github.com/Frero0/ProtoForge/pull/7#pullrequestreview-6150574517) sulla revisione `91d72c7ebf44361dcbf3548a95a315677de902c1`, distinguendolo dalla richiesta di due correzioni documentali alle tabelle degli indici.

L'accordo comprende codice univoco nel database, verifica di specifica/preventivo e quantità, snapshot persistenti, perimetro delle due API, permessi, errori e configurazione di persistenza qui descritta. Per questo la decisione e il contratto sono registrati come accettati; non si tratta di un'accettazione automatica al termine della preparazione.

Le correzioni documentali e questa registrazione richiedono il controllo della revisione finale prima dell'integrazione della PR #7. Il branch applicativo deve partire dal main che contiene la preparazione approvata e integrata. Nessun accordo documentale certifica build, migrazioni, pull dell'immagine o funzionamento delle API non ancora realizzate.

## Fonti tecniche lette il 2 dicembre 2026

- [Spring Boot 4.2, inizializzazione database](https://docs.spring.io/spring-boot/how-to/data-initialization.html): meccanismo unico, Flyway, modulo PostgreSQL, schema e dati di test.
- [Spring Boot 4.2, Testcontainers](https://docs.spring.io/spring-boot/reference/testing/testcontainers.html): container di servizi reali e integrazione con i test.
- [PostgreSQL, versioni supportate](https://www.postgresql.org/support/versioning/): 18.7 è la patch corrente della linea 18 al controllo; nessuna immagine scaricata.
- [Flyway, PostgreSQL](https://documentation.red-gate.com/flyway/reference/database-driver-reference/postgresql-database): modulo dedicato e PostgreSQL 18 fra le versioni verificate.

Nessuna nuova lettura autenticata di Moodle o Drive in questa preparazione. La ricognizione del corso resta quella del 2 dicembre già integrata; prima della presa in carico controllare eventuali nuove pubblicazioni, senza riaprire automaticamente decisioni accettate.
