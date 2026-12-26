---
stato_documento: conclusa
aggiornato: 2026-12-26
---
# TSK-13 — Schermate di stato macchine e ripianificazione

## Risultato e riferimenti

Nella fase 7 «Fermi e ripristini» della [sequenza](../project-sequence.md#7--fermi-e-ripristini), TSK-13 segue il servizio Manutenzione di TSK-12 e chiude la fase. Porta nel browser [US03](../requirements/US03.md), che con TSK-12 si percorreva solo tramite API.

Al termine il personale di Manutenzione registra dal browser il fermo e il ripristino di una macchina. Il responsabile della produzione vede quali macchine sono ferme, quale lavorazione ne risente e dove può spostarla; decide lui, dal piano. Quando la macchina torna in servizio la pagina lo dice e nulla riparte da solo. Le schermate usano solo le API esistenti: nessun contratto cambia.

Termini usati qui:

- **Fermo:** periodo in cui una macchina non si può usare. È una scheda con un numero progressivo per macchina, un motivo e una descrizione.
- **Ripristino:** chiusura del fermo, con il lavoro svolto. Rende di nuovo disponibile la macchina e basta.
- **Lavorazione coinvolta:** lavorazione assegnata a una macchina ferma. Resta assegnata finché una persona non decide.
- **Alternativa:** macchina compatibile, disponibile e libera, dove la lavorazione si può spostare.
- **Versione:** numero che cresce a ogni cambiamento di una lavorazione; vale 0 se non è mai stata assegnata.
- **`If-Match`:** intestazione della richiesta con cui il browser dichiara la versione che la persona ha visto. Se nel frattempo è cambiata, il servizio risponde 412 e non registra nulla.
- **Lettura periodica, comando, esito incerto, token, proxy di sviluppo:** come in [TSK-11](TSK-11-schermate-lavorazioni-qualita.md#risultato-e-riferimenti).

Riferimenti: [US03, AC03-01…07](../requirements/US03.md); ADR accettate [0006](../adr/0006-base-frontend-proposta.md) per la base del frontend e [0009](../adr/0009-manutenzione-fermi-proposta.md) per fermi, ripristini e controllo di versione. Contratti: [Manutenzione](../../contracts/maintenance/README.md) (M), [macchine ferme](../../contracts/machine-stoppages/README.md) (F) e [pianificazione](../../contracts/work-planning/README.md#fermi-reali-e-controllo-di-versione) (P). Schermate di partenza: [TSK-11](TSK-11-schermate-lavorazioni-qualita.md).

Responsabile e autore **Federico**. Assegnazione e stato autorevoli nel [registro](BOARD.md). Preparazione e applicativo sono integrati con le PR #44 e #45: TSK-13 è **Conclusa** nella [chiusura](#chiusura-documentale--26-dicembre-2026). Presa in carico e tappe sono nel [piano](#piano-dellincaricato).

## Ambito

L'esecuzione applicativa, dopo l'integrazione della preparazione, modifica soltanto `frontend/`, la [guida di sviluppo](../development.md) e i documenti di stato. Comprende:

- **Client e proxy:** terzo client, per Manutenzione, e terza voce del proxy di sviluppo.
- **Accesso:** menu, pagina iniziale, intestazione e rientro dopo il login con il ruolo `maintenance`.
- **Manutenzione:** elenco delle macchine; pagina della macchina con fermo, ripristino e storico.
- **Produzione:** pagina delle macchine ferme; nel piano, segno «da ripianificare», preselezione e controllo di versione.
- **Verifiche:** test isolati con gli esempi dei contratti, guida con i comandi provati, prova grafica.

Le pagine:

| Percorso | Ruolo richiesto dal servizio | Lettura usata | Contenuto | Lettura periodica |
| --- | --- | --- | --- | --- |
| `/manutenzione` | `maintenance` | GET `/api/maintenance/machines` | Tutte le macchine, con stato e fermo aperto | Sì |
| `/manutenzione/macchine/:machineId` | `maintenance` | GET `/api/maintenance/machines/{machineId}/stoppages` | Stato, modulo di fermo se la macchina è disponibile o di ripristino se è ferma, storico | Sì |
| `/macchine-ferme` | `production` | GET `/api/production/machine-stoppages` | Macchina, motivo, inizio, lavorazione coinvolta, alternative | Sì |
| `/commesse/:orderId/lavorazioni`, esistente | `production` | Piano e risorse, come oggi | In più: «da ripianificare», preselezione, `If-Match` | No, come oggi |

## Esclusioni

La preparazione modifica soltanto documenti: nessun codice, contratto, dataset, collection o README dei contratti.

L'esecuzione esclude:

- contratti, realm, provisioning, backend, dipendenze e lockfile;
- annullamento di un'assegnazione e correzione di una scheda di fermo, che non esistono nelle API;
- conferma che Produzione abbia ricevuto un fermo, che nessuna API offre;
- elenco delle commesse, che Produzione non offre;
- WebSocket e altre notifiche inviate dal servizio;
- correzione del margine alla scadenza del token con due letture in sequenza e rinnovo del token (TSK-14);
- prove nel browser eseguite dalla CI;
- tecnologie di altre fasi: Nginx (TSK-15), resilienza (TSK-21).

Non nascono API, quindi non serve una collection Postman nuova.

## Dipendenze e decisioni

TSK-05, TSK-11 e TSK-12 sono Concluse: base del frontend, piano nel browser, servizio Manutenzione, macchine ferme e `If-Match` sono disponibili. L'audience `protoforge-maintenance`, cioè il destinatario ammesso del token, è già concessa al client del frontend dal provisioning di TSK-12.

Le decisioni 1–8 sono accettate da Federico il 26 dicembre 2026, con decorrenza dall'integrazione di questa preparazione. Davide ne è informato nella PR e può proporre modifiche anche dopo il merge, secondo la [procedura](README.md#revisione-indipendente).

### 1. Ruoli

Federico è responsabile e autore. La [revisione indipendente](README.md#revisione-indipendente) la avvia Federico in una sessione separata. Davide può subentrare in un ruolo durante il task: in quel caso si registra qui e nel registro da quale punto.

*Motivo:* il task procede anche se una persona non è disponibile, e resta scritto chi ha fatto che cosa.

### 2. Pagine di Manutenzione

Due pagine, ruolo `maintenance`: l'elenco e la macchina. La pagina della macchina legge solo lo storico, che contiene già nome, stato e prossimo numero. Se la macchina è disponibile mostra il modulo di fermo; se è ferma, quello di ripristino.

*Motivo:* l'elenco risponde a «che cosa è fermo?», la pagina della macchina a «che cosa devo registrare?». Una sola lettura per pagina mantiene semplici errori e tempi.

*Scartate:* pagina unica, che mescola elenco e moduli; tre pagine, con un passaggio in più per ogni registrazione.

### 3. Pagine di Produzione

`/macchine-ferme`, ruolo `production`, mostra macchina, motivo, inizio, lavorazione coinvolta e alternative. Non mostra mai la descrizione del fermo, che resta in Manutenzione.

Scegliendo un'alternativa si apre il piano della commessa con quella macchina e l'operatore attuale già selezionati, **senza inviare nulla**. Si assegna solo dal piano. Il piano segna «da ripianificare» la lavorazione ASSIGNED la cui macchina ha `availability` STOPPED nelle risorse, che la pagina legge già.

*Motivo:* Produzione non ha un elenco delle commesse, quindi dal solo piano non si scopre quale è coinvolta. La lettura dei fermi dà soltanto l'operatore attuale, non gli altri qualificati: la scelta completa si può fare solo nel piano.

*Scartate:* riassegnazione nella pagina nuova, che duplicherebbe il modulo senza poter offrire altri operatori; soli avvisi nel piano, che obbligherebbero a sapere già quale commessa aprire.

### 4. Stati

Ogni pagina dice solo ciò che il suo servizio sa.

| Pagina | Situazione | Che cosa si legge |
| --- | --- | --- |
| Macchina, in Manutenzione | Fermo o ripristino registrato | «Registrato. Produzione lo riceve con un breve ritardo.» Nessuna API conferma la ricezione: il testo non deve farlo credere |
| Macchine ferme | Lavorazione coinvolta, con alternative | «Da ripianificare», con le alternative |
| Macchine ferme | Lavorazione coinvolta, senza alternative | «In attesa»: macchina, operatore e riserva restano impegnati finché la macchina torna in servizio o un'altra si libera |
| Macchine ferme | `affectedOperation` è `null` | «Nessuna lavorazione coinvolta» |
| Macchine ferme | Elenco vuoto | «Nessuna macchina ferma», per quanto Produzione ha ricevuto |
| Macchine ferme | Una macchina non compare più fra due letture riuscite | «Tornata in servizio». Se all'ultima lettura una lavorazione era ancora coinvolta, l'avviso la nomina: l'assegnazione torna valida e nulla riparte da solo |

L'avviso «tornata in servizio» vive solo nella pagina aperta: chi la apre dopo, o la ricarica, non lo vede. È un limite accettato.

*Motivo:* i due servizi si parlano con eventi e quindi con un ritardo. Una pagina che promette ciò che non può sapere porterebbe a decisioni sbagliate.

*Scartate:* nessun avviso di rientro, perché la voce sparirebbe senza spiegazione; conferma reale di ricezione, che cambia contratto e backend.

### 5. Controllo di versione

Assegnazione e completamento inviano **sempre** `If-Match` con la versione mostrata alla persona, fra virgolette doppie; `"0"` se la lavorazione non è mai stata assegnata.

- **412 OPERATION_CHANGED.** L'invio non ha registrato nulla. Il piano si rilegge, la pagina mostra che cosa è cambiato ricavandolo dallo storico e la persona decide di nuovo. Mai un nuovo invio automatico con la versione aggiornata.
- **Ripeti** invia gli stessi dati e la **stessa versione** del primo invio. La rilettura del piano subito prima di Ripeti, introdotta da TSK-11, resta.
- **Avviso «un'altra persona è intervenuta».** Resta per le risposte 200 in cui il risultato c'era già: il servizio riconosce la ripetizione prima di confrontare la versione.

**Rapporto con TSK-11.** Questa decisione supera in parte la [decisione 5 di TSK-11](TSK-11-schermate-lavorazioni-qualita.md#5-esito-incerto): cade il limite accettato fra lettura e invio. Le [sequenze S1 e S2](TSK-11-schermate-lavorazioni-qualita.md#sequenze-con-unaltra-persona), che oggi registrano con un avviso, danno 412 senza effetti. La scheda TSK-11 non si modifica: descrive ciò che è stato consegnato allora.

*Motivo:* con i fermi la ripianificazione diventa frequente e due persone possono decidere sulla stessa lavorazione da schermate diverse. Un completamento non si annulla: va impedito, non segnalato dopo.

*Scartate:* togliere la rilettura prima di Ripeti, che risparmierebbe una lettura ma manderebbe un comando già superato; usare `If-Match` solo nella ripianificazione, con due comportamenti diversi per lo stesso pulsante.

### 6. Fermo e ripristino sono definitivi

- **Conferma** prima dell'invio, con macchina, numero, motivo e testo; per il ripristino il motivo è quello del fermo aperto. Il focus parte da Annulla ed Esc annulla.
- **Esito incerto** con il meccanismo di TSK-11: la pagina rilegge lo storico, come nella tabella.
- **201 e 200 distinti:** «registrato» e «già registrato».
- **Bozza legata al numero:** se un'altra persona interviene il testo resta visibile, ma l'invio si blocca.

| Comando | Risulta registrato se | Ripeti è offerto se | Rilettura subito prima di Ripeti |
| --- | --- | --- | --- |
| Fermo numero n | Il fermo n ha lo stesso motivo e la stessa descrizione, **anche se nel frattempo è stato ripristinato** | La macchina è disponibile e il prossimo numero è ancora n | No, basta il numero nel percorso |
| Ripristino numero n | Il fermo n è ripristinato con lo stesso lavoro svolto, anche se è già aperto un fermo successivo | Il fermo n è ancora aperto | No, basta il numero nel percorso |

In ogni altra situazione Ripeti non c'è e la persona decide di nuovo. Ripeti invia lo stesso numero e lo stesso testo.

*Motivo:* una scheda registrata non si corregge né si cancella. Il numero lega ogni invio al fatto giusto, quindi ripetere non crea un secondo fermo.

*Scartate:* senza Ripeti, che costringerebbe a riscrivere il testo dopo ogni guasto; senza conferma, perché un errore si chiuderebbe solo con un ripristino.

### 7. Accesso e lettura

- **Menu e pagina iniziale:** Manutenzione per `maintenance`, Macchine ferme per `production`. L'intestazione mostra anche il ruolo `maintenance`. Chi non ha nessuno dei tre ruoli noti vede tutto, come oggi. Il 403 del servizio resta autorevole.
- **Client e proxy:** terzo client, che può chiamare solo `/api/maintenance/`, e terza voce del proxy, da `/api/maintenance/` a `http://127.0.0.1:8083`.
- **Lettura periodica** con le [regole di TSK-11](TSK-11-schermate-lavorazioni-qualita.md#3-lettura-periodica), solo nelle tre pagine nuove, una lettura ciascuna. Il piano resta senza.
- **Margine alla scadenza del token** con due letture in sequenza: resta un seguito, da riprendere in TSK-14. Le pagine nuove fanno una sola lettura e non lo peggiorano.

*Motivo:* fermi e ripristini cambiano per mano di altri e arrivano con un ritardo, quindi le tre pagine devono aggiornarsi da sole. Nel piano una rilettura automatica cambierebbe i dati mentre la persona sceglie.

*Scartate:* lettura periodica anche nel piano; correzione del margine ora, che riguarda la sessione e non i fermi.

### 8. Prove nel browser

- Dopo l'implementazione Federico svolge a mano la [prova grafica su Linux](#operazioni-manuali-previste), guidato passo per passo.
- Nella revisione le prove si ripetono con un browser guidato in modo automatico sul PC Linux. Si registrano a parte, come **prove automatizzate della revisione**: mai come conferme visive di Federico, né il contrario.
- Windows solo se Davide è disponibile; altrimenti «non eseguita», senza bloccare il merge.

**Precisazione di Federico, 26 dicembre 2026.** La prova manuale copre i passi 1 e 2 e la parte del passo 3 già svolta. Il resto lo coprono le prove automatizzate della revisione, che proseguono sullo stesso stack perché nessuna azione definitiva è stata eseguita. Per i passi restanti Federico giudica se le schermate si capiscono su **immagini raccolte durante le prove automatizzate**: è un giudizio sulle immagini, registrato a parte, e non una prova manuale. *Motivo:* non ripetere due volte gli stessi passi. *Conseguenza accettata:* per quei passi manca l'uso diretto da parte di una persona.

*Motivo:* la persona giudica se le schermate si capiscono; la ripetizione automatica controlla con costanza invii, intestazioni e testi. Sono evidenze diverse.

### Precisazione dell'ADR-0006

L'[ADR-0006](../adr/0006-base-frontend-proposta.md#client-api-proxy-e-navigazione) ammette token e proxy solo per `/api/production/`; la scheda TSK-11 li ha estesi a `/api/quality/`. Qui si estendono a `/api/maintenance/`, con un client separato. Il testo accettato resta invariato e contiene solo un rinvio a questa scheda. Non serve un nuovo ADR.

### Scelte d'autore

Completano le decisioni senza cambiarle e restano distinte da esse:

- **Preselezione con la versione.** Il collegamento da Macchine ferme porta lavorazione, macchina, operatore e `operationVersion` nello stato della navigazione, non nell'indirizzo. Il piano la applica una sola volta e solo se la lavorazione è ancora ASSIGNED con quella versione. Altrimenti non preseleziona e spiega che la lavorazione è cambiata. La versione inviata in `If-Match` è sempre quella mostrata dal piano.
- **Collegamento al piano sempre presente.** Ogni lavorazione coinvolta porta al piano anche senza alternative; in quel caso senza preselezione.
- **«In attesa» non compare nel piano.** Il piano segna sempre «da ripianificare»: conosce lo stato delle macchine ma non riceve l'elenco delle alternative. Lì si vedono i tre gruppi di risorse, con il collegamento a Macchine ferme.
- **Completa resta attivo su una macchina ferma,** con accanto l'avviso che il servizio rifiuterà finché la macchina è ferma. Il piano non si aggiorna da solo e la macchina può essere già tornata in servizio: il rifiuto spetta al servizio, come in TSK-11.
- **Dopo un 412 le scelte del modulo restano.** La persona le può confermare o cambiare; il nuovo invio parte solo dal suo gesto e usa la versione riletta.
- **Bozza legata anche al tipo di comando.** Il fermo n e il suo ripristino hanno lo stesso numero: il testo di un fermo non deve diventare il lavoro svolto. Quando la situazione lo permette, la persona può usare il testo per il nuovo numero dello stesso tipo oppure scartarlo.
- **Nuovo fermo fra due letture.** Se la macchina compare ancora ma con un altro `stoppedAt`, è stata ripristinata e fermata di nuovo: la voce si aggiorna, senza «tornata in servizio».
- **Avviso di rientro prudente.** Fra due letture qualcuno può aver riassegnato la lavorazione. L'avviso dice che era coinvolta **all'ultima lettura**, che l'assegnazione torna valida se nessuno l'ha cambiata, e porta al piano. Resta finché la persona lo chiude o la macchina si ferma di nuovo.
- **Storico dal fermo più recente,** a pagine da 20, come gli altri elenchi.

### Conseguenze

- **La preselezione si può perdere** dopo un nuovo accesso, perché il rientro conserva solo il percorso, e aprendo il collegamento in un'altra scheda. Il piano si apre comunque: la persona sceglie a mano.
- **412 dopo Ripeti.** «Nulla è stato registrato» vale per l'invio appena rifiutato. Il primo invio può essere arrivato in ritardo ed essere stato poi sostituito: per questo la pagina elenca tutte le assegnazioni successive alla versione di partenza, compresa l'eventuale propria.
- **Assegnare una lavorazione già completata** dà 409 OPERATION_ALREADY_COMPLETED e non 412, perché il servizio controlla prima il completamento.
- **Un'altra persona ha fatto la stessa scelta.** Se il risultato coincide e la versione è quella attesa, la pagina dice «registrato» senza avviso: non c'è modo di distinguere i due casi.
- **Comando con token scaduto:** non viene bloccato nel browser, come in TSK-11.
- **Descrizioni in Manutenzione.** Il testo può comparire nella conferma, nello storico e nell'elenco della sola Manutenzione. Non va in log, indirizzi o memoria del browser.

## Punti tecnici

Verificati sul codice di `96ef9d4`.

**Codici d'errore.** `api/problems.ts` elenca codici e HTTP per contratto e il test li confronta con gli OpenAPI. Servono altri due contratti: Manutenzione, con nove codici, e macchine ferme, che ha **solo** DATABASE_UNAVAILABLE e quindi non può riusare l'insieme comune di tre codici. `expectedStoppageNumber` è ammesso solo per Manutenzione ed è obbligatorio con STOPPAGE_NUMBER_UNEXPECTED e vietato con gli altri codici, come `expectedInspectionNumber` in Qualità.

**MACHINE_NOT_FOUND.** È 404 in Manutenzione, dove la macchina è nel percorso, e 422 nella pianificazione, dove è nel corpo. `problemText.ts` sceglie il testo dal solo codice: deve distinguere i due casi. `Reader.ts` non lo considera definitivo, quindi oggi riproverebbe all'infinito: va aggiunto ai codici che fermano la lettura.

**MACHINE_STOPPED.** Il testo attuale dice «Scegli un'altra macchina.», giusto per un'assegnazione. Dopo un completamento rifiutato si può riassegnare oppure attendere il ripristino: serve un testo adatto al comando.

**OPERATION_CHANGED.** Il testo attuale invita a rileggere il piano, ma la pagina lo rilegge da sola. Oggi un rifiuto mostra solo codice e messaggio: `Command` e `CommandOutcome` devono poter mostrare anche che cosa è cambiato, dal confronto fra la lavorazione inviata e quella riletta. Se la rilettura fallisce o il token è scaduto, la pagina dice che nulla è stato registrato e invita ad Aggiorna; il confronto compare alla prima lettura riuscita.

**Client.** `createApiClient` accetta `Idempotency-Key` ma non `If-Match`: serve un'opzione in più, assente dalle altre richieste. Il valore si costruisce dall'intero della versione, senza zeri iniziali.

**Testi di fermo e ripristino.**

- Da 1 a 500 caratteri Unicode, contati come in `InspectionForm.tsx` con `[...testo].length`. Un `maxlength` conterebbe due volte le emoji.
- Il contratto rifiuta solo i testi fatti di spazi, tabulazioni e a capo: la regola è `[^ \t\r\n]`. Non usare `trim()`, che in JavaScript toglie anche altri caratteri, per esempio lo spazio unificatore.
- Nessuna rifilatura: si invia, si mostra e si confronta il testo com'è. Conferma e storico conservano spazi e a capo.
- NUL e surrogati isolati si fermano nel modulo, con un messaggio sul campo; se arrivassero, il servizio risponderebbe 400.
- Accanto al campo, l'avviso di non inserire dati personali.

**Percorsi.** `allowedReturnPath` riconosce solo percorsi esatti: vanno aggiunti `/manutenzione`, `/macchine-ferme` e la pagina della macchina. `machineId` si controlla con la forma del contratto, `^[A-Z0-9][A-Z0-9-]{0,31}(?![\s\S])`. Un ID malformato si ferma senza login né chiamate; uno ben formato ma sconosciuto riceve il 404 del servizio.

**Validazione delle risposte.** Le regole fra campi dei due contratti si controllano nel browser, salvo due di F: compatibilità delle alternative e nome uguale all'anagrafica. La pagina non legge l'anagrafica, quindi i controesempi `incompatible-alternative` e `name-differs` non si possono rifiutare: il test li elenca come eccezioni motivate. Gli istanti si confrontano come istanti, decimali compresi, e non come testo.

**Trasporto simulato dei test.** `test/plant.ts` non conosce Manutenzione, ignora le intestazioni e accetta un completamento su macchina ferma. Va esteso leggendo i dataset di M e F, senza copie:

- fermi, ripristini, storico ed elenco secondo gli scenari di M; macchine ferme e alternative secondo quelli di F;
- evento in viaggio fino a `deliver()`, come per gli altri, perché registrazione e ricezione siano distinguibili;
- `If-Match` nelle chiamate registrate e 412 nelle posizioni previste dal contratto; valore malformato 400;
- MC-CNC-02 disponibile all'inizio, ferma solo dopo un fermo registrato;
- `plant.test.ts` esegue i quattro scenari di M e i quattro di F. In `no-alternatives` il rilascio della riserva è rifiutato: oggi il passo `releaseReservation` libera sempre la riserva e farebbe fallire i passi successivi.

### Test esistenti che cambiano

| File | Che cosa cambia | Perché |
| --- | --- | --- |
| `pages/WorkPlanning.test.tsx` | Le quattro prove S1 e S2, al primo invio e fra la rilettura e Ripeti: da «registrato con avviso» a 412, nessun effetto e cambiamenti mostrati | Decisione 5 |
| `pages/WorkPlanning.test.tsx` | Le due prove con MC-CNC-02 ferma, risorse nei gruppi e rifiuto «macchina ferma», registrano prima un fermo | La fermata non è più fissa nel trasporto simulato |
| `commands/uncertain.test.tsx` | Da cinque a sette comandi; il confronto fra i due invii comprende `If-Match` | Fermo e ripristino; Ripeti con la stessa versione |
| `api/problems.test.ts` | Cinque contratti invece di tre; testi di MACHINE_STOPPED, OPERATION_CHANGED e MACHINE_NOT_FOUND; codici distinti da 27 a 32; database di tre servizi | Nuovi contratti e testi |
| `test/plant.test.ts` | Otto scenari in più; `incompatible-and-stopped-resources` registra il fermo del proprio `setup` | Trasporto simulato esteso |
| `components/Layout.test.tsx` | Voci del menu e testo di chi non ha ruoli noti; caso `maintenance` | Decisione 7 |
| `auth/oidc.test.ts` | Testo di chi non ha ruoli noti | Decisione 7 |
| `workPlanning/model.test.ts` | Il gruppo «gruppi di macchine e operatori» ferma esplicitamente MC-CNC-02 nel proprio `setup`; le due prove che la attendono ferma, per CUT e per DRILL, conservano il loro significato | La fermata non è più fissa nel trasporto simulato; [rilievo 1 della revisione](https://github.com/Frero0/ProtoForge/pull/44#issuecomment-8089592817) della preparazione |

`api/services.test.ts`, `vite.config.test.ts`, `routing.test.ts` e `reading/Reader.test.ts` ricevono solo casi nuovi. S3, S4 e le attese delle prove sull'esito incerto di TSK-11 restano uguali. Ogni altra modifica a un test esistente si motiva nelle evidenze.

## Messaggi per codice d'errore

La tabella comprende tutti i codici di Manutenzione (M) e delle macchine ferme (F), il 412 e i codici della pianificazione (P) che cambiano testo. Per gli altri codici di P e per 401, 403, proxy, rete, timeout e risposte non valide vale la [tabella di TSK-11](TSK-11-schermate-lavorazioni-qualita.md#messaggi-per-codice-derrore), con il nome del servizio giusto. Il testo definitivo può cambiare nella forma, non nel significato. Dopo un rifiuto certo la pagina rilegge lo stato e non ripete il comando.

| Codice | HTTP | Contratti | Messaggio | Che cosa si può fare |
| --- | --- | --- | --- | --- |
| VALIDATION_ERROR | 400 | M | «Richiesta non valida.» Con `errors`, i campi indicati | Correggere i dati |
| UNSUPPORTED_MEDIA_TYPE | 415 | M | «Il servizio non ha accettato il formato della richiesta.» | Nulla da correggere nel modulo: è un difetto da segnalare |
| DATABASE_UNAVAILABLE | 503 | M, F | «Il database di Manutenzione» oppure «di Produzione non è disponibile.» | In lettura si attende; dopo un comando vale l'esito incerto |
| MACHINE_NOT_FOUND | 404 | M | «Questa macchina non esiste.» | Tornare all'elenco delle macchine; la lettura si ferma |
| STOPPAGE_CONFLICT | 409 | M | «Il fermo numero N è già registrato con un contenuto diverso. Non si può correggere.» | Leggere lo storico; il testo resta visibile, l'invio è bloccato |
| MACHINE_ALREADY_STOPPED | 409 | M | «La macchina ha già un fermo aperto: il tuo non è stato registrato.» | Leggere il fermo aperto |
| RESTORATION_CONFLICT | 409 | M | «Il ripristino del fermo numero N è già registrato con un contenuto diverso. Non si può correggere.» | Leggere lo storico; il testo resta visibile, l'invio è bloccato |
| MACHINE_NOT_STOPPED | 409 | M | «La macchina non ha un fermo aperto: non c'è nulla da ripristinare.» | Leggere lo storico |
| STOPPAGE_NUMBER_UNEXPECTED | 409 | M | «La situazione della macchina è cambiata: ora è atteso il numero N», con N da `expectedStoppageNumber` | Leggere lo storico e decidere di nuovo |
| OPERATION_CHANGED | 412 | P | «La lavorazione è cambiata da quando l'hai letta: questo invio non ha registrato nulla.» Con ciò che è cambiato, dallo storico | Controllare il piano già riletto e decidere di nuovo |
| MACHINE_STOPPED | 409 | P, assegnazione | «La macchina è ferma.» | Scegliere un'altra macchina |
| MACHINE_STOPPED | 409 | P, completamento | «La macchina assegnata è ferma: il completamento non è stato registrato.» | Riassegnare a un'altra macchina oppure attendere il ripristino. Un lavoro finito prima del guasto si registra dopo il ripristino |
| MACHINE_NOT_FOUND | 422 | P | «La macchina scelta non esiste.» | Sceglierne un'altra, come oggi |

Con i numeri proposti dalla pagina, MACHINE_ALREADY_STOPPED, MACHINE_NOT_STOPPED e STOPPAGE_NUMBER_UNEXPECTED non si raggiungono nell'uso normale: se un'altra persona agisce prima, quel numero risulta già registrato e il servizio risponde 200 o con un conflitto di contenuto. Restano da riconoscere, e si provano con risposte simulate.

Un codice sconosciuto o di un altro contratto è una risposta non valida: dopo un comando vale l'esito incerto.

## Branch

| Uso | Branch e base | Destinazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-13-preparazione`, da origin/main `96ef9d49810d1317d73dded6d1e35f4dcbe650a8`, verificato con fetch il 26 dicembre 2026 | PR verso main, revisione indipendente; Pronta decorre dall'integrazione |
| Esecuzione applicativa | `feat/tsk-13-schermate`, da main aggiornato dopo l'integrazione della preparazione; annotare la revisione alla presa in carico | PR verso main con revisione indipendente, `ci` verde e branch aggiornato |
| Chiusura documentale | `docs/tsk-13-chiusura`, da main aggiornato dopo il merge applicativo verificato | PR verso main, revisione indipendente; Conclusa decorre dall'integrazione della chiusura |

Worktree separato dal clone principale. Chi verifica segue la [procedura](README.md#revisione-indipendente), in un altro worktree, e non modifica il branch dell'autore.

## Criteri di accettazione

Gli scenari sono nei dataset di [Manutenzione](../../contracts/maintenance/maintenance-demo-data.json) (M) e delle [macchine ferme](../../contracts/machine-stoppages/machine-stoppages-demo-data.json) (F). «Test isolati» indica Vitest e Testing Library con trasporto e tempi simulati, senza servizi reali. «Browser» indica la [prova grafica](#operazioni-manuali-previste) con i servizi avviati.

| ID | US03 | Risultato osservabile | Verifica prevista |
| --- | --- | --- | --- |
| AC13-01 | AC03-01…05 | Percorso US03 nel browser: fermo di MC-SAW-01, CUT coinvolta visibile da sola in Produzione, completamento rifiutato, riassegnazione dal piano, ripristino, completamento sulla nuova macchina | Browser, passi 3–5, con due finestre |
| AC13-02 | — | Menu, pagina iniziale e intestazione secondo il ruolo, anche con più ruoli o nessuno; rientro, link diretti e F5; `machineId` malformato respinto senza login né chiamate; 403 con sessione conservata per i ruoli sbagliati: `production-demo`, `quality-demo` e `viewer-demo` in Manutenzione, `maintenance-demo`, `quality-demo` e `viewer-demo` in Macchine ferme | Test isolati su ruoli, percorsi e ID; browser con i quattro utenti |
| AC13-03 | — | Il client di Manutenzione chiama solo `/api/maintenance/` e gli altri due non possono chiamarlo; il proxy inoltra i tre prefissi. Manutenzione spenta, Produzione spenta e database spento danno messaggi distinti con il servizio giusto | Test isolati; browser, passi 10 e 12 |
| AC13-04 | AC03-01 | L'elenco mostra le cinque macchine con stato e fermo aperto. La pagina della macchina mostra il modulo giusto e lo storico con numero, motivo, testi e istanti; macchina sconosciuta spiegata e lettura fermata | Test isolati su M stoppage-lifecycle e unknown-machine-and-validation; browser |
| AC13-05 | AC03-01, AC03-04 | Fermo e ripristino: conferma con macchina, numero, motivo e testo, focus su Annulla, Annulla ed Esc senza invii; un solo invio al doppio clic; 201 e 200 distinti; limiti dei testi secondo il contratto, emoji contate una volta, testo inviato senza rifilature | Test isolati sui controesempi di M e sui valori 500 e 501; browser con il pannello Network |
| AC13-06 | AC03-02 | Macchine ferme mostra macchina, motivo, inizio e lavorazione, con «da ripianificare», «in attesa» o «nessuna lavorazione coinvolta»; mai la descrizione. Il testo dopo una registrazione in Manutenzione non afferma che Produzione l'abbia ricevuta | Test isolati su F, tutti gli scenari salvo version-check; browser, passi 3, 6 e 9 |
| AC13-07 | AC03-03 | Scelta un'alternativa, il piano si apre con macchina e operatore attuale selezionati e nessun comando inviato; con la versione cambiata non preseleziona e lo dice. Il piano segna «da ripianificare» solo la lavorazione assegnata a una macchina ferma | Test isolati, compresi versione cambiata e stato di navigazione malformato; browser, passi 4 e 6 |
| AC13-08 | AC03-04, AC03-05 | Al ripristino compare «tornata in servizio», con la lavorazione se era ancora coinvolta. Versione e assegnazione restano uguali e nessun comando parte. Un errore di lettura o un nuovo fermo della stessa macchina non producono l'avviso | Test isolati su F restoration-without-replanning; browser, passi 5 e 7 |
| AC13-09 | AC03-03 | Ogni assegnazione e completamento porta `If-Match` con la versione mostrata, `"0"` se mai assegnata. Dopo un 412 nulla è registrato, il piano è riletto, i cambiamenti sono elencati e non parte alcun nuovo invio | Test isolati su F version-check, compresa la rilettura fallita; browser, passo 8, con Network |
| AC13-10 | AC03-06 | Esito incerto per assegnazione, completamento, fermo e ripristino: risposta persa, comando mai arrivato, situazione cambiata, rilettura fallita. Ripeti invia stessi dati, stesso numero o stessa versione; nello storico c'è un solo fermo | Test isolati: quattro comandi per quattro situazioni; browser, passo 10, per il comando mai arrivato |
| AC13-11 | AC03-03, AC03-06 | Le [sequenze con un'altra persona](#sequenze-con-unaltra-persona) danno il risultato indicato per tutti e quattro i comandi | Test isolati; browser per il 412 e per la bozza superata, passi 8 e 11 |
| AC13-12 | AC03-02, AC03-07 | Le tre pagine nuove si aggiornano da sole con le regole di TSK-11, una lettura ciascuna, e si fermano con 401, 403, ID non valido e macchina inesistente. Una lettura superata non riporta la pagina a uno stato precedente. Il piano non si rilegge da solo | Test isolati con tempi simulati; browser con Network e scheda nascosta |
| AC13-13 | — | Scadenza: lettura sospesa prima del 401, dati e testo visibili, avviso sul modulo da ricompilare, rientro nella stessa pagina; preselezione persa senza errori | Test isolati con tempi simulati; browser, passo 13 |
| AC13-14 | — | Ogni riga della [tabella dei messaggi](#messaggi-per-codice-derrore) ha il proprio testo; codici e HTTP coincidono con gli OpenAPI; esempi e controesempi letti da `contracts/`, senza copie | Test isolati con import `?raw`; eccezioni motivate |
| AC13-15 | — | Percorso con la sola tastiera, focus su conferme, errori ed esiti, 320 px senza scorrimento orizzontale; nessun token, descrizione o lavoro svolto in localStorage, sessionStorage, console o indirizzi | Test isolati sul focus; browser, passo 15 |
| AC13-16 | — | Perimetro rispettato, manifest e lockfile invariati, nessun nuovo avviso ESLint; `lint`, `typecheck`, `test` e `build` riusciti su Linux, `ci` verde; regressioni di TSK-05, TSK-06, TSK-08 e TSK-11 verdi, con l'elenco dei test cambiati | Confronto con la base; evidenze per sistema e head |
| AC13-17 | — | Prova manuale Linux di Federico registrata per i passi 1, 2 e parte del 3; revisione indipendente con esito sull'head esatto, prove automatizzate degli altri passi e giudizio di Federico sulle loro immagini, ciascuno registrato a parte; Windows eseguita da Davide oppure dichiarata non eseguita | Evidenze secondo la [decisione 8](#8-prove-nel-browser) |

**Che cosa resta a TSK-12.** La deduplicazione degli eventi (AC03-06) e l'ordine degli eventi vecchi (AC03-07) avvengono in Produzione e hanno le prove nella [chiusura di TSK-12](TSK-12-manutenzione-fermi.md#chiusura-documentale--26-dicembre-2026). TSK-13 verifica solo che le schermate non creino fermi doppi e non tornino a uno stato già superato.

### Sequenze con un'altra persona

Test isolati di AC13-11, con trasporto simulato che applica le regole dei contratti. Le sequenze A1, C1, F1 e R1 si provano due volte: con l'intervento prima del primo invio e subito prima di quello di Ripeti. Per A1 e C1 il secondo caso cade dopo la rilettura che precede Ripeti; per F1 e R1, che non hanno quella rilettura, dopo la comparsa del pulsante.

| Sequenza | Partenza | Intervento dell'altra persona | Comando inviato | Risultato atteso |
| --- | --- | --- | --- | --- |
| A1, già S1 | UNASSIGNED, versione 0 | Assegna MC-SAW-02 e OP-02, versione 1 | Assegnazione di MC-SAW-01 e OP-01 con `"0"` | 412; resta la versione 1; la pagina nomina MC-SAW-02 e OP-02 |
| A2 | ASSIGNED, versione 1, MC-SAW-01 e OP-01 | Riassegna a MC-SAW-02 e OP-02, poi di nuovo a MC-SAW-01 e OP-01, versione 3 | Assegnazione di MC-SAW-01 e OP-01 con `"1"` | 200 senza effetto, versione 3 invece di 1: avviso «un'altra persona è intervenuta» |
| A3 | ASSIGNED, versione 1 | Completa la lavorazione | Riassegnazione con `"1"` | 409 OPERATION_ALREADY_COMPLETED |
| C1, già S2 | ASSIGNED, versione 1, MC-SAW-01 e OP-01 | Riassegna a MC-SAW-02 e OP-02, versione 2 | Completamento con `"1"` | 412; nessun completamento; la pagina mostra la nuova coppia |
| C2 | Come C1 | Riassegna a MC-SAW-02 e OP-02 e completa, versione 3 | Completamento con `"1"` | 200 con il completamento esistente: avviso con la coppia diversa |
| S3, invariata | Come A1 e C1, dopo un esito incerto | Come sopra, ma prima della rilettura di Ripeti | Nessuno | Nessun PUT o POST; situazione attuale e nuova decisione |
| F1 | Disponibile, prossimo numero 1 | Registra il fermo 1 con un altro testo | Fermo 1 | 409 STOPPAGE_CONFLICT; il testo resta visibile e l'invio è bloccato |
| F2 | Come F1 | Registra il fermo 1 identico | Fermo 1 | 200, «già registrato» |
| F3 | Come F1, fermo 1 registrato ma risposta persa | Ripristina il fermo 1 prima della rilettura | Nessuno | «Risulta registrato», con il fermo già ripristinato; nessun Ripeti |
| R1 | Fermo 1 aperto | Lo ripristina con un altro testo | Ripristino 1 | 409 RESTORATION_CONFLICT; testo visibile e invio bloccato |
| R2 | Come R1 | Lo ripristina con lo stesso testo e registra il fermo 2 | Ripristino 1 | 200, «già registrato»; la pagina mostra poi il fermo 2 aperto |
| B1, bozza | Modulo del fermo 1 compilato e non inviato | Registra il fermo 1 | Nessuno | Alla prima rilettura il testo resta, l'invio si blocca e non diventa un ripristino. Dopo il ripristino si può usare per il fermo 2 |

Per F1 e R1, se il cambiamento è già visibile nella rilettura che segue l'esito incerto, Ripeti non compare e non parte alcun PUT.

## Piano dell'incaricato

**Presa in carico:** Federico, 26 dicembre 2026. Branch `feat/tsk-13-schermate` da origin/main `88e5796a08b16a261db34f8be052cbedf99d2107`, squash della PR #44, verificato dopo il fetch. Worktree separato dal clone principale.

Controlli di partenza su Linux, Node 26.15.0 e npm 12.2.3, dopo `npm ci` e prima di scrivere codice: `lint` con il solo avviso noto in `RequireSession.tsx`, `typecheck` e `build` riusciti, `test` con 752 prove riuscite in 29 file. SHA-256 di `frontend/package-lock.json`: `0711c8dcb1c2d40783348c39eef75b50e46b038ddfdad023d4189be6002401c3`, uguale a quello della preparazione.

Recepiti i due rilievi non bloccanti della [revisione della PR #44](https://github.com/Frero0/ProtoForge/pull/44#issuecomment-8089592817): `workPlanning/model.test.ts` fra i [test esistenti che cambiano](#test-esistenti-che-cambiano) e l'ordine del [passo 12](#passi-della-prova-linux-federico). Decisioni e criteri non cambiano.

Ogni tappa termina con test verdi, commit, push e aggiornamento di questa tabella, così il lavoro si può riprendere da qualunque punto.

| Tappa | Contenuto | Criteri | Stato |
| --- | --- | --- | --- |
| 1. Base | Client, proxy, ruoli, rotte e rientro, codici e testi, trasporto simulato con M e F | AC13-02, AC13-03, AC13-14 | Conclusa, test isolati |
| 2. Controllo di versione | `If-Match`, 412 con i cambiamenti, sequenze A e C, test S1 e S2 aggiornati | AC13-09, AC13-10, AC13-11 | Conclusa, test isolati |
| 3. Manutenzione | Elenco, pagina della macchina, fermo, ripristino, bozza, sequenze F, R e B | AC13-04, AC13-05, AC13-10, AC13-11 | Conclusa, test isolati |
| 4. Macchine ferme e piano | Stati, alternative, preselezione, «da ripianificare», avviso di rientro | AC13-06, AC13-07, AC13-08, AC13-12, AC13-13 | Conclusa, test isolati |
| 5. Consegna | Test completi, guida, prova grafica, PR | AC13-01, AC13-15, AC13-16, AC13-17 | Conclusa: [prove ed esiti](#chiusura-documentale--26-dicembre-2026) |

**Punto di ripresa:** nessuno. Restano i [seguiti](#seguiti) della chiusura.

## Operazioni manuali previste

### Regole della prova

- Progetto Compose nuovo, **`protoforge-tsk13`**, separato dagli altri.
- PC collegato alla corrente. Prima di avviare ogni servizio Java controllare la memoria disponibile con `free -m`.
- Servizi Java avviati **uno alla volta**, con **al massimo due accesi insieme**. Qualità resta spenta: non serve.
- Fermi, ripristini e completamenti sono definitivi. **Prima di ognuno si confronta il valore a schermo con la [tabella](#azioni-definitive)** e solo dopo si conferma.

### Preparare lo stack

1. Fermare gli altri stack con `stop`, senza rimuovere volumi.
2. Costruire i JAR di Magazzino, Produzione e Manutenzione, uno alla volta, prima di avviare i servizi.
3. Avviare `protoforge-tsk13` secondo la [guida](../development.md#stack-locale-senza-cancellare-volumi-1), sostituendo il nome del progetto.
4. Eseguire i provisioning di Magazzino, Qualità e Manutenzione. Quello di Qualità serve anche a servizio spento: crea l'utente `quality-demo`, usato per i 403.
5. Caricare le giacenze con `--seed`, una volta sola, su Magazzino vuoto; poi fermarlo.
6. Avviare Magazzino, poi Produzione, e `npm run dev` in `frontend/`.
7. Aprire **due finestre**: una normale con `production-demo` e una privata con `maintenance-demo`. Due schede della stessa finestra condividono l'accesso a Keycloak.

### Commesse e scorte

Scorte iniziali: 30 AL, 10 ST e 10 kg AUX. Un pezzo di SPEC-DEMO-026 usa 1 AL e 0,125 kg AUX; uno di SPEC-DEMO-005 usa 1 ST e 0,25 kg AUX.

| Commessa | Dati | Materiali impegnati | Uso |
| --- | --- | --- | --- |
| A, `PF-T13-A` | SPEC-DEMO-026 revisione 1, QUOTE-DEMO-026, 20 pezzi, CUT e DRILL | 20 AL; 2,5 kg AUX | Percorso US03, poi 412 |
| B, `PF-T13-B` | SPEC-DEMO-005 revisione 2, QUOTE-DEMO-005, 5 pezzi, MILL | 5 ST; 1,25 kg AUX | Nessuna alternativa, ripristino senza ripianificare |
| C, `PF-T13-C` | Come B | 5 ST; 1,25 kg AUX | Broker fermo, esito incerto |
| **Totale** | 30 pezzi | **20 AL su 30; 10 ST su 10; 5 kg AUX su 10** | Restano 10 AL, 0 ST e 5 kg AUX |

Una quarta commessa non è possibile: mancano 10 AL per la prima specifica e tutto lo ST per la seconda. Una commessa sbagliata non si sostituisce: controllare i dati prima di creare e di riservare.

### Passi della prova Linux, Federico

Colonne: che cosa fare e che cosa si deve vedere. Se il risultato è diverso ci si ferma e si annota, senza correggere i dati.

| Passo | Che cosa fare | Risultato atteso |
| --- | --- | --- |
| 1. Commesse | `production-demo`: menu e intestazione. Creare A, B e C e riservarne i materiali. Assegnare CUT di A a MC-SAW-01 e OP-02. Aprire Macchine ferme | Menu con Commesse e Macchine ferme, senza Manutenzione. Tre riserve confermate. CUT alla versione 1; in Network `If-Match: "0"`. «Nessuna macchina ferma» |
| 2. Manutenzione | Spegnere Magazzino e avviare Manutenzione. `maintenance-demo` dalla pagina iniziale; elenco; link diretto e F5 su MC-SAW-01; poi `/manutenzione/macchine/mc-saw-01` e `/manutenzione/macchine/MC-SAW-99` | Ruolo `maintenance` nell'intestazione e voce Manutenzione. Cinque macchine disponibili. Dopo F5 si torna alla stessa pagina. ID minuscolo: non valido, nessuna chiamata. MC-SAW-99: macchina inesistente e lettura fermata |
| 3. Fermo | Su MC-SAW-01 provare testo vuoto, solo spazi e più di 500 caratteri. Compilare il fermo 1, aprire la conferma, usare Annulla, riaprirla, premere Esc. Poi confermare con un doppio clic | Errori sul campo, nessun invio. La conferma mostra macchina, numero, motivo e testo; focus su Annulla. Una sola PUT, 201, «registrato» con il ritardo spiegato. In Produzione la macchina compare da sola, con CUT di A «da ripianificare», alternative MC-SAW-02 e MC-CNC-01, senza descrizione |
| 4. Ripianificazione | Nel piano di A provare a completare CUT. Da Macchine ferme scegliere MC-SAW-02, controllare Network, poi riassegnare | CUT «da ripianificare». Completamento rifiutato: riassegnare o attendere. Piano con MC-SAW-02 e OP-02 selezionati e nessuna PUT; dopo l'invio versione 2, con `If-Match: "1"`. In Macchine ferme «nessuna lavorazione coinvolta» |
| 5. Ripristino | Ripristinare MC-SAW-01, tenendo aperta Macchine ferme. Completare CUT | «Tornata in servizio», senza lavorazione. CUT resta su MC-SAW-02 alla versione 2; poi completata, versione 3 |
| 6. Nessuna alternativa | Assegnare MILL di B a MC-CNC-01 e OP-04. Fermare MC-CNC-02, poi MC-CNC-01. Dopo aver letto la pagina ripristinare MC-CNC-02 e scegliere l'alternativa comparsa | MC-CNC-02 prima, «nessuna lavorazione coinvolta»; MC-CNC-01 «in attesa», con macchina, operatore e riserva impegnati. Dopo il ripristino MC-CNC-02 diventa un'alternativa da sola. MILL su MC-CNC-02 e OP-04, versione 2 |
| 7. Senza ripianificare | Fermare di nuovo MC-CNC-02, con MC-CNC-01 ancora ferma. Ripristinarla senza toccare il piano. Completare MILL di B, poi ripristinare MC-CNC-01 | B «in attesa». Al ripristino «tornata in servizio» nomina MILL di B: nulla riparte da solo. Versione ancora 2; completamento accettato, versione 3 |
| 8. Due schede, 412 | Nella finestra normale aprire il piano di A in due schede. Scheda 2: DRILL a MC-DRL-01 e OP-01. Scheda 1, senza Aggiorna: DRILL a MC-CNC-02 e OP-03. Riprovare dopo aver letto. Poi, dalla scheda 2 non aggiornata, completare DRILL; rileggere e completare | Prima PUT della scheda 1 con `"0"`: 412, nulla registrato, piano riletto, MC-DRL-01 e OP-01 nominati, nessun altro invio. La seconda riesce, versione 2. Il completamento della scheda 2 con `"1"`, la cui conferma mostra ancora MC-DRL-01 e OP-01: 412, nulla registrato. L'ultimo riesce, versione 3, con MC-CNC-02 e OP-03 |
| 9. Broker fermo | Assegnare MILL di C a MC-CNC-01 e OP-05. Fermare RabbitMQ, registrare il fermo 2 di MC-CNC-01, attendere; riavviare RabbitMQ. Infine ripristinare | «Registrato» anche a broker fermo, senza dire che Produzione l'ha ricevuto. Macchine ferme non cambia. Dopo il riavvio, di norma entro un minuto, compare C con alternativa MC-CNC-02, senza ricaricare. Al ripristino C torna valida |
| 10. Esito incerto | Compilare il fermo 1 di MC-DRL-01, spegnere Manutenzione e inviare; riavviarla, attendere e usare Ripeti. Poi, con Produzione spenta, riassegnare C a MC-CNC-02 e OP-03; riavviarla, Aggiorna e Ripeti. Ripristinare MC-DRL-01 | «Esito incerto» e servizio giusto nominato. Ripeti compare dopo una lettura riuscita; stesso numero e testo, 201, un solo fermo nello storico. Per C le due PUT hanno gli stessi dati e la stessa `If-Match: "1"`; versione 2, una sola nuova voce |
| 11. Bozza superata | Finestra privata, due schede su MC-SAW-02. Scheda 1: compilare il fermo 1 senza inviare. Scheda 2: registrare il fermo 1. Tornare alla 1. Ripristinare dalla 2 e tornare alla 1 | Il testo resta visibile e l'invio è bloccato; non finisce nel ripristino. Dopo il ripristino si può usare per il fermo 2 o scartare: scartarlo |
| 12. Database e lettura | Aprire Macchine ferme nella finestra di Produzione e una pagina di Manutenzione nell'altra; attendere una lettura riuscita in entrambe e controllare che i token siano validi. Solo allora fermare PostgreSQL e guardare le due finestre; riavviarlo. In Network osservare intervallo, scheda nascosta e ritorno su ciascuna pagina nuova. A parte, aprire il piano di C e controllare che non si rilegga da solo | «Il database di Produzione» e «di Manutenzione non è disponibile»; le pagine riprendono da sole. Cinque secondi dalla fine della lettura, pausa e lettura immediata al ritorno. Il piano non si rilegge |
| 13. Sessione | Compilare un modulo di fermo su MC-SAW-01 e lasciare scadere il token senza inviare. Rientrare | Lettura ferma e avviso prima del 401; dati e testo visibili. Dopo l'accesso stessa pagina, modulo vuoto |
| 14. Quattro utenti | `production-demo` su `/manutenzione`; `maintenance-demo` su `/macchine-ferme`; `quality-demo` e `viewer-demo` su entrambe, in una nuova finestra privata per ciascuno | Accesso negato e sessione conservata nei sei casi. `viewer-demo` vede tutte le voci del menu |
| 15. Accessibilità | Sola tastiera sul modulo di fermo fino alla conferma, poi Esc; 320 px sulle tre pagine nuove e sul piano; console, localStorage, sessionStorage e indirizzi | Focus sempre visibile e nel punto giusto; nessuno scorrimento orizzontale; nessun token e nessun testo di fermo |

L'ordine del passo 12 segue il [rilievo 2 della revisione](https://github.com/Frero0/ProtoForge/pull/44#issuecomment-8089592817) della preparazione: il piano non si rilegge da solo, quindi non mostrerebbe l'errore del database.

Alla fine fermare i servizi con Ctrl+C e lo stack con `stop`, conservando i volumi. I completamenti restano in attesa nella coda di Qualità, che è spenta: è previsto.

### Azioni definitive

Valori da confrontare con la conferma a schermo. Il numero è quello proposto dalla pagina: se è diverso ci si ferma.

| Passo | Azione | Valori |
| --- | --- | --- |
| 3 | Fermo 1 di MC-SAW-01 | Guasto, «Lama rotta durante il taglio» |
| 5 | Ripristino 1 di MC-SAW-01 | «Lama sostituita e prova di taglio eseguita» |
| 5 | Completamento di CUT, A | MC-SAW-02 e OP-02 |
| 6 | Fermo 1 di MC-CNC-02 | Manutenzione programmata, «Sostituzione programmata dei filtri» |
| 6 | Fermo 1 di MC-CNC-01 | Guasto, «Mandrino bloccato» |
| 6 | Ripristino 1 di MC-CNC-02 | «Filtri sostituiti» |
| 7 | Fermo 2 di MC-CNC-02 | Guasto, «Perdita di refrigerante» |
| 7 | Ripristino 2 di MC-CNC-02 | «Tubo sostituito» |
| 7 | Completamento di MILL, B | MC-CNC-02 e OP-04 |
| 7 | Ripristino 1 di MC-CNC-01 | «Mandrino sbloccato e provato» |
| 8 | Completamento di DRILL, A | MC-CNC-02 e OP-03: è l'unico da registrare |
| 9 | Fermo 2 di MC-CNC-01 | Altro, «Prova con il broker fermo» |
| 9 | Ripristino 2 di MC-CNC-01 | «Prova conclusa» |
| 10 | Fermo 1 di MC-DRL-01 | Guasto, «Prova di esito incerto» |
| 10 | Ripristino 1 di MC-DRL-01 | «Prova conclusa» |
| 11 | Fermo 1 di MC-SAW-02, dalla scheda 2 | Altro, «Prova con due schede» |
| 11 | Ripristino 1 di MC-SAW-02, dalla scheda 2 | «Prova conclusa» |

**Chiarimento successivo alla revisione, passo 8** ([rilievo 2](https://github.com/Frero0/ProtoForge/pull/45#issuecomment-8091939373)). La coppia obsoleta MC-DRL-01 e OP-01 compare solo nella conferma del tentativo dalla scheda 2 non aggiornata: si invia per vederlo rifiutare con 412 e non registra nulla. L'unico completamento di DRILL da registrare è quello su MC-CNC-02 e OP-03, dopo la rilettura.

Sono sette fermi, sette ripristini e tre completamenti. MILL di C resta assegnata a MC-CNC-02 e OP-03 e nessuna macchina resta ferma.

### Casi provati solo nei test isolati

- **Risposta persa dopo la registrazione,** per tutti i comandi: fermare un servizio prima dell'invio non la dimostra.
- **Comando in ritardo** che arriva fra la rilettura e Ripeti.
- **Conflitti di contenuto e ripetizioni identiche fra due persone** in Manutenzione: la lettura periodica aggiorna l'altra pagina in pochi secondi, quindi a mano il caso è difficile da ottenere.
- **MACHINE_ALREADY_STOPPED, MACHINE_NOT_STOPPED e STOPPAGE_NUMBER_UNEXPECTED,** non raggiungibili dal modulo nell'uso normale.
- **Fermo e ripristino fra due sole letture** e altri ordini di arrivo degli eventi.
- **Timeout, risposte non valide, codici sconosciuti,** NUL e surrogati isolati.
- **Storico lungo** e quantità di dati superiori a quelle della prova.

Altri limiti noti della prova:

- il token dura 5 minuti e non si rinnova: l'avviso di scadenza comparirà più volte durante i passi;
- i servizi accettano un token per altri 60 secondi dopo la scadenza, quindi un 401 reale non arriva subito.

### Revisione e Windows

Secondo la [precisazione della decisione 8](#8-prove-nel-browser), la revisione svolge con un browser guidato in modo automatico i passi non coperti dalla prova manuale: dal resto del passo 3 al passo 15. Lavora sul PC Linux e prosegue sullo [stack `protoforge-tsk13` conservato](#prova-grafica-linux-parziale--26-dicembre-2026), dove la prova manuale non ha eseguito azioni definitive, con le stesse regole su memoria e servizi accesi. Raccoglie le immagini su cui Federico giudica la chiarezza delle schermate; il giudizio si registra a parte. Riporta head, sistema, browser, passi eseguiti e non eseguiti in una tabella separata, «prove automatizzate della revisione». Gli esiti sono nella [chiusura](#chiusura-documentale--26-dicembre-2026).

Su Windows, se Davide è disponibile, i quattro comandi del frontend e la prova nel browser su uno stack proprio; esiti nella PR, registrati qui dall'autore. Altrimenti la prova si dichiara non eseguita.

## Evidenze e passaggio di consegne

### Chiusura documentale — 26 dicembre 2026

Responsabile e autore di TSK-13 **Federico**. Il branch `docs/tsk-13-chiusura` parte da origin/main `5ffebbfe6c11efdf38c2a2f5268b665d1d8c56d2`, verificato con fetch, in un worktree separato dal clone principale. La chiusura modifica solo documenti. Gli esiti provengono dalle sezioni seguenti, dalle PR e dai loro commenti: nessuna prova è stata ripetuta per questa registrazione.

| Integrazione verificata | Valore |
| --- | --- |
| Preparazione | [PR #44](https://github.com/Frero0/ProtoForge/pull/44), squash `88e5796a08b16a261db34f8be052cbedf99d2107`; genitore unico `96ef9d49810d1317d73dded6d1e35f4dcbe650a8`; albero `9e6c48a90a096734d50f713a813cccbff24bf820`, identico a quello dell'head verificato `5abfe8c396312ff15db24780c3891b623042d1ad` |
| Applicativo (squash) su main | [PR #45](https://github.com/Frero0/ProtoForge/pull/45), `5ffebbfe6c11efdf38c2a2f5268b665d1d8c56d2` |
| Genitore unico | `88e5796a08b16a261db34f8be052cbedf99d2107` |
| Albero | `dc87930a079d07caf2a75ed84ee922ca9e2274b4`, identico a quello dell'head verificato `81c5317a11a11d69e6b337eeb844ea5e2b8b9f47` |
| CI su main | [run 51942280885](https://github.com/Frero0/ProtoForge/actions/runs/51942280885) da push, verde al primo tentativo: frontend, inventory, maintenance, production, quality e ci |

Il contenuto integrato coincide con quello verificato. TSK-13 è **Conclusa nella presente registrazione**; prima dell'integrazione di questa PR documentale la registrazione è proposta; con l'integrazione diventa corrente, senza PR di stato successive.

#### Prove e loro attribuzione

Tre evidenze restano distinte: la prova manuale di Federico, le prove automatizzate della revisione e il giudizio di Federico sulle immagini. Nessuna sostituisce le altre.

| Prova | Persona, sistema e browser | Head | Esito |
| --- | --- | --- | --- |
| Revisione della preparazione | Federico, in una sessione separata; Ubuntu 26.04.1 LTS | `5abfe8c` | [APPROVATA](https://github.com/Frero0/ProtoForge/pull/44#issuecomment-8089592817), con due rilievi non bloccanti recepiti alla [presa in carico](#piano-dellincaricato) |
| Implementazione e [test isolati](#esecuzione-parti-isolate--26-dicembre-2026) | Federico; Linux, Node 26.15.0, npm 12.2.3 | `113a3d8` | 1045 prove in 34 file, `lint`, `typecheck` e `build` riusciti |
| [Prova manuale](#prova-grafica-linux-parziale--26-dicembre-2026) | Federico; Ubuntu 26.04.1 LTS, Firefox 161.0 | `113a3d8` | Passi 1 e 2 riusciti; passo 3 solo in parte |
| CI della PR | GitHub Actions, Ubuntu | `81c5317` | [Run 51937706130](https://github.com/Frero0/ProtoForge/actions/runs/51937706130) verde |
| Revisione indipendente, codice e test isolati | Federico, in una sessione separata; Ubuntu 26.04.1 LTS, Node 26.15.0, npm 12.2.3 | `81c5317` | [APPROVATA](https://github.com/Frero0/ProtoForge/pull/45#issuecomment-8091939373), con due rilievi non bloccanti |
| Prove automatizzate della revisione nel browser | La stessa sessione; Chromium 151.0.7922.34 | `81c5317` | Resto del passo 3 e passi 4–15 riusciti |
| Giudizio sulle immagini della revisione | Federico | `81c5317` | [Schermate chiare](https://github.com/Frero0/ProtoForge/pull/45#issuecomment-8092028021), su otto immagini, con due osservazioni non bloccanti. Non è una prova manuale |
| Windows | — | — | **Non eseguito** |

Fra `113a3d8` e `81c5317` cambiano solo documenti.

**Davide non ha verificato nulla di TSK-13.** Preparazione e applicativo sono stati verificati in sessioni avviate dall'autore, come consente la [regola del 22 dicembre](README.md#revisione-indipendente).

La revisione ha ripetuto i quattro comandi del frontend. Ha tolto quattro protezioni una alla volta, tutte rilevate dai test, poi le ha ripristinate. Ha aggiunto quattro casi temporanei: tre riusciti, il quarto riproduce il rilievo 1.

#### Esito dei criteri

«—» indica che quella prova non copre il criterio.

| Criterio | Test isolati | Prova manuale di Federico | Prove automatizzate della revisione | Esito |
| --- | --- | --- | --- | --- |
| AC13-01 | — | — | Passi 3–5: percorso US03 completo con due contesti separati | Riuscito |
| AC13-02 | Ruoli, percorsi, ID malformati, 403 | Passi 1 e 2: menu e ruolo di due utenti, collegamento diretto, F5, ID minuscolo | Passo 14: sei risposte 403 con sessione conservata | Riuscito |
| AC13-03 | Client, proxy e messaggi | — | Passi 10 e 12: servizi e database spenti, nome giusto nel messaggio | Riuscito |
| AC13-04 | Elenco, moduli, storico, macchina sconosciuta | Passo 2: cinque macchine disponibili, macchina sconosciuta | Passi 3 e 5: fermo aperto e ripristino; passo 10: un solo fermo registrato | Riuscito |
| AC13-05 | Conferma, 201 e 200, limiti dei testi, nessuna rifilatura | Passo 3, in parte: errori sul campo, nessuna PUT | Passo 3: contenuto della conferma, focus, Annulla, Esc, doppio clic con una sola PUT 201 | Riuscito; il 200 «già registrato» solo nei test isolati |
| AC13-06 | I tre stati, descrizione mai mostrata | Passo 1: elenco vuoto | Passi 3, 6 e 9 | Riuscito |
| AC13-07 | Preselezione, versione cambiata, stato malformato | — | Passi 4 e 6: scelta senza PUT | Riuscito; la versione cambiata solo nei test isolati |
| AC13-08 | Avviso di rientro e suoi limiti | — | Passi 5 e 7 | Riuscito |
| AC13-09 | `If-Match` e 412, anche con rilettura fallita | Passo 1: `If-Match: "0"` alla prima assegnazione | Passo 8: due 412 senza effetti e senza reinvio; `If-Match` in ogni assegnazione e completamento e in nessun'altra richiesta | Riuscito |
| AC13-10 | Quattro comandi per quattro situazioni | — | Passo 10: comando mai arrivato, per un fermo e un'assegnazione | Riuscito; le altre situazioni solo nei test isolati |
| AC13-11 | Tutte le sequenze | — | Passi 8 e 11: 412 e bozza superata | Riuscito |
| AC13-12 | Regole di lettura con tempi simulati | Passo 2: lettura fermata su macchina inesistente | Passo 12: intervalli di 5001–5003 ms, nessuna lettura a scheda nascosta, piano mai riletto da solo | Riuscito |
| AC13-13 | Scadenza, rientro, preselezione persa | — | Passo 13: avviso prima del 401, stessa pagina, modulo vuoto | Riuscito |
| AC13-14 | Messaggi, codici, esempi e controesempi | — | — | Riuscito, con il limite del rilievo 1 sul trasporto simulato |
| AC13-15 | Focus e testi assenti dalla memoria | — | Passo 15: tastiera, quattro pagine a 320 px, memoria, console e indirizzi | Riuscito |
| AC13-16 | Quattro comandi, perimetro e lockfile, ripetuti dalla revisione; `ci` verde | — | — | Riuscito |
| AC13-17 | — | Registrata per i passi 1, 2 e parte del 3 | Registrate a parte, con esito sull'head esatto; giudizio sulle immagini separato | Riuscito; Windows dichiarato non eseguito |

#### Deviazioni dal piano

- **Prova manuale parziale.** Federico ha svolto i passi 1 e 2 e l'inizio del 3; il resto è passato alla revisione, con la [precisazione della decisione 8](#8-prove-nel-browser).
- **Stesso stack.** La revisione ha proseguito su `protoforge-tsk13` invece di ripetere i passi su uno stack proprio.
- **Correzione prima della prova.** Un testo modificato dopo un esito incerto veniva scartato: [corretto](#correzione-prima-della-prova-grafica--26-dicembre-2026) in `113a3d8`.
- **Passo 8.** La revisione si è fermata prima del completamento dalla scheda obsoleta, perché la conferma non coincideva con la tabella. Federico ha autorizzato quel solo tentativo, rifiutato con 412 senza effetti. Il testo è ora [chiarito](#azioni-definitive).
- **Scheda nascosta.** Le prime misure usavano un focus emulato: sono state scartate e ripetute con visibilità reale.
- **CI.** Su `85c246c` il primo tentativo è fallito per il solo test instabile di TSK-10; il secondo, sullo stesso commit, è riuscito.

#### Limiti

- **Uso diretto.** Dal resto del passo 3 in poi nessuna persona ha usato le schermate: ci sono prove automatizzate e un giudizio su immagini.
- **Windows:** non provato.
- **Solo nei test isolati:** risposta persa dopo la registrazione, comando in ritardo, conflitti di contenuto e gli altri [casi elencati](#casi-provati-solo-nei-test-isolati). I servizi spenti prima dell'invio non li dimostrano.
- **Trasporto simulato.** Non riproduce il massimo int64 di `If-Match`: con `"9223372036854775808"` risponde 412 invece di 400. Gli invii dell'interfaccia non ne sono toccati, perché il client accetta solo interi JavaScript sicuri.
- **Orari.** Quelli dei fatti sono in UTC, accanto a «Ultima lettura» in ora locale.
- **Esito incerto.** Dopo una rilettura riuscita il testo dice ancora che il servizio non è raggiungibile.
- **Avviso «tornata in servizio».** Vive solo nella pagina aperta, come [deciso](#4-stati).
- **Ricezione in Produzione.** Nessuna API la conferma: Manutenzione dice solo che Produzione riceve con un breve ritardo.

Restano i limiti del servizio elencati nella [chiusura di TSK-12](TSK-12-manutenzione-fermi.md#limiti).

#### Seguiti

Per **TSK-14**, non ancora preparato né assegnato a una persona: margine alla scadenza del token con due letture in sequenza.

**Senza un task assegnato**, nati o confermati qui:

- massimo int64 di `If-Match` nel trasporto simulato, rilievo 1 della revisione: da riprendere al prossimo lavoro sul frontend, con prove sul massimo ammesso e sul valore successivo per assegnazione e completamento;
- orari in UTC accanto a orari locali;
- testo dell'esito incerto dopo una rilettura riuscita;
- `ReworkTests.decisionAndCompletionRacesHaveOneEffect`, di TSK-10, che può fallire su un runner lento;
- prova su Windows.

**Senza un task assegnato**, ereditati da [TSK-12](TSK-12-manutenzione-fermi.md#seguiti) e non risolti da TSK-13:

- annullamento di un'assegnazione;
- correzione di una scheda di fermo registrata;
- recupero dei messaggi in DLQ diverso dalla ripubblicazione a mano;
- identità di chi registra fermi e ripristini;
- pulizia di storico, outbox e inbox;
- calendari, fermi futuri, ricambi e costi degli interventi;
- prova di carico;
- chiusura della commessa e consumo dei materiali, già aperti con TSK-10.

TSK-13 ha risolto i quattro seguiti che TSK-12 gli affidava: schermate di fermo e ripristino, lavorazioni coinvolte con alternative e riassegnazione, uso di `If-Match`, inoltro di `/api/maintenance`.

#### Stack protoforge-tsk13

Sul PC Linux di Federico è fermo, con container e volumi conservati. Stato finale letto dalla revisione:

| Dato | Stato alla fine delle prove |
| --- | --- |
| `PF-T13-A` | CUT completata su MC-SAW-02 e OP-02, DRILL su MC-CNC-02 e OP-03, entrambe alla versione 3 |
| `PF-T13-B` | MILL completata su MC-CNC-02 e OP-04, versione 3 |
| `PF-T13-C` | MILL ancora assegnata a MC-CNC-02 e OP-03, versione 2 |
| Macchine | Nessuna ferma: 7 fermi e 7 ripristini |
| Riserve e scorte | Tre RESERVED; impegnati 20 AL su 30, 10 ST su 10 e 5 kg AUX su 10 |
| Code | 3 completamenti in `quality.production-events`, che Qualità leggerà al primo avvio; outbox da pubblicare e DLQ vuote |

**Per riaprirlo**, con le porte libere:

1. Dalla radice del clone in cui è stato creato: `docker compose -p protoforge-tsk13 -f infra/compose.yaml up -d --wait --wait-timeout 180`. I container ne montano i file. Provisioning e `--seed` non si ripetono finché i container restano gli stessi.
2. Costruire i JAR di Produzione e Manutenzione e avviare i servizi come nella [guida](../development.md#stack-protoforge-tsk13-e-avvio-scaglionato), **senza** `--seed`. Magazzino non serve per leggere piani e fermi.

La revisione ha riaperto lo stack dal clone originale. Da un'altra cartella, o dopo una modifica di `infra/`, non è stato provato: Compose può ricreare i container e, poiché Keycloak non ha un volume, il provisioning va ripetuto. Non usare `down`, che rimuove i container, né `down -v`, che cancella anche i volumi. Le scorte non bastano per ripetere i passi: serve un progetto Compose nuovo.

Questa chiusura completa la fase 7. Non prepara né assegna TSK-14.

### Prova grafica Linux, parziale — 26 dicembre 2026

**La prova manuale non è completa.** Federico ha svolto i passi 1 e 2 e l'inizio del 3, poi ha deciso di affidare il resto alle prove automatizzate della revisione ([precisazione](#8-prove-nel-browser)). Nessun fermo, ripristino o completamento è stato registrato. Nessun difetto trovato nella parte provata.

- **Head provato:** `113a3d80c7165c963595d95658d99ca7de880b0f`, `ci` verde. I commit successivi cambiano solo documenti.
- **Sistema e browser:** Ubuntu 26.04.1 LTS; Firefox 161.0, versione dichiarata dal browser in uso. Due finestre, normale con `production-demo` e privata con `maintenance-demo`.
- **Stack:** progetto Compose nuovo `protoforge-tsk13`, tre JAR costruiti dal branch senza rieseguire i test, Node 26.15.0 e npm 12.2.3. Provisioning e seed eseguiti una volta. Mai più di due servizi Java accesi; Qualità spenta.

La prima colonna riporta solo ciò che Federico ha visto e confermato, la seconda ciò che è stato letto da terminale. «Con immagine» indica una schermata acquisita; il resto è confermato a parole.

| Passo | Visto da Federico | Controlli da terminale |
| --- | --- | --- |
| 1. Commesse | Riuscito. A parole: A, B e C create, tre riserve confermate. Con immagine: menu con Commesse e Macchine ferme e senza Manutenzione, ruolo `production`; CUT assegnata a MC-SAW-01 e OP-02 con una PUT 200 e `If-Match: "0"`; «Nessuna macchina ferma, per quanto Produzione ha ricevuto finora» | Tre commesse con i dati del piano; 20 AL, 10 ST e 5 kg AUX impegnati; CUT alla versione 1, che nel browser non è stata letta |
| 2. Manutenzione | Riuscito. Con immagine: menu con Inizio e Manutenzione, ruolo `maintenance`; ID minuscolo non valido, senza accesso; MC-SAW-99 inesistente, HTTP 404, una sola lettura oltre a quella annullata all'apertura. A parole: cinque macchine disponibili, F5 su MC-SAW-01 | Nessun fermo |
| 3. Fermo | **Parziale.** A parole: errori sul campo con testo vuoto, soli spazi e 501 caratteri; nessuna PUT. **Non eseguiti:** contenuto della conferma, focus, Annulla, Esc, doppio clic, registrazione, comparsa in Produzione | Nessun fermo |
| 4–15 | **Non eseguiti** | — |

**Osservazione in più.** Con immagine: `production-demo` sulla pagina di una macchina riceve «Accesso negato», HTTP 403, e la sessione resta. Non sostituisce il passo 14, che riguarda altri percorsi e utenti.

**Differenza dal piano.** MC-SAW-99 è stata aperta prima con `production-demo`, per errore di finestra, e poi con `maintenance-demo`.

**Stato dei dati alla fine della prova manuale**, letto da terminale. La revisione è ripartita da qui; lo stato finale è nella [chiusura](#stack-protoforge-tsk13).

| Dato | Valore |
| --- | --- |
| `PF-T13-A` | `3a80ad8c-125e-4b65-a080-1e481200f551`; CUT ASSIGNED a MC-SAW-01 e OP-02, versione 1; DRILL mai assegnata |
| `PF-T13-B` | `680159fe-e644-431a-947f-303c6dcb2bff`; nessuna assegnazione |
| `PF-T13-C` | `5099893e-443b-49f4-9be2-68136912a153`; nessuna assegnazione |
| Riserve | Tre RESERVED: 20 AL su 30, 10 ST su 10, 5 kg AUX su 10 |
| Fermi, ripristini, completamenti | Nessuno |
| Outbox, code e DLQ | Vuote |

### Esecuzione, parti isolate — 26 dicembre 2026

Linux, Node 26.15.0 e npm 12.2.3. Le tappe 1–4 e la parte senza browser della tappa 5 sono realizzate nella [PR #45](https://github.com/Frero0/ProtoForge/pull/45). Questi controlli non hanno avviato lo stack né usato il browser. L'ultima colonna dei criteri descrive la situazione alla consegna alla revisione, dopo la [prova parziale](#prova-grafica-linux-parziale--26-dicembre-2026); gli esiti finali sono nella [chiusura](#esito-dei-criteri).

| Controllo | Partenza | Ora |
| --- | --- | --- |
| `lint` | Un avviso noto in `RequireSession.tsx` | Lo stesso avviso, nessuno nuovo |
| `typecheck` e `build` | Riusciti | Riusciti |
| `test` | 752 prove in 29 file | 1039 prove in 34 file, riuscite in tre esecuzioni complete su tre; 1045 dopo la [correzione](#correzione-prima-della-prova-grafica--26-dicembre-2026) |
| SHA-256 di `package-lock.json` | `0711c8dc…2401c3` | Identico |
| Perimetro | — | Solo `frontend/`, guida di sviluppo e documenti di stato; `package.json` e configurazione ESLint identici alla base |

| Criterio | Verificato dai test isolati | Browser alla consegna: svolto da Federico e affidato alla revisione |
| --- | --- | --- |
| AC13-01 | — | Da svolgere: percorso US03 completo, passi 3–5 |
| AC13-02 | Menu, pagina iniziale e intestazione per ruolo, anche più ruoli o nessuno; rientro, ID malformati senza login né chiamate, 403 con sessione conservata sulle tre pagine | Svolto, passi 1 e 2: menu e ruolo di `production-demo` e `maintenance-demo`, F5, collegamento diretto, ID minuscolo. Da svolgere: passo 14 |
| AC13-03 | Ogni client rifiuta i percorsi degli altri due prima dell'invio; tre regole del proxy; messaggi che nominano il servizio giusto | Svolto: i prefissi di Produzione e Manutenzione raggiungono i servizi reali. Da svolgere: servizi e database spenti, passi 10 e 12 |
| AC13-04 | Cinque macchine, stato e fermo aperto; modulo giusto; storico; macchina sconosciuta con lettura fermata | Svolto, passo 2: cinque macchine disponibili, modulo di fermo, macchina sconosciuta. Da svolgere: fermo aperto, modulo di ripristino e storico, passi 3 e 5 |
| AC13-05 | Contenuto della conferma, focus su Annulla, Annulla ed Esc senza invii, un solo invio al doppio clic, 201 e 200, limiti dei testi, nessuna rifilatura | Svolto, parte del passo 3: errori sul campo e nessuna PUT. Da svolgere: conferma, Annulla, Esc, doppio clic e registrazione |
| AC13-06 | I tre stati, elenco vuoto, descrizione mai mostrata, nessun testo che affermi la ricezione | Svolto, passo 1: elenco vuoto. Da svolgere: passi 3, 6 e 9 |
| AC13-07 | Preselezione senza invii, versione cambiata, lavorazione completata, stato di navigazione malformato, una volta sola; «da ripianificare» solo dove serve | Da svolgere: passi 4 e 6 |
| AC13-08 | Avviso con e senza lavorazione; mai alla prima lettura, dopo un errore o con il solo `stoppedAt` diverso; versione invariata e nessun comando | Da svolgere: passi 5 e 7 |
| AC13-09 | `If-Match` in ogni assegnazione e completamento e in nessun'altra richiesta; 412 con cambiamenti elencati, anche dopo una rilettura fallita o con il token scaduto | Svolto, passo 1: `If-Match: "0"` alla prima assegnazione. Da svolgere: passo 8, con Network |
| AC13-10 | Sette comandi per quattro situazioni, più 5xx, proxy, timeout e risposta non valida; i due invii sono identici | Da svolgere: passo 10, comando mai arrivato |
| AC13-11 | A1–A3, C1, C2, S3, F1–F3, R1, R2 e B1; A1, C1, F1 e R1 nei due momenti | Da svolgere: passi 8 e 11 |
| AC13-12 | Intervallo, attese crescenti, scheda nascosta, 401, 403 e macchina inesistente; una lettura ciascuna; il piano non si rilegge da solo | Svolto, passo 2: lettura fermata su macchina inesistente. Da svolgere: passo 12, con Network |
| AC13-13 | Lettura sospesa prima della scadenza, testo visibile, rientro nella stessa pagina, preselezione persa senza errori | Da svolgere: passo 13 |
| AC13-14 | Ogni riga della tabella; 32 codici distinti confrontati con gli OpenAPI; esempi e controesempi letti da `contracts/`. Eccezioni: `incompatible-alternative` e `name-differs` | Non previsto |
| AC13-15 | Focus di conferme, errori ed esiti; testi assenti da console, memoria del browser e indirizzi | Da svolgere: passo 15 |
| AC13-16 | Perimetro, manifest, lockfile, avvisi ESLint e quattro comandi su Linux; l'esito di `ci` è sulla PR | Non previsto |
| AC13-17 | — | Svolto: prova manuale dei passi 1, 2 e parte del 3. Da svolgere: prove automatizzate, giudizio di Federico sulle immagini, revisione indipendente, Windows se disponibile |

**Prove delle protezioni.** Tolta una protezione alla volta e rieseguite le prove, almeno un test è fallito in tutti i 28 casi; poi il codice è stato ripristinato. Una protezione non faceva fallire nulla, la preselezione su una lavorazione completata con la stessa versione: è stata aggiunta la prova.

| Gruppo | Protezioni tolte |
| --- | --- |
| Controllo di versione | Versione nei comandi, intestazione nel client, stessa versione con Ripeti, nessun reinvio dopo 412, cambiamenti mostrati, testo di MACHINE_STOPPED al completamento |
| Fermo e ripristino | Bozza legata al numero e al tipo, fermo già ripristinato riconosciuto, ripristino riconosciuto con un fermo successivo, conferma di entrambi e del solo ripristino, conferma superata dalla situazione, blocco dopo un conflitto, doppio clic |
| Testi | Soli spazi, assente oppure con `trim()`; testo rifilato; caratteri Unicode; NUL e surrogati isolati |
| Macchine ferme e piano | Rientro solo fra letture riuscite, rientro con `stoppedAt` cambiato, preselezione con versione diversa, su lavorazione completata, per la sola lavorazione scelta e una volta sola |
| Accesso e lettura | Client limitato al proprio servizio, stop su MACHINE_NOT_FOUND |

**Test preesistenti modificati.** Sono quelli della [tabella](#test-esistenti-che-cambiano), per i motivi indicati lì; S3, S4 e le attese sull'esito incerto di TSK-11 non cambiano. In più `test/app.tsx`, che non contiene prove, accetta uno stato di navigazione iniziale e lo rende osservabile.

**Scelte dove la scheda non dava indicazioni.**

- **Motivo sconosciuto in Macchine ferme.** Il contratto ammette motivi nuovi: quelli noti hanno l'etichetta italiana, gli altri si mostrano con il codice.
- **Bozza superata.** Resta al posto del modulo della situazione attuale, con il motivo. Per registrare quello attuale si scarta il testo.
- **Conferma aperta.** Sparisce se cambia il testo o la situazione, e non ricompare da sola.
- **Conflitto di contenuto.** Quel numero resta bloccato anche se la rilettura non riesce.
- **Scelta usata una volta.** Dopo la prima lettura del piano la scelta fatta in Macchine ferme si toglie dalla cronologia: F5 e Indietro non la ripropongono.
- **Risorse sconosciute nella scelta.** Se macchina, operatore o lavorazione non esistono nel piano, la scelta si ignora come uno stato malformato.
- **Avviso di rientro chiuso.** Il focus passa al titolo della pagina.

**Limiti.**

- Il trasporto simulato è confrontato con i dataset ma non prova i servizi reali.
- Le regole che richiedono l'anagrafica non si controllano: oltre alle due eccezioni di Macchine ferme, nome e ordine delle macchine in Manutenzione.
- `ReworkTests.decisionAndCompletionRacesHaveOneEffect`, di TSK-10, può fallire su un runner lento perché attende al massimo 900 ms la sovrapposizione di due transazioni. È successo al primo tentativo di CI su `85c246c`; il secondo, sullo stesso commit, è riuscito. Il backend è fuori perimetro: seguito senza un task assegnato.
- Alla consegna erano provati nel browser solo i passi 1 e 2 e parte del 3; il resto è nelle prove automatizzate della [revisione](#prove-e-loro-attribuzione).

### Correzione prima della prova grafica — 26 dicembre 2026

**Difetto.** Dopo un esito incerto la persona poteva modificare il testo del fermo o del ripristino. Se poi una lettura mostrava registrato il primo invio, la pagina scartava anche il testo modificato, contro la [decisione 6](#6-fermo-e-ripristino-sono-definitivi).

**Correzione.** La bozza si scarta solo se coincide con ciò che è stato inviato: tipo, numero, motivo e testo. Altrimenti resta come bozza superata, bloccata, e la persona la può scartare. Vale anche per un testo modificato mentre l'invio è in corso.

**Verifica.** Sei prove nuove in `pages/Maintenance.test.tsx`, per fermo e ripristino, con testo modificato e non modificato. Tolto il confronto, almeno una fallisce; poi il codice è stato ripristinato. `lint` senza avvisi nuovi, `typecheck`, `build` e 1045 prove in 34 file riusciti.

### Preparazione documentale — 26 dicembre 2026

Solo documenti, dal branch e dalla base indicati [sopra](#branch). Decisioni accettate da Federico; a Davide non viene attribuito alcun accordo, prova o verifica. Nessuna schermata esiste ancora e nessun passo della prova grafica è stato percorso. Verifiche documentali e loro limiti sono nella PR.

**Prossimo punto alla consegna della preparazione:** dopo l'integrazione, presa in carico su `feat/tsk-13-schermate` e tappa 1.
