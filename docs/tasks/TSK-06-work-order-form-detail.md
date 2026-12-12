---
stato_documento: in-corso
aggiornato: 2026-12-12
---
# TSK-06 — Modulo e dettaglio della commessa nel browser

## Risultato e riferimenti

Nella fase 5 «Interfaccia e CI» della [sequenza](../project-sequence.md#5--interfaccia-e-ci), questa attività porta nel browser la creazione e la lettura della commessa già disponibili in Produzione. La persona compila un modulo, riceve conferma soltanto dopo il salvataggio e consulta il dettaglio della commessa creata o cercata per ID. L’ID è l’identificativo UUID restituito dal servizio: permette di riaprire lo stesso dettaglio da un collegamento diretto, anche dopo un riavvio di Produzione.

Riferimenti: [US02](../requirements/US02.md), [roadmap](../roadmap.md), [TSK-03](TSK-03-first-persistent-work-order.md), [contratto](../../contracts/production/README.md), [OpenAPI](../../contracts/production/work-orders-v1.openapi.json) e [dataset](../../contracts/production/work-orders-demo-data.json); base applicativa e chiusura di [TSK-05](TSK-05-react-base-local-login.md#chiusura-documentale--10-dicembre-2026), [ADR-0006 Accettata](../adr/0006-base-frontend-proposta.md). Il contratto ammette soltanto POST di creazione e GET per ID: nessuna nuova API è necessaria.

Responsabile **Davide**, revisore **Federico**; assegnazione e stato autorevoli nel [registro](BOARD.md). La registrazione **Pronta decorre dal merge di questa preparazione**, dopo la review di Federico; prima dell’integrazione è proposta. Con il merge diventa corrente senza successive PR di stato. Preparazione, presa in carico applicativa, verifica dei criteri, review e integrazione applicativa sono passaggi distinti. Questa preparazione non avvia lo sviluppo né dichiara superato un criterio applicativo.

## Ambito

L’esecuzione applicativa, dopo l’integrazione della preparazione, comprende:

- Tre route protette: `/commesse`, con ricerca per ID e link alla creazione; `/commesse/nuova`, con il modulo; `/commesse/:orderId`, con il dettaglio. Aggiungere i link nel layout, mantenendo diagnostica e pagina non trovata.
- Componenti React controllati: ogni valore del modulo è gestito dallo stato React. Separare la validazione in un modulo TypeScript puro, senza dipendenze da React o rete, derivato dallo schema `CreateWorkOrder`.
- Estensione dell’[unico client HTTP](../../frontend/src/api/client.ts) con POST JSON e lettura di `application/problem+json`, inclusi `code` e `status`. Esporre lo status HTTP effettivo della risposta anche in caso di successo e mostrarlo nella diagnostica, aggiornando i suoi utilizzatori. Lo status del corpo Problem non sostituisce quello del trasporto; se non arriva una risposta, non inventare uno status HTTP.
- Generalizzazione di [returnPath](../../frontend/src/auth/oidc.ts) e di [login](../../frontend/src/auth/SessionProvider.tsx): `login()` riceve il percorso corrente dai punti di accesso; il ritorno dal callback accetta soltanto `/diagnostica`, `/commesse`, `/commesse/nuova` e `/commesse/{uuid}` con UUID valido. Percorsi estranei o malformati ricadono su `/diagnostica`, senza redirect esterni.
- Test con Vitest/Testing Library e il trasporto simulato già iniettato nel client. Leggere fixture ed esempi direttamente da `contracts/production/`, senza copie parallele; un test confronta le costanti di validazione con lo schema OpenAPI. Il dataset è una fonte dei test, non un catalogo incorporato nell’interfaccia.

### Dati del modulo e dettaglio

I cinque campi di `CreateWorkOrder` sono obbligatori e non null. Inviare solo questi campi, con interi JSON per quantità e revisione; i vincoli vengono dal contratto, non dai valori degli esempi.

| Campo | Vincolo da rispettare |
| --- | --- |
| `code` | Da 1 a 32 caratteri; pattern `^[A-Z0-9][A-Z0-9-]{0,31}$` |
| `specificationId`, `quoteId` | Massimo 64 caratteri; pattern `^[A-Z0-9][A-Z0-9-]{0,63}$`, che esclude anche il vuoto |
| `quantity`, `specificationRevision` | Interi da 1 a 2147483647; rifiutare decimali ed esponenti già nel testo inserito, senza arrotondare o accettare prefissi numerici parziali |

Non applicare conversione in maiuscolo, trim, troncamento o correzione silenziosa dei valori. La conversione esplicita di un testo numerico interamente validato nel numero JSON non deve cambiarne il valore. Gli aiuti spiegano i caratteri ammessi; gli errori sono associati al campo e il focus passa al primo errore. Dati non validi non generano richieste.

Il dettaglio mostra tutti i campi `WorkOrder`: `id`, `code`, `quantity`, `status`, `createdAt`; specifica (`specification`) con `id`, `revision`, `title`, `materialCode`, `tolerances` e operazioni (`operations`) con `sequence`, `code`, `description`; preventivo (`quote`) con `id`, `status`, `quantity`. Ordinare le operazioni per `sequence` e indicare esplicitamente UTC per `createdAt`. Si mostrano gli snapshot restituiti dall’API, senza ricostruirli dal dataset o interpretare `CREATED` come lavorazione avviata.

## Esclusioni

Elenco delle commesse, ricerca per codice, modifica e cancellazione richiedono un nuovo contratto e restano fuori ambito. Riserva materiali in TSK-08; CI, valutazione di `engines`/`engine-strict` e plugin `react-hooks` in TSK-07; provider esterni e rinnovo in TSK-14; Nginx e Compose production in TSK-15. Nessuna modifica a backend, contratti, realm, Postman o smoke backend, né chiamata diretta a Magazzino. Nessuna nuova dipendenza senza motivazione; una libreria di form o di mock richiede prima una decisione registrata.

La PR di preparazione modifica soltanto questa scheda, la riga TSK-06 e il relativo raccordo nel registro, fase/prossima azione in STATE e la riga TSK-06 in INDEX, tutti Markdown. L’implementazione successiva è limitata a `frontend/` e documenti pertinenti.

## Dipendenze e decisioni

TSK-05 è Conclusa, con chiusura documentale integrata dalla PR #20 in `e845287`; contratto e API di TSK-03 sono disponibili e invariati. Sono le dipendenze per TSK-06. I seguiti returnPath e status diagnostica derivano dalla [review recepita in TSK-05](TSK-05-react-base-local-login.md#recepimento-della-review--10-dicembre-2026). TSK-06 precede la schermata di riserva TSK-08, senza assorbirla; TSK-07 resta una formalizzazione separata.

### Decisioni sottoposte alla conferma di Federico

La review di questa PR conferma la tabella e i criteri; non viene dichiarata già pubblicata. Sono scelte esecutive entro ADR-0006 e contratto TSK-03: non occorre un nuovo ADR. Eventuali cambi di contratto o nuove librerie di form/mock richiedono invece una decisione prima dell’implementazione.

| Tema | Decisione della preparazione |
| --- | --- |
| Architettura | Riutilizzare ADR-0006, componenti controllati, validazione TS pura e client HTTP unico; nessun nuovo ADR |
| Route | `/commesse`, `/commesse/nuova`, `/commesse/:orderId` protette, con link nel layout e ricerca soltanto per ID |
| Account viewer | Link visibili anche a `viewer-demo`; mostrare il 403 nella pagina conservando la sessione. L’autorizzazione resta a Produzione, senza concedere ruoli dal frontend |
| Codice e validazione | Nessuna conversione automatica; aiuto sui caratteri ammessi. Validazione locale conforme allo schema, senza introdurre vincoli dai soli esempi |
| Idempotenza e invio | Il contratto non prevede idempotenza. Disabilitare il pulsante durante l’invio e garantire una richiesta per invio anche con doppio clic. Rete o timeout dopo l’invio significano esito non confermato: nessun nuovo invio automatico. Spiegare che un nuovo invio può ricevere 409 e che, senza l’ID restituito, non si può recuperare la commessa tramite codice perché la relativa ricerca è fuori contratto |
| Errori di campo e 400 | [OrderErrors](../../backend/services/production/src/main/java/it/protoforge/production/api/OrderErrors.java) non elenca i campi nel 400. Gli errori di campo derivano dalla validazione browser; il 400 server resta un messaggio generico di richiesta non valida, senza inventare dettagli |
| Dataset nella UI | Nessun valore del dataset incorporato nella UI, salvo l’esempio del contratto nei placeholder; campi inizialmente vuoti. I dati restituiti realmente dall’API sono mostrati nel dettaglio |
| Sessione e client | Conservare bearer solo su `/api/production/` della stessa origine e divieto di redirect del trasporto. 401 come TSK-05, senza rinnovo o cicli; 403 senza perdita della sessione. ReturnPath limitato ai percorsi ammessi e diagnostica con status reale |

### Stati della UI e recupero

| Situazione | Risultato visibile e azione ammessa |
| --- | --- |
| Caricamento o invio | Stato di attesa leggibile; durante il POST invio disabilitato, senza duplicazioni |
| Campi non validi | Messaggi associati ai campi, focus al primo errore, nessuna richiesta |
| Ricerca senza risultato | 404 `ORDER_NOT_FOUND`: commessa assente, ricerca di un altro ID disponibile |
| UUID malformato, anche da URL | Messaggio «ID non valido», nessun GET; non presentarlo come un 404 ricevuto dal servizio |
| Salvataggio riuscito | Conferma soltanto dopo 201 con risposta valida; aprire il dettaglio con l’ID restituito, conservando il collegamento per la rilettura |
| 400 `VALIDATION_ERROR` | Richiesta non valida, messaggio generico dal server distinto dagli errori di campo locali |
| 409 `ORDER_CODE_CONFLICT` | Codice già presente; nessuna falsa conferma o recupero per codice; spiegare il limite in caso di precedente invio non confermato |
| 422 `REFERENCE_NOT_USABLE` | Prerequisiti simulati non utilizzabili o incoerenti; permettere la correzione dei riferimenti/quantità senza dedurre il campo dal corpo generico |
| 403 | Accesso negato in pagina, identità e sessione conservate |
| 401 | Sessione terminata e nuovo accesso esplicito, come TSK-05; nessun login o reinvio automatico della richiesta fallita |
| Proxy 502 | Produzione non raggiungibile, distinto da indisponibilità del database; recupero dopo il ripristino senza presentarlo come 401 |
| 503 `DATABASE_UNAVAILABLE` | Database temporaneamente indisponibile durante la richiesta; ripristinare il database e consentire nuova lettura. Non promettere il 503 da un processo Produzione non avviato |
| Rete o timeout dopo POST | Esito non confermato, nessun reinvio automatico e nessun salvataggio dichiarato. Esplicitare possibile 409 al nuovo invio e impossibilità di recuperare l’ID per codice |
| Risposta inattesa o altro errore HTTP, incluso 415 | Messaggio comprensibile e navigazione utilizzabile, nessuna schermata bianca; conservare lo status effettivo se disponibile e non confermare un POST senza 201 valido |

## Branch

| Uso | Branch e base | Destinazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-06-preparazione`, da origin/main `e8452876eb93a5236078c40aa66db4b99f942f86`, verificato con fetch il 12 dicembre 2026 | PR verso `main`, review di Federico; Pronta dal merge di questa preparazione |
| Esecuzione applicativa | `feat/frontend-work-orders`, da main aggiornato contenente la preparazione integrata; annotare lo SHA esatto alla presa in carico | PR verso `main`, review di Federico e integrazione prima della chiusura |
| Chiusura documentale | `docs/tsk-06-chiusura`, da main aggiornato dopo il merge applicativo verificato | PR verso `main`, con registrazione Conclusa decorrente dal suo merge |

Worktree di preparazione separato fuori dal clone; checkout e worktree preesistenti conservati. Il branch documentale non è una base alternativa per lo sviluppo. Il revisore segue la [procedura](README.md#ruolo-del-revisore) e pubblica gli esiti nella PR senza modificare il branch dell’autore.

## Criteri di accettazione

Ogni riga richiede evidenze distinte **Linux/Federico** e **Windows/Davide**, con SHA, ambiente, comandi/exit code o conferma personale browser e limiti. Le colonne restano da verificare finché non vengono registrati gli esiti effettivi: la preparazione non certifica l’applicazione.

| ID | Scenario e risultato osservabile | Verifica prevista | Linux — Federico | Windows — Davide |
| --- | --- | --- | --- | --- |
| AC06-01 | Toolchain e lockfile preservati; `npm ci` se cambia il lockfile, altrimenti lockfile invariato; lint, typecheck, test e build tutti exit 0 | Confronto con la base e hash del lockfile; comandi effettivi in `frontend/`, conteggio test e nessun caso saltato dichiarato superato | Da verificare | Da verificare |
| AC06-02 | Route protette, link nel layout, ricerca per ID e link alla creazione funzionanti; pagina non trovata per percorsi estranei | Test route e browser: navigazione, accesso diretto e percorso sconosciuto | Da verificare | Da verificare |
| AC06-03 | Ritorno alla route richiesta dopo login, anche `/commesse/{id}` dopo refresh; rifiutati URL assoluti, `//`, backslash, codifiche e percorsi non ammessi | Test allowlist di returnPath e dei chiamanti di login; browser senza sessione e dopo refresh, callback ripulito e fallback `/diagnostica` | Da verificare | Da verificare |
| AC06-04 | Validazione conforme a CreateWorkOrder: obbligatori, pattern, lunghezze e interi 1..2147483647; niente decimali/esponenti o conversioni silenziose; errori associati ai campi, focus sul primo e zero richieste non valide | Test del modulo puro con limiti e valori errati, confronto costanti/OpenAPI; browser e Network | Da verificare | Da verificare |
| AC06-05 | `production-demo` crea con dati del dataset e codice univoco; doppio clic produce un solo POST; conferma solo dopo 201 | Test invio concorrente con risposta differita; browser sui due PC, controllo Network e ID effettivamente restituito | Da verificare | Da verificare |
| AC06-06 | Dettaglio completo di tutti i campi WorkOrder, operazioni ordinate e createdAt con UTC esplicito; rilettura da link diretto, dopo refresh e dopo riavvio Produzione | Confronto con risposta e fixture del contratto; browser riapre lo stesso ID conservando il database | Da verificare | Da verificare |
| AC06-07 | 400, 404, 409 e 422 mostrati distintamente, senza inventare errori di campo nel 400 server | Risposte simulate con problem+json; browser per 404/409/422 reali; 400 generico verificato con trasporto simulato | Da verificare | Da verificare |
| AC06-08 | `viewer-demo` riceve 403 sia creando sia leggendo, senza perdere la sessione; 401 gestito come TSK-05 senza cicli | Browser con account viewer su POST e GET; test isolati 401/403 e prova browser del 401 da sessione scaduta, senza reinvio | Da verificare | Da verificare |
| AC06-09 | Produzione spenta: 502 proxy; database spento: 503 DATABASE_UNAVAILABLE; risposta inattesa ed esito incerto hanno messaggi e recupero senza schermata bianca né reinvio automatico del POST | Browser per arresti separati e ripristino; trasporto simulato per risposta inattesa e rete/timeout dopo invio, verificando assenza di falsa conferma | Da verificare | Da verificare |
| AC06-10 | Client unico con POST JSON, code e status Problem e status HTTP effettivo; bearer solo su `/api/production/` stessa origine; diagnostica mostra lo status reale | Test del client per destinazioni, prefissi ingannevoli, redirect, body, header e status anche discordante dal corpo; browser su diagnostica | Da verificare | Da verificare |
| AC06-11 | Test isolati senza Keycloak/Produzione: validazione, tutti gli esiti HTTP previsti, doppio invio, esito incerto, returnPath e route | Vitest/Testing Library e trasporto simulato esistenti; fixture lette da contracts/production senza copie, inclusi 200/201, 400/401/403/404/409/415/422/502/503 e rete/timeout | Da verificare | Da verificare |
| AC06-12 | Diff applicativo soltanto `frontend/` e documenti pertinenti; uso da tastiera e layout a 320 px; nessun token in log, console o evidenze | Controllo diff, Tab/focus/etichette e pagina stretta su entrambi i PC; ispezione console ed evidenze senza valori sensibili | Da verificare | Da verificare |

## Piano dell’incaricato

Da sviluppare e annotare da Davide alla presa in carico applicativa, dopo il merge della preparazione, secondo la [procedura](README.md#avvio). Ordine previsto per rendere verificabile il risultato:

1. Aggiornare main, annotare lo SHA e creare `feat/frontend-work-orders` in un worktree separato; verificare la toolchain esistente senza modificarne i pin per TSK-07.
2. Definire tipi, validazione pura e confronto con OpenAPI; estendere client e test mantenendo i vincoli del bearer e gli errori di sessione.
3. Generalizzare percorso di ritorno e chiamanti del login; aggiungere route, link, ricerca per ID, modulo e dettaglio con tutti gli stati previsti.
4. Completare test isolati, controlli automatici e prove browser sui due PC, registrando separatamente gli esiti personali e i recuperi.
5. Consegnare PR ed evidenze a Federico; recepire la review senza dichiarare Conclusa prima dell’integrazione. Dopo il merge applicativo verificato preparare la chiusura documentale.

## Piano delle verifiche e operazioni manuali

### Verifiche automatiche sui due PC

In `frontend/` usare i comandi già presenti: `npm run lint`, `npm run typecheck`, `npm test` (esecuzione singola) e `npm run build`. Se cambia il lockfile, eseguire anche `npm ci`; altrimenti confrontarne il contenuto/hash con la base e registrare che è invariato. Un nuovo checkout senza dipendenze installate richiede comunque `npm ci` per preparare l’ambiente. Annotare versioni reali, SHA, comandi, exit code e numero di test per Linux/Federico e Windows/Davide; non trasferire gli esiti da un PC all’altro.

I test leggono OpenAPI/dataset da `contracts/production/`, senza richiedere Keycloak, Produzione o PostgreSQL. Oltre agli esiti HTTP, usare risposte differite e timer simulati per doppio invio, rete e timeout dopo l’invio. Verificare che non partano retry automatici del POST e che una risposta non valida non produca conferma. Confrontare obbligatori, pattern, lunghezze e limiti numerici delle costanti con `CreateWorkOrder`.

### Prove manuali nel browser sui due PC

Usare lo stack e i comandi della [guida TSK-05](../development.md#base-react-e-login-locale--tsk-05), con frontend su `http://localhost:5173`, Produzione, Keycloak e PostgreSQL locali. Riutilizzare il proprio ambiente isolato e i suoi dati, senza ricreare il realm o modificare Postman. Verificare le porte e conservare stack/volumi altrui; gli arresti sotto riguardano soltanto i processi/container della propria prova. Browser, DevTools e account demo richiedono l’accesso della persona al proprio PC; una conferma personale resta attribuita a chi la fornisce.

1. Aprire senza sessione un link diretto alle route ammesse, incluso un dettaglio con UUID valido; login `production-demo`, ritorno al percorso richiesto con callback ripulito. Ripetere dopo refresh, che perde la sessione applicativa in memoria, senza confondere il nuovo passaggio SSO con rinnovo del token. Verificare anche navigazione, pagina sconosciuta e UUID malformato da URL senza GET.
2. Provare campi vuoti, minuscole, spazi, caratteri estranei, lunghezze oltre il massimo, zero, valori oltre 2147483647, decimali ed esponenti. Controllare messaggi, associazione ai campi, focus sul primo errore e assenza di POST in Network.
3. Creare con SPEC-DEMO-026, revisione 1, QUOTE-DEMO-026 e quantità 20; codice iniziale `PF-T06-L01` su Linux e `PF-T06-W01` su Windows. Se già presenti, scegliere e annotare un codice nuovo con suffisso univoco nei 32 caratteri, senza cancellare dati. Fare doppio clic e contare un solo POST; attendere 201 prima della conferma. Conservare l’ID demo restituito, controllare tutti i campi del dettaglio, il link diretto e il refresh; riavviare solo Produzione e rileggere lo stesso ID dallo stesso database.
4. Ripetere il codice salvato per ottenere 409. Con codici nuovi provare separatamente QUOTE-DEMO-REJECTED con SPEC-DEMO-026/revisione 1/quantità 20, SPEC-DEMO-DRAFT/revisione 1 con QUOTE-DEMO-DRAFT/quantità 20, e quantità 19 con QUOTE-DEMO-026/SPEC-DEMO-026/revisione 1: atteso 422, senza conferma del salvataggio. Cercare un UUID casuale non presente per 404; il 400 server generico è coperto dai test isolati perché il modulo blocca gli input non validi.
5. Uscire e accedere come `viewer-demo`: link visibili; invio di un modulo valido e lettura di un ID valido ricevono entrambi 403, conservando identità e sessione. Con sessione production scaduta verificare il 401 come in TSK-05: accesso esplicito disponibile, nessun ciclo o reinvio del POST.
6. Con Produzione già avviata e sessione valida, fermare soltanto PostgreSQL: la lettura deve mostrare 503 DATABASE_UNAVAILABLE. Ripristinare lo stesso container e rileggere. Fermare poi soltanto Produzione: 502 del proxy, messaggio distinto e navigazione disponibile; riavviare e rileggere. Non rimuovere volumi. Risposta inattesa ed esito incerto dopo POST sono provocati dal trasporto simulato, senza alterare backend o contratti.
7. Controllare diagnostica e status HTTP effettivo, navigazione da tastiera, etichette/focus e layout a 320 px. Ispezionare Network senza esportare HAR o screenshot con token; nessun token nei log, nella console o nelle evidenze.

Postman e smoke backend non sono necessari: non si introduce né modifica un’API. Le prove UI reali e i test isolati hanno scopi distinti; nessun risultato è attribuito alla persona prima della sua conferma.

## Evidenze e passaggio di consegne

### Preparazione documentale — 12 dicembre 2026

Base remota verificata con fetch: `e8452876eb93a5236078c40aa66db4b99f942f86`, corrispondente alla revisione attesa. Fonti richieste presenti e leggibili; contratto, errori backend e client/sessione correnti confrontati per delimitare l’attività. Preparazione nel branch dedicato e worktree separato; checkout originale e worktree preesistenti conservati.

Questa consegna riguarda soltanto i quattro Markdown ammessi. Nessun codice, installazione, servizio, container o test applicativo eseguito; nessuna prova Linux o browser attestata. Controlli documentali: quattro soli Markdown, 95 collegamenti relativi/ancore risolti, 7 tabelle con 79 righe coerenti e dodici criteri unici con colonne Linux/Windows separate. Il controllo finale del diff e l’head di consegna sono riportati nella PR. Il prossimo passaggio è la review di Federico con conferma delle decisioni e dei criteri; dal merge della preparazione decorre Pronta, senza PR di stato successive. L’implementazione richiederà la presa in carico separata sul branch applicativo.


### Presa in carico applicativa — 12 dicembre 2026

Davide prende in carico TSK-06; revisore Federico. La preparazione [PR #21](https://github.com/Frero0/ProtoForge/pull/21) è approvata da Federico su `9cee5f4`, con conferma delle decisioni e dei criteri, e integrata in main `e0aa4535d34d94ad8833664278e769bd58d054c5`. Base applicativa verificata con fetch e identica alla revisione attesa. Branch `feat/frontend-work-orders`; worktree separato `C:/Users/verce/.codex/worktrees/tsk-06-frontend/ProtoForge`, fuori dal clone originale. Checkout, modifiche locali e worktree preesistenti conservati.

Piano esecutivo: (1) registrare questa presa in carico con un primo commit soltanto Markdown, stato In corso e correzione dei rinvii pre-merge di STATE segnalati nella review; (2) attivare fnm nel solo terminale di lavoro e usare Node/npm già fissati senza cambiare pin, manifest, lockfile o dipendenze; (3) introdurre validazione TS pura e tipi del contratto, estendere client e relativi test, poi returnPath e chiamanti del login; (4) realizzare ricerca per ID, modulo controllato e dettaglio, con gli stati UI previsti e CSS Modules; (5) eseguire lint, typecheck, test e build su Windows, controllando l’hash del lockfile, e aggiornare guida ed evidenze; (6) consegnare una PR in bozza e attendere il via di Davide per le prove browser guidate, un punto alla volta. Nessun merge.

Le prove browser Windows e le evidenze Linux di Federico restano da verificare. Non attribuire ai controlli isolati l’esito di login, API o riavvii reali. Dopo le conferme personali Windows, gli eventuali interventi e i controlli sull’head finale, la consegna potrà passare In revisione con Linux pendente; la chiusura richiederà revisione e integrazione.
