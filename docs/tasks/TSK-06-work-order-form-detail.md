---
stato_documento: conclusa
aggiornato: 2026-12-13
---
# TSK-06 — Modulo e dettaglio della commessa nel browser

## Risultato e riferimenti

Nella fase 5 «Interfaccia e CI» della [sequenza](../project-sequence.md#5--interfaccia-e-ci), questa attività porta nel browser la creazione e la lettura della commessa già disponibili in Produzione. La persona compila un modulo, riceve conferma soltanto dopo il salvataggio e consulta il dettaglio della commessa creata o cercata per ID. L’ID è l’identificativo UUID restituito dal servizio: permette di riaprire lo stesso dettaglio da un collegamento diretto, anche dopo un riavvio di Produzione.

Riferimenti: [US02](../requirements/US02.md), [roadmap](../roadmap.md), [TSK-03](TSK-03-first-persistent-work-order.md), [contratto](../../contracts/production/README.md), [OpenAPI](../../contracts/production/work-orders-v1.openapi.json) e [dataset](../../contracts/production/work-orders-demo-data.json); base applicativa e chiusura di [TSK-05](TSK-05-react-base-local-login.md#chiusura-documentale--10-dicembre-2026), [ADR-0006 Accettata](../adr/0006-base-frontend-proposta.md). Il contratto ammette soltanto POST di creazione e GET per ID: nessuna nuova API è necessaria.

Responsabile **Davide**, revisore **Federico**; assegnazione e stato autorevoli nel [registro](BOARD.md). TSK-06 è **Conclusa** nella presente registrazione: la [PR #22](https://github.com/Frero0/ProtoForge/pull/22), approvata da Federico su b9af9f1 nella [review finale](https://github.com/Frero0/ProtoForge/pull/22#pullrequestreview-6321045930), è integrata con squash in c61cc9a, unico parent e0aa453 e albero identico all’head approvato. Le evidenze Windows e Linux conservano revisioni, attribuzioni e limiti già registrati. La [chiusura documentale](#chiusura-documentale--13-dicembre-2026) distingue l’applicativo già integrato dalla presente registrazione: prima dell’integrazione della relativa PR documentale, Conclusa è proposta; con l’integrazione diventa corrente, senza ulteriori PR di stato.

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
| AC06-01 | Toolchain e lockfile preservati; `npm ci` se cambia il lockfile, altrimenti lockfile invariato; lint, typecheck, test e build tutti exit 0 | Confronto con la base e hash del lockfile; comandi effettivi in `frontend/`, conteggio test e nessun caso saltato dichiarato superato | Superato su 8396f44 — Toolchain e lockfile invariati; npm ci e quattro controlli exit 0, 221 test in 9 file, 0 falliti e 0 saltati; [rapporto Linux](https://github.com/Frero0/ProtoForge/pull/22#issuecomment-7676293785) | Automatiche superate su c1e6629; lockfile invariato, esiti distinti sotto |
| AC06-02 | Route protette, link nel layout, ricerca per ID e link alla creazione funzionanti; pagina non trovata per percorsi estranei | Test route e browser: navigazione, accesso diretto e percorso sconosciuto | Superato su 8396f44 — Federico conferma nel browser route protette, link, ricerca per ID, creazione e pagina sconosciuta; [rapporto Linux](https://github.com/Frero0/ProtoForge/pull/22#issuecomment-7676293785) | Superato Windows: route/navigazione e pagina sconosciuta confermate su 8a641cd; ricerca per ID della commessa creata con GET 200 confermata su 722365e |
| AC06-03 | Ritorno alla route richiesta dopo login, anche `/commesse/{id}` dopo refresh; rifiutati URL assoluti, `//`, backslash, codifiche e percorsi non ammessi | Test allowlist di returnPath e dei chiamanti di login; browser senza sessione e dopo refresh, callback ripulito e fallback `/diagnostica` | Superato su 8396f44 — Federico conferma nel browser link diretto e F5 con ritorno/callback pulito, UUID malformato senza login o GET; rifiuti dell’allowlist solo nei test; [rapporto Linux](https://github.com/Frero0/ProtoForge/pull/22#issuecomment-7676293785) | Superato Windows: test allowlist c1e6629; ritorno/refresh di creazione e dettaglio confermati su 8a641cd e dettaglio creato su 722365e, URL puliti |
| AC06-04 | Validazione conforme a CreateWorkOrder: obbligatori, pattern, lunghezze e interi 1..2147483647; niente decimali/esponenti o conversioni silenziose; errori associati ai campi, focus sul primo e zero richieste non valide | Test del modulo puro con limiti e valori errati, confronto costanti/OpenAPI; browser e Network | Superato su 8396f44 — Federico conferma nel browser errori, focus e zero POST per vuoti/formati/limiti non validi, incluso -1; accettati massimo intero e codice di 32 caratteri; confronto OpenAPI nei test; [rapporto Linux](https://github.com/Frero0/ProtoForge/pull/22#issuecomment-7676293785) | Superato Windows su 722365e: test isolati e conferme 2a–2i su obbligatori, formati/lunghezze, interi, focus, valori conservati e nessun POST non valido |
| AC06-05 | `production-demo` crea con dati del dataset e codice univoco; doppio clic produce un solo POST; conferma solo dopo 201 | Test invio concorrente con risposta differita; browser sui due PC, controllo Network e ID effettivamente restituito | Superato su 8396f44 — Federico conferma nel browser PF-026 con SPEC-DEMO-026/1, QUOTE-DEMO-026 e quantità 20: un solo POST 201 al doppio clic e conferma successiva; ID e precedente 401 nel rapporto; [rapporto Linux](https://github.com/Frero0/ProtoForge/pull/22#issuecomment-7676293785) | Superato Windows su 722365e: PF-T06-W01 creata, doppio clic con un solo POST 201 e conferma/dettaglio; vedi 3a |
| AC06-06 | Dettaglio completo di tutti i campi WorkOrder, operazioni ordinate e createdAt con UTC esplicito; rilettura da link diretto, dopo refresh e dopo riavvio Produzione | Confronto con risposta e fixture del contratto; browser riapre lo stesso ID conservando il database | Superato su 8396f44 — Federico conferma nel browser tutti i campi, operazioni ordinate, UTC e dati invariati da link, F5, riavvio Produzione e riavvio PC/container; createdAt nella registrazione Linux sotto; [rapporto Linux](https://github.com/Frero0/ProtoForge/pull/22#issuecomment-7676293785) | Superato Windows su 722365e: dettaglio completo con UTC/ordine, ricerca, link diretto, refresh e GET 200 dopo riavvio Produzione confermati, gruppi 3a–3f |
| AC06-07 | 400, 404, 409 e 422 mostrati distintamente, senza inventare errori di campo nel 400 server | Risposte simulate con problem+json; browser per 404/409/422 reali; 400 generico verificato con trasporto simulato | Superato su 8396f44 — Federico conferma nel browser 409 su PF-026, tre casi 422 e 404 distinti, senza false conferme; 400 server generico solo simulato; [rapporto Linux](https://github.com/Frero0/ProtoForge/pull/22#issuecomment-7676293785) | Superato Windows: 400 generico nei test isolati c1e6629; 404, 409 e tre casi 422 distinti confermati personalmente su 722365e, gruppi 4a–4e |
| AC06-08 | `viewer-demo` riceve 403 sia creando sia leggendo, senza perdere la sessione; 401 gestito come TSK-05 senza cicli | Browser con account viewer su POST e GET; test isolati 401/403 e prova browser del 401 da sessione scaduta, senza reinvio | Superato su 8396f44 — Federico conferma nel browser viewer POST/GET 403 con sessione conservata e production scaduta 401 senza cicli/reinvio, nuovo accesso esplicito; prove API tramite proxy distinte sotto; [rapporto Linux](https://github.com/Frero0/ProtoForge/pull/22#issuecomment-7676293785) | Superato Windows su 722365e: viewer con POST/GET 403 e sessione conservata; 401 esplicito in Network e 15 s senza login/redirect/reinvii automatici, gruppi 5a–5f |
| AC06-09 | Produzione spenta: 502 proxy; database spento: 503 DATABASE_UNAVAILABLE; risposta inattesa ed esito incerto hanno messaggi e recupero senza schermata bianca né reinvio automatico del POST | Browser per arresti separati e ripristino; trasporto simulato per risposta inattesa e rete/timeout dopo invio, verificando assenza di falsa conferma | Superato su 8396f44 — Federico conferma nel browser database 503/ripristino 200 e Produzione 502/ripristino 200, diagnostica e navigazione utilizzabili; risposta inattesa/esito incerto solo simulati; [rapporto Linux](https://github.com/Frero0/ProtoForge/pull/22#issuecomment-7676293785) | Superato Windows: 503 database e 502 proxy distinti con recuperi 200 confermati su 722365e; risposta inattesa/esito incerto e nessun retry nei test isolati c1e6629 |
| AC06-10 | Client unico con POST JSON, code e status Problem e status HTTP effettivo; bearer solo su `/api/production/` stessa origine; diagnostica mostra lo status reale | Test del client per destinazioni, prefissi ingannevoli, redirect, body, header e status anche discordante dal corpo; browser su diagnostica | Superato su 8396f44 — Review del client e test su POST/Problem/status/bearer/destinazioni; Federico conferma nel browser diagnostica con HTTP effettivo 200/502; [rapporto Linux](https://github.com/Frero0/ProtoForge/pull/22#issuecomment-7676293785) | Superato Windows: test client POST/Problem/status/bearer su c1e6629; diagnostica 200/403 e corrispondenza 502 pagina-Network confermate su 722365e |
| AC06-11 | Test isolati senza Keycloak/Produzione: validazione, tutti gli esiti HTTP previsti, doppio invio, esito incerto, returnPath e route | Vitest/Testing Library e trasporto simulato esistenti; fixture lette da contracts/production senza copie, inclusi 200/201, 400/401/403/404/409/415/422/502/503 e rete/timeout | Superato su 8396f44 — 221 test isolati in 9 file, 0 falliti e 0 saltati; fixture contracts/production lette con ?raw; esiti HTTP, rete/timeout, doppio invio e returnPath coperti; [rapporto Linux](https://github.com/Frero0/ProtoForge/pull/22#issuecomment-7676293785) | Superato nei test isolati su c1e6629: 221 test, nessuno saltato |
| AC06-12 | Diff applicativo soltanto `frontend/` e documenti pertinenti; uso da tastiera e layout a 320 px; nessun token in log, console o evidenze | Controllo diff, Tab/focus/etichette e pagina stretta su entrambi i PC; ispezione console ed evidenze senza valori sensibili | Superato su 8396f44 — Diff nell’ambito; Federico conferma nel browser tastiera, focus, 320 px su quattro pagine, console e storage senza valori sensibili; Chrome headless solo supporto automatico; [rapporto Linux](https://github.com/Frero0/ProtoForge/pull/22#issuecomment-7676293785) | Superato Windows: diff nell’ambito; tastiera, tre pagine a 320 px e console senza errori JavaScript dell’applicazione o informazioni sensibili confermati su 722365e; controllo tecnico dei log distinto sotto |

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

Le sezioni del 12 dicembre conservano le revisioni e lo stato delle verifiche al momento delle rispettive consegne. I rinvii allora pendenti a Linux sono risolti dalla registrazione del rapporto del 13 dicembre e dal recepimento della review riportati in fondo.

### Preparazione documentale — 12 dicembre 2026

Registrazione storica precedente alla review e al merge della PR #21; le condizioni allora pendenti sono risolte dalla presa in carico sotto.

Base remota verificata con fetch: `e8452876eb93a5236078c40aa66db4b99f942f86`, corrispondente alla revisione attesa. Fonti richieste presenti e leggibili; contratto, errori backend e client/sessione correnti confrontati per delimitare l’attività. Preparazione nel branch dedicato e worktree separato; checkout originale e worktree preesistenti conservati.

Questa consegna riguarda soltanto i quattro Markdown ammessi. Nessun codice, installazione, servizio, container o test applicativo eseguito; nessuna prova Linux o browser attestata. Controlli documentali: quattro soli Markdown, 95 collegamenti relativi/ancore risolti, 7 tabelle con 79 righe coerenti e dodici criteri unici con colonne Linux/Windows separate. Il controllo finale del diff e l’head di consegna sono riportati nella PR. Il prossimo passaggio è la review di Federico con conferma delle decisioni e dei criteri; dal merge della preparazione decorre Pronta, senza PR di stato successive. L’implementazione richiederà la presa in carico separata sul branch applicativo.


### Presa in carico applicativa — 12 dicembre 2026

Davide prende in carico TSK-06; revisore Federico. La preparazione [PR #21](https://github.com/Frero0/ProtoForge/pull/21) è approvata da Federico su `9cee5f4`, con conferma delle decisioni e dei criteri, e integrata in main `e0aa4535d34d94ad8833664278e769bd58d054c5`. Base applicativa verificata con fetch e identica alla revisione attesa. Branch `feat/frontend-work-orders`; worktree separato fuori dal clone. Checkout, modifiche locali e worktree preesistenti conservati.

Piano esecutivo: (1) registrare questa presa in carico con un primo commit soltanto Markdown, stato In corso e correzione dei rinvii pre-merge di STATE segnalati nella review; (2) attivare fnm nel solo terminale di lavoro e usare Node/npm già fissati senza cambiare pin, manifest, lockfile o dipendenze; (3) introdurre validazione TS pura e tipi del contratto, estendere client e relativi test, poi returnPath e chiamanti del login; (4) realizzare ricerca per ID, modulo controllato e dettaglio, con gli stati UI previsti e CSS Modules; (5) eseguire lint, typecheck, test e build su Windows, controllando l’hash del lockfile, e aggiornare guida ed evidenze; (6) consegnare una PR in bozza e attendere il via di Davide per le prove browser guidate, un punto alla volta. Nessun merge.

Al momento della presa in carico le prove browser Windows e le evidenze Linux di Federico erano da verificare. Il piano distingue i controlli isolati dagli esiti di login, API e riavvii reali; le conferme Windows successive e il passaggio In revisione sono registrati sotto. La chiusura richiede revisione e integrazione.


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

**Limiti della prima consegna in bozza:** nessuna prova personale nel browser Windows allora eseguita o confermata; login reale, API reali, refresh con passaggio OIDC, persistenza dopo riavvio, guasti dello stack, tastiera e layout a 320 px restano da verificare con Davide. Linux/Federico resta interamente da verificare. Nessun servizio/container avviato o arrestato, nessun reimport del realm o rimozione di volumi; backend, contratti, Postman e smoke invariati. Nessun nuovo test Maven, Postman o smoke backend eseguito o necessario per questa modifica frontend.

Controlli documentali della consegna: 34 file nell’ambito autorizzato, di cui quattro Markdown; 69 collegamenti relativi/ancore risolti e 10 tabelle con 92 righe coerenti; dodici criteri e colonne Linux invariati rispetto alla preparazione. Frontend identico alla revisione applicativa provata e git diff --check pulito.

Prima consegna tramite PR in **bozza** verso main, stato **In corso**, senza merge. Head e collegamento della PR sono nella consegna. Prossimo passo: attendere il via di Davide per guidare i punti 1–7 della scheda, uno alla volta aspettando la sua conferma. Solo gli esiti personali confermati saranno aggiunti alle evidenze browser; dopo eventuali correzioni e controlli sull’head finale, la PR potrà diventare pronta per la review con Linux di Federico pendente.


### Prove personali browser Windows — 12 dicembre 2026

Revisione della prova: `8a641cd95deb4be0f0ca3bfced37aed7125cc1a0`, frontend identico alla revisione applicativa `2ceaecb`. Le conferme seguenti sono fornite personalmente da Davide; non sono attribuite ai test isolati né trasferite a Linux. La prima consegna in bozza sopra conserva i limiti relativi al momento della sua pubblicazione. Il piano manuale è stato avviato su indicazione di Davide e seguito un punto alla volta.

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

Il rilievo del gruppo 1h e la ripetizione sulla revisione corretta sono registrati nella sezione seguente. Le altre sezioni riportano validazione, creazione, rilettura, guasti e accessibilità successivamente confermati. Nessun token o parametro OAuth acquisito nelle evidenze; Linux/Federico resta da verificare.


### Correzione dell’UUID malformato — 12 dicembre 2026

Revisione correttiva verificata: `c1e6629802c329ad066ba1d9e161d496320f0ec4`, da 8a641cd. Il rilievo di Davide è conservato sopra con il suo esito negativo: caricando direttamente un URL malformato, User non era più in memoria; la guardia avviava il login e returnPath rifiutava correttamente il percorso non ammesso, portando alla Diagnostica prima della validazione dell’ID.

La validazione dell’UUID ora precede la guardia della sessione. Un ID malformato è un errore locale del percorso e mostra subito «ID non valido», anche senza sessione o durante il suo caricamento, senza login e senza API. Per un UUID valido il dettaglio resta dentro RequireSession; lettura e autorizzazione del servizio sono preservate. Allowlist del ritorno e gestione OIDC invariati: nessun percorso malformato è ammesso nel ritorno dal login. La correzione riguarda soltanto App, WorkOrderDetail e il relativo test delle pagine; nessuna variazione al client HTTP o al formato dei dati.

Windows, stessa toolchain Node 26.15.0/npm 12.2.3 con fnm nel solo processo: npm run lint, npm run typecheck, npm test e npm run build tutti exit 0 sulla revisione correttiva indicata. **221 test in 9 file, 0 fallimenti e 0 saltati**: aggiunti tre casi con URL malformato e sessione anonima, in caricamento o terminata; nessun login, scadenza forzata o trasporto API in questi casi. I test già presenti verificano ancora il login sulle route valide, compreso il dettaglio con UUID valido, e il rifiuto dei returnPath estranei.

Manifest, lockfile, .node-version e .npmrc identici alla base e0aa453; hash SHA-256 del lockfile sempre `3821a6ed380b90b1eb9c288159f5be5c91942d69195fe96742156a3d15e6f90c`. Nessuna nuova dipendenza, modifica a backend, contratti, realm, Postman o smoke, né intervento su container o volumi per la correzione. La registrazione successiva degli esiti riguarda soltanto Markdown e conserva il frontend della revisione correttiva provata.

Le conferme browser precedenti restano attribuite a 8a641cd: non sono nuove prove su c1e6629. Ricerca e creazione, client, sessione e allowlist non cambiano; il percorso con UUID valido usa la stessa guardia. **Accesso diretto e refresh del caso corretto confermati da Davide su 722365e**, con frontend identico a c1e6629, nei gruppi sotto. Linux/Federico resta da verificare.

| Gruppo | Esito confermato personalmente da Davide sulla correzione |
| --- | --- |
| 1h-R1 · Accesso diretto con UUID malformato | **Superato su `722365e1a92bc9221b45b17ae5181264393dccaf`**, frontend identico a c1e6629: compare «ID non valido», il percorso `/commesse/uuid-malformato` rimane invariato, Network mostra 0 richieste work-orders e non avviene alcun reindirizzamento alla Diagnostica. Il precedente esito negativo su 8a641cd è conservato separatamente |
| 1h-R2 · Refresh con UUID malformato | **Superato su `722365e1a92bc9221b45b17ae5181264393dccaf`**: Davide conferma dopo F5 «ID non valido», percorso `/commesse/uuid-malformato` invariato, 0 richieste work-orders in Network e nessun ritorno alla Diagnostica. Il caso corretto è confermato anche al caricamento completo |

Le conferme personali del punto 2 sono nella sezione seguente; creazione e salvataggio sono documentati separatamente nel punto 3. Linux/Federico resta da verificare.


### Validazione del modulo Windows — 12 dicembre 2026

Revisione delle prove: `722365e1a92bc9221b45b17ae5181264393dccaf`, frontend identico a c1e6629. Esiti confermati personalmente da Davide, distinti dai test isolati; Linux/Federico resta da verificare.

| Gruppo | Esito confermato personalmente da Davide |
| --- | --- |
| 2a · Campi obbligatori | Con tutti i campi vuoti e premendo Crea commessa, compare «Campo obbligatorio» sotto ciascuno dei cinque campi; focus automatico su Codice commessa e nessuna richiesta POST a work-orders in Network. Davide conferma tutti e tre i controlli |
| 2b · Codice e conversioni | Davide conferma che il codice `pf-t06-w01`, inserito con uno spazio iniziale e uno finale e con gli altri quattro campi validi del caso dimostrativo, viene rifiutato con errore sotto Codice commessa e focus sul campo. Il valore resta minuscolo e conserva gli spazi; nessun POST a work-orders in Network |
| 2c · Lunghezza codice | Con gli altri quattro campi invariati e validi, Davide conferma il rifiuto del codice composto da 33 lettere A: errore sul limite massimo di 32, focus sul campo, valore conservato senza troncamento e nessun POST a work-orders in Network |
| 2d · Formato dei riferimenti | Davide conferma errori sotto ID specifica e ID preventivo usando `SPEC_DEMO_026` e `QUOTE_DEMO_026`, focus automatico su ID specifica, valori mantenuti invariati e nessun POST a work-orders dopo aver svuotato Network e ripetuto l’invio |
| 2e · Lunghezza dei riferimenti | Davide conferma il rifiuto di 65 lettere A in entrambi gli ID, con codice PF-T06-W01, quantità 20 e revisione 1: errori sotto ID specifica e ID preventivo per il massimo di 64 caratteri, focus su ID specifica, valori non troncati e nessun POST a work-orders in Network |
| 2f · Minimo numerico | Con codice e riferimenti validi e quantità/revisione entrambe a 0, Davide conferma errori sotto Quantità e Revisione per il minimo di 1, focus su Quantità, valori invariati e nessun POST a work-orders in Network |
| 2g · Massimo numerico | Davide conferma il rifiuto di 2147483648 in Quantità e Revisione, con gli altri dati validi: errori sotto entrambi i campi per il massimo 2147483647, focus su Quantità, valori conservati e nessun POST a work-orders in Network |
| 2h · Decimali | Davide conferma il rifiuto di Quantità `20.0` e Revisione `1.5`: errori sotto entrambi i campi, focus su Quantità, testi conservati esattamente e nessun POST a work-orders in Network. Anche `20.0` resta invariato e non viene convertito in `20` |
| 2i · Esponenti | Davide conferma il rifiuto di Quantità `2e1` e Revisione `1e0`: errori sotto entrambi i campi, focus su Quantità, testi conservati senza conversione in 20 e 1 e nessun POST a work-orders in Network |

Punto 2 completato con le conferme 2a–2i sulla revisione sopra e i test isolati già registrati. Creazione, dettaglio e persistenza del punto 3 sono registrati nella sezione seguente. Linux/Federico resta da verificare.


Osservazione di Davide durante le prove di validazione: occasionalmente, incollando valori nei campi, sembra comparire uno spazio iniziale; la possibile dipendenza dal testo copiato è un’ipotesi, non una causa accertata. Non viene registrato un difetto aggiuntivo come riprodotto né introdotta una normalizzazione automatica. Nei controlli successivi di lunghezza isolare il caso usando la sequenza prevista senza spazi; eventuali ulteriori osservazioni restano distinte dagli esiti dei test.


### Creazione e dettaglio Windows — 12 dicembre 2026

Revisione della prova: `722365e1a92bc9221b45b17ae5181264393dccaf`, frontend identico a c1e6629. Esiti confermati personalmente da Davide; Linux/Federico resta da verificare.

| Gruppo | Esito confermato personalmente da Davide |
| --- | --- |
| 3a · Creazione e doppio clic | Con i dati del caso SPEC-DEMO-026/revisione 1, QUOTE-DEMO-026 e quantità 20, Davide conferma doppio clic rapido su Crea commessa con un solo POST a work-orders, HTTP 201, conferma «Commessa salvata» e apertura del dettaglio. ID restituito `b93ce3e8-c06d-49c3-af05-ae95d9e07c03`, codice `PF-T06-W01`, quantità 20, stato CREATED |
| 3a · Osservazione sulla lettura | Davide segnala in Network una lettura annullata seguita da una lettura con HTTP 200, senza problemi visibili nell’interfaccia. È compatibile con StrictMode dello sviluppo e con l’annullamento dell’effetto precedente; non viene dichiarata misurata la causa della singola cancellazione. Il POST resta uno solo come confermato sopra |
| 3b · Dettaglio completo | Davide conferma SPEC-DEMO-026/revisione 1, titolo Supporto dimostrativo, materiale MAT-DEMO-AL, tolleranze ±0,1 mm; operazioni ordinate 1 · CUT — Taglio del grezzo, 2 · DRILL — Foratura; QUOTE-DEMO-026 con stato ACCEPTED e quantità 20. Creata il `2026-12-12T17:42:08.246513Z · UTC`. Tutti i valori attesi e l’ordine delle operazioni sono confermati per la commessa b93ce3e8-c06d-49c3-af05-ae95d9e07c03 |
| 3c · Ricerca per ID | Davide conferma il percorso Cerca un’altra commessa → inserimento di `b93ce3e8-c06d-49c3-af05-ae95d9e07c03` → Cerca per ID, con apertura del dettaglio dello stesso ID, codice PF-T06-W01 e dati invariati. In Network la lettura GET si conclude con HTTP 200 |
| 3d · Collegamento diretto | Davide conferma l’apertura della commessa in una nuova scheda: URL con UUID `b93ce3e8-c06d-49c3-af05-ae95d9e07c03` senza parametri OAuth, nome e ruolo production visibili, tutti i dati invariati e createdAt `2026-12-12T17:42:08.246513Z · UTC`. Risposta HTTP 200 |
| 3e · Refresh del dettaglio creato | Davide conferma dopo F5 lo stesso UUID b93ce3e8-c06d-49c3-af05-ae95d9e07c03 nell’URL senza parametri OAuth, nome e ruolo production visibili, tutti i dati invariati incluso createdAt `2026-12-12T17:42:08.246513Z · UTC` e lettura GET conclusa con HTTP 200. Nessuna schermata bianca o ciclo di reindirizzamento |
| 3f · Rilettura dopo riavvio | Dopo il riavvio del solo processo Produzione, Davide conferma F5 sul dettaglio con lo stesso ID b93ce3e8-c06d-49c3-af05-ae95d9e07c03, codice PF-T06-W01, tutti i dati invariati, createdAt `2026-12-12T17:42:08.246513Z · UTC` e lettura GET conclusa con HTTP 200. La commessa creata prima del riavvio è nuovamente leggibile dallo stesso database |

Preparazione tecnica della rilettura dopo riavvio, distinta dalle conferme personali: identificato il processo Java sulla porta 8080, PID 21780, e verificati percorso e SHA-256 del JAR invariato. Arrestato solo quel processo e avviato lo stesso JAR: nuovo PID Produzione 30636, health HTTP 200. Frontend invariato sul PID 8144; Keycloak dce51792fb48 e PostgreSQL 7622055a4fec ancora healthy con le stesse identità e volume protoforge-tsk05_production-data conservato. Nessun container riavviato o ricreato, nessun reimport e nessun volume rimosso. Questi riscontri tecnici attestano il solo riavvio del processo; la rilettura personale successiva è registrata separatamente nel gruppo 3f.

Punto 3 del piano completato con le conferme 3a–3f su 722365e. Gli esiti del punto 4 sono registrati nella sezione seguente; nessuna verifica dei casi ancora pendenti è anticipata.


### Errori applicativi Windows — 12 dicembre 2026

Revisione delle prove: `722365e1a92bc9221b45b17ae5181264393dccaf`, frontend identico a c1e6629. Esiti confermati personalmente da Davide; Linux/Federico resta da verificare. Il 400 server generico è verificato dai test isolati: il modulo non invia i dati che falliscono la validazione locale.

| Gruppo | Esito confermato personalmente da Davide |
| --- | --- |
| 4a · Codice duplicato | Ripetendo il codice PF-T06-W01 con quantità 20, SPEC-DEMO-026/revisione 1 e QUOTE-DEMO-026, Davide conferma POST con HTTP 409, messaggio «Codice già presente», campi conservati e permanenza sul modulo. Non compare una nuova conferma «Commessa salvata» |
| 4b · Preventivo rifiutato | Con codice PF-T06-W02, quantità 20, SPEC-DEMO-026/revisione 1 e QUOTE-DEMO-REJECTED, Davide conferma POST con HTTP 422, messaggio «Prerequisiti non utilizzabili», campi conservati e nessuna conferma di salvataggio |
| 4c · Specifica non approvata | Con codice PF-T06-W03, quantità 20, SPEC-DEMO-DRAFT/revisione 1 e QUOTE-DEMO-DRAFT, Davide conferma POST con HTTP 422, messaggio «Prerequisiti non utilizzabili», campi conservati e nessuna conferma di salvataggio |
| 4d · Quantità incoerente | Con codice PF-T06-W04, quantità 19, SPEC-DEMO-026/revisione 1 e QUOTE-DEMO-026, Davide conferma POST con HTTP 422, messaggio «Prerequisiti non utilizzabili», campi conservati e nessuna conferma di salvataggio |
| 4e · UUID assente dalla ricerca | Cercando `ca65d948-0701-4a81-83b8-aa7982d92a10` dal modulo di ricerca, Davide conferma GET con HTTP 404, messaggio «Commessa non trovata», nome e ruolo ancora visibili, nessun nuovo login e nessuna schermata bianca |

Punto 4 completato con le conferme 4a–4e su 722365e. Il 400 generico resta attribuito ai test isolati, non a una richiesta manuale del browser. Ruoli e sessione del punto 5 sono documentati nella sezione seguente.


### Ruoli e sessione Windows — 12 dicembre 2026

Revisione delle prove: `722365e1a92bc9221b45b17ae5181264393dccaf`, frontend identico a c1e6629. Esiti confermati personalmente da Davide; Linux/Federico resta da verificare.

| Gruppo | Esito confermato personalmente da Davide |
| --- | --- |
| 5a · Cambio account e diagnostica viewer | Davide conferma Esci con ritorno alla homepage senza nome/ruolo, nuovo accesso come viewer-demo e Diagnostica con «Accesso negato», HTTP 403, nome del viewer visibile e ruolo «Nessun ruolo production». Nessun nuovo login o redirect automatico nei 15 secondi di osservazione |
| 5b · Creazione negata al viewer | Davide conferma i link Commesse e Nuova commessa visibili al viewer e l’invio con PF-T06-W05, quantità 20, SPEC-DEMO-026/revisione 1 e QUOTE-DEMO-026: POST con HTTP 403, «Accesso negato», campi e identità del viewer conservati, nessun nuovo login e nessuna conferma di salvataggio |
| 5c · Lettura negata al viewer | Cercando la commessa esistente b93ce3e8-c06d-49c3-af05-ae95d9e07c03 come viewer-demo, Davide conferma GET con HTTP 403, «Accesso negato», identità del viewer ancora visibile, nessun dato della commessa mostrato e nessun nuovo login automatico |
| 5d · Primo tentativo di scadenza | **Parziale, 401 non confermato.** Davide riferisce di aver atteso 7 minuti e premuto Rileggi commessa; l’interfaccia gli ha chiesto di riaccedere. Ha premuto il pulsante di riaccesso e, autenticato, ha ottenuto di nuovo HTTP 403. Non ha verificato in Network lo status della richiesta precedente al riaccesso; l’intervallo di 15 secondi senza azioni automatiche non è attestato. Sono confermati la richiesta di nuovo accesso e il recupero tramite clic esplicito, non un 401 osservato o la sua causa |
| 5e · Preparazione della ripetizione | Davide conferma di essere sul dettaglio della commessa come viewer con «Accesso negato», Preserve log attivo, filtro work-orders e GET 403 individuato nella colonna Status/Stato di Network. Questa conferma prepara la seconda attesa; non attesta ancora un 401 o i 15 secondi senza automatismi |
| 5f · HTTP 401 e assenza di automatismi | Nella seconda prova preparata in 5e, Davide conferma esplicitamente HTTP 401 in Network; nei 15 secondi successivi nessun login, redirect o nuova richiesta automatica. Non ha premuto Accedi di nuovo. Questo è l’esito positivo del controllo richiesto; il tentativo parziale 5d resta conservato separatamente |
| 5g · Rientro produzione | Davide conferma il rientro come production-demo, con nome e ruolo production visibili e Diagnostica con HTTP 200, prima della prova di PostgreSQL spento |

Punto 5 completato con le conferme 5a–5g su 722365e. Il 401 è stato osservato nella sessione viewer, dopo i 403, anziché nella sessione production indicata nel piano: verifica la gestione comune della sessione scaduta, indipendente dal ruolo. Non viene attestata una seconda prova manuale di scadenza come production. Guasti e accessibilità sono documentati nelle sezioni seguenti; Linux/Federico resta pendente.


### Guasti e recupero Windows — 12 dicembre 2026

Revisione delle prove: `722365e1a92bc9221b45b17ae5181264393dccaf`, frontend identico a c1e6629. Preparazione dell’account production-demo confermata da Davide in 5g. I riscontri tecnici di arresto/ripristino dei servizi sono distinti dai risultati personali del browser. Linux/Federico resta da verificare.

Preparazione tecnica del caso PostgreSQL indisponibile: verificato il container `7622055a4fec810718303f2bd7eb27a55c2ea55ac079d6280b8b2f649ace93b2`, progetto protoforge-tsk05, e arrestato soltanto quel container, passato a exited durante la prova. Volume protoforge-tsk05_production-data conservato. Keycloak dce51792fb48 resta healthy; frontend sul PID 8144 e Produzione sul PID 30636 restano in ascolto, con health Produzione HTTP 200. Nessuna ricreazione, modifica al realm o rimozione di volumi. Sono riscontri tecnici distinti dall’esito personale della richiesta applicativa, registrato in 6a.

| Gruppo | Esito confermato personalmente da Davide |
| --- | --- |
| 6a · PostgreSQL indisponibile | Con il solo PostgreSQL TSK-05 fermo e cercando la commessa esistente b93ce3e8-c06d-49c3-af05-ae95d9e07c03 come production-demo, Davide conferma GET con HTTP 503, messaggio «Database non disponibile», nome e ruolo production ancora visibili e nessuna schermata bianca |
| 6b · Recupero PostgreSQL | Dopo il ripristino dello stesso container e senza riavviare Produzione, Davide conferma Rileggi commessa con GET HTTP 200, errore scomparso e dettaglio PF-T06-W01 con dati invariati, incluso createdAt `2026-12-12T17:42:08.246513Z · UTC` |
| 6c · Produzione indisponibile | Con il solo processo Produzione fermo e dopo F5 sul dettaglio, Davide conferma GET con HTTP 502, messaggio «Produzione non è raggiungibile» distinto dal database indisponibile, nome e ruolo production visibili e nessuna schermata bianca |
| 6d · Status reale della Diagnostica | Durante lo stesso arresto di Produzione, Davide conferma il GET diagnostics con HTTP 502 in Network e HTTP 502 mostrato nella pagina, messaggio di Produzione non raggiungibile e identità conservata. I due status coincidono |
| 6e · Recupero della Diagnostica | Dopo il riavvio di Produzione, Davide conferma Ripeti la verifica con HTTP 200 sia in Network sia nella pagina, collegamento riuscito, errore scomparso e identità production conservata |
| 6f · Recupero della commessa | Dopo il ripristino di Produzione, Davide conferma ricerca dell’ID b93ce3e8-c06d-49c3-af05-ae95d9e07c03 con GET HTTP 200, dettaglio PF-T06-W01 e dati invariati, incluso createdAt `2026-12-12T17:42:08.246513Z · UTC` |

Ripristino tecnico di PostgreSQL: avviato lo stesso container 7622055a4fec810718303f2bd7eb27a55c2ea55ac079d6280b8b2f649ace93b2, ora running/healthy, con volume protoforge-tsk05_production-data invariato. Keycloak conserva ID dce51792fb48 e stato healthy; frontend PID 8144 e Produzione PID 30636 restano gli stessi. Nessuna ricreazione o rimozione di volumi e nessun riavvio del processo Produzione per questo ripristino.

Il recupero personale di PostgreSQL è confermato in 6b.

Preparazione tecnica del caso Produzione indisponibile: verificati il PID 30636 sulla porta 8080 e il percorso del JAR della prova; arrestato soltanto quel processo e verificata l’assenza di un listener sulla porta 8080. Frontend PID 8144 ancora in ascolto e HTTP 200; Keycloak dce51792fb48 e PostgreSQL 7622055a4fec ancora healthy. Nessun container arrestato o ricreato per questo caso, volume conservato. L’esito applicativo del proxy è attestato separatamente nei gruppi 6c–6d.

Il 502 del dettaglio e la corrispondenza dello status diagnostico sono confermati in 6c–6d.

Ripristino tecnico di Produzione: verificata libera la porta 8080, PostgreSQL healthy e SHA-256 del JAR invariato `28a6c653eafb12dcd9f3f0daf94131709749707b62cde151908595beb086ba66`. Riavviato lo stesso JAR con lo stesso Java; nuovo PID Produzione 21440, health HTTP 200. Frontend PID 8144 e container Keycloak dce51792fb48/PostgreSQL 7622055a4fec invariati e attivi, nessun intervento sui volumi. Il recupero personale nell’interfaccia è attestato separatamente nei gruppi 6e–6f.

Punto 6 completato con le conferme 6a–6f su 722365e; corrispondenza dello status diagnostico 502/200 confermata in 6d–6e. Le conferme del punto 7 sono registrate sotto.


### Accessibilità e console Windows — 12 dicembre 2026

Revisione delle prove: `722365e1a92bc9221b45b17ae5181264393dccaf`, frontend identico a c1e6629. Esiti confermati personalmente da Davide; Linux/Federico resta da verificare. La diagnostica con status reale 502/200 è già confermata nei gruppi 6d–6e.

| Gruppo | Esito confermato personalmente da Davide |
| --- | --- |
| 7a · Tastiera | Davide conferma navigazione con Tab, Shift+Tab e Invio: link Vai al contenuto visibile al focus e funzionante, percorso Commesse → Nuova commessa tramite link da tastiera, cinque campi e pulsante Crea commessa raggiungibili con focus visibile e senza blocchi. Invio del modulo vuoto con Invio: cinque errori obbligatori, focus su Codice commessa e nessun POST |
| 7b · Layout a 320 px | Davide conferma a larghezza 320 px tutte e tre le pagine ricerca, creazione e dettaglio utilizzabili: menu e azioni raggiungibili, campi e dati leggibili, nessuna sovrapposizione e nessuno scorrimento orizzontale della pagina |
| 7c · Console | Davide conferma diagnostica, ricerca della commessa esistente e invio del modulo con campi vuoti, senza ricaricare la pagina: nessun errore JavaScript dell’applicazione e nessuna informazione sensibile rilevata nella Console |

Controllo tecnico separato sui soli otto log temporanei creati per Vite e Produzione (avvio e due riavvii): ricerca di stringhe con struttura JWT, 0 corrispondenze in ciascun file, senza riportarne il contenuto. Questo controllo non viene attribuito a Davide e non sostituisce la verifica personale della console.

Punto 7 completato con le conferme 7a–7c su 722365e. I sette punti del piano manuale Windows sono completati, con la variante di account del controllo 401 dichiarata sopra. Il rilievo iniziale dell’UUID e il primo tentativo parziale di scadenza restano conservati, insieme alle ripetizioni positive.


### Consegna alla revisione applicativa — 12 dicembre 2026

Le evidenze Windows della matrice sono complete: controlli automatici sulla revisione correttiva c1e6629 e prove personali sui rispettivi SHA indicati sopra, senza trasferire esiti a Linux. La consegna documentale conserva esattamente il frontend c1e6629 provato nel browser su 722365e. Nessuna nuova modifica applicativa dopo le conferme di Davide.

La PR #22 riporta l’head effettivo della consegna e gli esiti della nuova esecuzione dei quattro controlli automatici su quell’head, con versioni, exit code e conteggio dei test. La ripetizione finale usa la stessa toolchain Windows e confronta nuovamente manifest, pin e hash del lockfile con e0aa453; npm ci non viene ripetuto perché dipendenze già installate e lockfile invariato. La guida development contiene i comandi Linux e PowerShell per il modulo e le verifiche.

Stato **In revisione**: consegna alla review applicativa di Federico, con tutte le colonne Linux ancora **Da verificare**. La review dovrà ripetere su Linux i controlli automatici e i sette punti manuali, registrando la propria revisione e gli eventuali rilievi; nessuna approvazione applicativa o integrazione è attestata qui. Nessun nuovo test Maven, Postman o smoke backend: API e backend restano invariati. Nessun HAR, screenshot o valore sensibile acquisito; browser/versione non annotati durante la prova personale. L’osservazione sullo spazio incollato resta priva di una causa riprodotta.

Controlli documentali finali: 34 file nell’ambito, quattro Markdown; 69 collegamenti relativi/ancore risolti e 18 tabelle con 155 righe coerenti; dodici criteri e colonne Linux invariati rispetto alla preparazione. Frontend identico a c1e6629 e diff senza errori di spaziatura. La consegna modifica soltanto frontend e i quattro documenti pertinenti già previsti. Contratti, backend, realm, Postman, smoke, dipendenze e versioni comuni restano invariati. Nessun reimport, ricreazione di container o volume rimosso; i recuperi sono documentati sopra. Nessun merge eseguito: chiusura e integrazione restano passaggi successivi.

### Evidenze Linux di Federico — 13 dicembre 2026

Fonte: [rapporto Linux di Federico](https://github.com/Frero0/ProtoForge/pull/22#issuecomment-7676293785), riferito a **8396f44b62f39079e4198aa3a2c39e15d22776fc**, merge-base e0aa4535d34d94ad8833664278e769bd58d054c5. Gli esiti sono dichiarati da Federico sul suo PC, non nuove esecuzioni Windows né prove ripetute su questa revisione documentale. La colonna Linux della matrice registra i dodici criteri superati con i limiti del rapporto; la colonna Windows conserva le attribuzioni precedenti.

Ambiente dichiarato: Ubuntu 26.04.1 LTS x86_64; Node 26.15.0/npm 12.2.3 tramite fnm 1.39.0 attivato soltanto nel terminale; OpenJDK 25.0.4.1; Docker Engine 29.1.3 e Compose 2.40.3. **Prove personali nel browser: Firefox 162.0**. Chrome 159 headless è usato esclusivamente per i controlli automatici di supporto indicati sotto. Worktree detached separato dal clone e stack TSK-05 isolato preesistente protoforge-tsk05-linux: container riavviati senza ricrearli, import del realm saltato e volume conservato. Produzione compilata con ./mvnw -B -DskipTests package, poi avviata con java -jar; frontend con npm run dev.

| Comando Linux in frontend/ | Exit ed esito dichiarati da Federico |
| --- | --- |
| npm ci --no-audit --no-fund | 0; 194 pacchetti |
| npm run lint | 0 |
| npm run typecheck | 0 |
| npm test | 0; **221 test in 9 file, 0 falliti e 0 saltati**; nessun .skip, .only o .todo nei sorgenti |
| npm run build | 0; fixture assenti dal bundle, salvo i placeholder consentiti |

Manifest invariato e lockfile con SHA-256 uguale tra base e head e prima/dopo npm ci: nel rapporto è abbreviato in 3821a6ed…f90c, corrispondente all’hash completo già registrato nelle evidenze Windows. Stato Git dichiarato pulito dopo i comandi.

**Conferme personali Firefox.** Federico dichiara completati i sette punti manuali: navigazione, route protette, ricerca e pagina sconosciuta; ritorno dal login e F5 con URL pulito, ID malformato locale senza GET; validazione, errori sotto i campi, focus e zero POST per input non validi. Provati anche -1, massimo intero 2147483647 e codice di 32 caratteri. La commessa effettivamente creata usa **PF-026**, anziché il codice pianificato PF-T06-L01, con SPEC-DEMO-026/revisione 1, QUOTE-DEMO-026 e quantità 20: un solo POST 201 al doppio clic, corpo di cinque campi con numeri JSON, conferma successiva al 201, ID **537fd0b7-f5f0-4128-8d49-2e84798c8ad2**. Un precedente POST 401 da sessione scaduta è seguito da nuovo accesso e reinvio manuale; non è una creazione riuscita. Dettaglio completo, operazioni ordinate e UTC esplicito; dati e createdAt **2026-12-13T13:41:24.257506Z** invariati da collegamento, F5, riavvio del solo Produzione e riavvio completo del PC/container.

Risposte personali reali: 409 riusando PF-026; 422 per QUOTE-DEMO-REJECTED, SPEC-DEMO-DRAFT/QUOTE-DEMO-DRAFT e quantità 19; 404 per UUID assente, senza false conferme. Viewer con POST/GET 403 e sessione conservata; production con token scaduto dopo circa sette minuti, 401 e «Sessione terminata», nessun ciclo o reinvio, nuovo accesso esplicito che torna al modulo. PostgreSQL fermato da solo dà 503 DATABASE_UNAVAILABLE e ripristino dello stesso container dà 200 senza riavviare Produzione; Produzione fermato da solo dà 502 proxy, anche in Diagnostica, e dopo il riavvio 200. Tastiera, skip link, ordine Tab e focus verificati; Invio del modulo vuoto porta al primo campo. A 320 px nessuno scorrimento orizzontale su ricerca, modulo, dettaglio e diagnostica; Console con soli messaggi informativi Vite/React, Local Storage e Session Storage vuoti, nessun token nelle evidenze.

**Verifiche di supporto, distinte dalle prove personali.** Tramite API attraverso il proxy: 403/403/200, token alterato o assente con 401, token reale dopo 400 secondi con 401. Ripetizione automatica con Chrome headless a 320 px sulle quattro pagine: contenuto largo quanto la parte visibile e stesso ordine Tab. Review del client e test isolati verificano confinamento del bearer, redirect vietati, status Problem distinto dallo status HTTP, destinazioni ingannevoli, fixture lette dal contratto ed esiti simulati. Queste verifiche non vengono attribuite alla navigazione personale Firefox.

**Limiti del rapporto.** Solo simulati, senza prova manuale nel browser: 400 server generico, 415, risposta non conforme, rete o timeout dopo POST ed esito incerto. Rifiuti dell’allowlist verificati nei test, senza alterare manualmente il callback. Nessun test Maven backend rieseguito: JAR costruito con -DskipTests e backend invariato. GET annullato NS_BINDING_ABORTED prima del 200 attribuito nel rapporto al doppio montaggio di sviluppo React. Il riavvio del PC tra punti 4 e 5 conserva stack e dati; nel database è creata solo PF-026, mentre PF-T06-L02–L06 hanno ricevuto 422, 403 o 401 e non sono stati salvati.

### Recepimento della review — 13 dicembre 2026

Fonte: [review CHANGES_REQUESTED di Federico](https://github.com/Frero0/ProtoForge/pull/22#pullrequestreview-6320996242) su 8396f44. Federico dichiara conformità alle decisioni della scheda e nessun bloccante funzionale; richiede la correzione dei primi due rilievi e il ricontrollo del nuovo head. I due rilievi non bloccanti sono recepiti come segue.

| Rilievo | Recepimento ed esito |
| --- | --- |
| 1 · Percorso personale nella presa in carico | Sostituito con «worktree separato fuori dal clone». Controllate scheda, STATE, BOARD e development: nessun altro percorso o identificativo personale; conservati nominativi dei responsabili, account demo, riferimenti pubblici e comandi di sviluppo pertinenti |
| 2 · Colonna Linux e limiti | Compilati i dodici esiti Linux dal rapporto su 8396f44, codice reale PF-026 e collegamento alla fonte. Registrati ambiente/comandi e attribuzione delle conferme personali Firefox, separati da API tramite proxy e controlli headless. 400 e altri esiti solo simulati restano espliciti; colonna Windows invariata |
| 3 · Esito di un POST durante un guasto | Seguito per TSK-08 registrato nel paragrafo sotto; nessun cambiamento di comportamento in TSK-06 |
| 4 · Commento su $ | Corretto soltanto il commento di matches in frontend/src/workOrders/model.ts: senza flag m, $ indica la fine dell’input. Il confronto dell’intera corrispondenza resta invariato; nessun codice eseguibile o test modificato |

**Seguito per TSK-08.** Per un POST, il mancato salvataggio associato a un 502 del proxy o a un 503 è certo soltanto se Produzione o il database erano già indisponibili prima dell’invio. Se il servizio cade dopo l’inoltro o il 503 nasce durante il salvataggio/commit, l’esito è incerto: in TSK-08 valutare questa classificazione per la riserva, dove un reinvio ha effetti più rilevanti. Il limite corrente di TSK-06 è accettato dalla review, perché un reinvio della commessa riceve al massimo un 409. Nessuna modifica al client, ai messaggi o al comportamento di TSK-06 per questo seguito.

Il recepimento parte da 8396f44 sullo stesso branch e worktree, con origin/main e0aa453 verificati tramite fetch. Il diff ammesso comprende soltanto Markdown e una riga di commento in model.ts. La consegna prevede sul nuovo head npm run lint, npm run typecheck, npm test e npm run build su Windows, confronto dell’hash del lockfile e git diff --check; SHA ed esiti effettivi della ripetizione sono riportati nel commento di consegna della PR. Nessuna nuova prova manuale o modifica ai servizi è richiesta per questo diff.

TSK-06 resta **In revisione**, con evidenze Windows e Linux registrate. Approvazione finale del nuovo head e integrazione sono le condizioni ancora necessarie alla chiusura; questa registrazione non attesta tali passaggi né dichiara Conclusa l’attività. Il recepimento e i limiti restano documentati anche dopo l’integrazione, senza una PR aggiuntiva per riscriverne lo stato storico.


### Chiusura documentale — 13 dicembre 2026

Responsabile **Davide**, revisore **Federico**. Il branch docs/tsk-06-chiusura parte da origin/main **c61cc9ab455ac8f4030a26283ec446aa887b7ef7**, verificato con fetch e identico alla revisione attesa, in un **worktree separato fuori dal clone**. Checkout, modifiche locali, branch e altri worktree sono conservati. Il piano documentale comprende verifica di approvazione e squash, aggiornamento dei cinque Markdown pertinenti e controlli di ambito, collegamenti, tabelle e conservazione esatta dei criteri e delle evidenze.

La [PR #22](https://github.com/Frero0/ProtoForge/pull/22) è approvata da Federico su **b9af9f120b169bf1f1e71fed696ba09f261036cc**, nella [review 6321045930](https://github.com/Frero0/ProtoForge/pull/22#pullrequestreview-6321045930). Il ricontrollo finale conferma il recepimento dei quattro rilievi e l’assenza di bloccanti; il codice eseguibile è identico a quello provato su Linux in 8396f44. Gli esiti Windows sul nuovo head sono nel [commento di consegna](https://github.com/Frero0/ProtoForge/pull/22#issuecomment-7676438142); evidenze e limiti Linux sono nel [rapporto di Federico](https://github.com/Frero0/ProtoForge/pull/22#issuecomment-7676293785) e nelle sezioni precedenti.

Integrazione applicativa verificata indipendentemente dallo stato della PR: squash **c61cc9ab455ac8f4030a26283ec446aa887b7ef7**, con unico parent **e0aa4535d34d94ad8833664278e769bd58d054c5**. Il suo albero e quello dell’head approvato b9af9f1 sono entrambi **10abab2a98aa24a873e6340d7e5552ecab632cea**. L’identità dell’albero conferma che il contenuto integrato coincide con quello approvato.

Questa registrazione porta TSK-06 **Conclusa** nel registro e nei documenti di stato, conseguentemente all’applicativo approvato e integrato. Prima dell’integrazione della relativa PR documentale, la registrazione Conclusa è proposta e soggetta alla review di Federico; con l’integrazione diventa corrente, senza PR di stato successive. La chiusura applicativa già verificata e l’integrazione della sua registrazione documentale sono passaggi distinti.

La chiusura modifica soltanto i cinque Markdown previsti: nessuna variazione al codice, ai criteri o alle colonne di evidenza. Storia, prove Windows/Linux e limiti restano invariati e attribuiti alle rispettive persone e revisioni. In questa PR non sono eseguiti nuovi test applicativi né avviati o arrestati servizi/container; non sono necessarie nuove installazioni o prove browser.

La fase 5 prosegue con la preparazione separata di TSK-07 secondo la sequenza, responsabile Federico e revisore Davide; questa chiusura non crea la sua scheda o riga del registro. Restano i seguiti engines/engine-strict e plugin react-hooks per TSK-07, e la classificazione dell’esito incerto di un POST con 502/503 insorti dopo l’inoltro per TSK-08, già registrata nel recepimento della review sopra. Moodle, A03 e PR2 del 18 dicembre restano questioni separate.

Controlli documentali della chiusura: soltanto i cinque Markdown ammessi; 107 collegamenti relativi/ancore risolti e 19 tabelle con 174 righe coerenti; confronto esatto dei dodici criteri e delle colonne di evidenza con c61cc9a, senza differenze. Storia precedente invariata, nessun percorso personale aggiunto e git diff --check pulito.
