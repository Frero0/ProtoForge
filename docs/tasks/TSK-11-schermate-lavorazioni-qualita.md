---
stato_documento: preparazione
aggiornato: 2026-12-22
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

La pagina mostra un avviso e rilegge lo stato da sola. Poi dice «risulta registrato» oppure offre **Ripeti**, che invia gli stessi identici dati. Nessun comando parte o si ripete da solo.

| Comando | Che cosa si rilegge | Risulta registrato se | Ripeti è offerto se |
| --- | --- | --- | --- |
| Assegnazione | Piano | La lavorazione ha la macchina e l'operatore inviati | Stato e versione sono quelli di partenza |
| Completamento | Piano | La lavorazione è COMPLETED | È ancora ASSIGNED con la versione di partenza |
| Verifica | Pezzo | Quel numero di verifica ha lo stesso contenuto inviato | Quel numero è ancora quello atteso |
| Decisione di rilavorare | Esiti | Esiste la rilavorazione di quella verifica | Il pezzo è ancora REJECTED per quella verifica |
| Completamento della rilavorazione | Esiti | La rilavorazione è COMPLETED | È ancora REQUESTED |

Se la rilettura mostra una situazione diversa da quella di partenza, per esempio un'altra assegnazione, Ripeti non viene offerto e la persona decide di nuovo. Se anche la rilettura fallisce, l'esito resta incerto e si usa Aggiorna.

*Motivo:* i cinque comandi sono ripetibili senza effetti doppi e la loro identità è già in commessa, lavorazione, pezzo e numero di verifica. Per questo non serve una chiave in localStorage, a differenza della riserva.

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

- **Conferma esplicita** prima del completamento di una lavorazione e di una rilavorazione, che sono definitivi. Per la verifica nessuna finestra di conferma, perché sono molte: il pulsante nomina pezzo ed esito.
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
| AC11-05 | Assegnazione, riassegnazione e completamento: un solo invio al doppio clic; conferma mostrata solo dopo una risposta valida; annullare la conferma non invia nulla | Test isolati su P pf026-sequence-reassignment-completion con risposte ritardate; browser con il pannello Network |
| AC11-06 | Esito incerto per tutti e cinque i comandi: con risposta persa dopo la registrazione compare «risulta registrato»; con comando mai arrivato compare Ripeti, che invia gli stessi dati; con situazione cambiata Ripeti non c'è | Test isolati: cinque comandi per tre situazioni, più rilettura fallita; browser per il comando mai arrivato. La risposta persa si prova solo nei test |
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

## Piano dell'incaricato

Da completare alla presa in carico, con la revisione di partenza. Ogni tappa termina con commit, push e aggiornamento di questa tabella, così il lavoro si può riprendere da qualunque punto.

| Tappa | Contenuto | Criteri | Stato |
| --- | --- | --- | --- |
| 1. Base | Client per servizio, proxy, ruoli, rotte e rientro | AC11-02, AC11-03 | Da fare |
| 2. Lettura periodica e sessione | Intervallo, pause, attese, stop, scadenza | AC11-07, AC11-08 | Da fare |
| 3. Lavorazioni | Piano, risorse, assegnazione, completamento, esito incerto, 409 della riserva | AC11-04, AC11-05, AC11-06, AC11-12 | Da fare |
| 4. Qualità | Lotti, lotto, pezzo e verifica | AC11-06, AC11-09, AC11-10 | Da fare |
| 5. Esiti e rilavorazione | Conteggi, storico, decisione, completamento, commessa chiudibile | AC11-06, AC11-11 | Da fare |
| 6. Consegna | Test completi, guida, prova grafica | AC11-01, AC11-13, AC11-14, AC11-15 | Da fare |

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

### Preparazione documentale — 22 dicembre 2026

Base verificata con fetch: origin/main `38dae1cb8508738663e6c369d09c81a441f83fdf`; nessuna PR aperta. Clone principale e suoi file non tracciati non toccati.

- [x] Scheda, decisioni, messaggi, criteri e piano.
- [x] Rinvio nell'ADR-0006.
- [x] Registro, stato, indice, sequenza e roadmap.
- [x] README, matrice dei requisiti e descrizione dei due OpenAPI.
- [x] Regola della revisione indipendente: procedura, istruzioni di lavoro, convenzioni, registro, stato e rinvio nell'ADR-0001.
- [x] Controlli finali, ripetuti dopo il cambio della regola.

Verifiche eseguite:

| Controllo | Esito |
| --- | --- |
| Collegamenti relativi e ancore dei 15 Markdown modificati | Tutti risolti: 328 |
| Tabelle | Numero di colonne coerente in 24 tabelle |
| Codici d'errore | 26 codici distinti, 16 di pianificazione, 10 di Qualità e 8 di esiti e rilavorazione: tutti nella [tabella](#messaggi-per-codice-derrore), con lo stesso HTTP dei contratti e senza codici in più |
| Scenari citati nei criteri | Tutti presenti nei tre dataset |
| Scorte del piano delle prove | Confrontate con giacenze e ricette del dataset della riserva: tre commesse impegnano 20 AL, 10 ST e 5 kg AUX |
| OpenAPI di [commessa](../../contracts/production/work-orders-v1.openapi.json) e [riserve](../../contracts/material-reservations/material-reservations-v1.openapi.json) | Cambia solo `info.description`: tolto quel campo con `jq`, i due file sono identici a main |
| Dipendenze da quel testo | Nessuna in test, script, frontend e CI: ricerca del testo, di letture di `info` e di impronte dei file |
| JSON dei contratti | 14 file validi |
| Frasi in contrasto con la revisione indipendente | Cercate in istruzioni di lavoro, convenzioni, procedura, modello di scheda, registro, stato, sequenza, roadmap, indice degli ADR e in questa scheda. Corrette quelle che chiedevano la revisione reciproca o l'accordo di entrambi per contratti, confini dei servizi e base dei branch; restano ADR accettati, accordo del 2 dicembre e task conclusi, che sono storia |
| `git diff --check` e perimetro | Pulito; modificati solo i documenti elencati sopra e i due OpenAPI |

**Che cosa non è stato eseguito.** Build e test in locale, perché nessun codice cambia: la CI li esegue sulla PR. Nessuna schermata è stata realizzata o provata: decisioni, tempi e messaggi sono da verificare nell'esecuzione. Il piano della prova grafica non è stato percorso.

Prossimo punto alla consegna della preparazione: revisione indipendente sull'head della PR, con esito in un commento o in una review. Dopo l'integrazione, presa in carico applicativa da main aggiornato.
