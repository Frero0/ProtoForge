---
stato: accettato
aggiornato: 2027-01-02
---
# Specifica della commessa per chi verifica: contratto per TSK-16

Chi verifica un pezzo può respingerlo perché una misura è fuori tolleranza, ma le tolleranze stanno nella commessa, in Produzione. Questo contratto porta la specifica accanto alla verifica, in sola lettura.

Lo scambio ha due tratti:

1. il **browser** chiama Qualità in REST;
2. **Qualità** chiama Produzione in **gRPC**, un modo di chiamare un altro programma come se fosse una funzione, con un contratto scritto in un file `.proto`.

Le decisioni sono nell'[ADR-0012](../../docs/adr/0012-comunicazione-grpc-proposta.md); termini, criteri e verifiche nella [scheda TSK-16](../../docs/tasks/TSK-16-comunicazione-grpc.md). I punti segnati *scelta d'autore* sono proposte della preparazione, da guardare nella revisione.

- [File .proto](work-order-specification-v1.proto): chiamata gRPC fra Qualità e Produzione.
- [OpenAPI 3.1](work-order-specification-v1.openapi.json): rotta REST di Qualità.
- [Dataset](work-order-specification-demo-data.json): esempi, controesempi, permessi, stati e scenari di guasto.
- [File Pact](pacts/quality-production.json): il token che accompagna la chiamata, come segnaposto, e ciò che Qualità usa della risposta. Generato e verificato dai test.

I due servizi realizzano entrambi i tratti e la pagina del pezzo mostra la specifica. Funziona anche nello stack production. Evidenze, limiti e prove non eseguite sono nella [scheda](../../docs/tasks/TSK-16-comunicazione-grpc.md#chiusura-documentale--2-gennaio-2027).

## Risultato osservabile

| Tratto | Operazione | Successo |
| --- | --- | --- |
| Browser → Qualità | GET `/api/quality/work-orders/{orderId}/specification` | 200 con la specifica |
| Qualità → Produzione | `protoforge.production.specification.v1.WorkOrderSpecifications/GetWorkOrderSpecification` | `OK` con la specifica |

La lettura non scrive nulla. Qualità non salva copie: ogni lettura riuscita arriva da Produzione. *Scelta d'autore:* una copia in Qualità nasconderebbe il guasto e sarebbe una soluzione di riserva, tema di TSK-21.

## Campi

| REST | `.proto` | Numero | Significato |
| --- | --- | --- | --- |
| `workOrderId` | `work_order_id` | 1 | La commessa chiesta. Permette di controllare che la risposta sia quella giusta |
| `specificationId` | `specification_id` | 2 | Quale specifica |
| `specificationRevision` | `specification_revision` | 3 | Quale revisione, da 1 in su |
| `title` | `title` | 4 | Titolo |
| `materialCode` | `material_code` | 5 | Materiale |
| `tolerances` | `tolerances` | 6 | Tolleranze, testo libero |

*Scelta d'autore.* Sono i campi utili a chi verifica, presi dalla **fotografia salvata nella commessa** alla sua creazione: è la revisione con cui il pezzo è stato prodotto, anche se in futuro ne esistesse una nuova. L'ID accompagna la revisione, che da sola non direbbe di quale specifica.

Restano fuori:

- il **preventivo**, che non riguarda la verifica;
- **codice e quantità** della commessa, che Qualità ha già nel lotto;
- **stato e data di creazione** della commessa, che non aiutano a giudicare il pezzo;
- le **lavorazioni**, che la schermata non mostra. Se serviranno, si aggiungono con un numero nuovo.

## Che cosa fa Qualità, in ordine

Vince il primo controllo che fallisce.

| Ordine | Controllo | Risposta REST |
| --- | --- | --- |
| 1 | Token valido per Qualità | 401 |
| 2 | Ruolo `quality` | 403 |
| 3 | `orderId` in formato UUID | 400 VALIDATION_ERROR |
| 4 | Database di Qualità raggiungibile | 503 DATABASE_UNAVAILABLE |
| 5 | Lotto presente in Qualità | 404 LOT_NOT_FOUND |
| 6 | Chiamata a Produzione riuscita e risposta utilizzabile | 503 SPECIFICATION_UNAVAILABLE |
| 7 | — | 200 |

Fino al punto 5 **Produzione non viene chiamata**. *Scelta d'autore:* Qualità mostra la specifica delle sole commesse che sta verificando, e un indirizzo sbagliato non diventa traffico verso un altro servizio. Come nel [contratto di Qualità](../quality/README.md#esiti-e-precedenza-dei-controlli), LOT_NOT_FOUND non distingue una commessa inesistente da una non ancora completata.

La lettura del lotto finisce **prima** della chiamata: durante l'attesa Qualità non tiene occupata una connessione al proprio database. Altrimenti una Produzione lenta impedirebbe anche di registrare le verifiche.

## Che cosa fa Produzione, in ordine

| Ordine | Controllo | Stato gRPC |
| --- | --- | --- |
| 1 | Token presente, con firma, emittente, audience `protoforge-production` e scadenza validi | `UNAUTHENTICATED` |
| 2 | Ruolo `quality` | `PERMISSION_DENIED` |
| 3 | `work_order_id` in formato UUID | `INVALID_ARGUMENT` |
| 4 | Database di Produzione raggiungibile | `UNAVAILABLE` |
| 5 | Commessa esistente | `NOT_FOUND` |
| 6 | — | `OK` |

Un errore inatteso è `INTERNAL`. Se le chiavi di Keycloak non sono raggiungibili, il token non è giudicabile: è un guasto tecnico, `UNAVAILABLE`, non un rifiuto. Le descrizioni che accompagnano gli stati sono fisse: niente token, SQL o testo dell'eccezione.

**Ogni altro metodo gRPC** riceve `UNIMPLEMENTED`: il server non lo conosce. L'ordine della tabella vale per la chiamata prevista. Un metodo sconosciuto è respinto ancora prima, dalla libreria, senza guardare il token: non esiste nulla da proteggere e la risposta non rivela dati. È provato nei test di Produzione.

## Dagli stati gRPC alle risposte REST

| Esito della chiamata | Risposta REST | Categoria nel log di Qualità |
| --- | --- | --- |
| `OK` con risposta completa e della commessa chiesta | 200 | — |
| `UNAVAILABLE` | 503 SPECIFICATION_UNAVAILABLE | UNREACHABLE |
| `DEADLINE_EXCEEDED` | 503 SPECIFICATION_UNAVAILABLE | TIMEOUT |
| `UNAUTHENTICATED`, `PERMISSION_DENIED` | 503 SPECIFICATION_UNAVAILABLE | REFUSED |
| `NOT_FOUND`, `INVALID_ARGUMENT`, risposta `OK` incompleta o di un'altra commessa | 503 SPECIFICATION_UNAVAILABLE | INCONSISTENT |
| Ogni altro stato | 503 SPECIFICATION_UNAVAILABLE | UNEXPECTED |

*Scelta d'autore: un solo codice.* Per chi verifica la situazione è sempre la stessa: la specifica non c'è, si può riprovare e intanto lavorare. La causa serve a chi gestisce il sistema e sta nel log, con la categoria e l'ID della commessa, senza token e senza la descrizione ricevuta.

**`NOT_FOUND` non diventa 404.** Il lotto nasce da un evento di Produzione, quindi la commessa deve esistere. Se manca, i due servizi non sono coerenti: non è un indirizzo sbagliato.

**Un rifiuto del token non diventa 401 o 403.** Il frontend legge ogni 401 come sessione finita e ogni 403 come ruolo mancante. Qualità ha già accettato quella persona: rispondere così la farebbe uscire o le direbbe una cosa falsa.

### Perché 503 e non 502 o 504

Il codice di `frontend/src/api/client.ts` tratta 502, 503 e 504 **allo stesso modo**: errore del servizio, con il `code` letto dal corpo. Fa eccezione l'intestazione `X-ProtoForge-Proxy-Error`, che significa «servizio non raggiungibile» e la aggiunge soltanto il proxy: Nginx, oppure il server di sviluppo.

Nginx lascia passare com'è un 502 prodotto da un servizio, ma usa **lo stesso 502** quando è Qualità a non rispondere. Nel suo registro i due casi si confonderebbero. Un 503 arriva invece sempre da un servizio acceso, ed è già lo stato usato nei contratti per una dipendenza che manca. A distinguere la specifica dal database di Qualità è `code`, che il frontend usa già.

## Tempi

- La chiamata ha un limite totale di **3 secondi**, collegamento compreso. Alla scadenza Qualità smette di attendere.
- **Nessuna ripetizione automatica**, nemmeno da parte della libreria. Riprova la persona, con «Riprova».
- Prima della chiamata Qualità può attendere il proprio database per circa 3 secondi, con i limiti già in uso. Il totale resta sotto i 10 secondi dopo i quali il browser rinuncia.
- Dopo un guasto la lettura riprende da sola: quando Produzione è di nuovo sana, «Riprova» riesce **entro 10 secondi**, senza riavviare Qualità. *Scelta d'autore:* la libreria gRPC, dopo collegamenti falliti, aspetta sempre di più prima di ritentare, fino a circa due minuti, e in quel tempo fallisce subito. Come viene evitato è nella [scheda](../../docs/tasks/TSK-16-comunicazione-grpc.md#terza-tappa--qualità--31-dicembre-2026).

## Chi scrive è preciso, chi legge è tollerante

| Tratto | Chi risponde | Chi legge |
| --- | --- | --- |
| gRPC | Produzione valorizza **tutti** i campi e solo quelli del file | Qualità **ignora** un campo con un numero che non conosce e non lo passa al browser |
| REST | Qualità risponde con uno schema **chiuso** | Il frontend rifiuta i campi in più, come negli altri contratti |

In `proto3`, la versione del linguaggio usata qui, un campo mancante non dà errore: arriva vuoto, o a zero. Qualità perciò **controlla** la risposta: stessa commessa, testi non vuoti, revisione almeno 1. Se il controllo fallisce la specifica non è utilizzabile; non si mostra una tolleranza vuota.

## Come evolve il contratto

- C'è **un solo file** `.proto`, questo. Ogni servizio genera il proprio codice durante il build; il codice generato non si versiona e non nasce una libreria condivisa.
- Un campo nuovo prende un **numero nuovo**. I campi esistenti non cambiano numero o tipo.
- Numero e nome di un campo tolto si dichiarano `reserved`, così nessuno li riusa con un altro significato.
- Togliere un campo che Qualità usa, o cambiarne il significato, è **incompatibile**: nasce `v2`, in un package nuovo accanto a `v1`.
- Un campo nuovo diventa visibile nel browser solo aggiornando insieme OpenAPI, Qualità e frontend.

I [test di contratto](../../docs/adr/0012-comunicazione-grpc-proposta.md#9-test-di-contratto) controllano che Produzione dia ciò che Qualità usa. Dicono anche che la chiamata porta un token `Bearer`: il file contiene solo la scritta `TOKEN-DELLA-PERSONA`, e senza un token vero la verifica fallisce. Il file [`pacts/quality-production.json`](pacts/quality-production.json) lo genera il test di Qualità e lo verifica Produzione. Contiene il testo intero del `.proto`: cambiandone anche solo un commento va [rigenerato](../../docs/development.md#test-di-contratto-della-specifica).

## Sicurezza

**REST.** JWT con audience `protoforge-quality` e ruolo realm `quality`, alla rotta e al metodo applicativo, come le altre letture di Qualità.

**gRPC.** Qualità mette nella chiamata il token ricevuto dalla persona, nei metadati `authorization: Bearer <token>`. I metadati sono l'equivalente delle intestazioni HTTP. Produzione lo verifica da capo. Il ruolo `quality` ottiene soltanto questa lettura: le rotte REST di Produzione gli rispondono ancora 403. Chi ha soltanto il ruolo `production` viene rifiutato: ha già la propria lettura in REST. Chi ha più ruoli, fra cui `quality`, è ammesso.

Il token identifica la **persona**, non il servizio che chiama: Produzione non può distinguere Qualità da un altro programma con lo stesso token. È un limite accettato nell'[ADR-0012](../../docs/adr/0012-comunicazione-grpc-proposta.md#6-identità).

Il token non compare mai in log, errori, evidenze o file di contratto.

## Vincoli che gli schemi non esprimono

- `workOrderId` è quello del percorso; il confronto non distingue maiuscole e minuscole.
- I valori sono quelli della commessa in Produzione, carattere per carattere.
- Per una commessa la risposta non cambia nel tempo: la fotografia non è modificabile.

## Scenari

| Scenario | Cosa dimostra |
| --- | --- |
| specification-beside-inspection | Due commesse con specifiche diverse e un pezzo respinto per le dimensioni |
| lot-checked-first | ID non valido o lotto assente: Produzione non viene chiamata |
| production-stopped | Qualità si avvia e lavora con Produzione spenta; al ritorno la lettura riprende |
| production-slow | Produzione riceve la chiamata e non risponde: limite di 3 secondi, una sola chiamata, verifiche registrabili nel frattempo |
| production-database-down | Guasto del database di Produzione, distinto da quello di Qualità |
| quality-database-down | Guasto del database di Qualità: Produzione non viene chiamata |
| token-refused-by-production | Un rifiuto di Produzione non chiude la sessione |

I primi due sono in `scenarios`, gli altri in `faultScenarios`. `grpcResponses` contiene risposte complete, incomplete e con un campo sconosciuto; `statusMapping` la tabella degli stati. La preparazione verifica forma e coerenza dei file, non il comportamento dei servizi.
