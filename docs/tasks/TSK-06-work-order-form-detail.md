---
stato_documento: in-corso
aggiornato: 2026-12-12
---
# TSK-06 — Modulo e dettaglio della commessa nel browser

## Risultato e riferimenti

Nella fase 5 «Interfaccia e CI» della [sequenza](../project-sequence.md#5--interfaccia-e-ci), questa attività porta nel browser la creazione e la lettura della commessa già disponibili in Produzione. La persona compila un modulo, riceve conferma soltanto dopo il salvataggio e consulta il dettaglio della commessa creata o cercata per ID. L’ID è l’identificativo UUID restituito dal servizio: permette di riaprire lo stesso dettaglio da un collegamento diretto, anche dopo un riavvio di Produzione.

Riferimenti: [US02](../requirements/US02.md), [roadmap](../roadmap.md), [TSK-03](TSK-03-first-persistent-work-order.md), [contratto](../../contracts/production/README.md), [OpenAPI](../../contracts/production/work-orders-v1.openapi.json) e [dataset](../../contracts/production/work-orders-demo-data.json); base applicativa e chiusura di [TSK-05](TSK-05-react-base-local-login.md#chiusura-documentale--10-dicembre-2026), [ADR-0006 Accettata](../adr/0006-base-frontend-proposta.md). Il contratto ammette soltanto POST di creazione e GET per ID: nessuna nuova API è necessaria.

Responsabile **Davide**, revisore **Federico**; assegnazione e stato autorevoli nel [registro](BOARD.md). TSK-06 è **In corso**, con prima consegna applicativa in bozza. La preparazione PR #21 è approvata da Federico su 9cee5f4 e integrata in e0aa453, da cui decorreva Pronta senza successive PR di stato. Presa in carico, revisione applicativa verificata, esiti automatici Windows e limiti sono registrati sotto; le prove personali nel browser e Linux restano da verificare. Preparazione, verifica dei criteri, review e integrazione applicativa sono passaggi distinti; questa consegna non dichiara Conclusa l’attività.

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

### Decisioni confermate nella preparazione

Federico ha confermato tabella e criteri nella [review della PR #21](https://github.com/Frero0/ProtoForge/pull/21) su 9cee5f4; preparazione integrata in e0aa453. Questa conferma documentale non è una review dell’implementazione successiva. Sono scelte esecutive entro ADR-0006 e contratto TSK-03: non occorre un nuovo ADR. Eventuali cambi di contratto o nuove librerie di form/mock richiedono invece una decisione prima dell’implementazione.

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
| Preparazione documentale | `docs/tsk-06-preparazione`, da origin/main `e8452876eb93a5236078c40aa66db4b99f942f86`, verificato con fetch il 12 dicembre 2026 | PR #21 approvata e integrata in `e0aa453`; da quel merge decorreva Pronta |
| Esecuzione applicativa | `feat/frontend-work-orders`, da main `e0aa4535d34d94ad8833664278e769bd58d054c5`; worktree separato e presa in carico registrati sotto | PR verso `main`, review di Federico e integrazione prima della chiusura |
| Chiusura documentale | `docs/tsk-06-chiusura`, da main aggiornato dopo il merge applicativo verificato | PR verso `main`, con registrazione Conclusa decorrente dal suo merge |

Worktree di preparazione separato fuori dal clone; checkout e worktree preesistenti conservati. Il branch documentale non è una base alternativa per lo sviluppo. Il revisore segue la [procedura](README.md#ruolo-del-revisore) e pubblica gli esiti nella PR senza modificare il branch dell’autore.

## Criteri di accettazione

Ogni riga richiede evidenze distinte **Linux/Federico** e **Windows/Davide**, con SHA, ambiente, comandi/exit code o conferma personale browser e limiti. Le colonne restano da verificare finché non vengono registrati gli esiti effettivi: la preparazione non certifica l’applicazione.

| ID | Scenario e risultato osservabile | Verifica prevista | Linux — Federico | Windows — Davide |
| --- | --- | --- | --- | --- |
| AC06-01 | Toolchain e lockfile preservati; `npm ci` se cambia il lockfile, altrimenti lockfile invariato; lint, typecheck, test e build tutti exit 0 | Confronto con la base e hash del lockfile; comandi effettivi in `frontend/`, conteggio test e nessun caso saltato dichiarato superato | Da verificare | Automatiche superate su c1e6629; lockfile invariato, esiti distinti sotto |
| AC06-02 | Route protette, link nel layout, ricerca per ID e link alla creazione funzionanti; pagina non trovata per percorsi estranei | Test route e browser: navigazione, accesso diretto e percorso sconosciuto | Da verificare | Parziale su 8a641cd: navigazione ricerca-creazione, pagina sconosciuta e ritorno confermati da Davide; ricerca per ID da completare |
| AC06-03 | Ritorno alla route richiesta dopo login, anche `/commesse/{id}` dopo refresh; rifiutati URL assoluti, `//`, backslash, codifiche e percorsi non ammessi | Test allowlist di returnPath e dei chiamanti di login; browser senza sessione e dopo refresh, callback ripulito e fallback `/diagnostica` | Da verificare | Parziale su 8a641cd: login/refresh della creazione e accesso diretto/refresh del dettaglio 404 confermati da Davide; altri casi pendenti |
| AC06-04 | Validazione conforme a CreateWorkOrder: obbligatori, pattern, lunghezze e interi 1..2147483647; niente decimali/esponenti o conversioni silenziose; errori associati ai campi, focus sul primo e zero richieste non valide | Test del modulo puro con limiti e valori errati, confronto costanti/OpenAPI; browser e Network | Da verificare | Da verificare |
| AC06-05 | `production-demo` crea con dati del dataset e codice univoco; doppio clic produce un solo POST; conferma solo dopo 201 | Test invio concorrente con risposta differita; browser sui due PC, controllo Network e ID effettivamente restituito | Da verificare | Da verificare |
| AC06-06 | Dettaglio completo di tutti i campi WorkOrder, operazioni ordinate e createdAt con UTC esplicito; rilettura da link diretto, dopo refresh e dopo riavvio Produzione | Confronto con risposta e fixture del contratto; browser riapre lo stesso ID conservando il database | Da verificare | Da verificare |
| AC06-07 | 400, 404, 409 e 422 mostrati distintamente, senza inventare errori di campo nel 400 server | Risposte simulate con problem+json; browser per 404/409/422 reali; 400 generico verificato con trasporto simulato | Da verificare | Da verificare |
| AC06-08 | `viewer-demo` riceve 403 sia creando sia leggendo, senza perdere la sessione; 401 gestito come TSK-05 senza cicli | Browser con account viewer su POST e GET; test isolati 401/403 e prova browser del 401 da sessione scaduta, senza reinvio | Da verificare | Da verificare |
| AC06-09 | Produzione spenta: 502 proxy; database spento: 503 DATABASE_UNAVAILABLE; risposta inattesa ed esito incerto hanno messaggi e recupero senza schermata bianca né reinvio automatico del POST | Browser per arresti separati e ripristino; trasporto simulato per risposta inattesa e rete/timeout dopo invio, verificando assenza di falsa conferma | Da verificare | Da verificare |
| AC06-10 | Client unico con POST JSON, code e status Problem e status HTTP effettivo; bearer solo su `/api/production/` stessa origine; diagnostica mostra lo status reale | Test del client per destinazioni, prefissi ingannevoli, redirect, body, header e status anche discordante dal corpo; browser su diagnostica | Da verificare | Da verificare |
| AC06-11 | Test isolati senza Keycloak/Produzione: validazione, tutti gli esiti HTTP previsti, doppio invio, esito incerto, returnPath e route | Vitest/Testing Library e trasporto simulato esistenti; fixture lette da contracts/production senza copie, inclusi 200/201, 400/401/403/404/409/415/422/502/503 e rete/timeout | Da verificare | Superato nei test isolati su c1e6629: 221 test, nessuno saltato |
| AC06-12 | Diff applicativo soltanto `frontend/` e documenti pertinenti; uso da tastiera e layout a 320 px; nessun token in log, console o evidenze | Controllo diff, Tab/focus/etichette e pagina stretta su entrambi i PC; ispezione console ed evidenze senza valori sensibili | Da verificare | Da verificare |

## Piano dell’incaricato

Piano di riferimento della preparazione, secondo la [procedura](README.md#avvio). Presa in carico, piano esecutivo assunto da Davide e risultati sono registrati nelle sezioni delle evidenze; i passi non eseguiti restano espliciti. Ordine previsto:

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

Registrazione storica precedente alla review e al merge della PR #21; le condizioni allora pendenti sono risolte dalla presa in carico sotto.

Base remota verificata con fetch: `e8452876eb93a5236078c40aa66db4b99f942f86`, corrispondente alla revisione attesa. Fonti richieste presenti e leggibili; contratto, errori backend e client/sessione correnti confrontati per delimitare l’attività. Preparazione nel branch dedicato e worktree separato; checkout originale e worktree preesistenti conservati.

Questa consegna riguarda soltanto i quattro Markdown ammessi. Nessun codice, installazione, servizio, container o test applicativo eseguito; nessuna prova Linux o browser attestata. Controlli documentali: quattro soli Markdown, 95 collegamenti relativi/ancore risolti, 7 tabelle con 79 righe coerenti e dodici criteri unici con colonne Linux/Windows separate. Il controllo finale del diff e l’head di consegna sono riportati nella PR. Il prossimo passaggio è la review di Federico con conferma delle decisioni e dei criteri; dal merge della preparazione decorre Pronta, senza PR di stato successive. L’implementazione richiederà la presa in carico separata sul branch applicativo.


### Presa in carico applicativa — 12 dicembre 2026

Davide prende in carico TSK-06; revisore Federico. La preparazione [PR #21](https://github.com/Frero0/ProtoForge/pull/21) è approvata da Federico su `9cee5f4`, con conferma delle decisioni e dei criteri, e integrata in main `e0aa4535d34d94ad8833664278e769bd58d054c5`. Base applicativa verificata con fetch e identica alla revisione attesa. Branch `feat/frontend-work-orders`; worktree separato `C:/Users/verce/.codex/worktrees/tsk-06-frontend/ProtoForge`, fuori dal clone originale. Checkout, modifiche locali e worktree preesistenti conservati.

Piano esecutivo: (1) registrare questa presa in carico con un primo commit soltanto Markdown, stato In corso e correzione dei rinvii pre-merge di STATE segnalati nella review; (2) attivare fnm nel solo terminale di lavoro e usare Node/npm già fissati senza cambiare pin, manifest, lockfile o dipendenze; (3) introdurre validazione TS pura e tipi del contratto, estendere client e relativi test, poi returnPath e chiamanti del login; (4) realizzare ricerca per ID, modulo controllato e dettaglio, con gli stati UI previsti e CSS Modules; (5) eseguire lint, typecheck, test e build su Windows, controllando l’hash del lockfile, e aggiornare guida ed evidenze; (6) consegnare una PR in bozza e attendere il via di Davide per le prove browser guidate, un punto alla volta. Nessun merge.

Le prove browser Windows e le evidenze Linux di Federico restano da verificare. Non attribuire ai controlli isolati l’esito di login, API o riavvii reali. Dopo le conferme personali Windows, gli eventuali interventi e i controlli sull’head finale, la consegna potrà passare In revisione con Linux pendente; la chiusura richiederà revisione e integrazione.


### Prima consegna applicativa in bozza — 12 dicembre 2026

Revisione applicativa provata: `2ceaecb1104b0674e2d8c57bd4aafed00f6f3bdb`, dopo il primo commit soltanto Markdown `0e7f99d05c512dbf601a43439864f3b49bb82b05`. Windows NT 10.0.26300.0, PowerShell 7.7.0, fnm 1.39.0 attivato nel solo processo di lavoro, Node 26.15.0 e npm 12.2.3. Nessuna modifica al profilo, al PATH persistente o al Node degli altri progetti. La registrazione successiva degli esiti modifica soltanto Markdown: codice, test e configurazione del frontend restano quelli della revisione provata.

Implementati ricerca per ID, modulo controllato, dettaglio completo e stati della UI; validazione TypeScript pura con confronto OpenAPI; client unico con POST JSON, code/status del Problem separati dallo status HTTP reale; diagnostica con status effettivo; ritorno dal login limitato alle route ammesse. I campi restano come inseriti e il server mantiene l’autorizzazione. Il POST non ha retry automatici: doppio invio bloccato durante l’attesa, conferma solo dopo 201 valido ed esito non confermato dopo rete/timeout. Test e fixture usano direttamente le fonti in contracts/production; il bundle non incorpora il dataset o le fixture di test.

| Controllo Windows | Esito effettivo e limite |
| --- | --- |
| Dipendenze | `npm ci --no-audit --no-fund` in frontend: exit 0, 195 pacchetti, necessario per il nuovo checkout senza node_modules. Nessuna nuova dipendenza o variazione dei pin |
| Integrità | Manifest, lockfile, .node-version e .npmrc identici alla base e0aa453 prima/dopo installazione e verifiche. SHA-256 lockfile `3821a6ed380b90b1eb9c288159f5be5c91942d69195fe96742156a3d15e6f90c` |
| Lint | `npm run lint`: exit 0 sulla revisione applicativa indicata |
| Tipi | `npm run typecheck`: exit 0 sulla stessa revisione |
| Test | `npm test`, con reporter default e JSON e rapporto temporaneo fuori repository nell’esecuzione finale: exit 0, **218 test in 9 file, 0 fallimenti e 0 saltati**. I 52 casi preesistenti restano verdi; sono adattati soltanto al risultato HTTP esteso e al percorso esplicito del login |
| Build | `npm run build`: exit 0, incluso typecheck. Vite costruisce 116 moduli. Il confronto del bundle non trova i dati del secondo esempio, i prerequisiti rifiutati, lo snapshot o il token fittizio dei test; restano i placeholder consentiti |

Le prove isolate coprono vincoli e limiti del modulo, nessuna normalizzazione, errori/focus e nessun POST non valido, un solo POST anche con due invii concorrenti, nessuna conferma prima del 201, dettaglio e ordine delle operazioni, 400/401/403/404/409/415/422/502/503, risposte inattese, timeout/rete dopo invio senza retry, conservazione della sessione sui 403, assenza di login/reinvio automatici sui 401, ritorno alle route ammesse e rifiuto delle destinazioni estranee, status effettivo in diagnostica e annullamento di letture obsolete. Sono simulazioni in jsdom, non verifiche dei servizi reali o del layout renderizzato in un browser.

Durante la preparazione dell’ambiente, un primo npm ci eseguito dalla radice è fallito con EUSAGE; ripetuto dalla directory frontend con exit 0. La prima esecuzione dei nuovi test ha rilevato l’incompatibilità dell’URL file delle fixture con jsdom: caricamento corretto usando import raw di Vite dalle stesse fonti, senza copie o dipendenze aggiuntive. La suite e i quattro controlli finali sulla revisione applicativa sono poi riusciti.

**Limiti:** nessuna prova personale nel browser Windows ancora eseguita o confermata; login reale, API reali, refresh con passaggio OIDC, persistenza dopo riavvio, guasti dello stack, tastiera e layout a 320 px restano da verificare con Davide. Linux/Federico resta interamente da verificare. Nessun servizio/container avviato o arrestato, nessun reimport del realm o rimozione di volumi; backend, contratti, Postman e smoke invariati. Nessun nuovo test Maven, Postman o smoke backend eseguito o necessario per questa modifica frontend.

Controlli documentali della consegna: 34 file nell’ambito autorizzato, di cui quattro Markdown; 69 collegamenti relativi/ancore risolti e 10 tabelle con 92 righe coerenti; dodici criteri e colonne Linux invariati rispetto alla preparazione. Frontend identico alla revisione applicativa provata e git diff --check pulito.

Prima consegna tramite PR in **bozza** verso main, stato **In corso**, senza merge. Head e collegamento della PR sono nella consegna. Prossimo passo: attendere il via di Davide per guidare i punti 1–7 della scheda, uno alla volta aspettando la sua conferma. Solo gli esiti personali confermati saranno aggiunti alle evidenze browser; dopo eventuali correzioni e controlli sull’head finale, la PR potrà diventare pronta per la review con Linux di Federico pendente.


### Prove personali browser Windows — 12 dicembre 2026

Revisione della prova: `8a641cd95deb4be0f0ca3bfced37aed7125cc1a0`, frontend identico alla revisione applicativa `2ceaecb`. Le conferme seguenti sono fornite personalmente da Davide; non sono attribuite ai test isolati né trasferite a Linux. La prima consegna in bozza sopra conserva i limiti relativi al momento della sua pubblicazione. Il via di Davide avvia ora il piano manuale, un punto alla volta.

Preparazione tecnica della sessione: Docker Desktop avviato; riavviati soltanto i container TSK-05 preesistenti, Keycloak `dce51792fb48` e PostgreSQL `7622055a4fec`, entrambi healthy, volume `protoforge-tsk05_production-data` conservato. TSK-03/04 lasciati fermi e intatti. Frontend TSK-06 avviato con Node 26.15.0/npm 12.2.3 e fnm nel solo processo; Produzione dal JAR TSK-05 esistente, con backend/contratti/realm identici alla base applicativa. Frontend, health Produzione e discovery Keycloak rispondono 200. Questi riscontri tecnici non attestano un login personale o un criterio browser. Nessun reimport, ricreazione di container o rimozione di volumi.

| Gruppo | Esito confermato personalmente da Davide |
| --- | --- |
| 1a · Accesso diretto alla creazione | Dopo il login torna su `/commesse/nuova`, senza parametri nell’URL, con nome e ruolo `production` visibili. Conferma riferita alla revisione sopra; nessuna creazione ancora attestata |
| 1b · Refresh della creazione | Dopo la ricarica torna su `/commesse/nuova`, con URL senza parametri OAuth, nome e ruolo `production` visibili, nessuna schermata bianca o ciclo di reindirizzamento. Davide conferma il ritorno autenticato; non si deduce la conservazione dei token attraverso il reload né si attribuisce al rinnovo il possibile passaggio SSO |
| 1c · Accesso diretto al dettaglio | Davide conferma il percorso `/commesse/ca65d948-0701-4a81-83b8-aa7982d92a10` conservato senza parametri OAuth, nome e ruolo `production` visibili e messaggio «Commessa non trovata» con HTTP 404, senza schermate bianche o cicli di reindirizzamento. Si verifica il percorso di un UUID assente, non la rilettura di una commessa creata |
| 1d · Refresh del dettaglio | Davide conferma dopo la ricarica lo stesso percorso con UUID `ca65d948-0701-4a81-83b8-aa7982d92a10`, senza parametri OAuth, nome e ruolo `production` visibili e «Commessa non trovata» con HTTP 404. Nessuna schermata bianca o ciclo di reindirizzamento. Il ritorno autenticato non dimostra conservazione dei token attraverso il reload |
| 1e · Navigazione | Davide conferma il percorso Commesse → Nuova commessa → Torna alla ricerca con URL `/commesse` → `/commesse/nuova` → `/commesse`, modulo vuoto e autenticazione mantenuta. Nessun nuovo login o schermata bianca |
| 1f · Pagina sconosciuta | Davide conferma il controllo del percorso inesistente e il ritorno alla homepage; riferisce il pulsante «Accedi con Keycloak» nella pagina iniziale. La sola presenza del pulsante non attesta un 401 o una scadenza misurata: User è in memoria e la sessione applicativa si perde aprendo una nuova scheda o ricaricando l’app, mentre la pagina pubblica non rilancia il login automaticamente |
| 1g · Rientro esplicito | Davide conferma il rientro nella Diagnostica dopo «Accedi con Keycloak», con nome e ruolo `production` visibili. Non è attribuita a questa conferma una richiesta di credenziali o una risposta HTTP specifica non riferita |
| 1h · UUID malformato da URL | **Non superato su 8a641cd.** Davide conferma che aprendo `/commesse/uuid-malformato` viene reindirizzato alla Diagnostica anziché vedere «ID non valido»; filtro work-orders in Network completamente vuoto, 0 richieste. Il caso è un rilievo reale da correggere e ripetere, non un esito positivo |

Il rilievo del gruppo 1h è trattato nella correzione sotto; la ripetizione personale sulla revisione corretta resta pendente. La rilettura di una commessa creata e gli esiti di validazione, invio, guasto o accessibilità restano da confermare; Linux/Federico resta da verificare. Stato In corso e PR #22 in bozza, senza merge. Nessun token o parametro OAuth acquisito nelle evidenze.


### Correzione dell’UUID malformato — 12 dicembre 2026

Revisione correttiva verificata: `c1e6629802c329ad066ba1d9e161d496320f0ec4`, da 8a641cd. Il rilievo di Davide è conservato sopra con il suo esito negativo: caricando direttamente un URL malformato, User non era più in memoria; la guardia avviava il login e returnPath rifiutava correttamente il percorso non ammesso, portando alla Diagnostica prima della validazione dell’ID.

La validazione dell’UUID ora precede la guardia della sessione. Un ID malformato è un errore locale del percorso e mostra subito «ID non valido», anche senza sessione o durante il suo caricamento, senza login e senza API. Per un UUID valido il dettaglio resta dentro RequireSession; lettura e autorizzazione del servizio sono preservate. Allowlist del ritorno e gestione OIDC invariati: nessun percorso malformato è ammesso nel ritorno dal login. La correzione riguarda soltanto App, WorkOrderDetail e il relativo test delle pagine; nessuna variazione al client HTTP o al formato dei dati.

Windows, stessa toolchain Node 26.15.0/npm 12.2.3 con fnm nel solo processo: npm run lint, npm run typecheck, npm test e npm run build tutti exit 0 sulla revisione correttiva indicata. **221 test in 9 file, 0 fallimenti e 0 saltati**: aggiunti tre casi con URL malformato e sessione anonima, in caricamento o terminata; nessun login, scadenza forzata o trasporto API in questi casi. I test già presenti verificano ancora il login sulle route valide, compreso il dettaglio con UUID valido, e il rifiuto dei returnPath estranei.

Manifest, lockfile, .node-version e .npmrc identici alla base e0aa453; hash SHA-256 del lockfile sempre `3821a6ed380b90b1eb9c288159f5be5c91942d69195fe96742156a3d15e6f90c`. Nessuna nuova dipendenza, modifica a backend, contratti, realm, Postman o smoke, né intervento su container o volumi per la correzione. La registrazione successiva degli esiti riguarda soltanto Markdown e conserva il frontend della revisione correttiva provata.

Le conferme browser precedenti restano attribuite a 8a641cd: non sono nuove prove su c1e6629. Ricerca e creazione, client, sessione e allowlist non cambiano; il percorso con UUID valido usa la stessa guardia. Il caso malformato è cambiato e richiede la nuova conferma personale. **Ripetizione browser del gruppo 1h ancora pendente**, nessun esito positivo anticipato; Linux/Federico resta da verificare. Stato In corso, PR #22 in bozza e nessun merge.

Prossimo controllo: riaprire `/commesse/uuid-malformato` e verificarne anche il refresh, osservando «ID non valido», nessun ritorno alla Diagnostica e 0 richieste work-orders in Network. Registrare soltanto l’esito che Davide conferma sulla revisione corretta, prima di proseguire con il punto 2.
