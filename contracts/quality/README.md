---
stato: concordato
aggiornato: 2027-01-02
---
# Lotti e verifiche di Qualità: contratto concordato per TSK-10

Questo contratto descrive come il personale di Qualità consulta i pezzi di una commessa e registra l'esito delle verifiche. Qualità possiede lotti, pezzi e verifiche; Produzione ne riceve gli esiti tramite [eventi](../events/README.md) e decide le [rilavorazioni](../rework/README.md).

È concordato nell'[accordo del team del 19 dicembre 2026](../../docs/adr/0008-qualita-eventi-proposta.md#accordo-del-team-del-19-dicembre-2026) registrato nell'ADR-0008 Accettata; criteri e verifiche sono nella [scheda TSK-10](../../docs/tasks/TSK-10-qualita-eventi.md), stato e assegnazione nel [registro](../../docs/tasks/BOARD.md).

- [OpenAPI 3.1](quality-inspections-v1.openapi.json): rotte, schemi, codici ed esempi.
- [Dataset](quality-inspections-demo-data.json): esempi, controesempi, scenari, gare e permessi.

## Risultato osservabile

Il **lotto** è l'insieme dei pezzi di una commessa pronti per la verifica. Si apre quando arriva il completamento dell'ultima lavorazione. Ogni **pezzo** conserva il proprio ID per tutte le verifiche.

| Operazione | Metodo e percorso | Successo |
| --- | --- | --- |
| Lotti aperti | GET `/api/quality/lots` | 200 lotti con pezzi da verificare o da riverificare, anche nessuno |
| Lotto | GET `/api/quality/work-orders/{orderId}/lot` | 200 quantità, conteggi e pezzi già verificati |
| Pezzo | GET `/api/quality/work-orders/{orderId}/pieces/{pieceId}` | 200 stato, numero della prossima verifica e storico |
| Verifica | PUT `/api/quality/work-orders/{orderId}/pieces/{pieceId}/inspections/{inspectionNumber}` | 201 se registrata, 200 se identica a quella già registrata |

Chi lavora in Qualità parte dall'elenco dei lotti aperti, dove trova l'ID della commessa, e prosegue con le altre rotte.

| Stato del pezzo | Significato | Prossima verifica |
| --- | --- | --- |
| AWAITING_INSPECTION | Mai verificato | 1 |
| REJECTED | Ultima verifica respinta; la decisione spetta a Produzione | Nessuna |
| AWAITING_REINSPECTION | Rilavorazione completata | Ultimo numero più uno |
| ACCEPTED | Accettato, stato finale | Nessuna |

## Lotto e pezzi

Un pezzo viene salvato alla **prima verifica**, non all'apertura del lotto. Leggere un pezzo valido mai verificato restituisce AWAITING_INSPECTION senza scrivere nulla. Il lotto elenca in `pieces` soltanto i pezzi verificati; gli altri sono contati in `awaitingInspection`. `firstPieceId` e `lastPieceId` mostrano l'intervallo degli ID, la cui regola è nel [contratto degli eventi](../events/README.md#identità-dei-pezzi).

## Elenco dei lotti aperti

L'elenco mostra il lavoro disponibile per Qualità. Un lotto compare se ha almeno un pezzo AWAITING_INSPECTION, compresi quelli mai verificati e quindi non ancora salvati, oppure AWAITING_REINSPECTION.

| Situazione del lotto | Nell'elenco |
| --- | --- |
| Appena aperto, o con pezzi ancora da verificare | Sì |
| Solo pezzi ACCEPTED o REJECTED: tocca a Produzione, oppure è finito | No |
| Un pezzo respinto torna dalla rilavorazione | Sì, di nuovo |

Un lotto che non compare resta leggibile con la propria rotta. Ogni voce riporta `workOrderId`, `workOrderCode`, `quantity`, `openedAt`, i conteggi per stato e `lotUrl`, il percorso della lettura del lotto. I conteggi hanno gli stessi nomi e lo stesso significato di quelli del lotto: la loro somma è la quantità.

L'ordine è per `openedAt` crescente, cioè prima i lotti che aspettano da più tempo; a parità di istante decide `workOrderCode`. La lettura non scrive nulla.

Non ci sono filtri né paginazione: i lotti sono al massimo quanti le commesse e l'elenco contiene solo quelli con lavoro da fare, senza i singoli pezzi. È un limite accettato per i volumi del prototipo.

## Registrare una verifica

Il corpo contiene `outcome` (ACCEPTED o REJECTED), `defectCode` obbligatorio solo con REJECTED, e `notes` facoltative fino a 500 caratteri. Chi registra indica il numero della verifica, che deve essere quello atteso: così una richiesta ripetuta o arrivata in ritardo non diventa una verifica in più.

- **Stesso numero e stesso contenuto:** 200 senza effetto né nuovo evento. La risposta riporta lo stato corrente del pezzo, anche se nel frattempo è cambiato.
- **Stesso numero e contenuto diverso,** note comprese: 409 INSPECTION_CONFLICT. Una verifica registrata non si corregge.
- **Nuova verifica:** esito, stato del pezzo ed evento `quality.inspection-recorded` si salvano nella stessa transazione; la risposta arriva dopo il commit, senza attendere RabbitMQ.

I codici difetto sono simulati: DIMENSION_OUT_OF_TOLERANCE, SURFACE_DEFECT, DRILLING_MISALIGNED, MATERIAL_DEFECT, OTHER. Le note restano in Qualità, non entrano nell'evento e non devono contenere dati personali. L'identità di chi registra non viene salvata.

## Esiti e precedenza dei controlli

Gli errori applicativi sono `application/problem+json` con `type`, `title`, `status` e `code` stabile; lo schema è chiuso e non espone SQL, segreti o stack trace. Per 401 e 403 il corpo non è contrattualizzato.

| HTTP | Codici |
| --- | --- |
| 400 | VALIDATION_ERROR: JSON, campi o parametri non validi |
| 401 / 403 | Token non valido, scaduto o con audience errata / token valido senza ruolo `quality` |
| 404 | PIECE_NOT_FOUND; LOT_NOT_FOUND solo nelle letture |
| 409 | LOT_NOT_OPEN, INSPECTION_CONFLICT, PIECE_ALREADY_ACCEPTED, REWORK_NOT_COMPLETED, INSPECTION_NUMBER_UNEXPECTED |
| 415 | UNSUPPORTED_MEDIA_TYPE |
| 503 | DATABASE_UNAVAILABLE: database non raggiungibile o lock non ottenuto, con rollback |

La regola è quella dei contratti esistenti: 409 quando è lo stato corrente a impedire il comando. Il 422 non è usato, perché il corpo non contiene riferimenti da risolvere: un codice difetto fuori elenco è un 400. Un pezzo inesistente è nel percorso, quindi è un 404 come la lavorazione inesistente di work-planning.

Per il PUT vince il primo controllo che fallisce:

1. JWT (401), poi ruolo `quality` (403).
2. Content-Type (415), poi corpo e parametri (400).
3. Lotto non ancora aperto: 409 LOT_NOT_OPEN. Senza lotto Qualità non conosce la quantità e non può dire se il pezzo esiste.
4. Pezzo fuori dall'intervallo della commessa: 404 PIECE_NOT_FOUND.
5. Verifica con quel numero già registrata: 200 se identica, altrimenti 409 INSPECTION_CONFLICT.
6. Pezzo ACCEPTED: 409 PIECE_ALREADY_ACCEPTED. Pezzo REJECTED: 409 REWORK_NOT_COMPLETED.
7. Numero diverso da quello atteso: 409 INSPECTION_NUMBER_UNEXPECTED, con `expectedInspectionNumber`.

Nelle letture di lotto e pezzo: 401/403, parametri (400), LOT_NOT_FOUND, PIECE_NOT_FOUND. L'elenco dei lotti non ha parametri: 401/403, poi 200, anche con elenco vuoto. LOT_NOT_OPEN e LOT_NOT_FOUND descrivono la stessa situazione: lavorazioni da completare, evento ancora in viaggio o commessa inesistente. Qualità non può distinguere i tre casi, perché per lotti e verifiche non interroga Produzione.

Fa eccezione una lettura separata, decisa nell'[ADR-0012](../../docs/adr/0012-comunicazione-grpc-proposta.md) e realizzata con TSK-16: la [specifica della commessa](../work-order-specification/README.md), che Qualità chiede a Produzione con gRPC per mostrarla accanto alla verifica. Parte solo se il lotto esiste e, se non riesce, le rotte di questo contratto funzionano come prima.

I lotti finiti e il loro rapporto in PDF hanno un [contratto separato](../inspection-report/README.md), da realizzare con TSK-18: le rotte e gli elenchi descritti qui non cambiano.

I passi 5–7 e la scrittura si serializzano sul pezzo. Con due prime verifiche concorrenti una sola viene registrata; l'altra riceve 200 o 409 secondo il contenuto, mai 500. Attese: 1 s per il lock e 2 s per lo statement, come in ADR-0005.

## Vincoli che gli schemi non esprimono

- I numeri delle verifiche sono consecutivi da 1; lo stato corrisponde all'ultimo esito; `nextInspectionNumber` è l'ultimo più uno.
- La somma dei conteggi è la quantità e corrisponde ai pezzi elencati.
- `firstPieceId` e `lastPieceId` derivano da codice e quantità.
- Nell'elenco ogni commessa compare una volta, nell'ordine indicato, e `lotUrl` riporta il suo `workOrderId`.

## Sicurezza

Le rotte richiedono un JWT con audience `protoforge-quality` e ruolo realm `quality`, verificato alle rotte e ai metodi applicativi; le altre rotte sono negate per impostazione predefinita. `quality-demo` è ammesso; `production-demo` e `viewer-demo` ricevono 403. Ruolo, utente e audience si aggiungono in esecuzione con uno script di provisioning.

## Scenari

| Scenario | Cosa dimostra |
| --- | --- |
| open-lots-list | Un lotto entra nell'elenco, esce quando restano solo pezzi accettati o respinti, rientra dopo la rilavorazione ed esce alla fine; ordine fra due lotti |
| inspection-before-lot | Verifica e letture prima dell'apertura, poi lotto aperto |
| inspection-idempotency-and-conflicts | Ripetizione, contenuto diverso, numero inatteso, pezzo accettato, pezzo respinto |
| reinspection | Stesso pezzo con verifiche 2 e 3 dopo le rilavorazioni |
| piece-identity | ID fuori intervallo o scritti con cifre in più; nessun pezzo creato dai rifiuti |

Nei passi, `openLot` e `reworkCompleted` indicano l'arrivo del relativo evento. `concurrencyScenarios` descrive le gare da provare su PostgreSQL reale. La preparazione verifica forma e coerenza, non il comportamento runtime.
