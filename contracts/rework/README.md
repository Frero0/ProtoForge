---
stato: concordato
aggiornato: 2026-12-19
---
# Esiti dei pezzi e rilavorazione in Produzione: contratto concordato per TSK-10

Questo contratto permette al responsabile della produzione di vedere gli esiti delle verifiche, decidere la rilavorazione di un pezzo respinto, registrarne il completamento e sapere quando la commessa può essere chiusa.

Produzione non interroga Qualità: tiene una **proiezione**, cioè una propria copia degli esiti aggiornata dagli [eventi](../events/README.md). Può quindi essere in ritardo di qualche istante. Le verifiche restano di [Qualità](../quality/README.md).

È concordato nell'[accordo del team del 19 dicembre 2026](../../docs/adr/0008-qualita-eventi-proposta.md#accordo-del-team-del-19-dicembre-2026) registrato nell'ADR-0008 Accettata; criteri e verifiche sono nella [scheda TSK-10](../../docs/tasks/TSK-10-qualita-eventi.md), stato e assegnazione nel [registro](../../docs/tasks/BOARD.md).

- [OpenAPI 3.1](rework-v1.openapi.json): rotte, schemi, codici ed esempi.
- [Dataset](rework-demo-data.json): esempi, controesempi, scenari, gare e permessi.
- I contratti della [commessa](../production/README.md) e della [pianificazione](../work-planning/README.md) restano invariati: WorkOrder resta CREATED.

## Risultato osservabile

| Operazione | Metodo e percorso | Successo |
| --- | --- | --- |
| Esiti | GET `/api/production/work-orders/{orderId}/quality` | 200 conteggi, pezzi con esito e `closable` |
| Decisione | PUT `/api/production/work-orders/{orderId}/pieces/{pieceId}/reworks/{inspectionNumber}` con `{}` | 201 se registrata, 200 se già decisa |
| Completamento | POST `.../reworks/{inspectionNumber}/completion` con `{}` | 200, anche ripetuto |

`inspectionNumber` è il numero della **verifica respinta** a cui la rilavorazione rimedia. Per ogni verifica respinta c'è al massimo una rilavorazione.

| Stato del pezzo visto da Produzione | Significato |
| --- | --- |
| REJECTED | Ultimo esito negativo, nessuna decisione |
| IN_REWORK | Rilavorazione decisa, non completata |
| AWAITING_REINSPECTION | Rilavorazione completata, nuovo esito atteso |
| ACCEPTED | Ultimo esito positivo |

Un pezzo senza esito non è elencato: è contato in `awaitingOutcome`.

## Commessa chiudibile

`closable` è vero quando i **pezzi distinti** accettati sono quanti la quantità della commessa. Più verifiche dello stesso pezzo contano una volta sola (AC02-07, AC02-08). Nel caso PF-026 servono 21 verifiche per 20 pezzi. Il campo informa e basta: il comando di chiusura non fa parte di questo contratto.

## Decisione e completamento

La rilavorazione è sempre una decisione della persona con ruolo `production`; il sistema non la avvia da solo. La decisione resta in Produzione e non pubblica eventi: per Qualità conta quando il pezzo è di nuovo pronto.

Il primo completamento salva l'istante e, nella stessa transazione, l'evento `production.rework-completed`. Qualità riporta il pezzo in AWAITING_REINSPECTION, con lo stesso ID. Ripetere decisione o completamento non ha effetto e restituisce lo stato corrente del pezzo, che può essere andato avanti.

La rilavorazione non impegna macchine, operatori o materiali. Dopo un nuovo esito negativo si decide di nuovo, con il numero della nuova verifica respinta.

## Esiti e precedenza dei controlli

Gli errori applicativi sono `application/problem+json` con `code` stabile e schema chiuso, come nella pianificazione. Per 401 e 403 il corpo non è contrattualizzato.

| HTTP | Codici |
| --- | --- |
| 400 | VALIDATION_ERROR: parametri non validi o corpo diverso da `{}` |
| 401 / 403 | Token non valido, scaduto o con audience errata / token valido senza ruolo `production` |
| 404 | ORDER_NOT_FOUND, PIECE_NOT_FOUND |
| 409 | OUTCOME_NOT_AVAILABLE, PIECE_NOT_REJECTED, REWORK_NOT_REQUESTED |
| 415 | UNSUPPORTED_MEDIA_TYPE |
| 503 | DATABASE_UNAVAILABLE, con rollback |

Vince il primo controllo che fallisce:

1. JWT (401), poi ruolo `production` (403).
2. Content-Type (415), poi corpo e parametri (400).
3. Commessa (404 ORDER_NOT_FOUND), poi pezzo nell'intervallo della commessa (404 PIECE_NOT_FOUND).
4. **Decisione:** rilavorazione già registrata per quella verifica, 200 senza effetto; esito di quella verifica non ancora arrivato, 409 OUTCOME_NOT_AVAILABLE; esito accettato, 409 PIECE_NOT_REJECTED; altrimenti 201.
5. **Completamento:** nessuna decisione per quella verifica, 409 REWORK_NOT_REQUESTED; già completata, 200 senza effetto; altrimenti 200 con un evento.

OUTCOME_NOT_AVAILABLE può dipendere dal ritardo della proiezione: riprovare più tardi è corretto. Il 422 non è usato, perché i comandi non hanno riferimenti nel corpo.

Decisione, completamento e arrivo di un esito si serializzano sul pezzo. Attese: 1 s per il lock e 2 s per lo statement, come in ADR-0005.

## Vincoli che gli schemi non esprimono

- Un pezzo compare una volta sola; i conteggi corrispondono ai pezzi elencati e la loro somma è la quantità.
- `closable` è vero se e solo se i pezzi accettati sono quanti la quantità.
- Nessuna rilavorazione riguarda una verifica successiva all'ultima nota; IN_REWORK e AWAITING_REINSPECTION corrispondono allo stato della rilavorazione dell'ultima verifica.

## Sicurezza

Le rotte richiedono un JWT con audience `protoforge-production` e ruolo realm `production`, come le altre API di Produzione. `production-demo` è ammesso; `quality-demo` e `viewer-demo` ricevono 403.

## Scenari

| Scenario | Cosa dimostra |
| --- | --- |
| rework-decision-and-completion | Decisione solo su un esito respinto, ripetizioni senza effetto, un solo evento |
| closable-counts-pieces | Cinque verifiche non bastano se due riguardano lo stesso pezzo; WorkOrder resta CREATED |
| unknown-order-and-piece | Riferimenti inesistenti o di forma errata |

Nei passi, `outcomeReceived` indica l'arrivo di `quality.inspection-recorded`. `concurrencyScenarios` descrive le gare da provare su PostgreSQL reale. La preparazione verifica forma e coerenza, non il comportamento runtime.
