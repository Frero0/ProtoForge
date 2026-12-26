---
stato: accettato
aggiornato: 2026-12-23
---
# Fermi e ripristini di Manutenzione: contratto per TSK-12

Questo contratto descrive come il personale di Manutenzione ferma una macchina, ne registra il ripristino e consulta lo stato e lo storico. Manutenzione possiede fermi e interventi; Produzione ne riceve notizia tramite [eventi](../events/README.md#eventi-di-manutenzione) e decide che cosa fare delle [lavorazioni coinvolte](../machine-stoppages/README.md).

Le decisioni sono accettate nell'[ADR-0009](../../docs/adr/0009-manutenzione-fermi-proposta.md), che ne conserva motivi e alternative; criteri e verifiche sono nella [scheda TSK-12](../../docs/tasks/TSK-12-manutenzione-fermi.md), stato e assegnazione nel [registro](../../docs/tasks/BOARD.md).

- [OpenAPI 3.1](maintenance-v1.openapi.json): rotte, schemi, codici ed esempi.
- [Dataset](maintenance-demo-data.json): esempi, controesempi, scenari, gare e permessi.

## Risultato osservabile

Un **fermo** è il periodo in cui una macchina non si può usare. È una sola scheda insieme all'intervento: si apre con motivo e descrizione, si chiude con il **ripristino** e il lavoro svolto.

| Operazione | Metodo e percorso | Successo |
| --- | --- | --- |
| Macchine | GET `/api/maintenance/machines` | 200 tutte le macchine con stato, fermo aperto e prossimo numero |
| Storico | GET `/api/maintenance/machines/{machineId}/stoppages` | 200 fermi della macchina per numero crescente, anche nessuno |
| Fermo | PUT `/api/maintenance/machines/{machineId}/stoppages/{number}` con `{reason, description}` | 201 se registrato, 200 se identico a quello già registrato |
| Ripristino | PUT `/api/maintenance/machines/{machineId}/stoppages/{number}/restoration` con `{workPerformed}` | 201 se registrato, 200 se identico a quello già registrato |

Una macchina è AVAILABLE oppure STOPPED: è ferma quando ha un fermo aperto. Ne può avere uno solo alla volta. Le letture non scrivono nulla e non hanno filtri né paginazione: le macchine sono poche e lo storico è quello di una macchina.

## Macchine conosciute

L'anagrafica è di Produzione. Manutenzione legge dal [dataset di TSK-09](../work-planning/work-planning-demo-data.json), confezionato nel proprio JAR, soltanto ID e nome delle macchine; codici di lavorazione e operatori non la riguardano. Un ID ben formato ma assente da quell'elenco riceve 404 MACHINE_NOT_FOUND in ogni rotta che lo contiene.

## Registrare un fermo

Il corpo contiene `reason` e `description`. I motivi sono BREAKDOWN (guasto), PLANNED_MAINTENANCE (manutenzione programmata) e OTHER (altro). Il fermo comincia quando viene registrato: `stoppedAt` e `stoppageId` li assegna il server, e un istante inviato dal client è un campo sconosciuto, quindi 400.

Il numero nel percorso identifica il fermo per quella macchina: 1 per il primo, poi sempre uno in più. L'elenco delle macchine lo fornisce in `nextStoppageNumber`, che è `null` finché un fermo è aperto.

- **Stesso numero e stesso contenuto:** 200 senza effetto né nuovo evento. La risposta è la scheda corrente, anche se nel frattempo è stata ripristinata.
- **Stesso numero e contenuto diverso:** 409 STOPPAGE_CONFLICT. Una scheda registrata non si corregge.
- **Fermo nuovo:** scheda ed evento `maintenance.machine-stopped` si salvano nella stessa transazione; la risposta arriva dopo il commit, senza attendere RabbitMQ.

## Registrare il ripristino

Il numero è quello del fermo aperto. Valgono le stesse regole di ripetizione, con 409 RESTORATION_CONFLICT per un contenuto diverso. Un nuovo ripristino assegna `restoredAt` e pubblica `maintenance.machine-restored`. La ripetizione resta riconosciuta anche quando la macchina ha già un fermo successivo.

Se l'orologio del server torna indietro, `restoredAt` prende il valore di `stoppedAt`: un ripristino non precede mai il proprio fermo.

Il ripristino rende di nuovo disponibile la macchina e basta: nessuna lavorazione riparte o cambia assegnazione.

## Testi

`description` e `workPerformed` hanno da 1 a 500 caratteri, contati come caratteri Unicode, e non possono essere composti di soli spazi, tabulazioni e a capo. Si salvano e si confrontano così come arrivano, senza rifilature. Il carattere NUL e i surrogati isolati ricevono 400, perché PostgreSQL non può salvarli. Gli schemi dell'OpenAPI li accettano: serve un controllo del servizio oltre allo schema, e il dataset ha i casi nei `semanticCounterexamples` con regola `storable-text`. Le emoji e gli altri caratteri formati da una coppia valida restano accettati e contano come uno. Restano in Manutenzione, non entrano negli eventi e non devono contenere dati personali. L'identità di chi registra non viene salvata.

## Esiti e precedenza dei controlli

Gli errori applicativi sono `application/problem+json` con `type`, `title`, `status` e `code` stabile; lo schema è chiuso e non espone SQL, segreti o stack trace. Per 401 e 403 il corpo non è contrattualizzato.

| HTTP | Codici |
| --- | --- |
| 400 | VALIDATION_ERROR: JSON, campi o parametri non validi |
| 401 / 403 | Token non valido, scaduto o con audience errata / token valido senza ruolo `maintenance` |
| 404 | MACHINE_NOT_FOUND: la macchina nel percorso non è nell'elenco locale |
| 409 | STOPPAGE_CONFLICT, RESTORATION_CONFLICT, MACHINE_ALREADY_STOPPED, MACHINE_NOT_STOPPED, STOPPAGE_NUMBER_UNEXPECTED |
| 415 | UNSUPPORTED_MEDIA_TYPE |
| 503 | DATABASE_UNAVAILABLE: database non raggiungibile o lock non ottenuto, con rollback |

Il 409 indica che è lo stato corrente a impedire il comando. Il 404 vale solo per la macchina: un numero di fermo mai registrato è un 409. Lo stesso codice MACHINE_NOT_FOUND è un 422 nella [pianificazione](../work-planning/README.md#esiti-e-precedenza-dei-controlli), perché lì l'ID è nel corpo del comando e non nel percorso.

I primi tre controlli sono comuni ai due PUT; vince il primo che fallisce:

1. JWT (401), poi ruolo `maintenance` (403).
2. Content-Type (415), poi corpo e parametri (400).
3. Macchina sconosciuta: 404 MACHINE_NOT_FOUND.

| Passo | Fermo | Ripristino |
| --- | --- | --- |
| 4 | Numero già registrato: 200 se identico, altrimenti 409 STOPPAGE_CONFLICT | Fermo con quel numero già ripristinato: 200 se identico, altrimenti 409 RESTORATION_CONFLICT |
| 5 | Un altro fermo è aperto: 409 MACHINE_ALREADY_STOPPED | Nessun fermo aperto: 409 MACHINE_NOT_STOPPED |
| 6 | Numero diverso dal prossimo: 409 STOPPAGE_NUMBER_UNEXPECTED | Numero diverso da quello aperto: 409 STOPPAGE_NUMBER_UNEXPECTED |

STOPPAGE_NUMBER_UNEXPECTED porta `expectedStoppageNumber`: il prossimo numero per un fermo, il numero del fermo aperto per un ripristino. Nelle letture: 401/403, parametro (400), macchina sconosciuta (404); l'elenco non ha parametri.

I passi 4–6 e la scrittura si serializzano sulla macchina, che ha una propria riga da bloccare anche prima del primo fermo, creata come descritto nell'[ADR-0009 §9](../../docs/adr/0009-manutenzione-fermi-proposta.md#9-gara-fra-evento-e-comandi). La coppia macchina/numero univoca e l'indice univoco parziale sui fermi aperti sono la seconda barriera. Due richieste concorrenti ricevono 201, 200 o 409 secondo il contenuto, mai 500. Attese: 1 s per il lock e 2 s per lo statement, come negli altri servizi.

## Vincoli che gli schemi non esprimono

- I numeri dello storico sono consecutivi da 1 e solo l'ultimo fermo può essere aperto.
- Lo stato deriva dall'ultimo fermo; `nextStoppageNumber` è l'ultimo numero più uno.
- `openStoppage` non ha un ripristino; tutti i fermi di uno storico riguardano la stessa macchina.
- `restoredAt` non precede `stoppedAt`.
- Nome e ordine delle macchine sono quelli dell'anagrafica.
- `description` e `workPerformed` non contengono NUL o surrogati isolati: vedere [Testi](#testi).

## Sicurezza

Le rotte richiedono un JWT con audience `protoforge-maintenance` e ruolo realm `maintenance`, verificato alle rotte e ai metodi applicativi; le altre rotte sono negate per impostazione predefinita. `maintenance-demo` è ammesso; `production-demo`, `quality-demo` e `viewer-demo` ricevono 403. Il responsabile della produzione legge i fermi da Produzione. Ruolo, utente e audience si aggiungono in esecuzione con uno script di provisioning.

## Scenari

| Scenario | Cosa dimostra |
| --- | --- |
| stoppage-lifecycle | Elenco, fermo, ripristino, secondo fermo e storico; numeri indipendenti fra macchine |
| stoppage-idempotency-and-conflicts | Ripetizione anche dopo il ripristino, contenuto diverso, fermo già aperto, numero inatteso |
| restoration-idempotency-and-conflicts | Ripristino senza fermo, ripetuto, diverso e con numero inatteso |
| unknown-machine-and-validation | ID sconosciuto, corpo non valido e loro precedenza |

`outboxRowsAdded` conta gli eventi aggiunti da un comando. `concurrencyScenarios` descrive le gare da provare su PostgreSQL reale. La preparazione verifica forma e coerenza, non il comportamento runtime.
