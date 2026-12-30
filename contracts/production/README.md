---
stato: concordato
aggiornato: 2026-12-30
---
# Prima commessa: contratto concordato per TSK-03

Il contratto descrive il primo passo di [US02](../../docs/requirements/US02.md), limitato a creare e rileggere una commessa. L’implementazione delle due API e le verifiche di consegna sono registrate in TSK-03. Assegnazione e stato sono nel [registro](../../docs/tasks/BOARD.md); l'accordo tecnico è registrato nell'ADR-0004. La presa in carico richiede il main contenente la preparazione approvata e integrata.

- [OpenAPI 3.1](work-orders-v1.openapi.json): rotte, campi, vincoli e codici HTTP.
- [Dataset di accettazione](work-orders-demo-data.json): specifiche e preventivi inventati, con esempi coerenti.
- [ADR-0004 accettato](../../docs/adr/0004-persistenza-prima-commessa-proposta.md): persistenza, migrazioni e dati simulati.

## Risultato osservabile

Il responsabile della produzione fornisce codice della commessa, quantità e riferimenti a una specifica/revisione e a un preventivo. Il servizio controlla che quei prerequisiti siano utilizzabili nel dataset dimostrativo, salva la commessa e restituisce un ID. Una lettura con quell'ID deve restituire gli stessi dati anche dopo il riavvio di Produzione e del container PostgreSQL, mantenendone il volume.

| Operazione | Endpoint | Successo |
| --- | --- | --- |
| Creazione | POST `/api/production/work-orders` | 201, header Location e commessa persistita |
| Lettura per ID | GET `/api/production/work-orders/{orderId}` | 200 e dati salvati |

Il percorso usa il ruolo realm `production`, già presente nel bootstrap. Il nome inglese work order indica la commessa governata da Produzione. Elenco, filtri, modifica e cancellazione non fanno parte di questo primo contratto: il frontend potrà richiederli con un incremento concordato.

## Dati e regole concordate

La richiesta contiene soltanto `code`, `quantity`, `specificationId`, `specificationRevision` e `quoteId`, tutti obbligatori e non null. Campi sconosciuti sono rifiutati. Il codice ha da 1 a 32 caratteri, solo maiuscole ASCII, cifre e trattini, e inizia con una lettera o cifra; non viene convertito, troncato o ripulito automaticamente. Un codice identifica una sola commessa ed è protetto da un vincolo univoco nel database. Quantità e revisione sono interi positivi nei limiti dichiarati dall'OpenAPI.

Il servizio risolve specifica e preventivo in un adattatore locale di dati simulati. Per essere utilizzabili:
- la coppia ID/revisione della specifica deve esistere ed essere approvata;
- il preventivo deve esistere ed essere accettato;
- il preventivo deve riferire quella stessa specifica/revisione e la quantità richiesta.

Non basta che il chiamante invii un flag di approvazione. La risposta espone uno snapshot della specifica, con materiale, tolleranze e lavorazioni descrittive ordinate, e uno snapshot del preventivo accettato. Sono dati persistiti con la commessa, non entità condivise con altri servizi. I campi delle risposte e gli esempi completi sono nell'OpenAPI.

`id`, `createdAt` e `status` sono assegnati dal servizio. ID è un UUID; l'istante è UTC. In questo incremento lo stato è `CREATED`: non rappresenta una commessa completata o una lavorazione avviata. Gli snapshot non sono modificabili da queste API.

L'unicità riguarda il codice commessa. Non si introduce l'esclusività o il consumo di un preventivo simulato fra più commesse; quella regola non è stata definita da US02 e richiederà una decisione nel task pertinente. Ripetere POST con lo stesso codice produce conflitto, anche con lo stesso contenuto: non è un'API idempotente e non prevede chiavi di idempotenza.

## Dataset minimo

| Caso | Specifica e revisione | Preventivo | Quantità | Uso |
| --- | --- | --- | --- | --- |
| Esempio PF-026 | SPEC-DEMO-026, revisione 1 | QUOTE-DEMO-026, accettato | 20 | Creazione e successiva rilettura |
| Secondo esempio | SPEC-DEMO-005, revisione 2 | QUOTE-DEMO-005, accettato | 5 | Verifica che quantità e codice PF-026 non siano vincoli generali |
| Preventivo rifiutato | SPEC-DEMO-026, revisione 1 | QUOTE-DEMO-REJECTED | 20 | Richiesta rifiutata, nessuna commessa salvata |
| Specifica non approvata | SPEC-DEMO-DRAFT, revisione 1 | QUOTE-DEMO-DRAFT, accettato | 20 | Richiesta rifiutata, nessuna commessa salvata |

Il caso PF-026 di US02 è un esempio; il dataset non crea 19 pezzi accettati né il pezzo P-020 da rilavorare. Le lavorazioni sono descrizioni ordinate della specifica, senza assegnazioni di macchine/operatori, prenotazioni o avanzamento.

Il JSON è il dataset di accettazione, non un seed. Il POM di Produzione include questa stessa fonte nell’artefatto sotto `demo/work-orders-demo-data.json`; non mantenere una copia parallela in `src/main/resources`. La verifica JAR/fonte e il suo hash sono nella scheda TSK-03. Non deve essere necessaria una directory esterna non documentata per avviare il JAR.

## Esiti e precedenza dei controlli

| Condizione | HTTP | Codice applicativo |
| --- | --- | --- |
| JSON malformato, campo mancante/null/sconosciuto, formato o quantità non validi, UUID malformato | 400 | VALIDATION_ERROR |
| Token assente, malformato, non valido o scaduto | 401 | Corpo del bootstrap non ridefinito |
| Token valido privo del ruolo production | 403 | Corpo del bootstrap non ridefinito |
| UUID valido senza commessa corrispondente | 404 | ORDER_NOT_FOUND |
| Codice commessa già presente | 409 | ORDER_CODE_CONFLICT |
| POST con Content-Type non supportato | 415 | UNSUPPORTED_MEDIA_TYPE |
| Riferimento sconosciuto, specifica non approvata, preventivo rifiutato o riferimenti/quantità incoerenti | 422 | REFERENCE_NOT_USABLE |
| Database non raggiungibile durante una richiesta | 503 | DATABASE_UNAVAILABLE |

I controlli di autenticazione/autorizzazione precedono la validazione del contenuto e la lettura del database: un chiamante senza permesso non riceve dettagli sull'esistenza della commessa. Il controllo HTTP e l'autorizzazione di metodo devono preservare il diniego predefinito delle altre rotte e tutti i controlli JWT di TSK-02.

Per le richieste autorizzate, il servizio valida prima la struttura e poi i prerequisiti simulati. Un errore di dominio non deve lasciare una commessa o lavorazioni parziali. Non si fissa quale fra più campi errati venga segnalato per primo. Il 409 deriva anche dal vincolo univoco reale, non solo da un controllo preventivo vulnerabile a concorrenza.

Gli errori applicativi sono `application/problem+json`, con `type`, `title`, `status` e codice stabile `code`; dettagli e lista dei campi sono proporzionati al problema. Nessun SQL, credenziale o stack trace nel corpo. Il 503 non deve mascherare errori di validazione o violazioni di integrità: riguarda indisponibilità della risorsa dati. All'avvio con database assente l'applicazione può fallire esplicitamente; non si promette un 503 da un processo non avviato.

## Verifiche e continuità

I test del contratto devono coprire creazione/rilettura, secondo esempio, validazione, prerequisiti non utilizzabili, 404, codice duplicato anche concorrente e matrice JWT/ruoli. La persistenza va provata su PostgreSQL con le stesse migrazioni dell'avvio; riavvio e conservazione dei dati richiedono anche una prova reale dello stack locale.

Le [convenzioni Postman](../../docs/testing/postman.md) si applicano alle nuove API: ID e codice della prova sono variabili locali, token non versionati. Distinguere il dataset di base dai dati creati dalle prove e registrare come ripetere un caso senza cancellare database altrui.

La specifica salvata nella commessa sarà leggibile anche da chi verifica i pezzi, attraverso Qualità, con il contratto della [specifica della commessa](../work-order-specification/README.md), da realizzare con TSK-16. È una lettura gRPC separata: queste rotte REST restano riservate al ruolo `production` e non cambiano.

Questo primo contratto non impone contratti dei servizi futuri. Le evoluzioni devono preservare i consumatori già introdotti o essere concordate e versionate; non si aggiunge oggi un secondo prefisso URL solo perché il file ha una versione.
