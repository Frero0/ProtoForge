---
stato_documento: in-corso
aggiornato: 2026-12-13
---
# TSK-08 — Riserva materiali nel browser

## Risultato e riferimenti

Nella fase 5 «Interfaccia e CI» della [sequenza](../project-sequence.md#5--interfaccia-e-ci), questa attività completa il percorso della commessa con la sezione **Riserva materiali**. La persona richiede l'intero fabbisogno, distingue una conferma da un rifiuto o da un esito ancora incerto e può recuperare o rilasciare il tentativo tramite Produzione. Riservare impegna materiali: non li consuma, non pianifica né avvia lavorazioni.

Riferimenti: [US02 AC02-02/03](../requirements/US02.md), [TSK-04](TSK-04-material-reservations.md), [contratto](../../contracts/material-reservations/README.md), [OpenAPI](../../contracts/material-reservations/material-reservations-v1.openapi.json) e [dataset](../../contracts/material-reservations/material-reservations-demo-data.json); [ADR-0005 Accettato](../adr/0005-riserva-materiali-proposta.md) e [ADR-0006 Accettata](../adr/0006-base-frontend-proposta.md); [TSK-05](TSK-05-react-base-local-login.md), [TSK-06](TSK-06-work-order-form-detail.md) e relativo [seguito della review](TSK-06-work-order-form-detail.md#recepimento-della-review--13-dicembre-2026). Si usano esclusivamente le API esistenti di Produzione.

Responsabile e autore **Davide**, revisore **Federico**; assegnazione e stato autorevoli nel [registro](BOARD.md). **Pronta decorre dall'integrazione della preparazione**, dopo la review di Federico su ambito, scelte e criteri; prima dell'integrazione la registrazione resta proposta. La preparazione non avvia l'implementazione e non certifica alcun criterio applicativo. Non occorrono PR di stato successive per rendere corrente questa registrazione.

## Ambito

L'esecuzione applicativa, dopo l'integrazione della preparazione, comprende:

- Nel [dettaglio commessa](../../frontend/src/pages/WorkOrderDetail.tsx), sezione «Riserva materiali» con richiesta esplicita e collegamento al tentativo noto. Route protetta `/commesse/:orderId/riserve/:requestId`, con ritorno al dettaglio della stessa commessa e collegamento conservabile per rilettura e F5.
- Validazione di entrambi gli UUID prima della guardia di sessione: ID malformato respinto localmente senza login e senza API, anche da URL diretto. Estendere l'[allowlist del ritorno](../../frontend/src/routing.ts) alla sola nuova forma con due UUID validi, conservando i percorsi già ammessi e il fallback `/diagnostica`. Rifiutare URL assoluti, `//`, backslash, codifiche e percorsi estranei.
- Azioni esplicite: richiedi, rileggi, riconcilia, rilascia totalmente con conferma, nuovo tentativo dopo chiusura. Riconciliare chiede a Produzione di recuperare una decisione incerta: una GET locale mostra soltanto l'ultimo stato salvato e non esegue quel recupero.
- Estensione dell'[unico client HTTP](../../frontend/src/api/client.ts) con header `Idempotency-Key`, PUT JSON, campi `requestId`, `blockingRequestId` e `decision` del Problem, oltre a `code`, status del Problem e status HTTP effettivo già distinti. Validare risposte e associazione commessa/tentativo prima di usarle; costruire percorsi locali da UUID validati, senza seguire URL arbitrari del Problem o di `Location`.
- Tipi e regole TypeScript derivati dal contratto, componenti React e CSS Modules secondo le convenzioni esistenti. Test con Vitest/Testing Library e trasporto simulato già iniettato nel client; fixture lette direttamente da `contracts/`, senza copie o nuove librerie.

### Operazioni e tempi del client

Il prefisso comune è `/api/production/work-orders/{orderId}/material-reservations`. Tutti i comandi inviano soltanto `{}` con `Content-Type: application/json`: quantità e approvazioni non provengono dal browser.

| Operazione | Metodo e percorso dopo il prefisso | Timeout frontend | Risultato previsto dal contratto |
| --- | --- | --- | --- |
| Richiesta o replay | POST al prefisso, con `Idempotency-Key` UUID | 15 s | 201 RESERVED; 200 replay RESERVED o RELEASED; 202 non concluso; rifiuti 409/422 |
| Rilettura | GET `/{requestId}` | 10 s | 200 con stato locale, anche UNKNOWN o REJECTED |
| Riconciliazione | POST `/{requestId}/reconcile` | 20 s | 200 RESERVED, REJECTED o RELEASED; 202 UNKNOWN o RELEASE_PENDING |
| Rilascio totale | PUT `/{requestId}/release` | 15 s | 200 RELEASED; 202 RELEASE_PENDING; 409 RESERVATION_NOT_ACTIVE |

I timeout sono selezionabili per operazione nel client unico: le nuove opzioni si applicano alle riserve, preservando i valori predefiniti e il comportamento degli utilizzatori TSK-06. I budget frontend lasciano margine ai budget backend già concordati (10 s ordinario, 15 s reconcile); non promettono convergenza. Restano bearer soltanto su `/api/production/` della stessa origine, rifiuto dei redirect HTTP del trasporto, token solo in memoria e nessun rinnovo automatico.

### Dati e identità del tentativo

Mostrare lo stato locale `status`, l'intenzione `intent`, `requestId` e il collegamento al tentativo; il fabbisogno `demand` con specifica/revisione, revisione ricetta, quantità commessa, quantità per manufatto e totali per codice materiale/unità. Presentare quantità decimali canoniche senza conversioni in float e tempi con UTC esplicito. `lastObserved` è l'ultima decisione ricevuta, non una disponibilità corrente: in UNKNOWN o RELEASE_PENDING non sostituisce lo stato locale con una falsa conferma. Non ricalcolare il fabbisogno dalle fixture né aggiungere campi a WorkOrder, che conserva il comportamento di TSK-06.

Una chiave di idempotenza riconosce le ripetizioni dello stesso comando senza duplicarne gli effetti. Il suo ciclo nel browser è il seguente:

1. Nasce solo da un comando esplicito di richiesta o nuovo tentativo; nessuna generazione al mount, al login, in una GET o durante F5.
2. Salvarla in `localStorage`, associata alla commessa, **prima dell'invio**. Se il salvataggio non riesce, mostrare il problema senza inviare un comando la cui identità andrebbe persa. Conservare il collegamento e, quando noto, il `requestId` associato; non memorizzare token o credenziali.
3. Riutilizzarla dopo timeout, errore, 401 e reload; non cambiarla perché è trascorso tempo o è fallita la rete. Le azioni su un tentativo noto mantengono lo stesso `requestId`; la chiave cliente e il `requestId` generato da Produzione sono identità distinte.
4. Scartarla soltanto dopo un esito valido REJECTED o RELEASED del tentativo associato, oppure `IDEMPOTENCY_KEY_REUSED`. Il solo scarto non invia nulla: una nuova chiave nasce al successivo comando esplicito. Un rifiuto certo non si rivaluta con il replay della vecchia chiave.
5. Se il browser ha perso la chiave, un comando esplicito ne crea e salva una nuova. Con un tentativo attivo Produzione restituisce 409 `ACTIVE_RESERVATION_EXISTS` senza `decision`: aprire quello bloccante. Senza tentativo attivo il comando può creare una nuova riserva. La storia chiusa non è recuperabile senza il collegamento al relativo tentativo, perché non esiste un elenco o una ricerca dei tentativi: dichiarare questo limite nell'interfaccia.

Il doppio clic e gli invii ravvicinati durante un'operazione producono una sola richiesta, con guardia sincrona oltre allo stato disabilitato del pulsante. Nessuna mutazione viene avviata da effetti React, dal ritorno dal login o dalla riapertura di una pagina. Evitare che risposte obsolete sovrascrivano la vista di un altro tentativo o uno stato più recente.

## Esclusioni

La preparazione modifica soltanto questa scheda, la riga TSK-08 e il suo paragrafo nel BOARD, un punto nuovo TSK-08 in STATE e la riga TSK-08 in INDEX. In STATE il punto che cita TSK-07 e «Prossima azione» restano intatti. Solo Markdown, nessun servizio, installazione o verifica applicativa in questa consegna.

L'implementazione successiva è limitata a `frontend/` e documenti pertinenti. Esclusi `.github/`, `frontend/package.json`, `frontend/package-lock.json`, `frontend/.npmrc`, `frontend/eslint.config.js` e tutti i `pom.xml`, riservati a TSK-07; nessuna nuova dipendenza o variazione della toolchain. Esclusi backend, contratti, realm, Postman e smoke; chiamate browser a Magazzino, giacenze, elenco tentativi, riserve parziali, quantità inserite a mano, polling, retry o reconcile automatici. Nessuna verifica con Magazzino sullo stato RESERVED; nessun pulsante di riconciliazione per tale stato. Pianificazione e avanzamento restano TSK-09. Nessun nuovo ADR.

## Dipendenze e decisioni

TSK-04, TSK-05 e TSK-06 sono Concluse nel registro: API della riserva, login locale e dettaglio commessa sono disponibili. Le scelte seguenti, confermate da Davide il 13 dicembre 2026, completano il perimetro esecutivo entro ADR-0005/0006 e contratto invariato. La review di Federico della preparazione resta distinta da questa conferma e dalla review dell'applicazione futura.

| Tema | Scelta della preparazione |
| --- | --- |
| Rilascio | Incluso, totale ed esplicito, con conferma annullabile; annullare non invia PUT |
| Conservazione della chiave | `localStorage` per commessa, prima dell'invio, con ciclo e limiti descritti sopra |
| Navigazione | Route dedicata al tentativo, UUID controllati prima del login e allowlist estesa |
| RESERVED | Mostrare conferma e fabbisogno; consentire rilettura locale e rilascio, senza verifica con Magazzino |
| Seguito della review TSK-06 | Classificare come incerti i guasti dei comandi della riserva descritti sotto; nessun cambiamento del comportamento TSK-06 |
| Integrazione con TSK-07 | La PR applicativa TSK-08 si integra dopo quella di TSK-07, aggiornata da main e con nuova CI e lint react-hooks superati |

La preparazione TSK-08 può essere revisionata indipendentemente da quella TSK-07. Alla presa in carico registrare main aggiornato e le dipendenze effettive; se TSK-07 avanza durante il lavoro, mantenere le sue righe e configurazioni, aggiornare da main e ripetere i controlli pertinenti. La dipendenza di integrazione non autorizza modifiche ai file di competenza TSK-07.

### Stati della UI e recupero

La conferma dipende dal **campo `status` di una risposta valida**, mai dal solo HTTP: un replay 200 può essere RELEASED e un reconcile 200 può essere REJECTED.

| Stato o situazione | Risultato visibile e azione ammessa |
| --- | --- |
| Invio o caricamento | Attesa leggibile, azioni concorrenti disabilitate; nessuna conferma anticipata |
| PENDING | Riserva non confermata, decisione ancora pendente; rileggi o riconcilia. Non inventare una technicalCause se assente |
| UNKNOWN | Esito non confermato, causa tecnica leggibile da `technicalCause`; rileggi o riconcilia con lo stesso requestId |
| RESERVED | Riserva confermata e fabbisogno mostrato; rilettura locale o rilascio totale con conferma, nessun avvio di lavorazioni |
| REJECTED | Motivo del rifiuto; nuova richiesta esplicita con nuova chiave. Per INSUFFICIENT_STOCK mostrare materiale, unità, richiesto e disponibile **al momento della decisione**, senza presentarli come scorte attuali |
| RELEASE_PENDING | Rilascio non confermato, eventuale causa tecnica; rileggi o riconcilia per completare il rilascio, senza nuova riserva |
| RELEASED | Rilascio confermato; nuova richiesta esplicita con nuova chiave. Nessuna riattivazione dal replay del vecchio tentativo |
| 409 ACTIVE_RESERVATION_EXISTS con decision | Questo tentativo è REJECTED: mostrare la decisione persistita e il distinto blockingRequestId; non trasformarlo nel tentativo bloccante |
| 409 ACTIVE_RESERVATION_EXISTS senza decision | Nessun nuovo tentativo rifiutato è stato creato: aprire la route del blockingRequestId validato per la stessa commessa e rileggerlo; non inventare una decisione |
| 409 IDEMPOTENCY_KEY_REUSED | Chiave associata a un'altra commessa: scartare la chiave locale errata, spiegare il conflitto; altra richiesta solo su comando esplicito |
| 409 RESERVATION_NOT_ACTIVE | Non confermare il rilascio; rileggere il tentativo e presentare le azioni ammesse dal suo stato |
| 422 MATERIAL_NOT_USABLE | Rifiuto persistito con decision, materiale/unità non utilizzabili; distinto dall'insufficienza e dai problemi tecnici |
| 422 DEMAND_NOT_DEFINED | Fabbisogno non definito per la specifica/revisione; nessuna quantità inserita manualmente per aggirarlo |
| 422 DEMAND_OUT_OF_RANGE | Fabbisogno oltre i limiti del contratto, distinto dalla ricetta assente |
| 404 ORDER_NOT_FOUND / REQUEST_NOT_FOUND | Distinguere commessa assente da tentativo assente o non associato alla commessa; non creare automaticamente una riserva |
| 400 / 415 | Richiesta non valida / formato non supportato: messaggi distinti, nessuna decisione inventata |
| 401 | Sessione terminata e accesso esplicito secondo TSK-05; chiave conservata, nessun reinvio dopo il login |
| 403 | Accesso negato, identità e sessione conservate; link visibili anche a viewer, autorizzazione decisa da Produzione |
| Comando con rete, timeout, 502, 503, altro 5xx o risposta non valida | Esito incerto: nessuna conferma di riserva o rilascio, stessa chiave e stesso requestId se noto. Rileggere prima di ripetere un comando quando l'ID è noto; nessuna ripetizione automatica |
| Errore durante GET | Rilettura non riuscita, status HTTP reale se disponibile, senza inventare una nuova decisione o scartare chiave/ID; eventuali dati precedenti sono indicati come ultima osservazione |

Le cause tecniche distinguono timeout, dipendenza non raggiungibile, autorizzazione applicativa della dipendenza, protocollo/risposta non coerente, richiesta interna rifiutata e persistenza locale indisponibile, secondo l'enum contrattuale. Un guasto tecnico non equivale a scorte insufficienti. Per 401/403 il corpo non è contrattualizzato: non richiederne uno inventato.

**Esito incerto dei comandi.** Il browser non può dedurre dal solo 502/503 che il comando non abbia avuto effetto: il guasto può avvenire dopo l'inoltro o durante il commit. Dopo il ripristino, se il requestId è noto, la persona rilegge prima di ripetere; PENDING/UNKNOWN o RELEASE_PENDING richiedono poi reconcile esplicito sullo stesso ID. Se non è noto, un replay esplicito del POST con la stessa chiave recupera il tentativo eventualmente salvato. Nessun nuovo tentativo aggira l'incertezza. Questa classificazione recepisce il seguito della review TSK-06 soltanto per le riserve; messaggi, timeout e comportamento della creazione/lettura commessa restano invariati.

## Branch

| Uso | Branch e base | Destinazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-08-preparazione`, da origin/main `b146272a91919a6b7ae076d1f1cbf6ea9053eb20`, verificato con fetch il 13 dicembre 2026 | PR verso main, review di Federico; Pronta decorrente dall'integrazione |
| Esecuzione applicativa | `feat/frontend-material-reservations`, da main aggiornato dopo l'integrazione della preparazione; annotare la revisione alla presa in carico | PR verso main, da integrare dopo TSK-07, aggiornata con nuova CI e lint react-hooks superati |
| Chiusura documentale | `docs/tsk-08-chiusura`, da main aggiornato dopo il merge applicativo verificato | PR verso main; Conclusa decorre dall'integrazione della chiusura |

Worktree separato fuori dal clone; modifiche locali e checkout preesistenti conservati. Il branch documentale non è la base dello sviluppo. Il revisore segue la [procedura](README.md#ruolo-del-revisore) e pubblica gli esiti nella PR senza modificare il branch dell'autore. Nessun merge incluso nella preparazione.

## Criteri di accettazione

Ogni riga richiede evidenze distinte **Linux/Federico** e **Windows/Davide**, con SHA, ambiente, comandi/exit code, conferme personali browser e limiti. Le colonne distinguono copertura isolata e prove personali: una simulazione non completa le verifiche browser. I controlli documentali non sono prove applicative e non trasferiscono gli esiti storici di TSK-04/05/06 a TSK-08.

| ID | Scenario e risultato osservabile | Verifica prevista | Linux — Federico | Windows — Davide |
| --- | --- | --- | --- | --- |
| AC08-01 | Toolchain e lockfile invariati rispetto alla base applicativa; lint, typecheck, test e build exit 0 | Confronto di versioni, manifest/configurazioni e hash lockfile; comandi effettivi in frontend, conteggio test e nessun saltato dichiarato superato; prima dell'integrazione anche nuova CI/lint react-hooks di TSK-07 | Da verificare | Automatiche Windows superate su fc4b3c2 con react-hooks TSK-07; esiti CI distinti per SHA sotto e nella PR |
| AC08-02 | Sezione nel dettaglio, link e route tentativo protetta, ritorno dopo login e F5; UUID malformati respinti senza login o API | Test route/allowlist per entrambi gli ID, URL estranei e ritorni; browser da link diretto e refresh con callback pulito | Da verificare | Parziale: copertura isolata su fc4b3c2; prova personale browser da verificare |
| AC08-03 | Riserva confermata soltanto se status RESERVED; replay 200 RELEASED e reconcile 200 REJECTED non sono conferme; doppio clic genera un solo POST | Risposte differite nei test e Network nel browser; azioni compatibili con ciascuno stato | Da verificare | Parziale: copertura isolata su fc4b3c2; prova personale browser da verificare |
| AC08-04 | Chiave salvata prima del POST, riusata dopo timeout/errore/401/reload e scartata soltanto nei casi previsti; nuova chiave solo su comando | Test storage, salvataggio fallito senza invio, terminali e IDEMPOTENCY_KEY_REUSED; browser con F5, stesso ordine/chiave e nuovo tentativo dopo chiusura | Da verificare | Parziale: copertura isolata su fc4b3c2; prova personale browser da verificare |
| AC08-05 | Rifiuti distinti e mancanze visibili; ACTIVE_RESERVATION_EXISTS trattato secondo la presenza di decision | Browser insufficienza su due commesse; test per entrambe le forme del 409, MATERIAL_NOT_USABLE, DEMAND_NOT_DEFINED/OUT_OF_RANGE, 404, 400 e 415, con dati storici delle carenze | Da verificare | Parziale: copertura isolata su fc4b3c2; prova personale browser da verificare |
| AC08-06 | Magazzino spento: UNKNOWN non confermato e causa leggibile; dopo ripristino reconcile esplicito con lo stesso requestId | Browser, arresto del solo proprio Magazzino, rilettura locale senza recupero implicito, ripristino e comando di riconciliazione senza nuovo tentativo | Da verificare | Parziale: copertura isolata su fc4b3c2; prova personale browser da verificare |
| AC08-07 | Rilascio totale con conferma annullabile; RELEASE_PENDING recuperato fino a RELEASED, senza riattivazione | Browser rilascio normale e con Magazzino spento/ripristinato; test di annullamento senza PUT, doppio clic e replay RELEASED | Da verificare | Parziale: copertura isolata su fc4b3c2; prova personale browser da verificare |
| AC08-08 | Tentativo attivo ritrovato senza chiave; senza attivo nuova riserva solo su comando; limite della storia chiusa dichiarato | Browser rimuove soltanto la chiave della prova e richiede esplicitamente; 409 senza decision apre il bloccante; test dei casi senza attivo e dei link storici | Da verificare | Parziale: copertura isolata su fc4b3c2; prova personale browser da verificare |
| AC08-09 | Viewer riceve 403 con sessione conservata; 401 senza login/reinvio automatico e senza perdita della chiave | Test per tutte le operazioni; browser viewer e sessione production scaduta, poi accesso esplicito e nessun reinvio | Da verificare | Parziale: copertura isolata su fc4b3c2; prova personale browser da verificare |
| AC08-10 | Produzione spenta (502) e database indisponibile (503): comando con esito incerto, stessa chiave, recupero esplicito; messaggi distinti | Browser con arresti separati e ripristino; test di guasti dopo inoltro/commit e risposta persa, altri 5xx, rete/timeout/risposta non valida; con requestId rilettura prima di ripetere | Da verificare | Parziale: copertura isolata su fc4b3c2; prova personale browser da verificare |
| AC08-11 | Test isolati su tutti gli stati/esiti, client, chiave e timeout; fixture lette da contracts senza copie | Vitest/Testing Library con trasporto e timer simulati, GET 10 s, POST/PUT 15 s e reconcile 20 s; regressioni TSK-06, identità/decisioni incoerenti e risposte obsolete | Da verificare | Test isolati superati su fc4b3c2: 360 test in 13 file, esiti e limiti sotto |
| AC08-12 | Diff applicativo solo frontend e documenti, rispettando esclusioni; tastiera e 320 px; nessun token nei log e nessuna chiamata a Magazzino dal browser | Review del diff e invarianti, prove personali di focus/conferma/annullamento/layout, Network/console/storage senza esportare token o segreti | Da verificare | Parziale: perimetro e bundle verificati; tastiera/320 px e browser da verificare |

## Piano delle verifiche e operazioni manuali

### Verifiche automatiche sui due PC

Alla futura presa in carico Davide annota il piano esecutivo e lo SHA di base, preserva i pin presenti e aggiunge prima i test delle identità, degli esiti e del recupero, poi client e schermate. Da `frontend/` usare `npm run lint`, `npm run typecheck`, `npm test` e `npm run build`, già presenti. Un nuovo checkout senza dipendenze richiede `npm ci --no-audit --no-fund`, secondo la [guida frontend](../development.md#installazione-pulita-e-controlli-frontend); nessuna installazione viene eseguita durante la preparazione. Registrare hash del lockfile prima/dopo, versioni, SHA, exit code e conteggi separati sui due PC. Ripetere i controlli pertinenti dopo l'aggiornamento da main con TSK-07.

Leggere fixture, esempi positivi/negativi e vincoli dai file in `contracts/material-reservations/` e mantenere le regressioni da `contracts/production/`, nei soli test secondo la convenzione esistente `?raw`. Nessun dataset incorporato nella UI. Coprire tutti i sei stati, ogni esito della tabella, decisioni mancanti/incoerenti, confronto ordine/tentativo, doppio invio, storage, route/allowlist e timeout per operazione. Risposte differite e timer simulati verificano la perdita della risposta dopo l'invio, la conservazione della chiave e l'assenza di retry/reconcile automatici. Queste simulazioni non certificano un commit reale fra servizi; le evidenze distribuite TSK-04 restano distinte.

### Preparazione del proprio stack per le prove future

Le prove reali richiedono browser, DevTools e account locali della persona sul proprio PC, con Docker/Java e JAR disponibili secondo la [guida TSK-04](../development.md#magazzino-e-riserva-materiali--tsk-04) e la [base frontend TSK-05](../development.md#base-react-e-login-locale--tsk-05). Riutilizzare il proprio progetto Compose e volume; verificare porte 5173/8080/8081/8180/5433 senza arrestare processi altrui. La guida TSK-06 da sola avvia solo Produzione: per la riserva occorre anche Magazzino e il provisioning TSK-04.

Eseguire `tools/development/provision-inventory.py --project` con il nome del proprio progetto, usando `python3` su Linux e `python` su Windows come nella guida. Il provisioning conservativo prepara database/permessi e identità applicativa; il file privato ignorato `infra/.env.inventory` resta locale. **Dopo un Keycloak ricreato ripetere il provisioning**, perché il reimport del realm non conserva tali aggiunte, e rifare il login. Non ricreare Keycloak per ripetere normalmente le prove.

Caricare il demo con `run-service.py inventory --seed` soltanto se inventory è vuoto: su dati esistenti non ripetere né aggirare il rifiuto. Avviare entrambi i servizi in terminali distinti con `tools/development/run-service.py inventory` e `tools/development/run-service.py production`, usando l'interprete del proprio sistema; questi wrapper caricano la configurazione applicativa necessaria. Non avviare Produzione con il solo `java -jar` della prova TSK-05 senza quella configurazione. Il frontend parte con `npm run dev` in `frontend/`, su `http://localhost:5173`.

### Prove manuali nel browser sui due PC

1. Login production-demo, dettaglio commessa e link al tentativo: verificare accesso diretto, ritorno dopo login, F5 e UUID malformati senza login/API. Conservare ID e collegamenti demo restituiti, senza usare gli UUID delle fixture come dati già presenti.
2. Con scorte demo note e nessuna precedente riserva della prova, creare **due commesse da 20** con SPEC-DEMO-026/revisione 1 e QUOTE-DEMO-026, codici nuovi distinti (per esempio PF-T08-L01/L02 e PF-T08-W01/W02, con suffisso se già usati). Dal primo dettaglio richiedere la riserva con doppio clic: un POST, chiave già salvata e conferma solo su RESERVED; fabbisogno AL 20.000 PCE e AUX 2.500 KG. F5 riapre lo stesso tentativo. La seconda commessa riceve INSUFFICIENT_STOCK: AL richiesto 20.000, disponibile 10.000 al momento della decisione. Se i propri dati non permettono queste precondizioni, registrarlo e risolvere le riserve della propria prova senza azzerare scorte o dati altrui.
3. Sul primo tentativo attivo eliminare solo la sua chiave locale, senza toccare altri dati del browser; richiedere esplicitamente con nuova chiave. Il 409 senza decision apre il tentativo bloccante, senza falsa conferma o nuovo rifiuto persistito. Verificare che il limite della storia chiusa senza link sia spiegato.
4. Rilasciare la prima riserva con conferma (provare prima l'annullamento senza PUT); da un tentativo terminale richiedere esplicitamente con chiave nuova. Per il recupero della richiesta, fermare soltanto il proprio Magazzino prima di una nuova richiesta possibile: UNKNOWN e causa tecnica, nessuna conferma; una GET resta locale. Ripristinare Magazzino senza seed e riconciliare esplicitamente con lo stesso requestId.
5. Con una riserva confermata fermare soltanto Magazzino, confermare il rilascio e osservare RELEASE_PENDING. Riavviare lo stesso servizio senza seed; rileggere, poi reconcile sullo stesso ID fino a RELEASED. Nessun tentativo nuovo durante l'incertezza.
6. Viewer-demo su un collegamento valido e sulle azioni: 403 con identità conservata, senza assegnare ruoli dal frontend. Con sessione production realmente scaduta verificare 401, chiave conservata e nessun reinvio/login automatico; dopo accesso esplicito rientrare nel percorso, rileggendo prima di un altro comando quando l'ID è noto.
7. Fermare separatamente il proprio processo Produzione per 502 e il solo PostgreSQL del proprio progetto per 503 a processo avviato; provare un comando di riserva, osservare messaggi distinti ma esito incerto e stessa chiave. Ripristinare gli stessi processi/container e recuperare esplicitamente. Gli arresti prima dell'invio non dimostrano perdita della risposta dopo commit: tale percorso e gli altri rifiuti non riproducibili dalla UI sono coperti dai test isolati, senza attribuire loro una prova reale.
8. Tastiera, focus della conferma e suo annullamento, feedback di attesa/errori, layout a 320 px e navigazione TSK-06 invariata. In Network nessuna chiamata a Magazzino; controllare console/storage senza esportare HAR, screenshot o log contenenti token. **Alla fine rilasciare le riserve della propria prova**, risolvendo eventuali stati pendenti con reconcile; conservare i dati e non rimuovere volumi.

Gli altri rifiuti, risposte malformate e risposta persa si provano nei test isolati. Postman e smoke backend sono esclusi: non cambia alcuna API. Le conferme manuali si registrano solo dopo l'esito personale di chi le esegue, con SHA e limiti; nessuna prova Linux sostituisce Windows o viceversa.

## Evidenze e passaggio di consegne

### Preparazione documentale — 13 dicembre 2026

Base remota verificata con fetch: `b146272a91919a6b7ae076d1f1cbf6ea9053eb20`, corrispondente alla revisione attesa. Fonti richieste accessibili; confrontati contratto/dataset, decisioni accettate, guide operative e client, routing e pagine esistenti. Le quattro scelte preliminari sono confermate da Davide; review di Federico e integrazione della preparazione sono passaggi distinti, non attestati da questa registrazione.

La consegna riguarda soltanto i quattro Markdown ammessi, con controlli di collegamenti relativi/ancore, tabelle, criteri AC08-01–12, perimetro e `git diff --check`. Risultati effettivi e head finale sono riportati nella PR. Nessun codice, installazione, servizio, test applicativo o prova browser eseguito; tutte le colonne Linux/Windows restano da verificare. Clone principale, modifiche locali, branch e altri worktree conservati.

Il prossimo passaggio per TSK-08 è la review documentale di Federico; Pronta decorre dal merge della preparazione. L'implementazione richiederà presa in carico separata e PR applicativa aggiornata da main con TSK-07 integrata e relativi controlli superati prima della sua integrazione. La conclusione richiede criteri verificati, review e merge applicativo verificato, poi la registrazione di chiusura sul branch previsto.

### Presa in carico applicativa — 13 dicembre 2026

Davide prende in carico TSK-08, revisore Federico. La preparazione PR #25 è integrata in origin/main `eb7a7c3aa0a72272e89d272508e3c9f515d28aec`, verificato con fetch e base del branch `feat/frontend-material-reservations`, in un worktree separato fuori dal clone. Clone principale, modifiche locali e checkout preesistenti conservati. La registrazione storica della preparazione sopra mantiene le condizioni del momento della consegna; da questa presa in carico lo stato è **In corso**.

Piano esecutivo: (1) primo commit soltanto Markdown con presa in carico e stato nei quattro documenti TSK-08; (2) test isolati per identità, chiave durevole, conflitti, stati e recupero; (3) estensione compatibile del client unico, validazione dei dati e timeout delle riserve; (4) route, allowlist e schermate con comandi espliciti e rilascio confermato; (5) lint, typecheck, test e build, versioni e hash del lockfile prima/dopo, controllo del perimetro e guida/evidenze TSK-08; (6) push e PR in bozza verso main. Le prove browser Windows iniziano soltanto su indicazione di Davide, seguendo i punti 1–8 uno alla volta con conferma personale; Linux/Federico resta da verificare. Nessun merge della PR.

Precisazioni operative della review: dopo 409 ACTIVE_RESERVATION_EXISTS senza decision la chiave nuova **non è consumata**: conservarla senza associarla al tentativo bloccante e senza descriverla come comando incerto, anche dopo F5. La lettura del bloccante non può consumare o scartare tale chiave; testare il ritorno al dettaglio e la sua successiva riutilizzazione esplicita. Nella prova manuale 4, prima di fermare Magazzino rilasciare un'eventuale riserva attiva oppure usare un'altra commessa senza tentativo attivo, altrimenti il conflitto locale non prova UNKNOWN.

Nessuna variazione di contratto, backend o dipendenze prevista. I file e le parti documentali TSK-07 restano di competenza della sua attività. Se la sua PR applicativa arriva su main, aggiornare questo branch mediante merge (senza rebase o force push), ripetere i controlli e verificare il check ci. In assenza di tale integrazione TSK-08 può essere revisionata, ma non integrata.

### Verifica applicativa prima dell'allineamento CI — 13 dicembre 2026

Revisione applicativa verificata: `054686ee7c9a62efdede8f6ec857bb2f30c982d1`, successiva al primo commit solo Markdown `6c5f2aa`. Ambiente Windows 11, build 26300, PowerShell 7.7.0; Node 26.15.0 e npm 12.2.3 esistenti, attivati soltanto nel processo di lavoro. Nessuna modifica ai profili, alla toolchain persistente o alle dipendenze dichiarate. Questa sezione conserva la verifica precedente all'allineamento TSK-07, registrato sotto; la registrazione di guida ed evidenze nel commit ebdcb59 è soltanto Markdown.

Realizzati sezione nel dettaglio e route del tentativo; validazione dei due UUID e allowlist; client unico con PUT, Idempotency-Key, Problem e timeout delle riserve; validazione di stati, identità, decimali esatti e coerenza delle decisioni; conservazione della chiave e recupero esplicito. La chiave libera dopo il 409 senza decision è distinta dal collegamento al bloccante; lettura, F5 e chiusura del bloccante non la consumano né la rendono incerta. Rilascio con conferma annullabile e nessuna mutazione al montaggio o al ritorno dal login. La creazione/lettura commessa conserva le opzioni precedenti del client; i test preesistenti restano invariati.

| Controllo automatico Windows | Esito sulla revisione applicativa |
| --- | --- |
| Preparazione del nuovo checkout | `npm ci --no-audit --no-fund`: exit 0, 195 pacchetti dal lockfile esistente; nessuna nuova dipendenza |
| Lint | `npm run lint`: exit 0 |
| Tipi | `npm run typecheck`: exit 0 |
| Test | `npm test`: exit 0, **344 test in 13 file**, tutti superati; i 221 test precedenti sono conservati, 123 nuovi casi TSK-08 |
| Build | `npm run build`: exit 0, compreso controllo tipi; 124 moduli trasformati |
| Integrità | Manifest, .node-version, .npmrc, eslint.config.js e lockfile identici alla base eb7a7c3. SHA-256 lockfile prima/dopo: `3821a6ed380b90b1eb9c288159f5be5c91942d69195fe96742156a3d15e6f90c` |
| Bundle | Nessun token fittizio di test, esempio di conflitto, controesempio o dataset del secondo caso incorporato; fixture originali lette da contracts nei soli test |

Le simulazioni coprono i sei stati e i tre rifiuti persistiti, entrambe le forme del conflitto attivo, richiesto/disponibile storici, domanda assente/fuori limite e gli errori di trasporto; chiave salvata prima dell'invio, fallimento storage senza comando, stessa chiave dopo errore/reload, rinnovo esplicito dopo chiusura, chiave riutilizzata e vecchi collegamenti che non cancellano l'identità nuova. Coperti 401/403 senza reinvio, 5xx e risposta persa/non valida senza conferma, recupero dell'ID noto, timeout GET 10 s / POST-PUT 15 s / reconcile 20 s e confinamento del bearer anche sui PUT. Test di route/login/allowlist, doppio clic, annullamento e focus della conferma, recupero esplicito e risposte obsolete. Sono test jsdom e trasporto simulato, non prove personali o commit reali fra servizi.

**Limiti della prima consegna:** nessun servizio, container o browser reale avviato; nessuna conferma personale di Davide registrata. Tutti i punti manuali 1–8, incluse tastiera/320 px e ripristini reali, restano da verificare dopo la sua indicazione; colonne Linux/Federico interamente da verificare. Le sole verifiche automatiche sopra non completano i criteri che richiedono il browser. Nessun test Maven, Postman o smoke backend aggiuntivo; nessun volume o dato demo modificato. TSK-07 applicativa non è inclusa nella base eb7a7c3: il relativo check ci e il lint react-hooks restano da verificare dopo il suo merge su main.

Stato **In corso**, PR verso main in bozza. Prossimo passo: attendere l'indicazione di Davide per le prove personali Windows, guidate un punto alla volta. Solo dopo gli esiti personali, gli eventuali interventi e la ripetizione dei controlli sull'head finale, la PR potrà passare pronta e lo stato In revisione. Nessun merge incluso nella consegna.

### Allineamento con TSK-07 e consegna in bozza — 13 dicembre 2026

Origin/main è avanzato da eb7a7c3 a `49d1e41fe4cbe3bd9f3acf8e052725430cd94858`, squash della PR applicativa TSK-07 #26. Incorporato mediante merge `a68927e369fe87dabc6b896765b33bd83c4ebd74`, con parent ebdcb59 e 49d1e41, senza rebase o force push. Risolti i soli conflitti documentali in BOARD e development: testi TSK-07 conservati da main, stato e sezione TSK-08 conservati dal branch. Workflow, manifest, lockfile, configurazione ESLint e scheda TSK-07 sono identici a main; non costituiscono modifiche proprie di TSK-08. I test dei codici di rifiuto sono stati completati in 6322e02, prima del merge.

Verifiche ripetute su **a68927e**, Windows 11 build 26300, PowerShell 7.7.0, Node 26.15.0 e npm 12.2.3:

| Controllo dopo il merge TSK-07 | Esito effettivo |
| --- | --- |
| `npm ci --no-audit --no-fund` | Exit 0; 231 pacchetti dal nuovo lockfile di main, incluso react-hooks 7.1.1 già introdotto da TSK-07 |
| `npm run lint` | Exit 0, nessun errore. Un solo avviso exhaustive-deps in RequireSession.tsx, già documentato da TSK-07; nessun avviso nuovo di TSK-08 |
| `npm run typecheck` | Exit 0 |
| `npm test` | Exit 0; **354 test in 13 file**, tutti superati, nessun caso saltato. I 221 casi preesistenti sono conservati; 133 nuovi casi TSK-08 |
| `npm run build` | Exit 0, incluso controllo tipi; 124 moduli trasformati |
| Lockfile | SHA-256 prima/dopo installazione e verifiche: `0711c8dcb1c2d40783348c39eef75b50e46b038ddfdad023d4189be6002401c3`, identico a main 49d1e41 |

Il [run da push della CI di main](https://github.com/Frero0/ProtoForge/actions/runs/49148047411) su 49d1e41 è concluso con successo; è evidenza di TSK-07, non certifica questo branch. La [CI della PR TSK-08](https://github.com/Frero0/ProtoForge/actions/runs/49148663871) sullo SHA `d536d47489442193b8e8ff64bb9bae7ab5fe8a3e` è conclusa con successo: frontend, production, inventory e check riassuntivo ci tutti SUCCESS. Sono verifiche del runner GitHub, distinte dalle prove personali Linux/Federico e dalle esecuzioni Windows. Il successivo aggiornamento delle evidenze è soltanto Markdown; l'esito ci sull'head finale dopo il relativo push è verificato e riportato nella consegna della PR senza attribuirgli automaticamente l'esito di un altro SHA.

Questa sezione aggiorna la situazione precedente senza trasferire esiti personali: nessuna prova browser Windows ancora eseguita o confermata, colonne Linux ancora da verificare. Stato In corso e PR in bozza fino all'indicazione di Davide. Nessun servizio/container avviato e nessun dato o volume modificato.

### Correzioni prima delle prove personali — 13 dicembre 2026

Partenza dall'head della PR #28 `883cbc07605c89a8f8f779db7216b09550a171d0`, locale e remoto coincidenti, checkout pulito. Tre regressioni riprodotte con test isolati prima della correzione; sei casi parametrizzati inizialmente falliti sull'implementazione precedente. Correzioni e test nel commit `fc4b3c2c94907e555c4fbfe92a1553d32ca2e1b6`:

| Caso | Comportamento corretto e verifica isolata |
| --- | --- |
| Incertezza seguita da 401/403 | Il diniego del nuovo invio non chiarisce quello precedente: stessa chiave in stato uncertain, avviso conservato anche dopo riapertura della pagina. Due casi, uno per ciascuno status; nessun reinvio automatico |
| Memoria locale non utilizzabile | GET valida mostrata con avviso separato; rilettura, reconcile e rilascio restano possibili con l'ID dell'URL, senza dipendere dal salvataggio locale. Nuovo tentativo bloccato. Tre casi: record corrotto, lettura negata e scrittura negata; provato il percorso UNKNOWN → RESERVED → RELEASED e nessun POST di nuova riserva |
| Vecchio collegamento | La lettura di un altro tentativo non sostituisce lastRequestId se il comando è legato a un tentativo diverso. Il link «Apri il tentativo noto» privilegia sempre l'ID legato, anche con un vecchio record che contiene già un collegamento discordante. Chiave e associazione conservate |

Verifiche complete sulla revisione fc4b3c2: Windows 11 build 26300, PowerShell 7.7.0, Node 26.15.0 e npm 12.2.3. Dipendenze già presenti sul lockfile invariato: nessuna nuova installazione necessaria.

| Controllo Windows | Esito |
| --- | --- |
| `npm run lint` | Exit 0; nessun errore, unico avviso exhaustive-deps già noto in RequireSession.tsx |
| `npm run typecheck` | Exit 0 |
| `npm test` | Exit 0, **360 test in 13 file**, tutti superati, nessun caso saltato; sei nuovi casi di regressione rispetto ai 354 precedenti |
| `npm run build` | Exit 0, incluso controllo tipi; 124 moduli trasformati |
| Lockfile prima/dopo | SHA-256 `0711c8dcb1c2d40783348c39eef75b50e46b038ddfdad023d4189be6002401c3`; manifest, configurazioni e dipendenze invariati |

La registrazione successiva delle evidenze modifica soltanto questa scheda; sorgenti e test restano quelli verificati su fc4b3c2. Diff della correzione limitato ai quattro file frontend interessati e alla scheda; controlli documentali e git diff --check ripetuti. Il check ci sull'head pubblicato è verificato e riportato nella consegna della PR, separatamente dalle esecuzioni Windows.

PR #28 ancora in bozza e stato In corso. Nessun browser o servizio reale avviato, nessun dato o volume modificato, nessuna nuova conferma personale registrata. Prove browser Windows 1–8 e colonne Linux ancora da verificare; attendere l'indicazione di Davide prima di avviare il punto 1. Nessun merge.
