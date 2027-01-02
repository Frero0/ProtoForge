---
stato: accettato
aggiornato: 2027-01-02
---
# Lotti finiti e rapporto di collaudo: contratto per TSK-18

Quando tutti i pezzi di una commessa sono accettati, chi lavora in Qualità può scaricare un **rapporto di collaudo**: un PDF con la specifica, tutte le verifiche e le rilavorazioni completate. Questo contratto descrive come si trovano i lotti finiti, come si chiede il rapporto e che cosa succede quando qualcosa non va.

Lo scambio ha tre tratti:

1. il **browser** chiama Qualità in REST;
2. **Qualità** chiede la specifica a Produzione con la [chiamata gRPC esistente](../work-order-specification/README.md);
3. **Qualità** manda una pagina HTML a **Gotenberg**, un programma di terze parti che la stampa in PDF.

Le decisioni sono nell'[ADR-0013](../../docs/adr/0013-rapporto-collaudo-gotenberg-proposta.md); termini, criteri e tappe nella [scheda TSK-18](../../docs/tasks/TSK-18-rapporto-collaudo.md). I punti segnati *scelta d'autore* sono proposte della preparazione, da guardare nella revisione.

- [OpenAPI 3.1](inspection-report-v1.openapi.json): le due rotte REST di Qualità.
- [Dataset](inspection-report-demo-data.json): esempi, controesempi, permessi, contenuto atteso dei rapporti, guasti e scenari.

Il contratto è **realizzato in parte**, sul branch di TSK-18. Esistono le due rotte, con i controlli fino alla specifica compresa. Manca il PDF: un lotto che supera ogni controllo riceve 503 REPORT_UNAVAILABLE. Lo stato delle tappe è nella [scheda](../../docs/tasks/TSK-18-rapporto-collaudo.md#piano-dellincaricato).

## Risultato osservabile

| Tratto | Operazione | Successo |
| --- | --- | --- |
| Browser → Qualità | GET `/api/quality/finished-lots` | 200 con i lotti finiti, anche nessuno |
| Browser → Qualità | GET `/api/quality/work-orders/{orderId}/inspection-report` | 200 con il PDF |
| Qualità → Produzione | `WorkOrderSpecifications/GetWorkOrderSpecification`, invariata | La specifica della commessa |
| Qualità → Gotenberg | POST `/forms/chromium/convert/html` | 200 con il PDF |

*Scelta d'autore: i percorsi.* L'elenco è accanto a `/api/quality/lots`, che non cambia. Il rapporto sta sotto la commessa, come il lotto e la specifica. Sono due letture: non scrivono nulla e si possono ripetere.

## Lotti finiti

Un lotto è **finito** quando i pezzi accettati sono quanti la quantità della commessa. Un pezzo mai verificato non è salvato, quindi non basta che manchino pezzi respinti.

Ogni voce riporta `workOrderId`, `workOrderCode`, `quantity`, `openedAt`, `finishedAt`, `lotUrl` e `reportUrl`. `finishedAt` è l'istante della verifica più recente del lotto, quella che lo ha finito: si ricava dai dati presenti, senza una colonna nuova.

*Scelta d'autore: l'ordine.* Prima i lotti finiti **più di recente**; a parità di istante, per `workOrderCode`. Chi cerca un rapporto di solito vuole quello appena concluso. L'elenco dei lotti aperti ha l'ordine opposto, perché lì conta chi aspetta da più tempo.

Non ci sono filtri né paginazione nel servizio. La schermata mostra 20 voci per volta con `Paged`, il componente già in uso. È un limite accettato per i volumi del prototipo: a differenza dei lotti aperti, questo elenco cresce sempre.

Un lotto finito **non è una commessa chiusa**: il comando di chiusura non esiste.

## Che cosa fa Qualità per il rapporto, in ordine

*Scelta d'autore: la precedenza.* Vince il primo controllo che fallisce.

| Ordine | Controllo | Risposta REST |
| --- | --- | --- |
| 1 | Token valido per Qualità | 401 |
| 2 | Ruolo `quality` | 403 |
| 3 | `orderId` in formato UUID | 400 VALIDATION_ERROR |
| 4 | Database di Qualità raggiungibile | 503 DATABASE_UNAVAILABLE |
| 5 | Lotto presente in Qualità | 404 LOT_NOT_FOUND |
| 6 | Tutti i pezzi accettati | 409 LOT_NOT_FINISHED |
| 7 | Lotto entro i [limiti del rapporto](#dimensione-massima) | 409 REPORT_TOO_LARGE |
| 8 | Specifica ricevuta da Produzione e utilizzabile | 503 SPECIFICATION_UNAVAILABLE |
| 9 | PDF ricevuto da Gotenberg e utilizzabile | 503 REPORT_UNAVAILABLE |
| 10 | — | 200 |

- Fino al punto 7 **non parte nessuna chiamata** verso Produzione o Gotenberg.
- Se fallisce il punto 8, Gotenberg non viene chiamato: un rapporto senza tolleranze non esiste.
- Lotto, verifiche e rilavorazioni si leggono insieme, in un'unica fotografia coerente del database. La lettura **finisce prima** di chiamare Produzione: durante le attese Qualità non tiene aperta nessuna transazione o connessione al database.

L'elenco dei lotti finiti non ha parametri: 401, 403, 503 del database, poi 200.

Come nel [contratto di Qualità](../quality/README.md#esiti-e-precedenza-dei-controlli), LOT_NOT_FOUND non distingue una commessa inesistente da una non ancora completata, e 409 significa che è lo stato del lotto a impedire l'operazione.

## Dimensione massima

La quantità di una commessa oggi non ha un tetto utile: lo schema accetta oltre due miliardi di pezzi. Un rapporto enorme occuperebbe la memoria di Qualità e di Gotenberg e supererebbe i tempi.

*Scelta d'autore.* Un rapporto contiene al massimo **200 pezzi** e **1.000 verifiche**. Oltre, la risposta è 409 REPORT_TOO_LARGE, prima di ogni chiamata. Serve anche il secondo limite, perché un pezzo può essere rilavorato e riverificato senza un massimo: contare i pezzi non basta.

I due numeri sono **confermati** da Federico il 2 gennaio 2027, dopo la [misura](../../docs/tasks/TSK-18-rapporto-collaudo.md#prima-tappa-su-linux--2-gennaio-2027) del caso peggiore, cioè 1.000 verifiche con note di 500 caratteri. Valgono a una condizione: nelle note [gli a capo diventano spazi](#contenuto-del-pdf). Se un altro caso non stesse nei tempi e nella memoria, si abbassano i limiti, non si alzano tempo o memoria.

Il lotto oltre il limite resta nell'elenco e si consulta un pezzo alla volta, come oggi.

## Contenuto del PDF

Il PDF non si può descrivere con uno schema. Il contenuto si controlla **estraendone il testo** e confrontandolo con i casi in `reports` del dataset.

| Parte | Che cosa contiene |
| --- | --- |
| Titolo | «Rapporto di collaudo» e codice della commessa; lo stesso testo è il titolo del documento |
| Commessa | Codice, quantità, apertura e fine del lotto |
| Specifica | Titolo, ID, revisione, materiale, tolleranze |
| Riepilogo | Numero di pezzi, di verifiche e di rilavorazioni completate |
| Pezzi | Per ciascuno, in ordine di numero: **tutte** le verifiche con numero, data, esito, difetto e note, e le rilavorazioni completate con la data, nell'ordine in cui sono avvenute |
| Piè di pagina | Codice della commessa, numero di pagina e totale delle pagine |

- Un pezzo accettato alla prima verifica mostra una riga sola. Una nota assente non lascia una casella vuota da interpretare: la riga non compare.
- **Gli a capo di una nota diventano spazi:** «Prima riga», a capo, «Seconda riga» si legge «Prima riga Seconda riga». Conservandoli, una nota di 500 caratteri potrebbe occupare centinaia di righe e mille note esaurirebbero la memoria di Gotenberg. Come in ogni pagina HTML, più spazi e a capo di seguito ne mostrano uno solo. In Qualità la nota resta com'è stata scritta. Decisione di Federico del 2 gennaio 2027; caso P004 di `pfDemo005`.
- Il rapporto non dice mai «commessa chiusa», non contiene il preventivo e non mostra gli identificativi interni di verifiche e rilavorazioni.
- Riporta la dicitura «Documento per uso interno».
- Le date di **richiesta** di una rilavorazione restano in Produzione: Qualità conosce solo il completamento.

*Scelte d'autore sulla forma:*

- **Lingua:** italiano, con gli stessi nomi dei difetti usati dalle schermate, elencati in `defectLabels`.
- **Fuso orario:** **UTC**, scritto accanto a ogni ora, per esempio «17 dicembre 2026, 15:00:00 UTC». È quello che le schermate di Qualità mostrano già: con l'ora italiana la stessa verifica avrebbe due orari diversi, uno a video e uno su carta.
- **Nome del file:** `rapporto-collaudo-{codice}.pdf`. Il codice contiene solo lettere maiuscole, cifre e trattini, quindi è sempre un nome valido.
- **Pagina:** A4 verticale. Le note stanno su una riga propria, a tutta larghezza; le parole lunghissime vanno a capo.
- **Caratteri:** famiglia Liberation Sans, presente nell'immagine, con i caratteri generici come riserva. Nessun carattere si scarica.

**Stessi dati, non stessi byte.** Due rapporti dello stesso lotto hanno lo stesso testo. I file possono differire, almeno per la data di creazione: nelle prove si confronta il testo, mai l'impronta del file.

## L'HTML e i testi variabili

L'HTML lo compone **solo Qualità**. Non accetta HTML, indirizzi o opzioni da fuori, e la pagina non contiene risorse esterne: niente immagini, fogli di stile o caratteri da scaricare.

Ogni testo variabile è **reso innocuo**: i caratteri che in HTML hanno un significato, `&`, `<`, `>`, `"` e `'`, diventano le rispettive sequenze. Vale per le note, per la specifica e per ogni altro valore, senza eccezioni «perché tanto è controllato». Una nota con `<script>` compare nel rapporto così com'è scritta. Il caso P002 di `pfDemo005` lo prova.

I testi variabili stanno solo nel contenuto della pagina, mai dentro fogli di stile, attributi o script.

Un test di Qualità controlla che la pagina **non contenga elementi o attributi che caricano risorse**: Gotenberg, da solo, [non lo segnalerebbe](#la-richiesta-a-gotenberg). Un indirizzo scritto come testo in una nota è ammesso: è contenuto, non una richiesta.

*Scelta d'autore: nessuna dipendenza nuova.* L'HTML si compone in Java con una classe dedicata, e la trasformazione dei caratteri usa `HtmlUtils` di Spring, già presente. La pagina ha una sola forma: un motore di modelli aggiungerebbe una libreria da mantenere senza togliere la necessità di provare le note con HTML.

## La richiesta a Gotenberg

Una richiesta HTTP `multipart/form-data`, cioè divisa in parti come l'invio di un modulo con file.

| Parte | Valore | Perché |
| --- | --- | --- |
| `index.html` | La pagina del rapporto | Nome richiesto da Gotenberg |
| `footer.html` | Piè di pagina | Chromium vi scrive numero e totale delle pagine |
| `paperSize` | `A4` | Il valore predefinito è il formato americano Letter |
| Margini | In millimetri, con spazio per il piè di pagina | Uno troppo alto coprirebbe il testo |
| `failOnResourceLoadingFailed` | `true` | Se manca un **file** che la pagina si aspetta insieme a sé, la conversione fallisce con 409 invece di uscire incompleta |

**Un indirizzo esterno non fa fallire la conversione.** Con le uscite negate, Gotenberg rifiuta l'indirizzo prima di chiederlo, lo omette e restituisce il PDF con 200: nessuna richiesta parte, ma dalla risposta il difetto non si vede. Lo esclude il test sulla pagina.

La richiesta **non contiene il token**, il nome o altri dati di chi chiede il rapporto. Gotenberg non ha credenziali: lo protegge la rete, che contiene solo Qualità.

## Quando il PDF è utilizzabile

Una risposta 200 non basta. Qualità controlla che il tipo sia `application/pdf`, che il corpo cominci con `%PDF-`, che sia arrivato per intero e che non superi **10 MiB**, *scelta d'autore*. Solo dopo risponde al browser: una risposta sbagliata non gli arriva nemmeno in parte.

| Che cosa succede | Risposta REST | Categoria nel log di Qualità |
| --- | --- | --- |
| PDF utilizzabile | 200 | — |
| Gotenberg spento o non raggiungibile | 503 REPORT_UNAVAILABLE | UNREACHABLE |
| Nessuna risposta completa entro 10 secondi | 503 REPORT_UNAVAILABLE | TIMEOUT |
| Coda piena, 429 | 503 REPORT_UNAVAILABLE | BUSY |
| Ogni altro stato HTTP, o collegamento interrotto a metà | 503 REPORT_UNAVAILABLE | FAILED |
| 200 con un contenuto che non è un PDF utilizzabile | 503 REPORT_UNAVAILABLE | INVALID_RESPONSE |

*Scelta d'autore: un solo codice.* Per chi chiede il rapporto la situazione è la stessa: il PDF non c'è e si può riprovare. La causa serve a chi gestisce il sistema. Nel log vanno categoria, stato HTTP e ID della commessa; mai il testo ricevuto, l'HTML, le note o un token.

I guasti della specifica restano quelli di [TSK-16](../work-order-specification/README.md#dagli-stati-grpc-alle-risposte-rest), con lo stesso codice e le stesse categorie.

## Tempi

| Attesa | Massimo | Origine |
| --- | --- | --- |
| Database di Qualità | Limiti già in uso | Invariati |
| Specifica da Produzione | 3 secondi | Come oggi |
| PDF da Gotenberg, dal collegamento all'ultimo byte | 10 secondi | *Scelta d'autore*, da misurare |
| Browser, per questa sola richiesta | 20 secondi | *Scelta d'autore*; le altre restano a 10 |
| Nginx | 30 secondi | Invariato |

Specifica e PDF occupano al massimo 13 secondi: il browser riceve la risposta di Qualità prima di rinunciare, e Nginx non la interrompe. La prima tappa misura i tempi veri.

- **Nessuna ripetizione automatica**, nemmeno nascosta nella libreria HTTP. Riprova la persona.
- Alla scadenza Qualità chiude il collegamento. Anche Gotenberg ha un proprio limite di 10 secondi, coda compresa: una richiesta abbandonata non resta a occupare il posto. I due limiti possono scattare quasi insieme: con il Gotenberg vero una conversione lenta può finire nel log come TIMEOUT o come FAILED. Per chi chiede il rapporto non cambia nulla.
- Quando Gotenberg o Produzione tornano sani, «Riprova» riesce **entro 10 secondi**, senza riavviare Qualità.

## Come il browser riceve il PDF

Un collegamento normale verso il file non può funzionare: il browser non invierebbe il token, e metterlo nell'indirizzo lo lascerebbe nella cronologia e nei log.

1. La pagina fa la richiesta come le altre, con il token nell'intestazione `Authorization`. Chiede `application/pdf` e, per gli errori, `application/problem+json`.
2. Riceve il PDF come **dati in memoria**, non come JSON. Controlla che il tipo sia `application/pdf` e che non sia vuoto.
3. Crea un indirizzo temporaneo, valido solo in quella pagina, e avvia lo scaricamento con il nome del file. Poi lo elimina.

`frontend/src/api/client.ts` oggi legge solo JSON e aspetta 10 secondi: serve un modo in più, per questa sola richiesta. Tutto il resto vale come prima, cioè 401, 403, sessione finita, servizio non raggiungibile e lettura del `code` negli errori.

Il PDF **si scarica e non si apre dentro la pagina**: le regole di sicurezza di Nginx vietano i contenuti incorporati, e non si allentano.

La risposta porta `Content-Disposition: attachment` con il nome del file e `Cache-Control` con `no-store`: nessuna copia resta lungo il percorso.

## Errori

Sono `application/problem+json` con `type`, `title`, `status` e `code` stabile, a schema chiuso, come negli altri contratti di Qualità. I codici nuovi sono tre: LOT_NOT_FINISHED, REPORT_TOO_LARGE e REPORT_UNAVAILABLE. Gli altri hanno titolo e stato già in uso.

Un rifiuto del token da parte di Produzione non diventa mai 401 o 403: il frontend li leggerebbe come sessione finita o ruolo mancante.

## Sicurezza

Le due rotte richiedono un JWT con audience `protoforge-quality` e ruolo realm `quality`, verificato alle rotte e ai metodi applicativi, come le altre letture di Qualità. Verso Produzione si inoltra il token della persona, come oggi.

Chi scarica un rapporto **non viene registrato** e le note sono leggibili nel file: sono [limiti accettati](../../docs/adr/0013-rapporto-collaudo-gotenberg-proposta.md#limiti-accettati).

## Vincoli che gli schemi non esprimono

- Nell'elenco ogni commessa compare una volta, nell'ordine indicato; `finishedAt` non precede `openedAt`.
- `lotUrl` e `reportUrl` riguardano la commessa della voce.
- Un lotto finito non torna indietro: una volta nell'elenco, vi resta.
- Un lotto non compare mai insieme in `/api/quality/lots` e in `/api/quality/finished-lots` nella stessa fotografia dei dati. Fra due letture successive del browser può succedere, per pochi secondi.

## Scenari

| Scenario | Cosa dimostra |
| --- | --- |
| report-of-finished-lots | Elenco, due rapporti con specifiche diverse, secondo rapporto con gli stessi dati |
| lot-not-finished | ID non valido, lotto assente, in corso, con un pezzo respinto e con un pezzo da riverificare: zero chiamate; poi il lotto finisce |
| production-stopped | Senza specifica nessun rapporto; al ritorno «Riprova» riesce |
| gotenberg-stopped | Qualità parte e lavora; al ritorno, anche in un container ricreato, «Riprova» riesce |
| gotenberg-slow | Limite di 10 secondi, una sola chiamata, verifiche registrabili con 20 rapporti in attesa |
| gotenberg-busy | Coda piena: rifiuto immediato |
| gotenberg-not-pdf | Una risposta riuscita che non è un PDF |
| quality-database-down | Nessuna chiamata verso gli altri |
| token-refused-by-production | Un rifiuto di Produzione non chiude la sessione |

I primi due sono in `scenarios`, gli altri in `faultScenarios`. `gotenbergResponses` elenca le risposte simulate; `reports` contiene i dati di partenza e il testo atteso, con pezzi verificati più volte, note con HTML, caratteri come «±» e parole lunghissime; `reports.limits` i casi al limite.

La preparazione verifica forma e coerenza dei file, non il comportamento dei servizi.
