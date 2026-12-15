---
stato_documento: conclusa
aggiornato: 2026-12-15
---
# TSK-08 — Riserva materiali nel browser

## Risultato e riferimenti

Nella fase 5 «Interfaccia e CI» della [sequenza](../project-sequence.md#5--interfaccia-e-ci), questa attività completa il percorso della commessa con la sezione **Riserva materiali**. La persona richiede l'intero fabbisogno, distingue una conferma da un rifiuto o da un esito ancora incerto e può recuperare o rilasciare il tentativo tramite Produzione. Riservare impegna materiali: non li consuma, non pianifica né avvia lavorazioni.

Riferimenti: [US02 AC02-02/03](../requirements/US02.md), [TSK-04](TSK-04-material-reservations.md), [contratto](../../contracts/material-reservations/README.md), [OpenAPI](../../contracts/material-reservations/material-reservations-v1.openapi.json) e [dataset](../../contracts/material-reservations/material-reservations-demo-data.json); [ADR-0005 Accettato](../adr/0005-riserva-materiali-proposta.md) e [ADR-0006 Accettata](../adr/0006-base-frontend-proposta.md); [TSK-05](TSK-05-react-base-local-login.md), [TSK-06](TSK-06-work-order-form-detail.md) e relativo [seguito della review](TSK-06-work-order-form-detail.md#recepimento-della-review--13-dicembre-2026). Si usano esclusivamente le API esistenti di Produzione.

Responsabile e autore **Davide**, revisore **Federico**; assegnazione e stato autorevoli nel [registro](BOARD.md). Applicativo approvato e integrato con PR #28 in 8c43688. TSK-08 è **Conclusa nella presente registrazione**, con evidenze Windows e Linux attribuite nella [chiusura documentale](#chiusura-documentale--15-dicembre-2026). Prima dell’integrazione di questa PR documentale la registrazione è proposta; con l’integrazione diventa corrente, senza PR di stato successive.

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

Ogni riga distingue evidenze Windows e Linux, revisioni e limiti. Windows: prove personali di Davide su 36492e6 e controlli su a2a6777, con frontend identico. Linux: esecuzioni automatiche Ubuntu su a2a6777 dalla review di Federico; le sue conferme personali dei punti 1–8 sono separate, su MacBook con Firefox 162.0 e revisione non registrata. Fonte, ambienti ed esiti sono nella [chiusura documentale](#chiusura-documentale--15-dicembre-2026). Le prove automatiche e i controlli documentali non sostituiscono le conferme personali.

| ID | Scenario e risultato osservabile | Verifica prevista | Linux — Federico | Windows — Davide |
| --- | --- | --- | --- | --- |
| AC08-01 | Toolchain e lockfile invariati rispetto alla base applicativa; lint, typecheck, test e build exit 0 | Confronto di versioni, manifest/configurazioni e hash lockfile; comandi effettivi in frontend, conteggio test e nessun saltato dichiarato superato; prima dell'integrazione anche nuova CI/lint react-hooks di TSK-07 | Superato: automatiche Ubuntu su a2a6777, Node 26.15.0/npm 12.2.3, quattro comandi exit 0 e lockfile invariato; ci verde. Fonte: review 6351902044 | Verificato su a2a6777: lint, typecheck, 360 test in 13 file e build exit 0; lockfile invariato e ci verde. Prove personali distinte sotto |
| AC08-02 | Sezione nel dettaglio, link e route tentativo protetta, ritorno dopo login e F5; UUID malformati respinti senza login o API | Test route/allowlist per entrambi gli ID, URL estranei e ritorni; browser da link diretto e refresh con callback pulito | Superato: prova automatica Ubuntu, punti 1a–1c, 2c, 3b, 6a e 6d; UUID, login, callback pulito e F5. Fonte: review 6351902044 | Verificato; Copertura isolata su fc4b3c2; conferme personali Windows 1a–1c, 2c, 6a e 6d sulla revisione 36492e6; controlli finali su a2a6777 |
| AC08-03 | Riserva confermata soltanto se status RESERVED; replay 200 RELEASED e reconcile 200 REJECTED non sono conferme; doppio clic genera un solo POST | Risposte differite nei test e Network nel browser; azioni compatibili con ciascuno stato | Superato: prova automatica Ubuntu 2b, 4e e 5c; un solo POST al doppio clic e conferma solo RESERVED. Esiti terminali nei test. Fonte: review 6351902044 | Verificato; Copertura isolata su fc4b3c2, inclusi replay e reconcile terminali; conferme personali Windows 2b, 2e, 4e e 5c su 36492e6; controlli finali su a2a6777 |
| AC08-04 | Chiave salvata prima del POST, riusata dopo timeout/errore/401/reload e scartata soltanto nei casi previsti; nuova chiave solo su comando | Test storage, salvataggio fallito senza invio, terminali e IDEMPOTENCY_KEY_REUSED; browser con F5, stesso ordine/chiave e nuovo tentativo dopo chiusura | Superato: prova automatica Ubuntu 2b–2c, 3b, 4c, 6c–6d e 7a–7g; chiave prima dell’invio, conservata e riusata. Fonte: review 6351902044 | Verificato; Copertura isolata su fc4b3c2; chiave e recupero confermati personalmente nei gruppi 2c, 3, 6c–6d e 7 su 36492e6; salvataggio fallito e altri esiti coperti nei test; controlli finali su a2a6777 |
| AC08-05 | Rifiuti distinti e mancanze visibili; ACTIVE_RESERVATION_EXISTS trattato secondo la presenza di decision | Browser insufficienza su due commesse; test per entrambe le forme del 409, MATERIAL_NOT_USABLE, DEMAND_NOT_DEFINED/OUT_OF_RANGE, 404, 400 e 415, con dati storici delle carenze | Superato: prova automatica Ubuntu 2e e 3a, carenze storiche e 409 senza decision distinto; altri rifiuti nei test. Fonte: review 6351902044 | Verificato; Copertura isolata su fc4b3c2 per tutti i rifiuti previsti; insufficienza e conflitto senza decision confermati personalmente in 2e e 3a–3c su 36492e6; controlli finali su a2a6777 |
| AC08-06 | Magazzino spento: UNKNOWN non confermato e causa leggibile; dopo ripristino reconcile esplicito con lo stesso requestId | Browser, arresto del solo proprio Magazzino, rilettura locale senza recupero implicito, ripristino e comando di riconciliazione senza nuovo tentativo | Superato: prova automatica Ubuntu 4c–4e, UNKNOWN con causa, GET locale e reconcile sullo stesso ID fino a RESERVED. Fonte: review 6351902044 | Verificato; Copertura isolata su fc4b3c2; UNKNOWN, lettura locale e recupero esplicito sullo stesso ID confermati personalmente in 4c–4e su 36492e6; controlli finali su a2a6777 |
| AC08-07 | Rilascio totale con conferma annullabile; RELEASE_PENDING recuperato fino a RELEASED, senza riattivazione | Browser rilascio normale e con Magazzino spento/ripristinato; test di annullamento senza PUT, doppio clic e replay RELEASED | Superato: prova automatica Ubuntu 4a–4b, 5a–5c e 8a; annullamento, focus e RELEASE_PENDING fino a RELEASED. Fonte: review 6351902044 | Verificato; Copertura isolata su fc4b3c2; conferma e annullamento, RELEASE_PENDING e recupero RELEASED confermati personalmente nei gruppi 4, 5 e 8 su 36492e6; rilascio finale verificato anche nei dati; controlli finali su a2a6777 |
| AC08-08 | Tentativo attivo ritrovato senza chiave; senza attivo nuova riserva solo su comando; limite della storia chiusa dichiarato | Browser rimuove soltanto la chiave della prova e richiede esplicitamente; 409 senza decision apre il bloccante; test dei casi senza attivo e dei link storici | Superato: prova automatica Ubuntu 3a–3c; chiave libera separata dal bloccante anche dopo F5, limite della storia dichiarato. Fonte: review 6351902044 | Verificato; Copertura isolata su fc4b3c2; bloccante ritrovato con chiave libera anche dopo F5 e limite della storia confermati personalmente in 3a–3c su 36492e6; controlli finali su a2a6777 |
| AC08-09 | Viewer riceve 403 con sessione conservata; 401 senza login/reinvio automatico e senza perdita della chiave | Test per tutte le operazioni; browser viewer e sessione production scaduta, poi accesso esplicito e nessun reinvio | Superato: prova automatica Ubuntu 6a–6d, viewer 403, scadenza reale 401, chiave conservata e accesso esplicito senza reinvio. Fonte: review 6351902044 | Verificato; Copertura isolata su fc4b3c2 per tutte le operazioni; viewer 403, sessione realmente scaduta 401 e ritorno esplicito senza reinvio confermati personalmente in 6a–6d su 36492e6; controlli finali su a2a6777 |
| AC08-10 | Produzione spenta (502) e database indisponibile (503): comando con esito incerto, stessa chiave, recupero esplicito; messaggi distinti | Browser con arresti separati e ripristino; test di guasti dopo inoltro/commit e risposta persa, altri 5xx, rete/timeout/risposta non valida; con requestId rilettura prima di ripetere | Superato: prova automatica Ubuntu 7a–7g, arresti separati 502/503 e recupero con la stessa chiave. Guasti dopo commit solo nei test isolati. Fonte: review 6351902044 | Verificato; Copertura isolata su fc4b3c2 per risposta persa e guasti dopo inoltro/commit; 502 e 503 separati con chiave conservata e recupero esplicito confermati personalmente in 7a–7g su 36492e6; controlli finali su a2a6777 |
| AC08-11 | Test isolati su tutti gli stati/esiti, client, chiave e timeout; fixture lette da contracts senza copie | Vitest/Testing Library con trasporto e timer simulati, GET 10 s, POST/PUT 15 s e reconcile 20 s; regressioni TSK-06, identità/decisioni incoerenti e risposte obsolete | Superato: automatiche Ubuntu, 360 test in 13 file, fixture originali e timer simulati per i timeout. Fonte: review 6351902044 | Verificato; 360 test in 13 file su fc4b3c2; stessi sorgenti frontend su 36492e6 e dopo il merge 0fdd301. Ripetizione dei quattro controlli nella verifica finale sotto; controlli finali su a2a6777 |
| AC08-12 | Diff applicativo solo frontend e documenti, rispettando esclusioni; tastiera e 320 px; nessun token nei log e nessuna chiamata a Magazzino dal browser | Review del diff e invarianti, prove personali di focus/conferma/annullamento/layout, Network/console/storage senza esportare token o segreti | Superato: perimetro e prova automatica Ubuntu 8a–8e; tastiera, focus, layout 320 px misurato, attesa, Network e storage. Conferme personali separate sotto. Fonte: review 6351902044 | Verificato; Perimetro e bundle verificati; tastiera, focus, annullamento, 320 px e controlli Network/console/storage confermati personalmente nel gruppo 8 su 36492e6. Nessun volume rimosso; controlli finali su a2a6777 |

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

### Prove personali browser Windows — 14 dicembre 2026

Revisione della prova: `36492e6ff789c0bccc7132762202a5f2a3cf2a17`. Davide ha autorizzato l'avvio della sessione manuale e conferma personalmente gli esiti riportati sotto. Le registrazioni precedenti mantengono lo stato delle verifiche al momento delle rispettive consegne; non attestano queste prove successive.

Preparazione tecnica, distinta dalle conferme browser: riavviati i container esistenti del progetto protoforge-tsk05 conservandone il volume, senza toccare gli altri stack. JAR Produzione e Magazzino costruiti dal checkout della prova con Maven package e -DskipTests, exit 0: nessun test backend locale eseguito. Provisioning conservativo riuscito; inventory verificato vuoto prima del caricamento demo esplicito, poi AL 30.000 PCE, AUX 10.000 KG e ST 10.000 PCE con reserved 0.000. Servizi avviati con run-service.py, frontend con la toolchain fissata; frontend, health Produzione/Magazzino e discovery Keycloak raggiungibili. Questi riscontri non certificano un criterio manuale.

| Gruppo | Esito confermato personalmente da Davide |
| --- | --- |
| 1a · UUID malformati prima del login | Sul percorso /commesse/id-non-valido/riserve/id-non-valido compare «ID non valido», senza reindirizzamento a Keycloak e senza richieste verso /api/production/. Tutti e tre gli esiti confermati |
| 1b · Ritorno al dettaglio dopo login | Davide conferma il ritorno a /commesse/b93ce3e8-c06d-49c3-af05-ae95d9e07c03 senza parametri OAuth, identità e ruolo production visibili, commessa PF-T06-W01 e sezione Riserva materiali presenti, GET del dettaglio HTTP 200 |
| 1c · Refresh del dettaglio | Dopo F5 Davide conferma lo stesso URL senza parametri OAuth, identità e ruolo production visibili, PF-T06-W01 e Riserva materiali presenti, GET 200, nessuna schermata bianca o ciclo. Nessuna nuova password richiesta; questo non attesta la persistenza del token applicativo attraverso il refresh |
| 2a · Creazione della prima commessa | Davide conferma POST 201 e apertura del dettaglio di PF-T08-W01. Non è ancora attestata una richiesta di riserva o una conferma dei materiali |
| 2b · Riserva e doppio clic | Davide conferma un solo POST 201 dopo il doppio clic, pagina con «Riserva confermata» e stato RESERVED, totali MAT-DEMO-AL 20.000 PCE e MAT-DEMO-AUX 2.500 KG. Refresh e conservazione della chiave ancora da verificare |
| 2c · Refresh del tentativo | Dopo F5 Davide conferma lo stesso URL senza parametri OAuth, stato RESERVED e totali invariati, GET 200, nessun POST o PUT alle riserve, command.key invariata e nessuna schermata bianca o ciclo |
| 2d · Creazione della seconda commessa | Davide conferma POST 201 e apertura del dettaglio di PF-T08-W02; richiesta di riserva della seconda commessa ancora da verificare |
| 2e · Rifiuto per scorte insufficienti | Davide conferma POST 409 INSUFFICIENT_STOCK, stato REJECTED e «Scorte insufficienti»: AL richiesto 20.000 PCE, disponibile 10.000 PCE al momento della decisione, non giacenza attuale. La prima riserva resta attiva |
| 3a · Conflitto con tentativo attivo | Davide conferma 409 ACTIVE_RESERVATION_EXISTS senza decision, stesso tentativo RESERVED, avviso di chiave libera, command.state available senza requestId, nessun esito incerto né nuovo REJECTED. Persistenza dopo F5 ancora da verificare |
| 3b · Refresh dopo il conflitto | Davide conferma dopo F5 stesso URL e tentativo RESERVED con totali invariati, GET 200 senza POST o PUT alle riserve, command.key invariata, command.state available e nessun requestId dentro command; nessun avviso di esito incerto, schermata bianca o ciclo |
| 3c · Collegamento noto e limite della storia | Davide conferma nel dettaglio commessa il link «Apri il tentativo noto», il messaggio che la storia dei tentativi chiusi non è recuperabile senza il relativo collegamento e l'assenza di avvisi di esito incerto. Il link riapre b7b345f4-6dbb-4fae-b014-ea019372c884 ancora RESERVED con GET 200, senza POST o PUT alle riserve |
| 4a · Annullamento del rilascio | Davide conferma la comparsa di «Confermi il rilascio totale?» con focus su Annulla; attivando Annulla con Invio la conferma si chiude, il focus torna a Rilascia riserva, lo stato resta RESERVED e non parte alcun POST o PUT alle riserve |
| 4b · Rilascio totale confermato | Davide conferma GET 200 seguito da un solo PUT di rilascio con HTTP 200, stesso URL e ID del tentativo, «Riserva rilasciata» e stato RELEASED, pulsante Nuovo tentativo disponibile; nessun nuovo tentativo avviato in questo passaggio |
| 4c · Richiesta con Magazzino fermo | Davide conferma POST 202, nuovo ID del tentativo, stato UNKNOWN e «Magazzino non è raggiungibile», chiave invariata rispetto a quella rimasta libera nel punto 3, nessuna conferma di riserva né reinvio automatico. Magazzino resta fermo per la successiva rilettura locale |
| 4d · Rilettura locale con Magazzino fermo | Davide conferma GET 200, stesso URL e ID del tentativo, stato ancora UNKNOWN con «Magazzino non è raggiungibile», nessun POST o PUT alle riserve e nessuna chiamata dal browser a Magazzino |
| 4e · Recupero con riconciliazione esplicita | Dopo il riavvio di Magazzino senza seed, Davide conferma GET 200 e un solo POST /reconcile 200, stesso URL e ID del tentativo, stato RESERVED con totali AL 20.000 PCE e AUX 2.500 KG, causa tecnica sparita e nessun nuovo tentativo |
| 5a · Rilascio con Magazzino fermo | Davide conferma GET 200 seguito da un solo PUT /release 202, stesso URL e ID del tentativo, stato RELEASE_PENDING, intenzione RELEASE, «Rilascio non confermato» e causa «Magazzino non è raggiungibile»; nessuna conferma di rilascio, nessun pulsante Nuovo tentativo e nessun reinvio automatico |
| 5b · Rilettura dopo il ripristino di Magazzino | Dopo il riavvio di Magazzino senza seed, Davide conferma GET 200, stesso URL e ID, stato RELEASE_PENDING e intenzione RELEASE, nessun POST o PUT né conferma di rilascio; Riconcilia tentativo disponibile e Nuovo tentativo assente |
| 5c · Completamento del rilascio con riconciliazione | Davide conferma GET 200 e un solo POST /reconcile 200, stesso URL e ID, intenzione RELEASE, «Riserva rilasciata» e stato RELEASED, causa tecnica scomparsa e Nuovo tentativo disponibile; nessuna richiesta di creazione di un nuovo tentativo |
| 6a · Accesso viewer al collegamento del tentativo | In una finestra privata, Davide conferma ritorno dopo login allo stesso URL senza parametri OAuth, identità viewer-demo visibile e ruolo production assente, GET del tentativo 403 con messaggio di accesso negato; identità conservata senza nuovo login automatico o ciclo |
| 6b · Azione esplicita viewer | Davide conferma che Rileggi tentativo riceve GET 403 con accesso negato, identità viewer-demo conservata e ruolo production assente, stesso URL senza nuovo login automatico o ciclo, nessun POST o PUT alle riserve |
| 6c · Sessione production realmente scaduta | Davide conferma POST 401, «Sessione terminata» e Accedi di nuovo, stesso URL, nessun reinvio o login automatico nei 15 secondi successivi, command.key uguale all'Idempotency-Key del POST rifiutato. Nessun token o header Authorization registrato |
| 6d · Accesso esplicito dopo il 401 | Davide conferma ritorno dopo Accedi di nuovo allo stesso URL del tentativo senza parametri OAuth, identità production-demo e ruolo production visibili, GET 200 con stato RELEASED e intenzione RELEASE, nessun POST o PUT alle riserve e command.key conservata e invariata |
| 7a · Comando con Produzione ferma | Davide conferma POST 502, avviso Esito incerto con HTTP 502 e Produzione non raggiungibile, command.key invariata e command.state uncertain senza requestId dentro command, nessuna conferma della nuova riserva né reinvio automatico; RELEASED resta indicato come ultima osservazione del vecchio tentativo. L'arresto precedente all'invio non dimostra perdita della risposta dopo commit |
| 7b · Refresh dopo il ripristino di Produzione | Davide conferma stesso URL senza parametri OAuth, identità e ruolo production visibili, GET 200 sul vecchio tentativo ancora RELEASED senza POST o PUT alle riserve; command.key invariata e stato uncertain senza requestId dentro command. La rilettura del vecchio tentativo non risolve l'invio incerto |
| 7c · Recupero esplicito dopo il 502 | Davide conferma POST 201 con la stessa chiave, nuovo ID del tentativo, stato RESERVED e totali AL 20.000 PCE e AUX 2.500 KG; command.key invariata, stato bound e requestId uguale all'ID nella URL |
| 7d · Rilascio prima del guasto PostgreSQL | Davide conferma GET 200, un solo PUT /release 200, stesso ID del tentativo e stato RELEASED con «Riserva rilasciata»; nessun nuovo tentativo avviato in questo passaggio |
| 7e · Comando con PostgreSQL fermo | Davide conferma POST 503 DATABASE_UNAVAILABLE e avviso Esito incerto, command.state uncertain senza requestId e chiave uguale all'Idempotency-Key del POST; nessuna conferma di riserva né reinvio automatico. Il guasto precedente all'invio non dimostra perdita della risposta dopo commit |
| 7f · Refresh dopo il ripristino di PostgreSQL | Dopo il ripristino dello stesso PostgreSQL, Davide conferma stesso URL senza parametri OAuth, GET 200 sul vecchio tentativo ancora RELEASED, nessun POST o PUT alle riserve, command.key invariata e stato uncertain senza requestId dentro command |
| 7g · Recupero esplicito dopo il 503 | Davide conferma un solo POST 201 con la stessa Idempotency-Key conservata, nuovo ID del tentativo, «Riserva confermata» e stato RESERVED, totali AL 20.000 PCE e AUX 2.500 KG; command.key invariata, stato bound e command.requestId uguale all'ID nella URL |
| 8a · Tastiera e annullamento con Esc | Davide conferma link e pulsanti raggiungibili con Tab e Maiusc+Tab, focus visibile, apertura della conferma con Invio su Rilascia riserva e focus iniziale su Annulla; Esc chiude la conferma e riporta il focus a Rilascia riserva. Stato ancora RESERVED, nessun POST o PUT alle riserve |
| 8b · Layout a 320 px | Davide conferma sul tentativo e sul dettaglio commessa testi, UUID, quantità e pulsanti leggibili senza sovrapposizioni, tagli o scorrimento orizzontale; conferma di rilascio utilizzabile e annullata. Apri il tentativo noto riapre lo stesso tentativo RESERVED, senza POST o PUT alle riserve |
| 8c · Feedback di attesa | Con rete temporaneamente rallentata in DevTools, Davide conferma «Operazione in corso…», pulsanti disabilitati e dati precedenti come Ultima osservazione durante la rilettura; al termine GET 200, stesso tentativo RESERVED e pulsanti nuovamente disponibili, senza POST o PUT alle riserve. No throttling ripristinato |
| 8d · Navigazione commesse | Davide conferma accessibilità del modulo Nuova commessa senza invio, ritorno alla ricerca per UUID e dettaglio PF-T08-W01 con GET 200; Apri il tentativo noto riapre lo stesso tentativo RESERVED con GET 200, senza POST o PUT verso /api/production/ |
| 8e · Network, console e memoria locale | Davide conferma nel percorso di navigazione appena eseguito nessuna chiamata diretta a Magazzino, porta 8081 o /api/inventory/; nessun token, credenziale, codice OAuth o verificatore PKCE stampato in console e nessun altro errore oltre agli HTTP attesi delle prove. Nell'origine frontend nessun access token, ID token o refresh token persistito; record delle riserve limitati a chiavi, ID e stati. Nessun export HAR, screenshot o contenuto console/storage |
| 8f · Rilascio finale | Davide conferma PUT 200 e corretto esito del rilascio nell'interfaccia. Il riscontro tecnico sottostante verifica la chiusura di tutte le riserve delle due commesse della prova |

Riscontro tecnico successivo al PUT 200, distinto dalle conferme browser: entrambe le basi dati riportano il tentativo 65235bcb-182d-4fac-9c8f-6100ed2be733 RELEASED; Produzione conserva localVersion 4 e intent RELEASE, Magazzino decisione RELEASED versione 2. Per le due commesse demo risultano quattro tentativi RELEASED, uno REJECTED e zero attivi in entrambi i servizi. Scorte conservate: AL 30.000 PCE, AUX 10.000 KG e ST 10.000 PCE, tutte con reserved 0.000. Nessun volume rimosso. Lo stato demo persistito supera il validatore frontend; ripetuti i test mirati della pagina su 0fdd301, exit 0 e 38 test superati.

Aggiornamento da main: incorporata la chiusura TSK-07 da origin/main 2703bd2 con merge 0fdd301, senza rebase o force push. Unico conflitto in BOARD: riga e testo TSK-07 conservati da main, riga e testo TSK-08 del branch preservati. Frontend identico alla revisione browser 36492e6.

Il percorso diretto viewer e il ritorno alla route del tentativo dopo accesso esplicito production sono confermati nei punti 6a e 6d; gli altri passaggi del punto 1 sono riportati sopra. I punti 2–8 e il rilascio finale sono confermati nei passaggi della tabella. Nome e versione del browser non forniti. Le prove Windows si riferiscono alla revisione 36492e6; frontend e test sono rimasti identici dopo il merge documentale da main. Colonne Linux invariate e da verificare. Consegna In revisione, PR #28 pronta per la revisione di Federico dopo i controlli finali; revisione e integrazione restano pendenti. Nessun merge della PR.

### Ricontrollo dopo le prove personali — 14 dicembre 2026

Base incorporata origin/main 2703bd2, merge 0fdd301. Frontend e test identici a quelli delle prove personali su 36492e6 e delle correzioni su fc4b3c2; soltanto evidenze, guida e stato TSK-08 aggiornati dopo il merge. Ambiente Windows 11 build 26300, PowerShell 7.7.0, Node 26.15.0 e npm 12.2.3. Dipendenze già installate sullo stesso lockfile: nessuna nuova installazione né dipendenza.

| Comando in frontend | Risultato |
| --- | --- |
| `npm run lint` | Exit 0; nessun errore e unico avviso exhaustive-deps già noto in RequireSession.tsx |
| `npm run typecheck` | Exit 0 |
| `npm test` | Exit 0; 360 test in 13 file, tutti superati e nessun caso saltato |
| `npm run build` | Exit 0; controllo tipi incluso, 124 moduli trasformati |
| SHA-256 lockfile prima/dopo | 0711c8dcb1c2d40783348c39eef75b50e46b038ddfdad023d4189be6002401c3, invariato e identico a origin/main |

Diff proprio limitato ai 17 file frontend/src e ai cinque Markdown pertinenti. Manifest, lockfile, configurazioni, workflow, backend, contratti, realm e parti TSK-07 identici a main. Criteri AC08-01–12 e colonne Linux conservati; collegamenti relativi e ancore, tabelle e git diff --check verificati. La PR riporta la ripetizione dei quattro controlli sull'head finale e l'esito del relativo run CI, distinto dalle conferme personali Linux/Federico. Nessun nuovo test Maven, Postman o smoke locale: i JAR sono stati costruiti con test saltati per la sessione manuale, come registrato sopra.

Limiti della consegna: browser e guasti reali sono confermati personalmente da Davide soltanto nei casi della tabella; risposta persa dopo commit e altri rifiuti non riproducibili dalla UI restano verifiche isolate. Nome e versione del browser non forniti. Le colonne Linux richiedono le prove personali di Federico; la CI del runner non le sostituisce. Stato In revisione, revisione e integrazione pendenti; nessun merge della PR.

### Chiusura documentale — 15 dicembre 2026

Responsabile e autore **Davide**, revisore **Federico**. Il branch docs/tsk-08-chiusura parte da origin/main **8c43688cedb2dc3bd30ac2ea3119ce36f0e9cd9a**, verificato con fetch, in un worktree separato fuori dal clone. Checkout e modifiche locali preesistenti conservati. La chiusura modifica soltanto i sei Markdown concordati; non ripete localmente test applicativi né prove browser e non modifica codice, contratti, configurazioni o volumi. La CI verifica separatamente l’head della PR documentale.

La [PR #28](https://github.com/Frero0/ProtoForge/pull/28) è approvata da Federico sull’head **a2a6777fcdba7abc6c4e8b5312fefed3ce2a3d70** nella [review 6351902044](https://github.com/Frero0/ProtoForge/pull/28#pullrequestreview-6351902044), fonte esclusiva degli esiti Linux riportati qui. Il [run ci 49312389245](https://github.com/Frero0/ProtoForge/actions/runs/49312389245) su quell’head è verde: frontend, production, inventory e ci riassuntivo superati.

Integrazione verificata indipendentemente dallo stato della PR: squash **8c43688cedb2dc3bd30ac2ea3119ce36f0e9cd9a**, unico parent **2703bd2a05cf713b464dea3339eb48c5518036c0**; albero **28b3308098a4a2d2729caffc40c6060f056cf0a9**, identico a quello dell’head approvato a2a6777. Il contenuto integrato coincide con quello revisionato. TSK-08 è **Conclusa nella presente registrazione**; prima dell’integrazione di questa PR documentale la registrazione è proposta e soggetta alla review di Federico. Con l’integrazione diventa corrente, senza PR di stato successive.

#### Evidenze Windows e Linux e loro attribuzione

Windows: Davide ha confermato personalmente i punti 1–8 e il rilascio finale nella sessione su 36492e6. Frontend e test sono identici a quelli di a2a6777, su cui lint, typecheck, 360 test in 13 file e build hanno exit 0; Node 26.15.0, npm 12.2.3, lockfile SHA-256 0711c8dcb1c2d40783348c39eef75b50e46b038ddfdad023d4189be6002401c3 invariato. Nome e versione del browser Windows non forniti. Le evidenze già registrate sopra restano attribuite a Davide; la review non le attesta al suo posto.

Dalla review di Federico, automatiche Linux sull’head a2a6777: Ubuntu 26.04.1 LTS, kernel 7.0.0-48, Node 26.15.0/npm 12.2.3 tramite fnm 1.39.0, OpenJDK 25.0.4.1, Docker 29.1.3 e Compose 2.40.3. npm ci --no-audit --no-fund exit 0, 230 pacchetti; lint, typecheck, test e build exit 0, 360 test in 13 file, 124 moduli e lo stesso hash del lockfile prima/dopo. Unico avviso lint preesistente exhaustive-deps in RequireSession.tsx. Maven ./mvnw -B verify exit 0: inventory 4 test, production 26 test.

La prova automatica dei punti 1–8 usa Chrome 159 headless sullo stack protoforge-tsk05-linux. Il volume è conservato; ricreato solo Keycloak per reimportare il realm, seguito da provisioning conservativo. Seed su inventory vuoto, riavvii Magazzino senza seed. Registrati soltanto metodo, percorso, status e record locali delle riserve; nessun token, header o corpo salvato. Il layout 320 px è verificato tramite misure, non a vista. Gli arresti prima dell’invio non provano la perdita della risposta dopo commit: quella e gli altri rifiuti non riproducibili dalla UI restano coperti dai test isolati.

Separatamente, Federico conferma personalmente nella review i punti 1–8 superati e le riserve rilasciate, con Firefox 162.0 su MacBook. Lo SHA provato personalmente non è registrato nella review: queste conferme non vengono attribuite alla sessione automatica Ubuntu né a una revisione personale non documentata.

Stato finale delle prove: Windows, quattro tentativi RELEASED e uno REJECTED, nessun attivo in entrambi i servizi; Linux, zero tentativi attivi in Produzione, otto decisioni RELEASED e due REJECTED in Magazzino. Scorte con reserved 0.000; riserve della prova rilasciate, dati e volumi conservati, nessun volume rimosso.

#### Seguiti e limiti

Il seguito TSK-06 sulla classificazione di 502/503 dopo un POST è recepito e chiuso per i comandi di riserva TSK-08: [client](../../frontend/src/api/client.ts) e [workflow](../../frontend/src/reservations/workflow.ts) mantengono esito incerto, chiave e recupero esplicito. La scheda, la review e i test isolati coprono anche errori dopo inoltro/commit e risposta persa; le prove reali con arresto prima dell’invio non dimostrano quei casi. Il comportamento di creazione commessa TSK-06 resta invariato.

Note non bloccanti della review: Produzione accetta i JWT per 60 secondi oltre i 300 di durata; per osservare un 401 reale occorre attendere più di 6 minuti senza ricaricare. In sviluppo React esegue due letture per il doppio montaggio, la prima annullata; non ci sono mutazioni duplicate. Resta il limite dichiarato: la storia dei tentativi chiusi non è recuperabile senza il relativo link.

Restano i seguiti TSK-07: regole del compiler react-hooks, avviso exhaustive-deps in RequireSession.tsx, prove end-to-end in CI, coverage e scansioni. Questa chiusura non assegna né avvia un task successivo: occorre una preparazione separata nel registro. La PR documentale richiede branch aggiornato e ci verde prima dell’integrazione; nessun merge è incluso in questa consegna.

Controlli documentali della chiusura: soltanto i sei Markdown autorizzati, criteri AC08-01–12 e storia precedente conservati, modifiche condivise limitate alle parti concordate; 155 collegamenti relativi e ancore risolti, 18 tabelle con 202 righe coerenti e git diff --check pulito. Nessun percorso personale o riferimento estraneo aggiunto. Head e CI della PR documentale sono riportati nella consegna.
