---
stato_documento: in-corso
aggiornato: 2027-01-02
---
# TSK-18 — Rapporto di collaudo con Gotenberg

## Risultato e riferimenti

TSK-18 è il secondo addizionale della fase 9 della [sequenza](../project-sequence.md#9--addizionali). Porta avanti [A03](../requirements/README.md): l'uso di un servizio di terze parti non visto a lezione.

Oggi, quando l'ultimo pezzo di una commessa è accettato, il lotto sparisce dall'elenco di Qualità e le verifiche si leggono solo un pezzo alla volta. Al termine, nella pagina di Qualità, sotto i lotti da verificare, c'è l'elenco **«Lotti finiti»**. Da ogni lotto si scarica il **rapporto di collaudo**: un PDF con la specifica, tutte le verifiche di ogni pezzo e le rilavorazioni completate. Il PDF lo impagina **Gotenberg**, un programma scritto da altri che teniamo acceso noi in un container. Se Gotenberg o Produzione sono spenti il rapporto non esce, la pagina lo dice e offre «Riprova»; le verifiche si registrano lo stesso.

Termini usati qui:

- **Lotto finito:** tutti i pezzi della commessa sono accettati. Non è una «commessa chiusa»: il comando di chiusura non esiste.
- **Self-hosted:** programma di terze parti acceso sul nostro PC, invece che usato su Internet.
- **Gotenberg e Chromium:** Gotenberg riceve una pagina HTML e restituisce un PDF; dentro usa Chromium, il browser su cui si basa Google Chrome, senza finestre.
- **Variante e impronta di un'immagine:** la variante dice che cosa contiene, qui il solo Chromium; l'impronta (*digest*) è un codice calcolato sul contenuto e garantisce che l'immagine sia sempre la stessa.
- **Sola lettura:** il container non può modificare i propri file. Ciò che deve scrivere va in cartelle temporanee **in memoria**, dette `tmpfs`.
- **Rendere innocuo un testo** (*escaping*)**:** trasformare i caratteri speciali dell'HTML, così che una nota con `<b>` si legga `<b>` e non diventi grassetto.
- **Coda:** richieste che Gotenberg tiene in attesa mentre ne lavora una. Piena la coda, rifiuta subito.

Riferimenti: [ADR-0013 Accettata](../adr/0013-rapporto-collaudo-gotenberg-proposta.md) per le decisioni; [contratto](../../contracts/inspection-report/README.md) per rotte, codici, contenuto e guasti; [contratto di Qualità](../../contracts/quality/README.md); [US02](../requirements/US02.md), AC02-06 e AC02-07; [ADR-0011](../adr/0011-stack-production-proposta.md) per stack e memoria; [ADR-0012](../adr/0012-comunicazione-grpc-proposta.md) per la specifica.

Responsabile e autore **Federico**, revisore **Davide**, anche su Windows. Assegnazione e stato autorevoli nel [registro](BOARD.md); Pronta decorre dall'integrazione di questa preparazione.

## Ambito

L'esecuzione è **una sola PR applicativa** e comprende:

- **Qualità:** rotta dei lotti finiti; rotta del rapporto; lettura dei dati; composizione dell'HTML; chiamata a Gotenberg dietro un'interfaccia propria; conversione degli esiti.
- **Frontend:** elenco «Lotti finiti», scaricamento, messaggi e «Riprova»; in `client.ts`, la lettura di un PDF per questa sola richiesta.
- **Sviluppo:** un file Compose **separato** con il solo Gotenberg.
- **Stack production:** nono container e rete dedicata in `infra/production/compose.yaml`; avviso sulla memoria di `tools/production/stack.py`; prove delle reti, dei permessi del container e delle versioni.
- **Verifiche:** test automatici, runner con processi reali, collection Postman e [guida di sviluppo](../development.md) con i comandi provati.

## Esclusioni

La preparazione modifica soltanto documenti e contratti.

L'esecuzione esclude:

- chiusura della commessa, firma digitale, archiviazione o invio del rapporto, rapporto per il cliente;
- rapporto di un lotto non finito, nemmeno come bozza;
- Resilience4j, WireMock, ripetizioni e circuit breaker (TSK-21); Kubernetes, Istio e cifratura fra servizi (TSK-17);
- modifiche a `infra/compose.yaml`, realm, segreti, eventi, rotte e contratti esistenti, `GET /api/quality/lots` compresa;
- tabelle o migrazioni nuove: i dati necessari sono già salvati;
- volumi, segreti o porte pubblicate per Gotenberg nello stack production.

**Se una di queste risultasse necessaria, l'esecuzione si ferma e chiede.**

Produzione, Magazzino e Manutenzione non cambiano.

## Dipendenze e decisioni

TSK-10, TSK-11, TSK-15 e TSK-16 sono Concluse: servizio Qualità, sue schermate, stack production e specifica della commessa sono disponibili. Non resta nessuna decisione che blocchi l'avvio.

Le dieci decisioni sono accettate da Federico il 2 gennaio 2027, con decorrenza dall'integrazione di questa preparazione. Davide non vi ha partecipato: ne è informato nella PR e può proporre modifiche anche dopo il merge, secondo la [procedura](README.md#revisione-indipendente). Motivi, alternative scartate e conseguenze sono nell'ADR.

| N. | Tema | In breve | Dettaglio |
| --- | --- | --- | --- |
| 1 | Servizio | Gotenberg, self-hosted, in un container | [ADR-0013 §1](../adr/0013-rapporto-collaudo-gotenberg-proposta.md#1-servizio) |
| 2 | Proprietario | Qualità, dietro una propria interfaccia; i microservizi restano quattro | [§2](../adr/0013-rapporto-collaudo-gotenberg-proposta.md#2-proprietario) |
| 3 | Quando | Solo a lotto finito; mai «commessa chiusa» | [§3](../adr/0013-rapporto-collaudo-gotenberg-proposta.md#3-quando) |
| 4 | Conservazione | Nessuna: si rigenera a ogni richiesta | [§4](../adr/0013-rapporto-collaudo-gotenberg-proposta.md#4-conservazione) |
| 5 | Lotti finiti | Elenco nuovo sotto i lotti da verificare, con una lettura nuova | [§5](../adr/0013-rapporto-collaudo-gotenberg-proposta.md#5-elenco-dei-lotti-finiti) |
| 6 | Contenuto | Uso interno, completo, note comprese | [§6](../adr/0013-rapporto-collaudo-gotenberg-proposta.md#6-contenuto) |
| 7 | Specifica | Da Produzione con il gRPC esistente; senza, nessun rapporto | [§7](../adr/0013-rapporto-collaudo-gotenberg-proposta.md#7-specifica) |
| 8 | Memoria | 512 MiB iniziali, da misurare; somma dei limiti 4.608 MiB | [§8](../adr/0013-rapporto-collaudo-gotenberg-proposta.md#8-memoria) |
| 9 | Persone | Federico autore, Davide revisore, anche su Windows | [§9](../adr/0013-rapporto-collaudo-gotenberg-proposta.md#9-persone) |
| 10 | PR | Tre: preparazione, applicativo unico a tappe, chiusura | [§10](../adr/0013-rapporto-collaudo-gotenberg-proposta.md#10-pr) |

### Scelte d'autore

Non sono decisioni di Federico: sono proposte della preparazione, da guardare nella revisione. L'esecuzione può cambiarle annotando il motivo; se cambia un comportamento visibile, si aggiorna prima il contratto.

| Scelta | Proposta | Motivo |
| --- | --- | --- |
| Percorsi | `/api/quality/finished-lots` e `/api/quality/work-orders/{orderId}/inspection-report` | Il primo affianca `/lots`, che non cambia; il secondo segue lotto e specifica |
| Codici | 409 LOT_NOT_FINISHED, 409 REPORT_TOO_LARGE, 503 REPORT_UNAVAILABLE, oltre a quelli esistenti | In Qualità il 409 dice già che è lo stato del lotto a impedire l'operazione. Un solo codice per Gotenberg, perché chi aspetta può fare una cosa sola: riprovare. [Tabella](../../contracts/inspection-report/README.md#quando-il-pdf-è-utilizzabile) |
| Precedenza | Token, ruolo, ID, database, lotto, lotto finito, dimensione, specifica, PDF | I controlli senza costo vengono prima: un lotto non finito o assente genera **zero** chiamate. [Ordine completo](../../contracts/inspection-report/README.md#che-cosa-fa-qualità-per-il-rapporto-in-ordine) |
| Tempi | 3 secondi per la specifica, 10 per Gotenberg, 20 per il browser | 3 + 10 sta sotto 20, che sta sotto i 30 di Nginx. Il margine è ragionevole ma non dimostra, da solo, che l'errore arrivi sempre da chi sa spiegarlo: restano fuori lettura del database, composizione dell'HTML e trasferimento, e i limiti SQL valgono per singola istruzione. La prima tappa misura solo Gotenberg; **l'intero percorso si misura nelle tappe 3 e 5**, anche dopo la ricreazione del container, distinguendo ricerca dell'indirizzo e conversione |
| Dimensione massima | 200 pezzi e 1.000 verifiche | La dimostrazione usa lotti da 20 e 5 pezzi. Il limite sulle verifiche serve perché le rilavorazioni di un pezzo non hanno un tetto. Da provare con il caso peggiore |
| Dimensione del PDF accettato | 10 MiB | Un massimo evita che una risposta sbagliata riempia la memoria di Qualità |
| Ordine dell'elenco | Dal finito più di recente; 20 voci per volta con `Paged` | Di solito serve il rapporto appena concluso |
| Fuso orario | UTC, scritto accanto a ogni ora | È quello delle schermate di Qualità: due orari diversi per la stessa verifica confonderebbero |
| Lingua, nome del file, pagine | Italiano; `rapporto-collaudo-{codice}.pdf`; A4 con numero e totale delle pagine | Il codice è già adatto a un nome di file |
| Caratteri | Liberation Sans, presente nell'immagine | Nessun carattere da scaricare; copre accenti, «±», «≤», «Ø», «µ»: da provare |
| Composizione dell'HTML | Java, con `HtmlUtils` di Spring; **nessuna dipendenza nuova** | La pagina è una sola. Un motore di modelli sarebbe una libreria in più per un solo documento |
| Estrazione del testo nelle prove | Apache PDFBox, **solo nei test** di Qualità; versione da fissare nella prima tappa | Serve uno strumento diverso da quello che genera il PDF, uguale su Linux, CI e Windows. Non entra nel servizio |
| Gotenberg occupato | Una conversione per volta, tre in attesa, poi rifiuto | La documentazione indica una conversione ogni 512 MiB. Una coda lunga produrrebbe solo attese scadute |
| Nomi | Cartella `contracts/inspection-report/`, rete `inspection-report`, container `gotenberg`, file `infra/compose.gotenberg.yaml`, variabile `GOTENBERG_URL` | Come le reti e le variabili esistenti |

## Punti tecnici

Tre livelli di certezza, da non confondere:

- **Letto:** visto nel codice di `f026818`, oppure nella documentazione o nel codice ufficiale di Gotenberg 9.19.1.
- **Misurato da terzi:** un numero ottenuto da altri, su un'altra versione. Orienta, non dimostra.
- **Da provare:** l'esecuzione lo dimostra o si ferma.

### Gotenberg

- **Immagine.** *Letto* su Docker Hub il 2 gennaio 2027. `gotenberg/gotenberg:9.19.1-chromium`, impronta dell'indice `sha256:51b0f3c0a1da684c9f1ab4ef7b7255a05e219c3d21cef939cd5871dc6ccc0d36`, circa 474 MB compressi per amd64. L'indice comprende più architetture: la stessa riga vale su Linux e Windows.
- **Utente, porta e salute.** *Letto.* Utente 1001 non amministratore, porta 3000, `/health` senza credenziali, `curl` presente per il controllo di salute.
- **Conversione.** *Letto* nel codice: POST `/forms/chromium/convert/html`, con `index.html` e, facoltativo, `footer.html`. Un campo sconosciuto riceve 400.
- **Memoria.** *Letto:* la documentazione indica 512 MiB come minimo. *Misurato da terzi:* circa 150 MiB a riposo e 233–310 MB di picco, con la 8.37.0 completa; la guida non si è riaperta e solo il picco di 310 MB è [riscontrato](../../context/SOURCES.md#preparazione-di-tsk-18-del-2-gennaio-2027). *Da provare* con la nostra versione e il nostro rapporto.
- **Anche le cartelle temporanee occupano quella memoria.** Un `tmpfs` sta in memoria e conta nel limite del container. Chromium vi scrive il proprio profilo e, perché Gotenberg lo avvia con `disable-dev-shm-usage`, anche ciò che di norma terrebbe nella memoria condivisa.
- **Sola lettura.** *Letto:* le pagine ufficiali consultate non la descrivono; una proposta di aggiunta alla documentazione, non ancora accolta, la descrive con `/tmp` e la cartella dell'utente in `tmpfs`. Il codice crea file di lavoro e profilo sotto `/tmp`. *Misurato da terzi:* riuscita con `/tmp` e `/home/gotenberg` in `tmpfs`, sulla versione 8; un altro progetto riporta che senza la seconda Chromium non partiva. ***Da provare*** con la 9.19.1. Il `tmpfs` della cartella dell'utente deve appartenere a 1001.
- **Nessuna sandbox di Chromium.** *Letto* nel codice: `no-sandbox` è fisso. La difesa è intorno al container: [limite accettato](../adr/0013-rapporto-collaudo-gotenberg-proposta.md#limiti-accettati).
- **Aggiornamenti.** *Letto:* solo l'ultima versione riceve correzioni. La 9.19.1 è del 30 dicembre 2026 ed è il quindicesimo rilascio in poco più di un mese. Versione e impronta si fissano e si ricontrollano in TSK-20. Se nel frattempo esce una correzione di sicurezza, si segnala e si decide.

### Opzioni proposte

Ogni opzione è anche una variabile d'ambiente. Nomi e significati sono *letti* nella documentazione e nel codice della 9.19.1; l'effetto è *da provare* nella prima tappa.

| Variabile | Valore iniziale | A che cosa serve |
| --- | --- | --- |
| `API_DISABLE` | `libreoffice,convert,pdf,stages,webhook,download-from` | Spegne ciò che non si usa. Le rotte spente rispondono 404. Le vecchie opzioni una per una sono deprecate |
| `CHROMIUM_DISABLE_JAVASCRIPT` | `true` | Nessuno script nelle pagine |
| `OUTBOUND_DENY` | `all` | Nessuna richiesta verso l'esterno. I file inviati con la richiesta restano leggibili |
| `CHROMIUM_MAX_CONCURRENCY` | `1` | È già il valore automatico con 512 MiB; scritto per renderlo visibile |
| `CHROMIUM_MAX_QUEUE_SIZE` | `4` | Conta anche la conversione in corso. Oltre, 429 |
| `API_TIMEOUT` | `10s` | Coda compresa. Oltre, 503: per Qualità è un altro stato d'errore, non una scadenza propria |
| `API_BODY_LIMIT` | `5MB` | Oltre, 413. Copre il caso peggiore stimato, circa 3 MB di note |
| `CHROMIUM_AUTO_START` | `true` | Chromium parte con il container: la prima richiesta non paga l'avvio e `/health` lo comprende. Costa memoria a riposo |

- **`CHROMIUM_MAX_MEMORY`** riavvierebbe Chromium prima che il container esaurisca la memoria. *Letto:* un valore troppo basso fa fallire ogni conversione. Si decide dopo la misura, non prima.
- **Rotta di diagnostica** spenta per impostazione predefinita: non si accende.
- **Avvisi previsti nel log.** *Letto:* a ogni avvio Chromium prova a chiedere aggiornamenti a Google. Con le uscite negate la richiesta è rifiutata e restano fino a quattro avvisi. Non sono un errore.
- **Piè di pagina con JavaScript spento.** *Da provare:* numero e totale delle pagine li scrive Chromium. Se non comparissero, l'alternativa è la numerazione con i fogli di stile, non riaccendere JavaScript.

### Qualità

- **Dati già presenti.** *Letto.* Verifiche con note, data e difetto sono in `inspections`; le rilavorazioni completate in `completed_reworks`. Mancano solo le letture di tutto il lotto insieme. `finishedAt` si ricava dalla verifica più recente.
- **Lotto finito.** *Letto.* `QualityStore.lots()` restituisce già ogni lotto con i conteggi; un pezzo mai verificato non ha una riga. La condizione è «accettati uguali alla quantità».
- **Niente transazioni durante le attese.** *Letto.* `OrderSpecifications` chiude già la lettura del lotto prima di chiamare Produzione: si segue lo stesso schema. Le connessioni al database sono 10.
- **Rotte chiuse.** *Letto.* `SecurityConfiguration` elenca le rotte aperte e nega le altre: vanno aggiunte solo queste due.
- **Limite sull'intera risposta.** *Da provare.* Nei client HTTP il limite può valere fino alle intestazioni e non per il corpo. Il caso `stalled-body` lo verifica: 10 secondi dal collegamento all'ultimo byte.
- **Nessuna ripetizione, nemmeno nascosta.** *Da provare* contando le richieste arrivate. Anche i rinvii a un altro indirizzo non si seguono.
- **HTTP/1.1.** *Da provare.* Il client del JDK, se non gli si dice altro, propone HTTP/2: si fissa la versione 1.1.
- **Container ricreato.** *Letto.* `QualityApplication` conserva già gli indirizzi per 5 secondi, da TSK-16. *Da provare* che basti per riprendere entro 10.
- **Errori a chi ha chiesto un PDF.** *Da provare.* La richiesta accetta `application/pdf` e `application/problem+json`: Spring deve rispondere con il secondo in caso di errore, non con un 406.
- **Indirizzo di Gotenberg.** In sviluppo un valore locale; nello stack è obbligatorio come `PRODUCTION_GRPC_TARGET`. Non è un segreto. Se manca, Qualità non parte; se è giusto ma Gotenberg è spento, parte.
- **Memoria.** *Letto:* nella [misura di TSK-16](TSK-16-comunicazione-grpc.md#memoria-ac16-19) Qualità ha un picco di 395 MiB su 512. Ora terrà in memoria anche HTML e PDF.

### Schermata

- **Una sola pagina, due elenchi.** *Letto.* `OpenLots.tsx` legge ogni 5 secondi con `useReader`. Il secondo elenco ha una lettura propria: un errore in uno non nasconde l'altro.
- **Scaricamento.** Vale per il singolo lotto: pulsante disattivato durante l'attesa, messaggio vicino al lotto, «Riprova». Un aggiornamento dell'elenco non cancella attesa o errore.
- **`client.ts`.** *Letto.* Invia `Accept: application/json`, legge con `response.json()` e ha un limite di 10 secondi modificabile per richiesta. Serve la lettura di un file, con 20 secondi, senza cambiare le altre richieste.
- **Regole di sicurezza di Nginx.** *Letto:* vietano i contenuti incorporati. *Da provare* che lo scaricamento da un indirizzo temporaneo funzioni senza toccarle, in Chrome e in Firefox.
- **Codici nuovi.** *Letto.* Un test confronta i codici con gli OpenAPI: il nuovo contratto va aggiunto all'elenco.

### Rete e stack production

- **Sottorete.** *Letto.* L'ultima usata è `.176/28`: la prima libera è **`.192/28`**. La rete è `internal`, con solo Qualità e Gotenberg, senza porte pubblicate. Gotenberg non ha altre reti. Nginx non inoltra nulla verso di lui.
- **Due direzioni.** *Letto.* La prova delle reti le guarda entrambe: Gotenberg potrà raggiungere la porta 8082 di Qualità, che risponde solo con un token, e Gotenberg non ne ha.
- **`TALK`.** *Letto.* In `tools/testing/production-stack.py` si aggiunge **solo** la coppia Qualità–Gotenberg, e Gotenberg va in `PORT` con la 3000. La prova dell'uscita verso Internet, che oggi riguarda Keycloak, va estesa a Gotenberg.
- **Container come gli altri.** Sola lettura, `cap_drop: [ALL]`, `no-new-privileges`, swap vietato, log con rotazione, versione **e** impronta. Nessun volume, nessun segreto.
- **Nessun `depends_on` verso Gotenberg.** Qualità parte e resta sana senza. Il comando `avvia` aspetta invece che **ogni** container sia sano, Gotenberg compreso: con Gotenberg guasto dice che qualcosa non va, mentre gli altri lavorano.
- **Avviso sulla memoria.** *Letto.* `stack.py` avvisa sotto 4 GiB disponibili: la soglia e i testi salgono insieme alla somma dei limiti.
- **Versioni uguali.** *Letto.* `different_versions`, in `tools/testing/production-checks.py`, confronta già le versioni fra sviluppo e production. Si estende a Gotenberg, **impronta compresa**. I test che avviano Gotenberg leggono l'immagine da uno di quei file: nessuna terza copia.
- **Le sei immagini pubblicate restano sei.** *Letto.* La CI controlla che il progetto ne costruisca sei: Gotenberg è di altri e si scarica da Docker Hub.
- **Spazio e tempo in CI.** *Da provare:* quasi mezzo gigabyte in più da scaricare nei job che lo usano.

### Sviluppo

Gotenberg sta in un file Compose separato, con un proprio nome di progetto, perché `infra/compose.yaml` serve anche a riaprire gli stack conservati. La porta si pubblica solo su `127.0.0.1`. Opzioni e limiti sono quelli dello stack production: una differenza nasconderebbe un problema.

Chi non lavora al rapporto può non accenderlo.

## Branch

| Uso | Branch e base | Destinazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-18-preparazione`, da origin/main `f026818bfc0dc6c495577d1458ded244c397b6bf`, verificato con fetch il 2 gennaio 2027 | PR verso main; Pronta decorre dall'integrazione |
| Esecuzione applicativa | Da main aggiornato dopo questa integrazione; nome e revisione si annotano alla presa in carico | PR verso main con `ci` verde e branch aggiornato con merge |
| Chiusura documentale | Da main dopo il merge applicativo verificato | PR verso main; Conclusa decorre dall'integrazione della chiusura |

Worktree separati dal clone principale. Il revisore segue la [procedura](README.md#ruolo-del-revisore) e non modifica il branch dell'autore.

## Criteri di accettazione

Scenari e dati sono nel [dataset](../../contracts/inspection-report/inspection-report-demo-data.json). Il tipo di prova è indicato così:

| Sigla | Tipo di prova |
| --- | --- |
| **I** | Regole e conversioni isolate, con il server HTTP del JDK al posto di Gotenberg |
| **Q** | Qualità con sicurezza reale, token firmati e PostgreSQL reale con Testcontainers |
| **T** | Gotenberg vero, nella versione fissata, e testo estratto dal PDF |
| **P** | Processi reali: Produzione e Gotenberg spenti, lenti, riaccesi |
| **S** | Stack production completo in CI |
| **M** | Misura sul PC, su uno stack usa e getta |
| **B** | Browser automatizzato, registrato come tale |
| **W** | Windows, a cura di Davide |

| ID | Risultato osservabile | Prova |
| --- | --- | --- |
| AC18-01 | Gotenberg 9.19.1-chromium, in sola lettura, senza privilegi, con 512 MiB e le opzioni proposte, converte il rapporto di prova su Linux e in CI, **prima** di scrivere codice nei servizi | T; W |
| AC18-02 | L'elenco contiene tutti e soli i lotti con ogni pezzo accettato, nell'ordine e nel formato del contratto; i controesempi sono rifiutati | Q, `report-of-finished-lots` |
| AC18-03 | Un lotto con un pezzo mai verificato, respinto o da riverificare non è nell'elenco e non dà un rapporto: 409 LOT_NOT_FINISHED. Vi entra con l'accettazione dell'ultimo pezzo | Q, `lot-not-finished` |
| AC18-04 | Senza token o con un token non valido 401; con `production`, `maintenance` e `viewer` 403, sulle due rotte, qualunque sia lo stato del lotto | Q; S |
| AC18-05 | Il **testo estratto** dal PDF contiene commessa, specifica uguale carattere per carattere a quella della commessa, e per ogni pezzo tutte le verifiche e le rilavorazioni completate, in ordine. Mai «commessa chiusa» o dati del preventivo. Ogni pagina riporta numero e totale | T, `reports` |
| AC18-06 | Due rapporti dello stesso lotto hanno lo stesso testo; nessun file resta in Qualità o in Gotenberg; `GET /api/quality/lots` risponde come prima | T; Q |
| AC18-07 | Precedenza rispettata. Con ID non valido, database spento, lotto assente, non finito o troppo grande arrivano **zero** chiamate a Produzione e a Gotenberg | Q, `lot-not-finished`, `quality-database-down` |
| AC18-08 | Una nota con HTML compare come testo, il titolo del documento non cambia e non parte nessuna richiesta; «±», «≤», «Ø», «µ», «€» e accenti sono leggibili; una parola di 500 caratteri non esce dalla pagina | I; T, caso `pfDemo005` |
| AC18-09 | Senza specifica utilizzabile, per qualunque causa: 503 SPECIFICATION_UNAVAILABLE, nessun PDF e nessuna chiamata a Gotenberg. Con Produzione di nuovo sana «Riprova» riesce entro 10 secondi | I; P, `production-stopped`, `token-refused-by-production` |
| AC18-10 | Gotenberg spento, lento, in errore, interrotto a metà o con una risposta che non è un PDF: 503 REPORT_UNAVAILABLE, con la categoria giusta nel log e nessun byte errato al browser. **Una sola** chiamata, entro 10 secondi più un margine dichiarato | I, `gotenbergResponses`; P |
| AC18-11 | Con la coda piena Gotenberg rifiuta subito e Qualità risponde 503 con la categoria BUSY; liberata la coda, il rapporto riesce | T, `gotenberg-busy` |
| AC18-12 | Le verifiche si registrano con Gotenberg spento e con almeno 20 rapporti in attesa, entro 2 secondi: nessuna connessione al database resta occupata | P, `gotenberg-stopped`, `gotenberg-slow` |
| AC18-13 | Qualità parte e resta sana con Gotenberg spento. Dopo un riavvio **e** dopo la ricreazione del container «Riprova» riesce entro 10 secondi, senza riavviare Qualità | P; S |
| AC18-14 | Nessun token, nemmeno in parte, in log, errori, indirizzi ed evidenze; Gotenberg non riceve mai l'intestazione `Authorization`; note e HTML non compaiono nei log di Qualità e Gotenberg | P e S: ricerca automatica dei valori usati |
| AC18-15 | Con 200 pezzi e 1.000 verifiche con note di 500 caratteri il rapporto riesce nei tempi e nella memoria; un pezzo o una verifica in più danno 409 REPORT_TOO_LARGE | T; Q, `reports.limits` |
| AC18-16 | Tempi misurati e registrati: prima richiesta dopo l'avvio, rapporto da 20 pezzi, caso al limite. Il browser riceve sempre una risposta di Qualità prima dei propri 20 secondi, nei guasti simulati | T; P |
| AC18-17 | «Lotti finiti» compare sotto i lotti da verificare, con 20 voci per volta; un lotto passa da un elenco all'altro senza ricaricare la pagina; l'errore di un elenco non tocca l'altro | Test del frontend; B |
| AC18-18 | Il PDF si scarica con il nome previsto, senza token nell'indirizzo. In caso di guasto: messaggio chiaro e diverso per specifica e PDF, annunciato anche a chi usa un lettore di schermo, «Riprova», sessione ancora aperta. Le altre richieste di `client.ts` si comportano come prima | Test del frontend; B, in Chrome e Firefox |
| AC18-19 | La nuova rete contiene solo Qualità e Gotenberg, è interna e non pubblica porte; `TALK` cambia della sola coppia Qualità–Gotenberg; nessuna rotta di Nginx porta a Gotenberg | S |
| AC18-20 | Gotenberg è in sola lettura, senza privilegi, utente 1001, swap vietato, nessun volume e nessun segreto; le rotte spente rispondono 404 | S |
| AC18-21 | Dal container di Gotenberg non si raggiunge Internet, e una pagina con una risorsa esterna non la carica. La prova distingue la difesa della rete da quella delle opzioni | T; S |
| AC18-22 | Versione e impronta uguali fra sviluppo e production; una differenza simulata, nell'una o nell'altra, fa fallire il controllo | CI |
| AC18-23 | Lo stack si accende da zero con nove container sani e produce il rapporto attraverso Nginx. Uno stack **già esistente** si aggiorna senza perdere dati, e dà il rapporto di un lotto finito **prima** dell'aggiornamento | S; M |
| AC18-24 | Memoria entro il criterio dell'ADR-0011: picchi dei nove container con rapporti durante il carico, compreso il caso al limite; nessun esaurimento. Valori accanto a quelli di TSK-16 | M |
| AC18-25 | Invariati: `infra/compose.yaml`, realm, segreti, eventi, migrazioni, rotte, OpenAPI e dataset esistenti | Confronto con la base; CI |
| AC18-26 | US02 e US03 funzionano come prima; tutti i job di CI verdi; le due rotte sono nella collection Postman, con successo ed errori | CI; Postman |
| AC18-27 | Su Windows riescono prova di Gotenberg, test di Qualità, stack completo e scaricamento dal browser, oppure è scritto che cosa non è stato eseguito | W |
| AC18-28 | La [dimostrazione](#dimostrazione-allesame) è stata provata per intero e i suoi comandi sono nella guida | B e prova di Federico |

**Regole per tutte le prove**

- Il **progetto Compose è nuovo**, mai `protoforge-production`; si eliminano solo le risorse create dalla prova.
- Il contenuto si controlla sul **testo estratto**, con le [regole di confronto](../../contracts/inspection-report/inspection-report-demo-data.json) di `reports.comparison`. Mai sui byte o sull'impronta del PDF. Nello stack completo (S) bastano tipo, inizio, nome e dimensione del file: il testo è già provato con la stessa immagine (T).
- Un Gotenberg lento o in errore si simula con il **server HTTP del JDK**, già usato nei test. WireMock resta in TSK-21.
- Valgono anche su Windows: file aperti in **UTF-8** esplicito; **nessun confronto esatto su tempi**, solo massimi con margine; comportamento dichiarato con **Docker Desktop**, che gestisce reti, indirizzi e uscita verso Internet in modo diverso.
- Un test saltato non soddisfa un criterio.
- Il browser automatizzato non vale come giudizio di una persona sul rapporto o sulla schermata.
- I PDF prodotti nelle prove contengono solo dati inventati e non si aggiungono alla repository.

## Piano dell'incaricato

**Presa in carico:** Federico, 2 gennaio 2027. Branch `feat/tsk-18-rapporto-collaudo` da origin/main `c1d1d088bea2cb5ce481ea360826b70eef971caa`, squash della PR #62, verificato dopo il fetch: unico genitore `f026818bfc0dc6c495577d1458ded244c397b6bf`. Worktree separato dal clone principale. La prima sessione copre la tappa 1, preceduta dalla [correzione di una prova instabile](#prova-instabile-del-backup--2-gennaio-2027) dello stack production.

Tappe proposte. L'incaricato può adattarle, salvo la prima, che viene prima di tutto. Ogni tappa si chiude con test verdi, commit, push e aggiornamento di questa tabella.

| Tappa | Contenuto | Criteri | Stato |
| --- | --- | --- | --- |
| 1. Prova di Gotenberg | File Compose di sviluppo; conversione di una pagina di prova in sola lettura e con 512 MiB, su Linux e in CI; opzioni, caratteri, tempi, caso al limite, memoria; testo estratto | AC18-01, 08; [in parte](#risultati-preliminari-e-completi) 11, 15, 16, 21, 22 | Riuscita su Linux e in CI. Prova su Windows **non eseguita**, [rimandata](#decisioni-dopo-la-prima-tappa) a prima della tappa 5 |
| 2. Lotti finiti e dati | Rotta dell'elenco; lettura completa di un lotto; condizioni, limiti, precedenza, permessi | AC18-02, 03; [in parte](#risultati-preliminari-e-completi) 04, 07, 15 | [Riuscita](#seconda-tappa-lotti-finiti-e-dati-del-rapporto--2-gennaio-2027) su Linux |
| 3. Rapporto | HTML, con gli a capo delle note resi spazi; test che la pagina non carichi risorse; chiamata a Gotenberg al posto dell'adattatore provvisorio, controllo del PDF, tempi, guasti, runner con processi reali, Postman | AC18-05…16, 26 | Da fare |
| 4. Schermata | Elenco, scaricamento, messaggi, «Riprova» | AC18-17, 18 | Da fare |
| 5. Stack production | **Prima di tutto la prova di Davide su Windows.** Attesa di 6 secondi in `stack.py`, in un commit separato; container, rete, prove di reti e permessi, versioni, avviso sulla memoria, aggiornamento di uno stack esistente, misura; [scaricamenti insieme attraverso Nginx](#nginx-e-le-risposte-grandi) | AC18-04, 13, 14, 16, 19…25 | Da fare |
| 6. Consegna | Guida, browser, dimostrazione, Windows, evidenze | AC18-26…28 | Da fare |

### Risultati preliminari e completi

La prima tappa prova Gotenberg da solo, la seconda Qualità senza Gotenberg. Per questi criteri il risultato è **preliminare**: il criterio è soddisfatto soltanto quando riesce anche la parte indicata nell'ultima colonna.

| ID | Preliminare, tappe 1 e 2 | Completo |
| --- | --- | --- |
| AC18-04 | 401 e 403 sulle due rotte in Qualità | Tappa 5: attraverso lo stack production |
| AC18-07 | Precedenza e zero chiamate, contate alla porta del PDF | Tappa 3: le stesse prove contando le richieste arrivate a Gotenberg |
| AC18-11 | Gotenberg rifiuta con 429 e poi riprende | Tappa 3: Qualità risponde 503 con la categoria BUSY |
| AC18-15 | 200 pezzi e 1.000 verifiche nei tempi e nella memoria di Gotenberg; in Qualità il caso al limite è accettato e oltre risponde 409 REPORT_TOO_LARGE | Tappa 3: il PDF del caso al limite attraverso Qualità |
| AC18-16 | Tempi della sola conversione | Tappe 3 e 5: dal browser all'ultimo byte, anche nei guasti |
| AC18-21 | Difesa delle opzioni e difesa di una rete interna di prova | Tappa 5: la rete vera dello stack |
| AC18-22 | Versione e impronta fissate nel file di sviluppo | Tappa 5: confronto con production, che oggi non ha Gotenberg, e differenze simulate |

### Nginx e le risposte grandi

Nginx tiene in memoria solo una piccola parte di ogni risposta e scrive il resto in `/tmp`. Nello stack production `/tmp` **sta in memoria**: 64 MiB di spazio, dentro un limite di 128 MiB per tutto il container. Con PDF fino a 10 MiB pochi scaricamenti lenti insieme possono riempirlo.

Nella tappa 5 si misurano più scaricamenti contemporanei da 10 MiB, con un client lento, e si decide se la sola rotta del rapporto debba evitare il file temporaneo. *Letto* in `infra/images/frontend/nginx.conf` e nel Compose; *da provare* l'effetto. I rapporti misurati nella tappa 1 pesano al massimo 467 KiB: il caso da 10 MiB è il limite del contratto, non quello atteso.

### Prima tappa: che cosa prova e quando ferma il lavoro

Non cambia il comportamento dei servizi. Usa una pagina HTML scritta a mano che somiglia al rapporto, con i testi difficili del dataset, e aggiunge tre cose:

1. il file Compose di sviluppo, con opzioni e limiti proposti;
2. uno script che accende un container usa e getta, converte, misura ed elimina;
3. un test di Qualità che avvia la stessa immagine con Testcontainers ed estrae il testo con PDFBox.

La CI parte solo con una PR: quella applicativa si apre subito, come **bozza**.

Registra: tempo della prima richiesta e delle successive; tempo e memoria del caso al limite; memoria a riposo e di picco; cartelle che Chromium scrive davvero; testo estratto con caratteri e numeri di pagina; risposta con la coda piena; che cosa fa Gotenberg quando Qualità chiude il collegamento.

| Se… | Allora |
| --- | --- |
| In sola lettura non converte, nemmeno con `/tmp` e la cartella dell'utente in `tmpfs` | **Ci si ferma e si chiede.** Non si toglie la sola lettura per proseguire |
| Con 512 MiB esaurisce la memoria sul rapporto da 20 pezzi | **Ci si ferma.** Un limite diverso è una decisione di Federico, con i numeri misurati |
| Il caso al limite non sta in 10 secondi o nella memoria, quello da 20 pezzi sì | Si abbassano i limiti di pezzi e verifiche, scrivendo la misura, e si aggiornano contratto e dataset |
| Un'opzione non fa ciò che la documentazione dice | Si scrive l'evidenza. Se riguarda uscite o JavaScript, ci si ferma e si chiede |
| Davide non può fare la prova su Windows | Lo si scrive e **Federico decide** se proseguire |
| Su Windows non funziona | **Ci si ferma e si chiede:** la dimostrazione deve poter girare sui due PC |

## Operazioni manuali previste

**Davide, Windows, prima tappa.** Una prova breve: scaricare il branch, lanciare lo script e il test di Qualità su Gotenberg, aprire il PDF ottenuto, riportare nella PR SHA, esito, versioni di Windows e Docker Desktop, memoria assegnata, tempi e avvisi. I comandi li scrive l'autore dopo averli provati su Linux. Serve scaricare circa 474 MB.

**Federico, Linux.**

1. Lettura di un rapporto **su schermo e stampato**: è comprensibile? Le tabelle si spezzano bene fra le pagine?
2. Prova della schermata, con Gotenberg spento e riacceso.
3. Misura della memoria su uno stack usa e getta, con le condizioni di TSK-15 e TSK-16.
4. Dimostrazione completa, nell'ordine indicato sotto.
5. **Solo dopo il merge applicativo:** backup dello stack definitivo, poi aggiornamento alla nuova versione. È un'operazione di Federico, non una prova.

**Revisione.** Davide, sulla PR applicativa, compresa la parte Windows. Se manca, Federico in una sessione separata, registrata come tale; ciò che riguarda Windows si dichiara non eseguito.

### Dimostrazione all'esame

1. **Un lotto che finisce:** si accetta l'ultimo pezzo e il lotto passa da un elenco all'altro.
2. **Il rapporto:** si scarica e si apre; un pezzo respinto, rilavorato e riverificato, con le tolleranze della specifica.
3. **Gotenberg spento:** il messaggio, una verifica registrata lo stesso, poi «Riprova» con Gotenberg riacceso.
4. **Isolamento:** la rete con i due soli container, e Gotenberg senza porte pubblicate.
5. **Una nota con HTML** che nel rapporto si legge come testo.

Le linee guida considerano completato un requisito solo se tutti sanno spiegarlo. Le domande da saper affrontare:

- **Perché è un servizio di terze parti?** È un programma scritto e mantenuto da altri, con una propria API: noi lo usiamo così com'è. È self-hosted, quindi funziona senza Internet.
- **Allora anche PostgreSQL e Keycloak lo sono?** In senso largo sì, ma sono strumenti visti a lezione o già contati altrove. L'addizionale ne chiede uno **non** visto.
- **I microservizi sono diventati cinque?** No: Gotenberg non ha dati né regole del nostro dominio. È infrastruttura.
- **Perché non una libreria dentro Qualità?** Non sarebbe un servizio di terze parti, e un PDF pesante potrebbe togliere memoria a chi registra le verifiche.
- **Che cosa succede se è spento? E se è lento?** Si perde solo il rapporto. Dopo 10 secondi Qualità smette di aspettare, e mentre aspetta non tiene occupato il database.
- **Perché non salvate il PDF?** I dati di un lotto finito non cambiano: si rigenera. Salvarlo vorrebbe dire un'altra copia da proteggere.
- **Che cosa impedisce a una nota di eseguire codice?** I caratteri speciali sono resi innocui, JavaScript è spento, la rete non ha uscita. Chromium però gira senza sandbox: è un limite che conosciamo.
- **Il token arriva a Gotenberg?** No. Arriva a Qualità e, per la specifica, a Produzione.

## Evidenze e passaggio di consegne

### Preparazione documentale — 2 gennaio 2027

Il branch `docs/tsk-18-preparazione` parte da origin/main `f026818bfc0dc6c495577d1458ded244c397b6bf`, in un worktree separato. Cambiano soltanto `docs/`, `context/` e `contracts/`.

**Letto nel codice della repository:** i lotti finiti non compaiono in nessun elenco di Qualità; verifiche, note e rilavorazioni completate sono già nel suo database; la quantità di una commessa non ha un massimo utile; `client.ts` legge solo JSON; le schermate di Qualità mostrano gli orari in UTC; la prima sottorete libera è `.192/28`; la somma dei limiti di memoria è 4.096 MiB.

**Letto sulle fonti ufficiali di Gotenberg:** licenza, versione, impronta, utente, porta, rotta, opzioni, minimo di memoria, assenza della sandbox, politica degli aggiornamenti.

**Misurato da terzi, non da noi:** memoria a riposo e di picco, e funzionamento in sola lettura, sulla versione 8.

**Provato in questa preparazione:** solo la forma dei file, cioè JSON, OpenAPI 3.1, esempi, controesempi, coerenza degli scenari, collegamenti. Gli strumenti sono rimasti fuori dalla repository.

**Non provato:** ogni comportamento di Gotenberg e dei servizi. **Nessun container è stato acceso e l'immagine non è stata scaricata.**

Fonti e limiti di lettura in [SOURCES](../../context/SOURCES.md#preparazione-di-tsk-18-del-2-gennaio-2027).

**Prossimo punto:** dopo l'integrazione, presa in carico e prima tappa.

### Prova instabile del backup — 2 gennaio 2027

Su main, nell'[esecuzione 53295880750](https://github.com/Frero0/ProtoForge/actions/runs/53295880750), il primo tentativo è fallito in `backup_interrupted` di `tools/testing/production-stack.py`: «coda production.maintenance-events: 1 messaggi in attesa». Il secondo, sullo stesso commit, è riuscito. Corretta prima di Gotenberg, in commit separati.

**Causa, dimostrata.** Il conteggio dei messaggi mostrato da `rabbitmqctl list_queues` può essere vecchio. Le nostre code sono *quorum*, cioè pensate per essere copiate su più nodi; per queste RabbitMQ non chiede il numero alla coda, ma lo legge da una tabella che ogni coda aggiorna **ogni 5 secondi** ([codice della 4.4.2](../../context/SOURCES.md#prima-tappa-di-tsk-18-del-2-gennaio-2027)). Gli orari del tentativo fallito lo mostrano:

| Ora | Fatto |
| --- | --- |
| 12:23:34,05 | Manutenzione si ricollega a RabbitMQ e pubblica l'evento in attesa |
| prima di 12:23:35,02 | La prova legge «nessun evento in sospeso» e prosegue: **uno zero vecchio** |
| 12:23:35,35 | Produzione, che si stava ancora ricollegando, applica l'evento |
| 12:23:36,5 | Il backup legge «1 messaggi in attesa» e rifiuta: **un uno vecchio**, l'evento era già arrivato |

**Misura.** RabbitMQ 4.4.2 da solo, in un progetto Compose usa e getta, otto messaggi pubblicati in momenti diversi. La coda, interrogata direttamente, ne aveva già uno; in sette casi su otto il conteggio diceva ancora zero.

| Ritardo del conteggio, in secondi | Minimo | Mediano | Massimo |
| --- | --- | --- | --- |
| Coda quorum, da 0 a 1 | 0,7 | 2,6 | 4,1 |
| Coda quorum, da 1 a 0 | 4,2 | 4,8 | 4,8 |
| Coda classica, per confronto | 0,2 | 0,3 | 0,3 |

Il fallimento completo non è stato riprodotto: serve che Produzione si ricolleghi più tardi di Manutenzione. Sono dimostrati il ritardo e la successione dei fatti nel log.

**Correzione.** La prova aspetta prima **l'effetto**, cioè che Produzione mostri la macchina ferma o ripristinata, e solo dopo che i conteggi siano a zero. Nessuna pausa fissa, nessuna ripetizione, nessuna verifica tolta. Le altre attese di `production-stack.py`:

- la prima attesa di `backup_refused` aveva lo stesso difetto in forma più lieve, perché partiva da un conteggio già arrivato a uno: corretta allo stesso modo;
- `survived` guardava già anche le macchine ferme;
- le attese di un messaggio **presente** non sono ingannate da uno zero vecchio: aspettano di più.

**Prova.** Parte `copies` eseguita tre volte di seguito con le immagini pubblicate di `c1d1d08`: 13 fasi su 13 ogni volta, circa 3 minuti l'una.

**Fuori da questa prova, non modificati:** `quality-events-distributed.py` e `machine-events-distributed.py` usano lo stesso conteggio per dire «coda vuota» e possono quindi sbagliare allo stesso modo. Non girano in CI. È un **seguito senza un task**: non si corregge qui.

#### Lo stesso ritardo nel backup vero

`pending()` di `tools/production/stack.py` legge lo stesso conteggio. **Può essere ingannato**, in due modi:

- **Zero vecchio:** il backup parte con un evento ancora in coda. Il controllo si ripete dopo l'arresto dei servizi, ma può cadere negli stessi 5 secondi: fermando lo stack definitivo il 2 gennaio, fra l'arresto di Nginx e quello dell'ultimo servizio sono passati **1,8 secondi**.
- **Uno vecchio:** il backup rifiuta senza motivo. È solo un fastidio: dopo 5 secondi il comando riesce.

*Conseguenza del primo caso.* Lo stack acceso non perde nulla, perché la coda resta nel suo volume. È la **copia** a essere incompleta senza dirlo: chi pubblica ha segnato l'evento come pubblicato, chi doveva riceverlo non lo ha, e la coda non fa parte della copia. Dopo un ripristino, per esempio, Produzione non saprebbe mai di una verifica registrata.

*Quanto è probabile.* Poco: di norma un evento resta in coda pochi millesimi di secondo. Serve che chi lo riceve sia scollegato o in difficoltà mentre si lancia il backup, per esempio subito dopo un riavvio di RabbitMQ. È il caso del log.

*Proposta, non applicata.* Dopo l'arresto dei servizi nessuno scrive o legge più dalle code: basta aspettare **un aggiornamento intero del conteggio, 6 secondi**, prima dell'ultimo controllo. Il numero letto allora è esatto. Il backup, che dura circa 18 secondi, si allunga di 6. L'alternativa, confrontare gli eventi pubblicati con quelli ricevuti nei database, non dipende dal tempo ma lega `stack.py` alle tabelle dei servizi. Federico ha [scelto](#decisioni-dopo-la-prima-tappa) la prima: si applica nella tappa 5.

### Test che leggevano il log troppo presto — 2 gennaio 2027

L'[esecuzione CI 53301308514](https://github.com/Frero0/ProtoForge/actions/runs/53301308514), su un commit di soli documenti, è fallita in `OutcomeConsumptionTests.temporaryErrorsAreRetriedAndThenLeftToAPerson`. Il test aspettava l'evento nel database e cercava subito la riga «APPLIED, tentativo 3»; il servizio la scrive **dopo** il commit. Nel log c'era, arrivata un attimo dopo.

**Correzione, solo nei test.** Si aspetta la riga con l'attesa già in uso, poi si controlla come prima che compaia una volta sola. Il codice dei servizi non cambia.

| Test | Che cosa è cambiato |
| --- | --- |
| `OutcomeConsumptionTests` e `MachineConsumptionTests`, `temporaryErrorsAreRetriedAndThenLeftToAPerson` | Attesa della riga «APPLIED, tentativo 3» |
| `EventConsumptionTests`, `temporaryErrorsAreRetriedThreeTimesWithGrowingWaitsThenRecoveredByHand` | Lo stesso |
| `GotenbergTrialTest`, `scriptsDoNotRunAndNothingIsLoadedFromOutside` | Docker consegna le righe dopo la risposta: si aspetta quella finale della stessa richiesta, riconosciuta da un identificativo, e solo allora si guarda il log. Ora si controlla anche che il PDF esca con 200 |

**Casi guardati e lasciati.** Tutti i test dei quattro servizi che leggono un log:

| Test | Perché la riga c'è già |
| --- | --- |
| Messaggi in DLQ, nei tre test di consumo | La riga si scrive prima di rifiutare il messaggio: quando arriva in DLQ è già nel log |
| «DUPLICATE», negli stessi test | Il test aspetta già la riga, non il database |
| «APPLIED» dopo «DUPLICATE», in `EventConsumptionTests` | Un solo consumatore, un messaggio per volta: la riga precedente è già scritta |
| `SpecificationApiTests` e `SpecificationGrpcTests`, «Specifica non disponibile» e «non leggibile» | La riga si scrive prima di rispondere |
| `SpecificationGrpcTests`, token assenti dal log | Controlla solo un'assenza: una riga in ritardo non lo fa fallire |
| Magazzino e Manutenzione | Nessun test legge il log |

**Prove, su Linux.**

- Ogni test corretto eseguito **dieci volte a PC scarico e dieci con tutti i 32 processori occupati**: 80 esecuzioni, nessun fallimento.
- In una copia usa e getta, con la riga di log ritardata di 300 ms nel servizio: i tre test di prima falliscono tutti, alle righe 161, 198 e 221; quelli corretti riescono.

### Prima tappa su Linux — 2 gennaio 2027

**Esito: Gotenberg 9.19.1 converte in sola lettura e con 512 MiB.** Nessuna delle condizioni che fermano il lavoro si è verificata. Windows è da eseguire.

PC Linux: Ubuntu 26.04.1, kernel 7.0.0-56, Docker 29.1.3, 32 CPU, circa 30 GiB di memoria, alla corrente, nessun altro container acceso durante le misure. Al controllo del 2 gennaio la 9.19.1 è ancora l'ultima versione e nessun avviso di sicurezza pubblicato la riguarda.

**Che cosa c'è di nuovo**

| File | A che cosa serve |
| --- | --- |
| `infra/compose.gotenberg.yaml` | Gotenberg per lo sviluppo, con opzioni, limiti e isolamento previsti per production |
| `tools/testing/gotenberg-trial.py` | Prova e misura su container usa e getta, poi li elimina. Circa 70 secondi |
| `tools/testing/inspection-report/` | Pagina e piè di pagina di prova, con i testi difficili di `pfDemo005` |
| `GotenbergTrialTest` in Qualità | Lo stesso Gotenberg con Testcontainers; testo letto con PDFBox 3.0.8, solo nei test. Immagine, opzioni e limiti vengono dal file Compose |

**Tempi e memoria.** Cinque giri, ognuno con container nuovi. La memoria è quella contata dal kernel per il container, cartelle in memoria comprese.

| Misura | Minimo | Mediano | Massimo | Limite |
| --- | --- | --- | --- | --- |
| Memoria a riposo | 151 MiB | 152 MiB | 153 MiB | 512 |
| 20 pezzi, prima richiesta | 0,12 s | 0,13 s | 0,13 s | 10 |
| 20 pezzi, successive | 0,11 s | 0,12 s | 0,14 s | 10 |
| 20 pezzi, picco di memoria | 223 MiB | 224 MiB | 225 MiB | 512 |
| 200 pezzi, 1.000 verifiche, note di 500 caratteri | 0,46 s | 0,47 s | 0,48 s | 10 |
| Lo stesso caso, picco di memoria | 321 MiB | 324 MiB | 324 MiB | 512 |

Il PDF da 20 pezzi ha 3 pagine e pesa 31 KiB; quello al limite 134 pagine e 448 KiB, contro i 10 MiB ammessi. Contatori di memoria esaurita a zero. Il PC è veloce: su altri i tempi saranno più lunghi.

**Note più pesanti.** Una misura per ciascuna, sempre con 1.000 verifiche.

| Contenuto di ogni nota | Tempo | Picco | Pagine |
| --- | --- | --- | --- |
| 500 virgolette: 3 MB di HTML | 0,47 s | 315 MiB | 112 |
| Una parola di 500 caratteri | 0,50 s | 333 MiB | 168 |
| 500 «W», la lettera più larga | 0,59 s | 353 MiB | 251 |
| 500 ideogrammi, con un altro carattere | 0,67 s | **394 MiB** | 251 |
| 250 a capo, mostrati come spazi | 0,47 s | 323 MiB | 134 |
| 250 a capo, **conservati** | 503 | **esaurita** | — |

**I limiti di 200 pezzi e 1.000 verifiche sono confermati, a una condizione: gli a capo delle note diventano spazi.** Una nota può contenerne quasi 500. Se ognuno resta una riga, il rapporto cresce a migliaia di pagine: con 250 righe per nota riescono 100 verifiche, con 388 MiB, e ne falliscono già 200; con 1.000 verifiche riescono 25 righe per nota, con 424 MiB, e falliscono 60. Dopo il fallimento Gotenberg risponde 503, riavvia Chromium da solo e riprende a convertire. Federico ha [confermato](#decisioni-dopo-la-prima-tappa) limiti e condizione.

**Sola lettura.** Chromium scrive soltanto in `/tmp`, il proprio profilo e i file della richiesta, al massimo 3,2 MiB, e in `/home/gotenberg`, la memoria dei caratteri, 16 KiB. Senza `/tmp` scrivibile Gotenberg non parte; senza la cartella dell'utente converte lo stesso, a differenza di quanto riportato da terzi sulla versione 8. Si tengono entrambe, con 64 e 16 MiB al massimo.

**Le altre verifiche**

| Che cosa | Esito |
| --- | --- |
| Testo | Tutti i testi di `pfDemo005` presenti e in ordine; nessuno di quelli vietati; titolo del documento corretto |
| Caratteri | Solo Liberation Sans, incorporata nel PDF; «±», «≤», «≥», «Ø», «µ», «€», virgolette e accenti leggibili |
| Parola di 500 caratteri | Va a capo; nessuna lettera fuori dai margini |
| Numero e totale delle pagine | Su ogni pagina, **con JavaScript spento**: non serve l'alternativa con i fogli di stile |
| JavaScript | Non eseguito. Con l'opzione tolta lo stesso script aggiunge nove pagine: la prova se ne accorge |
| Uscite, difesa delle opzioni | Su una rete che lo permetterebbe, la risorsa esterna **non viene chiesta**. Senza `OUTBOUND_DENY` la richiesta arriva |
| Uscite, difesa della rete | Senza opzioni ma su una rete interna non si raggiungono né Internet né un altro container |
| Rotte spente | 404 per LibreOffice, conversione senza Chromium, PDF e diagnostica |
| Coda piena | Dieci richieste insieme: quattro servite, sei rifiutate subito con 429; poi si converte di nuovo |
| Chi chiama chiude il collegamento | Gotenberg interrompe la conversione e registra 499. Dopo quattro richieste abbandonate la successiva ha atteso 0,25 s |
| Log | Nessun testo del rapporto, nemmeno dopo un errore |

**Un comportamento diverso dal contratto.** Con `failOnResourceLoadingFailed` un **file mancante** fa fallire la conversione, con 409. Un **indirizzo esterno rifiutato dalle regole** invece no: Gotenberg lo omette, scrive un avviso nel log e restituisce il PDF. La documentazione [lo dice](https://gotenberg.dev/docs/operate/outbound); il contratto affermava il contrario ed è stato [corretto](#decisioni-dopo-la-prima-tappa). La difesa resta intera, perché nessuna richiesta parte, ma il difetto non si vedrebbe dalla risposta. L'avviso riporta l'indirizzo rifiutato.

**In CI.** `GotenbergTrialTest` gira nel job di Qualità ([esecuzione su `eadbf82`](https://github.com/Frero0/ProtoForge/actions/runs/53300879010)): 75 test, nessuno saltato; in locale lo stesso. La classe richiede **26 secondi**, di cui 10 per scaricare l'immagine e 7 per accendere il container. Il passo `Maven verify` dura 149 secondi, contro i 119–124 delle tre esecuzioni precedenti su main. Il caso al limite impiega 1,0 secondi. Lo script di misura non gira in CI.

**Il test si accorge dei guasti.** Tolte una alla volta dal file Compose, hanno fatto fallire il test giusto: sola lettura, JavaScript spento, uscite negate, lunghezza della coda, impronta.

### Seconda tappa: lotti finiti e dati del rapporto — 2 gennaio 2027

**Esito: le due rotte rispondono come dice il contratto, fino alla specifica compresa.** Il PDF non c'è ancora. Gotenberg non viene chiamato. Partenza da `6b035c0`, con la CI verde al primo tentativo, immagini e stack completo compresi.

**Che cosa fa Qualità adesso**

| Rotta | Comportamento |
| --- | --- |
| GET `/api/quality/finished-lots` | I lotti con tutti i pezzi accettati, dal finito più di recente; a parità di istante, per codice. `finishedAt` è la verifica più recente. **Una** interrogazione al database, qualunque sia il numero di lotti |
| GET `/api/quality/work-orders/{orderId}/inspection-report` | Controlli 1–8 del contratto, poi la porta del PDF. **Tre** interrogazioni: lotto, conteggi, storia dei pezzi |

Nessuna colonna, migrazione, dipendenza o rotta esistente è cambiata.

**Come è fatto**

- **Un caso d'uso nuovo, `InspectionReports`.** Legge in una sola fotografia del database, controlla lotto finito e limiti con i soli conteggi e carica la storia solo se passano. Chiude la transazione, poi chiede la specifica, poi il PDF.
- **Un'interfaccia, `ReportPrinter`.** Riceve lotto, specifica e storia dei pezzi; restituisce il documento. Il caso d'uso non sa di HTTP, HTML o Gotenberg.
- **Un adattatore provvisorio, `PendingReportPrinter`.** Non chiama nessuno: scrive una riga nel log e fa rispondere 503 REPORT_UNAVAILABLE. **La tappa 3 lo sostituisce con Gotenberg** e toglie il test `untilTheThirdStageThePdfIsNotAvailable`.

**Scelte fatte**

| Scelta | Motivo |
| --- | --- |
| Verifiche e rilavorazioni in ordine di **numero**, non di data | È l'ordine in cui sono avvenute. Le date vengono dagli orologi di due servizi: se non vanno d'accordo, una rilavorazione comparirebbe prima del rifiuto che rimedia |
| Elenco ordinato in Java | Come i lotti aperti: l'ordine dei codici non dipende dalla lingua del database |
| `REPORT_UNAVAILABLE` ancora senza categoria nel log | Le [cinque categorie](../../contracts/inspection-report/README.md#quando-il-pdf-è-utilizzabile) riguardano Gotenberg: arrivano con la tappa 3 |

**Prove.** `InspectionReportApiTests`: 14 test con PostgreSQL vero, token firmati e una Produzione di prova su una porta vera. Dove serve un PDF riuscito la porta è simulata: si controlla **che cosa riceve**, non il documento.

| Che cosa | Esito |
| --- | --- |
| Scenario `report-of-finished-lots` | Elenco uguale al dataset; lotti assenti da quelli aperti; alla porta arrivano tutti i fatti dei due casi, in ordine, con la specifica giusta. Il testo del PDF è della tappa 3 |
| Scenario `lot-not-finished` | Tutti i 16 passi, chiamate comprese. Al passo 16 il PDF è simulato |
| Permessi | 401 e 403 per ogni ruolo con ID non valido, lotto assente, aperto, finito e troppo grande, anche a database spento; lo stesso sui metodi |
| Precedenza | Zero chiamate per ID non valido, database spento, lotto assente, non finito, troppo grande. Un lotto insieme non finito e troppo grande è «non finito». Senza specifica la porta del PDF non viene chiamata |
| Limiti | 200 pezzi e 1.000 verifiche accettati; 201 pezzi o 1.001 verifiche rifiutati dopo aver caricato il solo lotto; il lotto resta nell'elenco |
| Ultimo pezzo accettato durante la lettura | Il lotto risulta non finito; alla richiesta dopo è completo. Con quattro lettori continui: prima 409, poi 200, mai un rapporto con un pezzo in meno |
| Connessioni | Zero occupate con 12 rapporti in attesa della specifica, su 10 disponibili; una verifica si registra. Zero anche mentre si prepara il PDF |
| Errori a chi chiede un PDF | `application/problem+json`, mai 406, anche se la richiesta accetta solo `application/pdf` |
| Contratto | Risposte conformi all'OpenAPI; i 14 controesempi rifiutati |

**Le prove si accorgono dei guasti.** In copie usa e getta si è tolta una difesa per volta: 13 modifiche, ognuna scoperta dal test previsto.

| Tolto | Modifiche |
| --- | --- |
| Condizione di lotto finito | Nel rapporto; nell'elenco |
| Permessi | Sui metodi; su rotte e controller insieme |
| Ordine | Dal più recente; per codice; delle verifiche |
| Limiti | Dei pezzi; delle verifiche; controllati dopo il caricamento |
| Coerenza | Fotografia unica; specifica chiesta a transazione aperta; rilavorazione abbinata al numero sbagliato |

Togliere il permesso dalla **sola** rotta non fa fallire nessun test: controller e caso d'uso rifiutano ancora. È la stessa doppia difesa delle altre letture.

**Suite complete in locale, da zero.** Qualità 89 test, Produzione 170, nessuno fallito o saltato. La classe nuova ripetuta cinque volte con tutti i processori occupati: 70 esecuzioni riuscite. `GET /api/quality/lots` è provata dagli stessi test di prima, non modificati.

**Limiti.** L'elenco cresce sempre e non ha pagine, come accettato nel contratto. Collection Postman e runner con processi reali sono della tappa 3. Su Windows questa tappa non è stata eseguita.

**Prossimo punto: tappa 3.** HTML, chiamata a Gotenberg al posto dell'adattatore provvisorio, controllo del PDF, categorie nel log, tempi dell'intero percorso.

### Decisioni dopo la prima tappa

Prese da Federico il **2 gennaio 2027**. Nessuna resta aperta.

| N. | Tema | Decisione | Dove si applica |
| --- | --- | --- | --- |
| 1 | Backup con un evento in viaggio | `pending()` si corregge in questa PR, in un commit separato: dopo l'arresto dei servizi si aspettano 6 secondi, poi si fa l'ultimo controllo | Tappa 5. Fino ad allora il [rischio](#lo-stesso-ritardo-nel-backup-vero) resta |
| 2 | A capo nelle note | Nel PDF diventano spazi. Limiti confermati: 200 pezzi e 1.000 verifiche | [Contratto](../../contracts/inspection-report/README.md#contenuto-del-pdf) e dataset aggiornati, caso P004 di `pfDemo005`; codice nella tappa 3 |
| 3 | `failOnResourceLoadingFailed` | Contratto corretto: un file mancante fa fallire la conversione; un indirizzo esterno rifiutato viene omesso e il PDF esce, senza che parta una richiesta | [Contratto](../../contracts/inspection-report/README.md#la-richiesta-a-gotenberg). Nella tappa 3 un test di Qualità prova che la pagina non contiene elementi o attributi che caricano risorse; un indirizzo scritto in una nota è ammesso |
| 4 | Prova di Davide su Windows | Davide ora non è disponibile: si prosegue senza. La prova va fatta **entro la tappa 5, prima di modificare lo stack production** | Resta **non eseguita** |

### Istruzioni per la prova su Windows, prima tappa

Per Davide. PowerShell, Docker Desktop acceso, dalla radice di un worktree pulito. Servono Python 3 e Java 25, come nelle prove di TSK-16, circa 2 GiB liberi su disco e una rete verso Internet: si scaricano **circa 474 MB**, una volta sola. **Questi comandi sono stati provati su Linux, non su Windows.**

**1. Branch e SHA.** Annotare lo SHA e confrontarlo con quello indicato nella PR.

```powershell
git fetch origin
git switch --detach origin/feat/tsk-18-rapporto-collaudo
git log -1 --format=%H
git status --short
```

**2. Il PC.** Versione di Windows e di Docker Desktop, memoria assegnata a Docker in MiB, container accesi.

```powershell
(Get-CimInstance Win32_OperatingSystem).Caption + ' ' + (Get-CimInstance Win32_OperatingSystem).Version
docker version --format '{{.Server.Platform.Name}} - {{.Server.Version}}'
[int]((docker info --format '{{.MemTotal}}') / 1MB)
docker ps --format '{{.Names}}'
```

**3. Immagine.** L'indirizzo si legge dal file Compose.

```powershell
$immagine = docker compose -f infra/compose.gotenberg.yaml config --images
$immagine
docker pull $immagine
```

*Atteso:* `gotenberg/gotenberg:9.19.1-chromium@sha256:51b0f3c0…`.

**4. Prova e misure.** Su Linux dura circa 70 secondi.

```powershell
$cartella = Join-Path $env:USERPROFILE 'protoforge-rapporto-prova'
python tools/testing/gotenberg-trial.py --pdf $cartella
```

*Atteso:* ogni riga con «riuscito» e, in fondo, «Prova completa in … secondi». I numeri possono essere diversi da quelli di Linux. Se compare `FALLITO`, **ci si ferma** e si riporta la riga intera.

**5. Il PDF.** Si apre con il programma predefinito: tre pagine, «Pagina 1 di 3» in basso, simboli e accenti leggibili, la parola lunghissima che va a capo.

```powershell
Invoke-Item (Join-Path $cartella 'rapporto-di-prova-20-pezzi.pdf')
```

**6. Test di Qualità su Gotenberg.**

```powershell
Push-Location backend\services\quality
.\mvnw.cmd -B test '-Dtest=GotenbergTrialTest'
Pop-Location
git status --short
```

*Atteso:* `Tests run: 8, Failures: 0, Errors: 0, Skipped: 0`, `BUILD SUCCESS` e `git status` vuoto.

**7. Da riportare nella PR:** SHA; versioni del punto 2 e memoria assegnata; righe «Misure su 5 giri» e seguenti; esito dei punti 4, 5 e 6; avvisi; durata dello scaricamento, se misurata.

**8. Pulizia.** Container e reti di prova si eliminano da soli. I due elenchi devono essere vuoti:

```powershell
docker ps -a --filter 'name=protoforge-tsk18-gotenberg-' --format '{{.Names}}'
docker network ls --filter 'name=protoforge-tsk18-gotenberg-' --format '{{.Name}}'
Remove-Item (Join-Path $cartella 'rapporto-di-prova-*.pdf')
```

L'immagine serve anche nelle tappe successive. Per liberare lo spazio: `docker image rm $immagine`. Non usare `docker system prune`: toccherebbe anche gli altri stack.
