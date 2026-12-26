---
stato_documento: conclusa
aggiornato: 2026-12-23
---
# TSK-11 — Schermate di lavorazioni, verifiche e rilavorazione

## Risultato e riferimenti

Nella fase 6 «Lavorazioni e Qualità» della [sequenza](../project-sequence.md#6--lavorazioni-e-qualità), TSK-11 segue il servizio Qualità di TSK-10 e chiude la fase. Porta nel browser ciò che oggi si può fare solo tramite API.

Al termine una commessa si segue dal browser fino in fondo. Il responsabile della produzione assegna macchina e operatore, registra i completamenti, guarda gli esiti e decide la rilavorazione di un pezzo respinto. Il personale di Qualità trova i lotti aperti e verifica i pezzi. Quando tutti i pezzi sono accettati la commessa risulta chiudibile. Le schermate usano solo le API esistenti: nessun contratto cambia.

Termini usati qui:

- **Lotto:** insieme dei pezzi di una commessa pronti per la verifica. Si apre quando arriva il completamento dell'ultima lavorazione.
- **Lettura periodica:** la pagina richiede di nuovo i dati a intervalli regolari, perché gli esiti passano da un servizio all'altro con un ritardo.
- **Comando:** richiesta che cambia qualcosa, per esempio un'assegnazione o una verifica. Una lettura non cambia nulla.
- **Esito incerto:** il comando è partito ma la risposta non dice se è stato registrato, per esempio perché la rete è caduta.
- **Token:** prova dell'accesso, valida per pochi minuti. Contiene i ruoli della persona.
- **Proxy di sviluppo:** parte del server locale del frontend che inoltra le chiamate `/api/…` al servizio giusto.

Riferimenti: [US02, AC02-01…08](../requirements/US02.md); ADR accettate [0006](../adr/0006-base-frontend-proposta.md) per la base del frontend, [0007](../adr/0007-pianificazione-lavorazioni-proposta.md) per il piano e [0008](../adr/0008-qualita-eventi-proposta.md) per Qualità e rilavorazione. Contratti: [pianificazione](../../contracts/work-planning/README.md), [Qualità](../../contracts/quality/README.md), [esiti e rilavorazione](../../contracts/rework/README.md), [identità dei pezzi](../../contracts/events/README.md#identità-dei-pezzi) e [riserva](../../contracts/material-reservations/README.md). Schermate di partenza: [TSK-05](TSK-05-react-base-local-login.md), [TSK-06](TSK-06-work-order-form-detail.md) e [TSK-08](TSK-08-material-reservation-ui.md).

Responsabile e autore **Federico**. La [revisione indipendente](README.md#revisione-indipendente) può svolgerla Davide oppure avviarla Federico. Assegnazione e stato autorevoli nel [registro](BOARD.md). Prima dell'integrazione di questa preparazione TSK-11 è proposta; con l'integrazione è **Pronta**, senza PR di stato successive.

## Ambito

L'esecuzione applicativa, dopo l'integrazione della preparazione, modifica soltanto `frontend/`, la [guida di sviluppo](../development.md) e i documenti di stato. Comprende:

- **Client e proxy:** la stessa base per Produzione e Qualità, seconda voce del proxy di sviluppo.
- **Accesso:** menu e intestazione secondo il ruolo, rientro dopo il login, avviso di sessione scaduta.
- **Produzione:** pagina delle lavorazioni e pagina degli esiti, collegate dal dettaglio della commessa.
- **Qualità:** lotti aperti, lotto, pezzo con storico e verifica.
- **Riserva:** spiegazione del 409 RESERVATION_IN_USE nella pagina esistente.
- **Verifiche:** test isolati con gli esempi dei contratti, guida con i comandi provati, prova grafica.

Le pagine:

| Percorso | Ruolo richiesto dal servizio | Contenuto | Lettura periodica |
| --- | --- | --- | --- |
| `/commesse/:orderId/lavorazioni` | `production` | Piano, storico delle assegnazioni, macchine e operatori, assegnazione, completamento | No |
| `/commesse/:orderId/esiti` | `production` | Conteggi, pezzi con esito, rilavorazione, commessa chiudibile | Sì |
| `/qualita` | `quality` | Lotti con pezzi da verificare o da riverificare | Sì |
| `/qualita/commesse/:orderId` | `quality` | Lotto, pezzi da riverificare, scelta del pezzo, pezzi già verificati | Sì |
| `/qualita/commesse/:orderId/pezzi/:pieceId` | `quality` | Pezzo, storico, registrazione della verifica | Sì |

## Esclusioni

La preparazione modifica soltanto documenti e il testo descrittivo di due OpenAPI: nessun codice, nessuna modifica a `frontend/`, `backend/`, `infra/` o `tools/`.

L'esecuzione esclude:

- contratti, realm, provisioning, backend, dipendenze e lockfile;
- comando di chiusura della commessa, che non esiste nelle API;
- WebSocket e altre notifiche inviate dal servizio;
- elenco delle commesse, che Produzione non offre;
- rinnovo del token (TSK-14);
- controllo di versione nel servizio per assegnazione e completamento, per esempio con If-Match: cambia contratto e backend; è un seguito **senza un task assegnato**, motivato nella [decisione 5](#5-esito-incerto);
- prove end-to-end in CI;
- tecnologie di altre fasi: Manutenzione (TSK-12 e TSK-13), Nginx (TSK-15), resilienza (TSK-21).

## Dipendenze e decisioni

TSK-05, TSK-06, TSK-08, TSK-09 e TSK-10 sono Concluse: base del frontend, commessa, riserva, piano, Qualità e rilavorazione sono disponibili. L'audience `protoforge-quality` è già concessa al client del frontend dal provisioning di TSK-10.

Le decisioni 1–11, le due precisazioni dell'ADR-0006, le scelte d'autore e le conseguenze sono accettate da Federico il 22 dicembre 2026, con decorrenza dall'integrazione di questa preparazione. Davide ne è informato nella PR e può proporre modifiche anche dopo il merge, secondo la [procedura](README.md#revisione-indipendente). Le alternative scartate compaiono dove ne sono state valutate.

### 1. Pagine separate

Produzione e Qualità hanno le pagine elencate sopra. Le due di Produzione si raggiungono dal dettaglio della commessa.

*Motivo:* ogni pagina ha un compito, un collegamento da conservare e una propria regola di lettura.

*Scartate:* una pagina unica per ruolo, che mescola dati con tempi diversi; un elenco delle commesse recenti nel browser, che sembrerebbe un elenco del servizio e mancherebbe su un altro PC.

### 2. Menu secondo il ruolo

Il ruolo si legge dal token e serve solo a informare. Chi ha `production` vede Commesse, chi ha `quality` vede Qualità, chi ha entrambi vede entrambe; chi non ne ha nessuno vede tutto. I link diretti restano apribili: il 403 del servizio è autorevole.

Dopo il login dalla pagina iniziale si torna alla pagina iniziale, con le voci del proprio ruolo. Oggi si finisce sulla Diagnostica di Produzione, che a `quality-demo` darebbe 403. Anche il ruolo nell'intestazione va corretto: oggi conosce solo `production`.

*Motivo:* ognuno trova subito il proprio lavoro, senza spostare nel browser un controllo che spetta al servizio.

### 3. Lettura periodica

Riguarda solo le pagine in cui i dati cambiano in modo asincrono: esiti in Produzione; lotti, lotto e pezzo in Qualità. Piano e risorse si rileggono dopo ogni comando o con Aggiorna.

| Situazione | Comportamento |
| --- | --- |
| Normale | Una lettura alla volta; la successiva parte 5 secondi dopo la fine della precedente |
| Scheda del browser nascosta | Pausa; al ritorno, lettura immediata |
| Errore temporaneo | Attesa di 10, 20 e poi 30 secondi; di nuovo 5 al primo successo |
| 401, 403, ID non valido, commessa o pezzo inesistente | Stop |
| Commessa chiudibile o lotto tutto accettato | Stop: non arriverà altro |
| LOT_NOT_FOUND | La lettura continua, perché il lotto può ancora aprirsi |

Aggiorna è sempre disponibile. Nessun WebSocket.

*Motivo:* gli esiti compaiono da soli in pochi secondi, senza chiamate inutili dove nulla cambia da solo.

*Scartate:* 5 secondi in tutte le pagine; 15 secondi, troppo lenti per una dimostrazione con due finestre.

### 4. Scadenza della sessione

Quando il token scade la lettura si sospende **prima** di provocare un 401. I dati restano visibili con un avviso e il pulsante «Accedi di nuovo». Il rientro ricarica la pagina: un modulo non inviato va ricompilato, e l'avviso lo dice. Un 401 ricevuto davvero si comporta come oggi. Nessun rinnovo automatico.

*Motivo:* la lettura periodica farebbe scadere la pagina sotto gli occhi di chi sta leggendo.

*Scartate:* chiusura della pagina alla prima lettura con 401; rinnovo automatico, che anticiperebbe TSK-14.

### 5. Esito incerto

Vale per cinque comandi: assegnazione, completamento, verifica, decisione e completamento della rilavorazione. L'esito è incerto dopo un errore di rete, un timeout, un 5xx, un errore del proxy o una risposta non valida.

La pagina mostra un avviso e rilegge lo stato da sola. Poi dice «risulta registrato» oppure offre **Ripeti**, che invia gli stessi identici dati. Per assegnazione e completamento Ripeti rilegge ancora il piano subito prima di inviare. Nessun comando parte o si ripete da solo.

| Comando | Che cosa si rilegge | Risulta registrato se | Ripeti è offerto se | Rilettura subito prima di Ripeti |
| --- | --- | --- | --- | --- |
| Assegnazione | Piano | La lavorazione ha la macchina e l'operatore inviati | Stato e versione sono quelli di partenza | Sì, del piano |
| Completamento | Piano | La lavorazione è COMPLETED | È ancora ASSIGNED con la versione di partenza | Sì, del piano |
| Verifica | Pezzo | Quel numero di verifica ha lo stesso contenuto inviato | Quel numero è ancora quello atteso | No, basta il numero nel percorso |
| Decisione di rilavorare | Esiti | Esiste la rilavorazione di quella verifica | Il pezzo è ancora REJECTED per quella verifica | No, basta il numero nel percorso |
| Completamento della rilavorazione | Esiti | La rilavorazione è COMPLETED | È ancora REQUESTED | No, basta il numero nel percorso |

Se la rilettura mostra una situazione diversa da quella di partenza, per esempio un'altra assegnazione, Ripeti non viene offerto e la persona decide di nuovo. Se anche la rilettura fallisce, l'esito resta incerto e si usa Aggiorna.

**Se interviene un'altra persona.** Le API di assegnazione e completamento non ricevono la versione vista dal browser. Se un'altra persona cambia la lavorazione fra l'ultima lettura e l'invio, il comando si applica al nuovo stato: può sostituire la sua assegnazione, oppure completare una coppia macchina e operatore diversa da quella mostrata. Vale per ogni invio, non solo per Ripeti. Verifica, decisione e completamento della rilavorazione non hanno questo limite: il numero della verifica nel percorso li lega al fatto giusto.

La pagina riduce il rischio e lo rende visibile:

- **Prima di Ripeti.** Se nella rilettura stato o versione non sono più quelli di partenza, la pagina non invia, mostra la situazione attuale e la persona decide di nuovo. Se la rilettura fallisce non invia e l'esito resta incerto.
- **Dopo ogni risposta valida,** anche al primo invio, la pagina confronta la versione ricevuta con quella di partenza. Un'assegnazione effettiva o un completamento portano a versione +1; ripetere la coppia già assegnata lascia la versione uguale.
- **Avviso.** Con una versione più alta del previsto, o con macchina e operatore del completamento diversi da quelli mostrati, il comando risulta registrato ma compare un avviso: un'altra persona è intervenuta, con che cosa è cambiato, ricavato dallo storico.

**Limite accettato.** Resta scoperto l'intervallo fra lettura e invio, e un comando in ritardo può arrivare dopo una decisione successiva. Un completamento non si annulla. Lo storico conserva ogni assegnazione.

*Motivo:* ripetere lo stesso comando non crea effetti doppi, perché la sua identità è già in commessa, lavorazione, pezzo e numero di verifica: per questo non serve una chiave in localStorage, a differenza della riserva. Questo non protegge dall'intervento di un'altra persona, che per assegnazione e completamento si può solo segnalare con le API attuali.

*Scartata:* controllo di versione nel servizio, per esempio con If-Match, già valutato nell'[ADR-0007](../adr/0007-pianificazione-lavorazioni-proposta.md#alternative-considerate). Chiuderebbe il caso, ma cambia contratto e backend, esclusi da TSK-11.

### 6. Scelta del pezzo

In alto stanno i pezzi da riverificare. Sotto, un campo con il **numero** del pezzo, già compilato con il primo mai verificato. Dopo la registrazione si propone il successivo e resta visibile l'esito dell'ultima verifica.

L'ID si ricava da `firstPieceId` e `lastPieceId`. L'elenco di tutti i pezzi non si costruisce mai, perché la quantità può arrivare a 2147483647. I pezzi già verificati si mostrano a pagine.

*Motivo:* per 20 pezzi si procede in fila; con quantità enormi la pagina resta utilizzabile.

*Scartate:* tabella di tutti i pezzi; ID scritto a mano, lungo e facile da sbagliare.

### 7. Macchine e operatori

Sono tutti visibili e selezionabili, divisi in tre gruppi con il motivo accanto: disponibili, occupati o fermi, non compatibili. Il rifiuto lo dà il servizio.

*Motivo:* AC02-04 si dimostra dal browser, con la motivazione del servizio. I dati mostrati possono inoltre essere già cambiati.

*Scartate:* mostrare solo le risorse compatibili; mostrare solo quelle disponibili.

### 8. Client API

La stessa base, configurata per servizio con prefisso e nome. Il client di Produzione non può chiamare `/api/quality/` e quello di Qualità non può chiamare `/api/production/`. I messaggi nominano il servizio giusto. Il proxy di sviluppo riceve una seconda voce, da `/api/quality/` a `http://127.0.0.1:8082`. Nessuna nuova dipendenza.

*Motivo:* le regole su token, redirect e errori restano scritte una volta sola.

### 9. Esiti e rilavorazione

I conteggi stanno in alto e i pezzi respinti per primi. Verifiche e rilavorazioni di un pezzo stanno sotto lo stesso ID. La pagina spiega il ritardo fra servizi in entrambe le direzioni: l'esito arriva in Produzione dopo la verifica, e il pezzo torna da riverificare in Qualità dopo la rilavorazione. «Commessa chiudibile» viene solo dal campo `closable` ed è un avviso, senza comando di chiusura.

*Motivo:* il lavoro da decidere è in vista, e si vede che il pezzo è sempre lo stesso.

### 10. Riserva in uso

Il 409 RESERVATION_IN_USE nella pagina della riserva è un **rifiuto certo**, non un esito incerto. La riserva resta RESERVED e c'è il collegamento alle lavorazioni. Un'assegnazione si può cambiare ma non annullare, quindi il messaggio non invita a riprovare.

*Motivo:* oggi il codice non è riconosciuto e compare «Esito incerto», come descritto in [TSK-09](TSK-09-pianificazione-lavorazioni.md#dipendenze-e-decisioni).

### 11. Interfaccia semplice

Prima le funzioni: aspetto attuale, CSS Modules, leggibile a 320 px.

*Motivo:* il valore del task è il percorso completo di US02.

### Precisazioni dell'ADR-0006

Due punti dell'[ADR-0006](../adr/0006-base-frontend-proposta.md#client-api-proxy-e-navigazione) si precisano qui; il testo accettato resta invariato e contiene solo un rinvio a questa scheda. Non serve un nuovo ADR.

| Testo accettato | Precisazione |
| --- | --- |
| Token e proxy sono ammessi solo per `/api/production/` | Si estendono a `/api/quality/`, con un client separato per servizio |
| Il token scaduto elimina la sessione e mostra la richiesta di accesso | Alla scadenza i dati già letti restano visibili mentre si chiede l'accesso; un 401 ricevuto davvero si comporta come prima |

### Scelte d'autore

Accettate insieme alle decisioni, da cui restano distinte:

- **Conferma esplicita** prima del completamento di una lavorazione e di una rilavorazione, che sono definitivi. Per la lavorazione la conferma mostra lavorazione, macchina e operatore. Per la verifica nessuna finestra di conferma, perché sono molte: il pulsante nomina pezzo ed esito.
- **Verifica già registrata:** una risposta 200 si mostra come già registrata, distinta dal 201.
- **Lettura discreta:** la lettura periodica non azzera i moduli, non sposta il focus e non fa ripetere gli annunci ai lettori di schermo.
- **Ordine delle risposte:** una lettura partita prima di un comando non può sovrascrivere lo stato successivo.

### Conseguenze delle decisioni

Le undici decisioni non nominano questi punti. Sono accettati insieme a loro:

- **Diagnostica nel menu:** richiede il ruolo `production`, quindi segue la stessa regola di Commesse.
- **Rientro non riconosciuto:** oggi ogni percorso non ammesso porta a `/diagnostica`; diventa la pagina iniziale, altrimenti `quality-demo` riceverebbe ancora 403. I test di TSK-05 e TSK-08 che si aspettano `/diagnostica` cambiano solo in questo.
- **Pagina del pezzo:** legge anche il lotto, che serve a proporre il pezzo successivo e a sapere se è tutto accettato. Il singolo pezzo accettato non ferma la lettura, perché non è fra i casi della decisione 3.
- **Comando con token scaduto:** non viene bloccato nel browser. Se il servizio risponde 401, il comando non è stato eseguito e vale il comportamento attuale.

## Messaggi per codice d'errore

La tabella comprende ogni codice dei tre contratti: pianificazione (P), Qualità (Q), esiti e rilavorazione (E). Il testo definitivo può cambiare nella forma, non nel significato. Dopo un rifiuto certo la pagina rilegge lo stato e non ripete il comando.

| Codice | HTTP | Contratti | Messaggio | Che cosa si può fare |
| --- | --- | --- | --- | --- |
| VALIDATION_ERROR | 400 | P, Q, E | «Richiesta non valida.» Con `errors`, i campi indicati | Correggere i dati |
| UNSUPPORTED_MEDIA_TYPE | 415 | P, Q, E | «Il servizio non ha accettato il formato della richiesta.» | Nulla da correggere nel modulo: è un difetto da segnalare |
| DATABASE_UNAVAILABLE | 503 | P, Q, E | «Il database di Produzione» oppure «di Qualità non è disponibile.» | In lettura si attende; dopo un comando vale l'esito incerto |
| ORDER_NOT_FOUND | 404 | P, E | «Commessa non trovata.» | Cercare un'altra commessa; la lettura si ferma |
| PIECE_NOT_FOUND | 404 | Q, E | «Questo pezzo non appartiene alla commessa.» | Tornare al lotto o agli esiti; la lettura si ferma |
| OPERATION_NOT_FOUND | 404 | P | «Questa lavorazione non esiste nella commessa.» | Aggiornare il piano |
| OPERATION_ALREADY_COMPLETED | 409 | P | «La lavorazione è già completata: l'assegnazione non si può cambiare.» | Passare alla lavorazione successiva |
| MATERIALS_NOT_RESERVED | 409 | P | «Prima di assegnare serve una riserva materiali confermata.» | Aprire la commessa e richiedere la riserva |
| OPERATION_OUT_OF_SEQUENCE | 409 | P | «Prima va completata la lavorazione precedente.» | Lavorare su quella indicata come prossima |
| OPERATION_NOT_ASSIGNED | 409 | P | «Non si può completare una lavorazione senza macchina e operatore.» | Assegnarla |
| MACHINE_NOT_FOUND | 422 | P | «La macchina scelta non esiste.» | Sceglierne un'altra |
| OPERATOR_NOT_FOUND | 422 | P | «L'operatore scelto non esiste.» | Sceglierne un altro |
| MACHINE_INCOMPATIBLE | 422 | P | «La macchina non può eseguire questa lavorazione.» | Scegliere una macchina compatibile |
| OPERATOR_NOT_QUALIFIED | 422 | P | «L'operatore non è qualificato per questa lavorazione.» | Scegliere un operatore qualificato |
| MACHINE_STOPPED | 409 | P | «La macchina è ferma.» | Scegliere un'altra macchina |
| MACHINE_BUSY | 409 | P | «La macchina è impegnata in un'altra lavorazione.» | Sceglierne un'altra o attendere che si liberi |
| OPERATOR_BUSY | 409 | P | «L'operatore è impegnato in un'altra lavorazione.» | Sceglierne un altro o attendere che si liberi |
| LOT_NOT_FOUND | 404 | Q | «Il lotto non è ancora aperto.» Può dipendere da lavorazioni da completare, da un'informazione in viaggio o da una commessa inesistente: Qualità non distingue i tre casi | Attendere: la lettura continua |
| LOT_NOT_OPEN | 409 | Q | «Il lotto non è ancora aperto: la verifica non è stata registrata.» | Attendere l'apertura, poi registrare di nuovo |
| INSPECTION_CONFLICT | 409 | Q | «Questa verifica è già registrata con un contenuto diverso. Non si può correggere.» | Leggere lo storico del pezzo |
| PIECE_ALREADY_ACCEPTED | 409 | Q | «Il pezzo è già accettato.» | Passare a un altro pezzo |
| REWORK_NOT_COMPLETED | 409 | Q | «Il pezzo è respinto: si riverifica dopo la rilavorazione.» | Attendere Produzione |
| INSPECTION_NUMBER_UNEXPECTED | 409 | Q | «Il pezzo è cambiato: ora è attesa la verifica numero N», con N da `expectedInspectionNumber` | Rileggere il pezzo e decidere di nuovo |
| OUTCOME_NOT_AVAILABLE | 409 | E | «L'esito di questa verifica non è ancora arrivato in Produzione.» | Attendere qualche istante e riprovare |
| PIECE_NOT_REJECTED | 409 | E | «Il pezzo non è respinto: non c'è nulla da rilavorare.» | Aggiornare gli esiti |
| REWORK_NOT_REQUESTED | 409 | E | «Per questa verifica non è stata decisa una rilavorazione.» | Decidere prima la rilavorazione |

Casi senza un codice di questi contratti:

| Caso | Messaggio | Che cosa si può fare |
| --- | --- | --- |
| RESERVATION_IN_USE, 409 della [riserva](../../contracts/material-reservations/README.md) | «La riserva è usata dalle lavorazioni e resta confermata. Il rilascio non è stato eseguito.» | Aprire le lavorazioni; nessun invito a riprovare |
| 401 | «Sessione terminata. Accedi di nuovo per continuare.» | Accedere; il comando non è stato eseguito |
| 403 | «Accesso negato. Il tuo account non ha il ruolo richiesto.» | La sessione resta; cambiare account se serve |
| Errore del proxy, 502 | «Produzione» oppure «Qualità non è raggiungibile.» | In lettura si attende; dopo un comando vale l'esito incerto |
| Rete, timeout, altro 5xx, risposta non valida | Nome del servizio e tipo di problema | Come sopra |
| Risposta valida di assegnazione o completamento, con versione più alta del previsto o coppia diversa da quella mostrata | «Registrato, ma un'altra persona è intervenuta nel frattempo.» Con le assegnazioni cambiate, dallo storico | Controllare il piano; un'assegnazione si può cambiare, un completamento no |

Un codice sconosciuto è una risposta non valida: dopo un comando vale l'esito incerto. Il 503 DATABASE_UNAVAILABLE dei contratti indica un rollback, ma il browser lo tratta comunque come incerto, come in [TSK-08](TSK-08-material-reservation-ui.md#stati-della-ui-e-recupero): la rilettura costa poco e toglie il dubbio.

## Branch

| Uso | Branch e base | Destinazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-11-preparazione`, da origin/main `38dae1cb8508738663e6c369d09c81a441f83fdf`, verificato con fetch il 22 dicembre 2026 | PR verso main, revisione indipendente; Pronta decorre dall'integrazione |
| Esecuzione applicativa | `feat/tsk-11-schermate`, da main aggiornato dopo l'integrazione della preparazione; annotare la revisione alla presa in carico | PR verso main con revisione indipendente, `ci` verde e branch aggiornato |
| Chiusura documentale | `docs/tsk-11-chiusura`, da main aggiornato dopo il merge applicativo verificato | PR verso main, revisione indipendente; Conclusa decorre dall'integrazione della chiusura |

Worktree separato dal clone principale. Chi verifica segue la [procedura](README.md#revisione-indipendente), in un altro worktree, e non modifica il branch dell'autore.

## Criteri di accettazione

Gli scenari sono nei dataset di [pianificazione](../../contracts/work-planning/work-planning-demo-data.json) (P), [Qualità](../../contracts/quality/quality-inspections-demo-data.json) (Q) e [rilavorazione](../../contracts/rework/rework-demo-data.json) (E). «Test isolati» indica Vitest e Testing Library con trasporto e tempi simulati, senza servizi reali. «Browser» indica la [prova grafica](#operazioni-manuali-previste) con i servizi avviati.

| ID | Risultato osservabile | Verifica prevista |
| --- | --- | --- |
| AC11-01 | Percorso US02 nel browser su PF-026, 20 pezzi: riserva, CUT e DRILL assegnate e completate, lotto aperto, 19 pezzi accettati e PF-026-P020 respinto, rilavorazione, verifica 2 accettata, commessa chiudibile. I pezzi restano 20 | Browser, con due finestre; conteggi letti nelle due pagine a ogni passo |
| AC11-02 | Menu e intestazione secondo il ruolo, anche con entrambi i ruoli o nessuno; rientro alla pagina iniziale dopo il login da lì; link diretti e F5; ID malformati respinti senza login né chiamate; 403 con sessione conservata per `production-demo` su Qualità, `quality-demo` su Produzione e `viewer-demo` su entrambe | Test isolati su ruoli, percorsi ammessi e ID; browser con i tre utenti |
| AC11-03 | Ogni client chiama solo il proprio servizio; il proxy inoltra i due prefissi. Qualità spenta e database non disponibile danno messaggi distinti che nominano il servizio giusto | Test isolati con percorsi dell'altro servizio rifiutati prima dell'invio; browser con Qualità, Produzione e PostgreSQL fermati uno alla volta |
| AC11-04 | AC02-04: il piano mostra stati, storico delle assegnazioni, prossima lavorazione e riserva mancante; le risorse stanno nei tre gruppi con il motivo; ogni rifiuto del contratto ha il proprio messaggio, compresi macchina incompatibile e ferma | Test isolati su P incompatible-and-stopped-resources, materials-not-reserved e machine-and-operator-conflicts e su ogni riga della [tabella](#messaggi-per-codice-derrore); browser per i rifiuti riproducibili |
| AC11-05 | Assegnazione, riassegnazione e completamento: un solo invio al doppio clic; successo mostrato solo dopo una risposta valida; la richiesta di conferma del completamento mostra lavorazione, macchina e operatore, e annullarla non invia nulla | Test isolati su P pf026-sequence-reassignment-completion con risposte ritardate; browser con il pannello Network |
| AC11-06 | Esito incerto per tutti e cinque i comandi: con risposta persa dopo la registrazione compare «risulta registrato»; con comando mai arrivato compare Ripeti, che invia gli stessi dati; con situazione già cambiata Ripeti non c'è. Se per assegnazione o completamento il cambiamento emerge nella rilettura subito prima di Ripeti, non parte alcun invio. Se un'altra persona interviene dopo l'ultima lettura, sia prima di Ripeti sia al primo invio, il comando risulta registrato con l'avviso e con che cosa è cambiato | Test isolati: cinque comandi per tre situazioni, più rilettura fallita; poi le [sequenze con un'altra persona](#sequenze-con-unaltra-persona). Browser per il comando mai arrivato. La risposta persa si prova solo nei test |
| AC11-07 | Lettura periodica secondo la [decisione 3](#3-lettura-periodica): intervallo dalla fine della lettura, una alla volta, scheda nascosta e ritorno, attese 10, 20, 30 e ritorno a 5, tutti i casi di stop, LOT_NOT_FOUND che continua, risposte superate ignorate, nessun comando avviato da una lettura | Test isolati con tempi simulati, un caso per riga della tabella; browser con Network e scheda nascosta |
| AC11-08 | Scadenza secondo la [decisione 4](#4-scadenza-della-sessione): lettura sospesa prima del 401, dati visibili, avviso sul modulo da ricompilare, rientro nella stessa pagina; un 401 reale si comporta come oggi; nessun rinnovo | Test isolati con tempi simulati; browser lasciando scadere il token |
| AC11-09 | Scelta del pezzo corretta su tutti i `pieceIdentityExamples`, compresa la quantità massima; primo mai verificato corretto anche con verifiche non consecutive; un pezzo verificato nel frattempo da altri è riconosciuto | Test isolati sugli esempi di P e sui `pieceIdentityCounterexamples` degli [eventi](../../contracts/events/events-demo-data.json); nessun elenco lungo quanto la quantità |
| AC11-10 | Verifica: 201 e 200 distinti; codice difetto obbligatorio solo se respinto; note facoltative fino a 500 caratteri, con l'avviso di non inserire dati personali; ogni 409 spiegato, compreso il numero atteso | Test isolati su Q inspection-idempotency-and-conflicts, inspection-before-lot e reinspection; browser per 201 e respingimento |
| AC11-11 | AC02-06, AC02-07 e AC02-08: decisione e completamento della rilavorazione, stesso ID e nuovo numero di verifica, OUTCOME_NOT_AVAILABLE spiegato, secondo respingimento gestito, commessa chiudibile solo da `closable` | Test isolati su E rework-decision-and-completion e closable-counts-pieces; browser con due respingimenti dello stesso pezzo |
| AC11-12 | 409 RESERVATION_IN_USE secondo la [decisione 10](#10-riserva-in-uso); gli altri esiti della riserva invariati | Test isolati su P release-blocked-by-plan e regressioni di TSK-08; browser |
| AC11-13 | Esempi e controesempi letti da `contracts/`, senza copie; risposte incoerenti rifiutate; regressioni di TSK-05, TSK-06 e TSK-08 verdi | Test isolati con import `?raw`, come nelle schermate esistenti; elenco dei test preesistenti modificati e motivo |
| AC11-14 | Perimetro rispettato; manifest e lockfile invariati; nessun nuovo avviso ESLint; tastiera, focus e 320 px; nessun token nei log o nella memoria persistente del browser | Confronto con la base; browser con sola tastiera, finestra stretta, console e memoria persistente |
| AC11-15 | `lint`, `typecheck`, `test` e `build` riusciti su Linux, `ci` verde, prova grafica Linux registrata, revisione indipendente con esito sull'head esatto. Su Windows gli stessi comandi e la prova nel browser, se Davide è disponibile | Evidenze per persona, sistema e head, secondo la regola sotto |

**Chi verifica.** La [revisione indipendente](README.md#revisione-indipendente) la svolge Davide oppure la avvia Federico in una sessione diversa da quella che ha realizzato la PR; l'esito dice chi l'ha svolta. Se Davide non è disponibile, la prova Windows si dichiara non eseguita e non blocca il merge.

### Sequenze con un'altra persona

Test isolati di AC11-06, con trasporto simulato che applica le regole del contratto. S1 e S2 si provano due volte: con l'intervento fra la rilettura e Ripeti, e con l'intervento fra la lettura della pagina e il primo invio.

| Sequenza | Partenza | Intervento dell'altra persona | Comando inviato | Risultato atteso |
| --- | --- | --- | --- | --- |
| S1, assegnazione sostituita | UNASSIGNED, versione 0 | Assegna MC-SAW-02 e OP-02, versione 1 | Assegnazione di MC-SAW-01 e OP-01 | Versione 2 invece di 1: registrato, con avviso che nomina MC-SAW-02 e OP-02 |
| S2, coppia diversa completata | ASSIGNED, versione 1, MC-SAW-01 e OP-01 | Riassegna a MC-SAW-02 e OP-02, versione 2 | Completamento | Versione 3 invece di 2 e coppia diversa: registrato, con avviso |
| S3, cambiamento già visibile | Come S1 e come S2, dopo un esito incerto | Come sopra, ma prima della rilettura di Ripeti | Nessuno | Nessun PUT o POST; situazione attuale mostrata e nuova decisione |
| S4, ripetizione della stessa coppia | ASSIGNED, versione 1 | Nessuno | Assegnazione della stessa coppia | Versione 1: nessun avviso |

## Piano dell'incaricato

**Presa in carico:** Federico, 22 dicembre 2026. Branch `feat/tsk-11-schermate` da origin/main `1b247db160805e33b818e9cb8e8e4640118b03f6`, squash della PR #38 con albero `edfff335a36a2d0534c2e29cd3d5f476146e12de` e `ci` verde, verificati dopo il fetch. Worktree separato dal clone principale.

Controlli di partenza su Linux, Node 26.15.0 e npm 12.2.3, prima di scrivere codice: `lint` con il solo avviso noto in `RequireSession.tsx`, `typecheck` e `build` riusciti, `test` con 360 prove riuscite in 13 file. SHA-256 di `frontend/package-lock.json`: `0711c8dcb1c2d40783348c39eef75b50e46b038ddfdad023d4189be6002401c3`.

Ogni tappa termina con commit, push e aggiornamento di questa tabella, così il lavoro si può riprendere da qualunque punto. Le tappe sono tutte concluse; prove per persona e sistema nella [chiusura](#chiusura-documentale--23-dicembre-2026).

| Tappa | Contenuto | Criteri | Stato |
| --- | --- | --- | --- |
| 1. Base | Client per servizio, proxy, ruoli, rotte e rientro | AC11-02, AC11-03 | Conclusa |
| 2. Lettura periodica e sessione | Intervallo, pause, attese, stop, scadenza | AC11-07, AC11-08 | Conclusa |
| 3. Lavorazioni | Piano, risorse, assegnazione, completamento, esito incerto, 409 della riserva | AC11-04, AC11-05, AC11-06, AC11-12 | Conclusa |
| 4. Qualità | Lotti, lotto, pezzo e verifica | AC11-06, AC11-09, AC11-10 | Conclusa |
| 5. Esiti e rilavorazione | Conteggi, storico, decisione, completamento, commessa chiudibile | AC11-06, AC11-11 | Conclusa |
| 6. Consegna | Test completi, guida, prova grafica | AC11-01, AC11-13, AC11-14, AC11-15 | Conclusa: prove grafiche completate secondo la decisione su AC11-15, revisione di Davide e integrazione nella [chiusura](#chiusura-documentale--23-dicembre-2026) |

## Operazioni manuali previste

### Preparare lo stack

Serve un progetto Compose nuovo, `protoforge-tsk11`: le scorte iniziali sono limitate e una commessa completata non si riapre.

1. Fermare gli altri stack con `stop`, senza rimuovere volumi.
2. Avviare `protoforge-tsk11` secondo la [guida](../development.md#stack-locale-senza-cancellare-volumi), sostituendo il nome del progetto.
3. Eseguire il provisioning di Magazzino e di Qualità. Se Keycloak viene ricreato, ripeterlo.
4. Caricare le giacenze con `--seed` solo su Magazzino vuoto.
5. Avviare Magazzino, Produzione e Qualità in tre terminali, poi `npm run dev` in `frontend/`.
6. Aprire **due finestre**, una normale con `production-demo` e una privata con `quality-demo`. In due schede della stessa finestra l'accesso a Keycloak sarebbe condiviso.

### Commesse disponibili

Le scorte bastano per tre commesse con riserva. Dopo la prima assegnazione una riserva non si libera più, quindi il piano deve starci dentro.

| Commessa | Dati | Materiali impegnati | Uso |
| --- | --- | --- | --- |
| A, `PF-026` | SPEC-DEMO-026 revisione 1, QUOTE-DEMO-026, 20 pezzi, CUT e DRILL | 20 AL su 30; 2,5 kg AUX su 10 | Percorso completo |
| B, `PF-T11-B` | SPEC-DEMO-005 revisione 2, QUOTE-DEMO-005, 5 pezzi, MILL | 5 ST su 10; 1,25 kg AUX | Rifiuti, riserva in uso, due respingimenti |
| C, `PF-T11-C` | Come B | 5 ST rimanenti; 1,25 kg AUX | Guasti ed esito incerto |

Una seconda commessa da 20 pezzi riceverebbe INSUFFICIENT_STOCK: restano 10 AL.

### Passi della prova Linux, Federico

1. **Accesso.** Login dalla pagina iniziale con i due utenti: menu, ruolo nell'intestazione e rientro. Link diretti, F5, ID malformati, 403 nei due sensi.
2. **Riserva mancante.** Creare A e provare ad assegnare CUT prima della riserva. Poi richiedere la riserva.
3. **Risorse occupate.** Riservare B e assegnare MILL a MC-CNC-01 e OP-05. Su A provare CUT con MC-CNC-01, poi con OP-05: due rifiuti distinti.
4. **Risorse non adatte.** Su A provare CUT con MC-DRL-01 e con OP-04. Assegnare, riassegnare e completare CUT; provare DRILL con MC-CNC-02, che è ferma.
5. **Riserva in uso.** Provare a rilasciare la riserva di B: resta RESERVED, con il collegamento alle lavorazioni.
6. **Percorso completo su A.** Completare DRILL, vedere il lotto comparire da solo in Qualità, accettare 19 pezzi, respingere PF-026-P020, rilavorarlo, riverificarlo e leggere «chiudibile».
7. **Due respingimenti su B.** Completare MILL, respingere lo stesso pezzo alle verifiche 1 e 2, accettarlo alla 3. Accettare gli altri.
8. **Ritardo visibile.** Riservare C e assegnare MILL. Fermare RabbitMQ, completare: Qualità mostra «lotto non ancora aperto». Riavviare RabbitMQ: il lotto compare senza ricaricare.
9. **Guasti ed esito incerto su C.** Con Qualità spenta registrare una verifica, riavviare il servizio, aggiornare e usare Ripeti. Ripetere con Produzione spenta per una rilavorazione. Fermare PostgreSQL per il messaggio sul database.
10. **Lettura periodica.** Nel pannello Network: intervallo, scheda nascosta e ritorno, stop su lotto accettato e commessa chiudibile.
11. **Sessione.** Lasciare scadere il token con un modulo compilato, leggere l'avviso, rientrare. Chiusa la finestra privata di Qualità, aprirne una nuova e provare `viewer-demo`.
12. **Accessibilità.** Percorso con la sola tastiera, focus delle conferme, 320 px, console, localStorage e sessionStorage senza token.

Alla fine fermare lo stack con `stop`, conservando i volumi.

**Windows, se Davide è disponibile.** I quattro comandi del frontend e la prova nel browser su uno stack proprio; esiti nella PR, registrati qui dall'autore. Altrimenti la prova si dichiara non eseguita e non blocca il merge.

Limiti già noti della prova grafica:

- fermare un servizio prima dell'invio non dimostra la risposta persa **dopo** la registrazione: quel caso è nei test isolati;
- il token dura 5 minuti e non si rinnova: durante i 20 pezzi l'avviso di scadenza comparirà, e dopo il rientro si riprende dal primo pezzo mai verificato;
- Produzione accetta un token per altri 60 secondi dopo la scadenza, quindi un 401 reale non arriva subito;
- OUTCOME_NOT_AVAILABLE e i conflitti fra due persone sono difficili da riprodurre a mano: sono nei test isolati.

## Evidenze e passaggio di consegne

### Chiusura documentale — 23 dicembre 2026

Responsabile e autore di TSK-11 **Federico**, revisore dell'applicativo **Davide**. Il branch `docs/tsk-11-chiusura` parte da origin/main `7d1beb51b3aa638fe36dae1f225e1a39ecb2d7db`, verificato con fetch, in un worktree separato dal clone principale. La chiusura modifica solo documenti. Gli esiti sotto provengono dalle sezioni precedenti e dai commenti e dalla review collegati: nessuna prova è stata ripetuta per questa registrazione.

| Integrazione verificata | Valore |
| --- | --- |
| Merge (squash) su main | `7d1beb51b3aa638fe36dae1f225e1a39ecb2d7db`, dalla [PR #39](https://github.com/Frero0/ProtoForge/pull/39) |
| Genitore unico | `1b247db160805e33b818e9cb8e8e4640118b03f6` |
| Albero | `42effec2ab433c60791048c640267fa300fb0a98`, identico a quello dell'head approvato `380a1118940fd15f3975d2bb009a6fcf3fadd7e9` |
| CI su main | [run 51337476936](https://github.com/Frero0/ProtoForge/actions/runs/51337476936) da push, verde: frontend, inventory, production, quality e ci |

Il contenuto integrato coincide con quello revisionato. TSK-11 è **Conclusa nella presente registrazione**; prima dell'integrazione di questa PR documentale la registrazione è proposta; con l'integrazione diventa corrente, senza PR di stato successive.

**Revisione di Davide.** Il [commento del 22 dicembre](https://github.com/Frero0/ProtoForge/pull/39#issuecomment-7962906214) registra la revisione del codice e le prove Windows, senza approvazione, perché il percorso su PF-026 era incompleto. La [review del 23 dicembre](https://github.com/Frero0/ProtoForge/pull/39#pullrequestreview-6478752744) è **APPROVED** sull'head `380a1118940fd15f3975d2bb009a6fcf3fadd7e9`, senza rilievi bloccanti.

#### Prove e loro attribuzione

Le prove Linux iniziali sono su `16e2a5d`. Da lì all'head approvato cambiano solo quattro documenti: il codice provato è lo stesso.

| Prova | Persona, sistema e browser | Head | Esito |
| --- | --- | --- | --- |
| `lint`, `typecheck`, `test` e `build` | Federico, Linux, Node 26.15.0, 22 dicembre | Consegna `16e2a5d` | Riusciti; 751 prove in 29 file. Dettaglio in [Esecuzione, parti isolate](#esecuzione-parti-isolate--22-dicembre-2026) |
| Gli stessi comandi, dopo `npm ci` | Davide, Windows 11, Node 26.15.0, 22 dicembre | `380a111` | Riusciti; 751 prove in 29 file |
| CI della PR | GitHub Actions, Ubuntu | `380a111` | [Run 51097680757](https://github.com/Frero0/ProtoForge/actions/runs/51097680757) verde |
| Passi 1–3 e parte del 4 | Federico, Linux, Firefox 161.0, 22 dicembre | `16e2a5d` | Riusciti, salvo `viewer-demo`. Dettaglio nella [prova parziale](#prova-grafica-linux-parziale--22-dicembre-2026) |
| Resto del passo 4 e passo 6 su PF-026 | Federico, Linux (Ubuntu 26.04.1 LTS), Firefox 161.0, 23 dicembre | `380a111` | [Riusciti](https://github.com/Frero0/ProtoForge/pull/39#issuecomment-7991341363), salvo Annulla ed Esc, non provati |
| Parte del passo 4 (conferma, completamento, macchina ferma) e passi 5–12 | Davide, Windows 11 Home build 26300, Chrome 158, 22 dicembre | `380a111` | [Riusciti](https://github.com/Frero0/ProtoForge/pull/39#issuecomment-7962906214), salvo il respingimento di P020 su PF-026 nel passo 6 |

La CI non avvia lo stack né un browser. Su Windows i tre JAR sono stati costruiti saltando i test di backend, che la CI esegue.

**Decisione di Federico su AC11-15**, del 23 dicembre 2026: il criterio si considera soddisfatto con la prova Linux dei passi 1–4 e 6 e con la prova Windows di Davide dei passi 5 e 7–12. Gli altri passi non sono stati ripetuti su Linux.

**Che cosa manca su Linux.** I passi 5 e 7–12; l'accesso di `viewer-demo`; Annulla ed Esc nella conferma; la comparsa del lotto con la sola lettura periodica. Queste prove esistono solo su Windows.

#### Esito dei criteri

«Test isolati» indica le prove eseguite da entrambi sul proprio sistema; il contenuto è in [Esecuzione, parti isolate](#esecuzione-parti-isolate--22-dicembre-2026). «Non provato» indica che la prova non esiste su quel sistema; «non dichiarato» che la fonte non ne parla.

| ID | Esito | Test isolati | Linux — Federico | Windows — Davide |
| --- | --- | --- | --- | --- |
| AC11-01 | Verificato su Linux | Nessuno: solo browser | Percorso completo su PF-026: 20 pezzi, 21 verifiche, una rilavorazione di P020, commessa chiudibile. Lotto visto al rientro nella sessione, non per sola lettura periodica | Percorso su PF-026 incompleto: P020 accettato alla prima verifica. Lotto comparso da solo |
| AC11-02 | Verificato | Ruoli, anche entrambi o nessuno; percorsi di rientro; ID malformati; 403 | Due utenti, menu, rientro, F5, collegamenti diretti, ID malformati, 403 nei due sensi. `viewer-demo` non provato | `viewer-demo`: 403 su Diagnostica e Qualità, sessione conservata. Resto non dichiarato |
| AC11-03 | Verificato | Percorsi dell'altro servizio rifiutati, regole del proxy, messaggi per servizio | I due prefissi raggiungono i servizi. Servizi fermati: non provato | Qualità, Produzione e PostgreSQL fermati uno alla volta, messaggi distinti |
| AC11-04 | Verificato | Stati, storico, gruppi, ogni riga della tabella dei messaggi | Gruppi e sei rifiuti: riserva mancante, macchina e operatore occupati, macchina incompatibile, operatore non qualificato, macchina ferma | Macchina ferma. Altri rifiuti non dichiarati |
| AC11-05 | Verificato | Invio singolo, risposte ritardate, conferma e annullamento | Assegnazione, riassegnazione, una sola `PUT` al doppio clic; contenuto della conferma e completamento, unico nel database. Annulla ed Esc non provati | Contenuto della conferma, Annulla ed Esc senza invii, una sola `POST` |
| AC11-06 | Verificato | Cinque comandi per tre situazioni, rilettura fallita, S1–S4. Risposta persa dopo la registrazione: solo qui | Non provato | Comando mai arrivato e Ripeti su verifica e decisione di rilavorazione. Altri tre comandi non provati nel browser |
| AC11-07 | Verificato | Ogni riga della decisione 3, risposte superate, smontaggio | Non provato: pannello Network non usato | Intervallo, scheda nascosta e ritorno, stop su lotto accettato e commessa chiudibile; lotto comparso da solo dopo il riavvio di RabbitMQ. Attese di 10, 20 e 30 secondi non dichiarate |
| AC11-08 | Verificato | Sospensione prima della scadenza, dati visibili, rientro, 401 reale | In parte: una scadenza durante le verifiche, poi rientro e primo pezzo mai verificato. Avviso e modulo compilato non dichiarati | Dati e modulo conservati, letture ferme, rientro sulla stessa pagina con modulo vuoto |
| AC11-09 | Verificato dai test | Identità, quantità massima, verifiche non consecutive, pezzo verificato da altri | Prova nel browser non prevista | Prova nel browser non prevista |
| AC11-10 | Verificato | 201 e 200, codice difetto, note, ogni 409 | Accettazione, respingimento con codice difetto e riverifica. Conflitti non provati | Accettazione, respingimento e riverifica. Conflitti non dichiarati |
| AC11-11 | Verificato | Decisione, completamento, stesso ID, OUTCOME_NOT_AVAILABLE, «chiudibile» solo da `closable` | Una rilavorazione di P020 e commessa chiudibile. Due respingimenti: non provato | Stesso pezzo di B respinto due volte, rilavorato due volte e accettato alla terza verifica; cinque pezzi, commessa chiudibile |
| AC11-12 | Verificato | Rifiuto certo, collegamento, regressioni di TSK-08 | Non provato | Rilascio rifiutato, riserva confermata, collegamento alle lavorazioni, nessun esito incerto |
| AC11-13 | Verificato dai test | Esempi e controesempi da `contracts/`, regressioni verdi | Prova nel browser non prevista | Prova nel browser non prevista |
| AC11-14 | Verificato | Focus di conferme ed errori; con confronto della base: perimetro, manifest e lockfile invariati, nessun nuovo avviso ESLint | Tastiera, 320 px, console e memoria persistente: non provato | Sola tastiera, focus, cinque pagine a 320 px, console senza errori inattesi, nessun token in localStorage o sessionStorage |
| AC11-15 | Soddisfatto secondo la decisione di Federico | Quattro comandi riusciti sui due sistemi, `ci` verde sull'head e su main | Passi 1–4 e 6 | Passi 5 e 7–12; review APPROVED sull'head esatto |

#### Deviazioni dal piano

- **P020 su Windows.** Davide ha accettato PF-026-P020 per errore alla prima verifica. L'accettazione è definitiva e i dati non sono stati modificati: il percorso è stato recuperato su Linux il 23 dicembre.
- **Comando mai arrivato, Windows.** La decisione su C-P002 era stata registrata prima dell'arresto accidentale di Produzione, quindi non provava il caso. La prova è stata ripetuta su C-P003: zero decisioni prima di Ripeti, una sola dopo.
- **Memoria del PC, Linux.** Durante la prima prova il PC ha esaurito la memoria ed è stato riavviato. Volumi e utenti si sono conservati.
- **Lotto su Linux.** La sessione di Qualità era scaduta quando il lotto si è aperto: è comparso al rientro.
- **Prima prova su Linux.** CUT assegnata prima del passo 3 e primo operatore di MILL diverso dal previsto, poi corretto: dettaglio nella [prova parziale](#prova-grafica-linux-parziale--22-dicembre-2026).

#### Limiti e seguiti

- **Margine alla scadenza del token.** La lettura periodica si ferma 10 secondi prima della scadenza, quanto il tempo massimo di una lettura. La pagina del pezzo ne fa due in sequenza, ciascuna fino a 10 secondi: nel caso peggiore la seconda finisce circa 10 secondi dopo la scadenza, entro i 60 secondi di tolleranza dei servizi. È un'osservazione non bloccante di Davide, senza guasti riprodotti sullo stack: si riprende quando si lavora sulla sessione. **Chiuso con [TSK-14](TSK-14-accesso-completo.md#chiusura-documentale--26-dicembre-2026)**, che porta il margine a 20 secondi.
- **Nessun controllo di versione nel servizio** per assegnazione e completamento: l'intervento di un'altra persona si segnala dopo, non si impedisce. Senza un task assegnato; motivo nella [decisione 5](#5-esito-incerto).
- **Risposta persa dopo la registrazione:** provata solo nei test isolati.
- **Chiusura della commessa e consumo dei materiali:** senza un task assegnato. «Commessa chiudibile» è un avviso, non un comando.
- **Stack Linux `protoforge-tsk11`:** fermo, con i volumi conservati. PF-026 è chiudibile; la lavorazione MILL di PF-T11-B è assegnata e non completata; PF-T11-C non è stata creata. Provisioning e seed non vanno ripetuti.

Questa chiusura completa la fase 6 della [sequenza](../project-sequence.md#6--lavorazioni-e-qualità). Non prepara né avvia TSK-12: ruoli e ambito sono ancora da decidere.

### Prova grafica Linux, parziale — 22 dicembre 2026

Questa sezione conserva la prova del 22 dicembre. Le prove successive, su Linux e su Windows, sono nella [chiusura](#chiusura-documentale--23-dicembre-2026).

**Alla fine di quella giornata la prova non era completa.** Erano riusciti i passi 1, 2 e 3 e una parte del 4; il completamento delle lavorazioni e i passi da 5 a 12 non erano stati eseguiti. Nessun difetto del frontend trovato nella parte provata.

- **Head provato:** `16e2a5d5a7c093c62cdeb9fac2304bcf5f1e44f5`, `ci` verde. I commit successivi della prova cambiano solo documenti.
- **Browser:** Firefox su Linux; versione 161.0 rilevata da terminale. Due finestre, normale con `production-demo` e privata con `quality-demo`.
- **Stack:** progetto Compose nuovo `protoforge-tsk11`, tre JAR costruiti dal branch senza rieseguire i test, Node 26.15.0 e npm 12.2.3. Provisioning e seed eseguiti una volta, su Magazzino vuoto: 30 AL, 10 ST, 10 AUX.

La prima colonna riporta solo ciò che Federico ha visto e confermato, la seconda ciò che è stato letto da terminale. «Con immagine» indica una schermata acquisita; il resto è confermato a parole.

| Passo | Visto da Federico | Controlli da terminale |
| --- | --- | --- |
| 1. Accesso | Riuscito, salvo `viewer-demo`. Rientro alla pagina iniziale, menu e ruolo dei due utenti. Con immagine: collegamento diretto e F5 sulle lavorazioni, 403 di `production-demo` su `/qualita` con sessione conservata, ID malformato senza accesso. A parole: 403 di `quality-demo` su Diagnostica e lavorazioni, ID del pezzo malformato | Accessi registrati da Keycloak coerenti con le pagine aperte; nessuno per gli ID malformati |
| 2. Riserva mancante | Riuscito. MATERIALS_NOT_RESERVED su CUT, poi riserva di A confermata | `PF-026` con 20 pezzi, riserva RESERVED, 20 AL e 2,5 kg AUX impegnati |
| 3. Risorse occupate | Riuscito. MILL di B assegnata e poi riassegnata a MC-CNC-01 e OP-05: con immagine, doppio clic e una sola `PUT` 200. Su CUT, MACHINE_BUSY e OPERATOR_BUSY | MILL alla versione 2 con due assegnazioni nello storico; 5 ST e 1,25 kg AUX impegnati; CUT invariata dopo i rifiuti |
| 4. Risorse non adatte | Parziale. MACHINE_INCOMPATIBLE e, con immagine, OPERATOR_NOT_QUALIFIED; gruppi delle risorse; con immagine, CUT riassegnata a MC-SAW-02 e OP-02. **Non eseguiti:** conferma e completamento di CUT, macchina ferma | CUT alla versione 2, ASSIGNED; nessun completamento e nessun evento in outbox |
| 5–12 | **Non eseguiti** | Nessun lotto, nessuna verifica, code vuote |

**Differenze rispetto al piano.** CUT è stata assegnata prima del passo 3: i rifiuti su A sono quindi riassegnazioni respinte, non prime assegnazioni. MILL è stata assegnata una prima volta a OP-03 invece di OP-05 e poi corretta.

**Ambiente.** Prima della creazione delle commesse il PC ha esaurito la memoria ed è stato riavviato. Volumi e utenti si sono conservati: sono bastati `up -d` e il riavvio dei servizi, senza ripetere provisioning e seed. I passi dal collegamento diretto in poi sono stati eseguiti dopo il riavvio.

**Da eseguire al 22 dicembre.** Elenco superato: il passo 6 e il resto del 4 sono stati poi eseguiti su Linux, salvo Annulla ed Esc; gli altri solo su Windows, secondo la [decisione su AC11-15](#prove-e-loro-attribuzione).

| Passo | Che cosa manca | Criteri |
| --- | --- | --- |
| 1 e 11 | `viewer-demo` su Produzione e Qualità; scadenza del token con un modulo compilato e rientro | AC11-02, AC11-08 |
| 4 | Conferma di CUT: contenuto, Annulla ed Esc senza invii, completamento con una sola `POST`; DRILL con MC-CNC-02, ferma | AC11-04, AC11-05, AC11-14 |
| 5 | Rilascio della riserva di B rifiutato, con il collegamento alle lavorazioni | AC11-12 |
| 6 | DRILL, lotto in Qualità, 19 pezzi accettati, PF-026-P020 respinto, rilavorato e riverificato, commessa chiudibile | AC11-01, AC11-10, AC11-11 |
| 7 | Due respingimenti dello stesso pezzo di B | AC11-11 |
| 8 | RabbitMQ fermo: lotto non ancora aperto, poi visibile da solo | AC11-01, AC11-07 |
| 9 | Qualità, Produzione e PostgreSQL fermati uno alla volta; comando mai arrivato e Ripeti | AC11-03, AC11-06 |
| 10 | Intervallo, scheda nascosta e ritorno, stop su lotto accettato e commessa chiudibile | AC11-07 |
| 12 | Sola tastiera, focus delle conferme, 320 px, console, localStorage e sessionStorage | AC11-14 |

**Come riprendere, al 22 dicembre.** Lo stack Linux era fermo con `stop` e conservava i volumi: A aveva CUT assegnata a MC-SAW-02 e OP-02, B aveva MILL assegnata a MC-CNC-01 e OP-05, C non era stata creata e restavano liberi 10 AL, 5 ST e 6,25 kg AUX. Lo stato attuale è in [Limiti e seguiti](#limiti-e-seguiti). Su un altro PC questi dati non ci sono: si parte da uno stack nuovo e si creano A, B e C secondo il [piano](#commesse-disponibili).

**Questione aperta il 22 dicembre, poi risolta.** Federico proponeva che le prove mancanti si svolgessero durante la revisione, da parte di Davide. AC11-15 chiede una prova grafica **Linux**: quelle svolte su Windows andavano registrate come tali, e a Federico spettava decidere prima del merge se completarle anche su Linux. Davide le ha svolte su Windows; Federico ha ripetuto su Linux il passo 6 e ha deciso su AC11-15 il 23 dicembre, come riportato nella [chiusura](#prove-e-loro-attribuzione).

### Esecuzione, parti isolate — 22 dicembre 2026

Linux, Node 26.15.0 e npm 12.2.3. Le tappe da 1 a 5 e la parte senza browser della tappa 6 sono realizzate. Questi controlli non hanno avviato lo stack né usato il browser. La colonna «Browser» riporta la successiva [prova parziale](#prova-grafica-linux-parziale--22-dicembre-2026) e l'ultima ciò che mancava il 22 dicembre: l'esito finale di ogni criterio è nella [chiusura](#esito-dei-criteri).

| Controllo | Partenza | Ora |
| --- | --- | --- |
| `lint` | Un avviso noto in `RequireSession.tsx` | Lo stesso avviso, nessuno nuovo |
| `typecheck` e `build` | Riusciti | Riusciti |
| `test` | 360 prove in 13 file | 751 prove in 29 file, tutte riuscite |
| SHA-256 di `package-lock.json` | `0711c8dc…2401c3` | Identico |

| Criterio | Verificato dai test isolati | Browser, Linux, 22 dicembre | Mancava il 22 dicembre |
| --- | --- | --- | --- |
| AC11-01 | — | Solo l'inizio: commessa, riserva, assegnazione di CUT | Percorso US02 dal completamento di CUT in poi, con due finestre |
| AC11-02 | Menu e intestazione per ruolo, percorsi di rientro ammessi, ID malformati senza login né chiamate, 403 con sessione conservata | Due utenti, rientro, F5, collegamenti diretti, ID malformati, 403 nei due sensi | `viewer-demo` |
| AC11-03 | Percorsi dell'altro servizio rifiutati prima dell'invio, regole del proxy, messaggi che nominano il servizio giusto | I due prefissi raggiungono i servizi reali | Qualità, Produzione e PostgreSQL fermati uno alla volta |
| AC11-04 | Stati, storico, prossima lavorazione, riserva mancante, tre gruppi con il motivo, ogni riga della tabella dei messaggi | Gruppi e cinque rifiuti: riserva mancante, macchina e operatore occupati, macchina incompatibile, operatore non qualificato | Macchina ferma |
| AC11-05 | Un solo invio al doppio clic, successo solo dopo una risposta valida, contenuto della conferma e annullamento | Assegnazione, riassegnazione, una sola `PUT` al doppio clic | Conferma, annullamento e completamento |
| AC11-06 | Cinque comandi per tre situazioni, rilettura fallita, 5xx, proxy, timeout e risposta non valida; S1 e S2 nei due momenti, S3 e S4 | Non provato | Comando mai arrivato |
| AC11-07 | Ogni riga della tabella della decisione 3, risposte superate, smontaggio, nessun comando avviato da una lettura | Non provato | Network e scheda nascosta |
| AC11-08 | Lettura sospesa prima della scadenza, anche a scheda nascosta, dati e modulo visibili, rientro nella stessa pagina, 401 reale come prima | Non provato | Scadenza del token |
| AC11-09 | Tutti gli esempi e i controesempi di identità, quantità massima, verifiche non consecutive, pezzo verificato da altri | Non previsto | — |
| AC11-10 | 201 e 200 distinti, codice difetto, note fino a 500 caratteri, avviso sui dati personali, ogni 409 | Non provato | 201 e respingimento |
| AC11-11 | Decisione e completamento, stesso ID per tre verifiche, OUTCOME_NOT_AVAILABLE, «chiudibile» solo da `closable` | Non provato | Due respingimenti dello stesso pezzo |
| AC11-12 | Rifiuto certo con riserva ancora confermata e collegamento; senza `requestId` o `stateUrl` resta incerto; prove di TSK-08 verdi | Non provato | Rilascio rifiutato |
| AC11-13 | Esempi e controesempi importati da `contracts/` con `?raw`; prove di TSK-05, TSK-06 e TSK-08 verdi | Non previsto | — |
| AC11-14 | Perimetro, manifest, lockfile e avvisi ESLint; focus delle conferme e degli errori | Non provato | Sola tastiera, 320 px, console e memoria persistente |
| AC11-15 | Quattro comandi riusciti su Linux; l'esito di `ci` è sulla PR | Prova Linux parziale; Windows non eseguita | Resto della prova Linux, revisione indipendente, Windows se disponibile |

**Prove delle protezioni.** Tolta una protezione alla volta e rieseguita la suite, almeno un test è fallito in tutti i 16 casi; poi il codice è stato ripristinato.

| Gruppo | Protezioni tolte |
| --- | --- |
| Lettura periodica | Stop a lavoro finito, stop alla scadenza, pausa a scheda nascosta, attese crescenti, risposta superata, stop allo smontaggio |
| Esito incerto | Distinzione dal rifiuto, rilettura prima di Ripeti, confronto con la situazione di partenza, riconoscimento del comando registrato, controllo della risposta |
| Altre | Guardia del doppio clic, confronto delle versioni, avviso a schermo, versione int64 non sicura, modulo legato al numero della verifica |

**Test preesistenti modificati.** Tutti per la decisione 2 e per la riga «Rientro non riconosciuto»: il percorso predefinito diventa la pagina iniziale.

| File | Modifica |
| --- | --- |
| `src/auth/oidc.test.ts` | Ritorno esterno o rifiutato verso `/`; etichetta senza ruoli noti |
| `src/auth/SessionProvider.test.tsx` | Ritorno predefinito `/` |
| `src/pages/MaterialReservation.test.tsx` | Percorso non ammesso verso `/`; aggiunte le prove del 409 |
| `src/App.test.tsx` | Rientro con destinazione esterna sulla pagina iniziale invece di Diagnostica |

**Scelte dove la scheda non dava indicazioni.**

- La lettura si considera scaduta 10 secondi prima del token, quanto il tempo massimo di una lettura. Si fermano solo le letture avviate dalla pagina: Aggiorna e i comandi partono comunque e un 401 reale segue la via di prima.
- Un 401 o 403 ricevuto da Ripeti lascia incerto il primo invio, perché non dice nulla su quello.
- Un modulo compilato per una verifica non più attesa resta visibile ma non si può inviare: si riusa per il nuovo numero o si scarta con un gesto esplicito.
- Note di soli spazi equivalgono a nessuna nota; le altre si inviano come scritte.
- Gli elenchi dei pezzi mostrano 20 elementi per pagina.
- L'ultima verifica registrata accompagna il passaggio al pezzo successivo e il ritorno al lotto.

**Lasciati invariati.** Il login con Keycloak spento si comporta come prima. Il README principale descriveva ancora le schermate come attività da svolgere: era fuori dai percorsi modificabili ed è aggiornato con la chiusura.

### Preparazione documentale — 22 dicembre 2026

Base verificata con fetch: origin/main `38dae1cb8508738663e6c369d09c81a441f83fdf`; nessuna PR aperta. Clone principale e suoi file non tracciati non toccati.

- [x] Scheda, decisioni, messaggi, criteri e piano.
- [x] Rinvio nell'ADR-0006.
- [x] Registro, stato, indice, sequenza e roadmap.
- [x] README, matrice dei requisiti e descrizione dei due OpenAPI.
- [x] Regola della revisione indipendente: procedura, istruzioni di lavoro, convenzioni, registro, stato e rinvio nell'ADR-0001.
- [x] Correzione richiesta dalla [revisione indipendente](#revisione-indipendente--22-dicembre-2026).
- [x] Controlli finali, ripetuti dopo il cambio della regola e dopo la correzione.

Verifiche eseguite:

| Controllo | Esito |
| --- | --- |
| Collegamenti relativi e ancore dei 15 Markdown modificati | Tutti risolti: 335 |
| Tabelle | Numero di colonne coerente in 26 tabelle |
| Codici d'errore | 26 codici distinti, 16 di pianificazione, 10 di Qualità e 8 di esiti e rilavorazione: tutti nella [tabella](#messaggi-per-codice-derrore), con lo stesso HTTP dei contratti e senza codici in più |
| Scenari citati nei criteri | Tutti presenti nei tre dataset |
| Scorte del piano delle prove | Confrontate con giacenze e ricette del dataset della riserva: tre commesse impegnano 20 AL, 10 ST e 5 kg AUX |
| OpenAPI di [commessa](../../contracts/production/work-orders-v1.openapi.json) e [riserve](../../contracts/material-reservations/material-reservations-v1.openapi.json) | Cambia solo `info.description`: tolto quel campo con `jq`, i due file sono identici a main |
| Dipendenze da quel testo | Nessuna in test, script, frontend e CI: ricerca del testo, di letture di `info` e di impronte dei file |
| JSON dei contratti | 14 file validi |
| Frasi in contrasto con la revisione indipendente | Cercate in istruzioni di lavoro, convenzioni, procedura, modello di scheda, registro, stato, sequenza, roadmap, indice degli ADR e in questa scheda. Corrette quelle che chiedevano la revisione reciproca o l'accordo di entrambi per contratti, confini dei servizi e base dei branch; restano ADR accettati, accordo del 2 dicembre e task conclusi, che sono storia |
| `git diff --check` e perimetro | Pulito; modificati solo i documenti elencati sopra e i due OpenAPI |

**Che cosa non è stato eseguito.** Build e test in locale, perché nessun codice cambia: la CI li esegue sulla PR. Nessuna schermata è stata realizzata o provata: decisioni, tempi e messaggi sono da verificare nell'esecuzione. Il piano della prova grafica non è stato percorso.

### Revisione indipendente — 22 dicembre 2026

[Esito](https://github.com/Frero0/ProtoForge/pull/38#issuecomment-7950814439) **MODIFICHE RICHIESTE** sullo SHA `37bf6d4d0ae517ce35cc81da6507d6cedeb4c4cf`. La verifica è stata svolta in una sessione indipendente avviata da Federico, su Linux, in un worktree separato; prove eseguite e non eseguite sono nel commento.

| Rilievo | Correzione |
| --- | --- |
| Bloccante. La versione letta non protegge Ripeti da una modifica successiva di un'altra persona: assegnazione e completamento non inviano una versione attesa. Due sequenze riprodotte con le classi di dominio: assegnazione altrui sostituita e coppia diversa completata. La frase «ripetibili senza effetti doppi» e AC11-06 non descrivevano il caso | Accettato. La [decisione 5](#5-esito-incerto) distingue la ripetizione dall'intervento di un'altra persona, aggiunge rilettura prima di Ripeti, confronto delle versioni e avviso, e dichiara il limite. AC11-06 comprende le [sequenze](#sequenze-con-unaltra-persona); AC11-05 mostra lavorazione, macchina e operatore nella conferma. Il controllo di versione nel servizio è fra le [esclusioni](#esclusioni) |

Nessun rilievo non bloccante. La correzione cambia solo questa scheda e la descrizione della PR; contratti e backend restano invariati.

Prossimo punto alla consegna della preparazione: nuova verifica sull'head corretto, con esito in un commento o in una review. Dopo l'integrazione, presa in carico applicativa da main aggiornato.
