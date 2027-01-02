# Prove Postman di Produzione

Avviare Keycloak e l'artefatto Java seguendo [sviluppo](../../docs/development.md). Importare `production.postman_collection.json` e `local.postman_environment.json`, quindi selezionare **ProtoForge locale (demo)**. Sono export JSON v2.1, importabili anche nelle versioni che propongono una rappresentazione YAML su disco. Gli export versionati non contengono token o dati personali.

## Richieste senza login

Eseguire 01, 02 e 03: health pubblico 200 con `status UP`, diagnostica senza token 401, token malformato 401. Ogni richiesta contiene script di verifica dello stato; quelle riuscite controllano anche il JSON minimale. Il token malformato è una stringa dimostrativa, non un token scaduto.

## Login con ruolo production

Nella richiesta **04 - Ruolo production**, aprire Authorization, tipo **OAuth 2.0**, e Get New Access Token. Controllare i campi importati:

| Campo | Valore |
| --- | --- |
| Grant Type | Authorization Code (With PKCE) |
| Authorize using browser | Abilitato |
| Callback URL | https://oauth.pstmn.io/v1/browser-callback |
| Auth URL | http://localhost:8180/realms/protoforge-local/protocol/openid-connect/auth |
| Access Token URL | http://localhost:8180/realms/protoforge-local/protocol/openid-connect/token |
| Client ID | protoforge-postman |
| Client Secret | Vuoto |
| Scope | openid |
| Code Challenge Method | SHA-256 / S256 |
| Client Authentication | Send client credentials in body (senza secret) |

Gli URL seguono `issuer` nell'ambiente; nell’export Auth URL aggiunge `prompt=login` e un `login_hint` distinto per precompilare l’utente della prova. Verificare sempre il nome effettivo nel modulo di login: il nome assegnato al token nel gestore Postman è soltanto un’etichetta, non identifica l’utente autenticato. Il callback alternativo Postman `https://oauth.pstmn.io/v1/callback` è autorizzato nel realm; il callback HTTP loopback è riservato allo script locale. Non scegliere password grant.

Accedere con `production-demo` / `demo-local-only`, poi **Use Token** e inviare la richiesta: atteso 200 e `{"service":"production"}`. Non abilitare condivisione/sincronizzazione del token. Le credenziali sono solo per la fixture locale.

### Se il browser resta sulla conferma senza tornare a Postman

Se Firefox mostra la conferma di autenticazione e il banner di popup bloccato, usare **Preferences** nel banner per consentire i popup del solo `oauth.pstmn.io`, poi ricaricare. Accettare l’apertura di Postman se richiesta. Se il tentativo nel frattempo è scaduto, annullare l’autenticazione in Postman e richiedere un nuovo token. Un callback riuscito nel browser non attesta ancora l’invio della richiesta API.

Se il ritorno resta bloccato, annullare il tentativo e in **Configure New Token** deselezionare **Authorize using browser**; impostare Callback URL a `https://oauth.pstmn.io/v1/callback`. Richiedere un nuovo token e accedere nella finestra interna di Postman, poi **Use Token → Send**. Questa alternativa mantiene Authorization Code con PKCE ed è stata provata sul PC Linux di Federico con la richiesta 04 (200). Entrambi i callback HTTPS sono già autorizzati nel realm locale.

### Se il client non viene trovato

In Postman 12 l'importazione può trasformare il Client ID in un riferimento `{{auth_secret_...}}`. Se la variabile non viene risolta, Keycloak mostra “Client not found”. Nel pannello Authorization scorrere fino a Client ID e sostituire il riferimento con `protoforge-postman` in chiaro; lasciare Client Secret vuoto e richiedere un nuovo token. Il Client ID è un identificativo pubblico, non una password. Controllare anche che l'ambiente selezionato sia quello importato, non un precedente ambiente con nome simile.

## Login senza ruolo

Nella richiesta **05 - Utente senza ruolo** ottenere un nuovo token con gli stessi parametri e utente `viewer-demo` / `demo-local-only`. Per evitare che il browser riusi il primo account, usare nell'Auth URL `.../auth?prompt=login`, oppure uscire dalla sessione Keycloak prima del nuovo login. Premere Use Token e inviare: atteso 403. Entrambi i token hanno audience corretta; cambia il ruolo.

Se la richiesta 05 restituisce 200, non è un esito riuscito della prova: controllare di avere ottenuto e applicato il nuovo token di viewer-demo, anziché riusare quello di production-demo. Dare nomi distinti ai token (production-demo e viewer-demo) nel gestore Postman; cambiare richiesta non cambia automaticamente il token selezionato.

Le prove 04/05 richiedono il login interattivo, non sono automatizzate dal Collection Runner grafico. Non copiare token nei file JSON/YAML del repository. Se Postman propone di collegare la cartella Git o sincronizzarla, controllare che le variabili sensibili restino locali.

## Token scaduto

Salvare solo localmente nella variabile `expiredToken` un access token prima valido (usare una variabile locale/sensibile, non condivisa). Attendere l'istante `exp` più 60 secondi di tolleranza del validatore; poi eseguire 06: atteso 401. Il token non va alterato, altrimenti si starebbe provando una firma errata. Con variabile vuota la richiesta viene saltata con errore esplicito, per non confondere assenza e scadenza.

I test Maven isolano anche firma errata, issuer errato, audience errata/assente, tempi e mappatura dei ruoli; non servono token contraffatti in Postman. Registrare quali prove grafiche sono state davvero eseguite nella [scheda TSK-02](../../docs/tasks/TSK-02-bootstrap-production.md#evidenze). Per ripetere i casi base con Keycloak reale da terminale è disponibile lo script indicato in sviluppo.

## Pulizia

Eliminare i token e il valore locale `expiredToken` dopo le prove. Prima di esportare nuovamente rimuovere token, cookie, header Authorization e variabili valorizzate. Arresto e ricreazione dei dati dimostrativi sono descritti in sviluppo. Una nuova importazione del realm cambia le chiavi: ottenere nuovi token.

## Prima commessa — TSK-03

Importare entrambi i JSON aggiornati da `tools/postman/` con **Import → Files**, conservando come copia eventuali collection precedenti. Selezionare l'ambiente demo appena importato. Usare i file del proprio checkout aggiornato, senza dipendere dai percorsi temporanei delle prove precedenti; da un selettore file Linux si può usare Ctrl+L per incollare il percorso completo.

1. Ottenere i token delle richieste 04/05 come sopra. Copiare ciascun access token nel solo valore locale/sensibile di `productionToken` e `viewerToken` nell'ambiente. Non modificarne il valore condiviso, non sincronizzarli e non esportarli. Se scadono, ripetere i due login. I token demo misurati durano 300 secondi: dopo un nuovo login o rinnovo ricopiare il nuovo access token nella variabile corrispondente; la variabile non si aggiorna automaticamente. Se Refresh risponde invalid_grant, richiedere un nuovo token. Usare la collection aggiornata **ProtoForge - Produzione**, distinguendola dalle vecchie copie **bootstrap**. Le richieste con variabile token vuota vengono saltate prima dell’invio: l’assenza di una nuova chiamata non è un esito superato.
2. Nella cartella **Commessa - percorso e rifiuti** eseguire 07: genera un codice nuovo e salva localmente `orderId`, `orderCode` e `orderSnapshot`. Attesi 201, Location e snapshot. Non rieseguire 07 prima del caso duplicato 09.
3. Eseguire 08 (200 e confronto integrale con orderSnapshot), 09 (409), 10 e 11 (201/200 e quantità 5). La richiesta 11 controlla stato e quantità: non confronta integralmente il secondo snapshot. Il runner Python confronta integralmente entrambe le commesse da esso create, usando la propria ricevuta locale: è una prova distinta dai controlli della richiesta 11. Non serve cancellare dati per ripetere il percorso: 07 e 10 generano altri codici.
4. Eseguire i casi 400/422/404/415 e 401/403 della stessa cartella. I rifiuti viewer usano contenuto/ID non valido per provare che il permesso venga controllato prima della validazione.
5. I due casi **JWT scaduto** richiedono `expiredToken` locale con token prima valido, dopo `exp + 60s`; con variabile vuota vengono saltati e non valgono come prova. Eseguirli separatamente, oppure deselezionarli nel Runner.
6. Per la persistenza conservare `orderId`/`orderSnapshot` e `secondOrderId`, fermare e riavviare JAR e PostgreSQL come nella guida e ripetere 08/11. Distinguere il confronto integrale di 08 dal controllo 200/quantità 5 di 11; affiancare la prova del runner Python con le proprie creazioni e la propria ricevuta, usando la modalità `--read` documentata nella guida di sviluppo. Non inviare una nuova 07 per questa verifica.
7. La cartella **Guasto controllato** si esegue separatamente: con JAR attivo fermare soltanto il PostgreSQL del progetto demo, inviare il caso 503, ripristinare il container e inviare il caso 200. I comandi esatti sono in sviluppo. Non includere questa cartella in un normale Run dell'intera collection.

Le prove Maven coprono i casi concorrenti e il cambio fixture; la GUI non li dimostra da sola. Lo script `work-orders-smoke.py` ripete il percorso con Keycloak reale da terminale, senza esportare token. Un runner automatico della collection resta distinto dall'importazione e dall'uso grafico. Risultati separati nella [scheda TSK-03](../../docs/tasks/TSK-03-first-persistent-work-order.md#evidenze-windows-e-review-di-davide): Linux con prove da terminale, Newman e conferme grafiche di Federico; Windows con prove Maven/Python riportate nelle review e conferme personali Postman 12.38.6 di Davide. Le pendenze GUI Windows della prima review sono risolte dalla review finale del 3 dicembre. Newman non è stato eseguito su Windows.

Prima di esportare svuotare anche `productionToken`, `viewerToken`, `expiredToken`, ID/codici e snapshot creati dalle prove; rimuovere cookie, token OAuth memorizzati e risposte salvate. Gli export versionati lasciano tutte queste variabili vuote e non contengono esempi di risposte catturate. Gli esempi di dominio pubblici restano nel dataset di contratto.

## Riserva materiali — TSK-04

Tre export nuovi, da importare con **Import → Files** accanto a quelli di TSK-03, che restano invariati:

| File | Contenuto |
| --- | --- |
| `material-reservations.postman_collection.json` | **ProtoForge - Riserva materiali**: percorso di Produzione con riserva, rifiuto, rilascio e nuovo tentativo, con le giacenze di Magazzino; errori e permessi; guasto controllato; utilità per rilasciare una riserva preesistente |
| `inventory.postman_collection.json` | **ProtoForge - Magazzino**: health, letture di giacenze e richieste, matrice 401/403 |
| `material-reservations-local.postman_environment.json` | Ambiente **ProtoForge locale TSK-04 (demo)**: URL di Produzione (8080), Magazzino (8081) e issuer; token, chiavi, ID e snapshot vuoti |

Prerequisiti: stack Compose, provisioning e due JAR avviati come nella [guida di sviluppo](../../docs/development.md#magazzino-e-riserva-materiali--tsk-04). I comandi di riserva e rilascio passano sempre da Produzione: Magazzino accetta comandi solo dal client applicativo, che Produzione usa con client credentials.

### Token

Con gli stessi parametri PKCE della richiesta 04 ottenere tre token e copiarne l'access token solo nel valore locale/sensibile della variabile corrispondente:

| Variabile | Utente | Uso |
| --- | --- | --- |
| `productionToken` | `production-demo` | Comandi e letture di Produzione |
| `viewerToken` | `viewer-demo` | Casi 403 |
| `inventoryToken` | `inventory-demo` (creato dal provisioning) | Letture di Magazzino e casi 403 sui comandi diretti |

Password demo di tutti e tre: `demo-local-only`. Usare `prompt=login` e controllare l'utente nel modulo di login, come per 04/05. Dopo il provisioning lo stesso client `protoforge-postman` emette token con audience sia `protoforge-production` sia `protoforge-inventory`: cambia solo il ruolo. I token durano 300 secondi; ricopiare il nuovo valore dopo ogni rinnovo.

`serviceToken` è facoltativo e serve solo alla richiesta I03. Si ottiene con **Client Credentials**, Client ID `protoforge-production-service` e il secret letto localmente da `infra/.env.inventory`, scritto solo nel campo Client Secret del pannello e mai in variabili esportate. Senza valore la richiesta I03 viene saltata: non conta come prova.

### Percorso principale

1. Le prime due richieste leggono AL e AUX e salvano le giacenze iniziali. Se segnalano disponibilità insufficiente, una riserva precedente è ancora attiva: nella cartella **Utilità** impostare localmente `existingOrderId` ed `existingRequestId` del tentativo attivo, eseguire U01 per controllarlo e U02 per rilasciarlo, poi ripartire dall'inizio. Non si usano seed o reset.
2. Eseguire in ordine la cartella **Riserva - percorso principale** (anche con il Runner grafico): R01 crea una commessa nuova e azzera chiavi e ID del giro precedente; R02 riserva con una chiave `reservationKey` generata e conservata; seguono stato, giacenze (reserved +20 AL e +2.5 AUX, onHand invariato), replay con la stessa chiave, commessa invariata e ancora CREATED, seconda commessa con rifiuto `INSUFFICIENT_STOCK` e lettura locale della stessa decisione, conflitto `ACTIVE_RESERVATION_EXISTS`, rilascio, rilascio ripetuto, nuova riserva e rilascio finale. Il giro termina con le giacenze iniziali, quindi si può ripetere.
3. Eseguire poi **Riserva - errori e permessi** (400, 415, 404, 409, recupero di un tentativo rilasciato, 401 e 403) e la collection **ProtoForge - Magazzino**: I02/I03 leggono la richiesta della riserva appena fatta, quindi richiedono `requestId` salvato da R02.

Se una richiesta risponde 202 o 503, non cambiare chiave: rieseguire la stessa richiesta o usare il recupero (`reconcile`). Una chiave nuova serve solo dopo REJECTED o RELEASED.

### Guasto controllato

Eseguire separatamente la cartella **Guasto controllato**, una richiesta alla volta: G01 con tutto attivo; arrestare il JAR di Magazzino (Ctrl+C nel suo terminale); G02 deve rispondere 202 `UNKNOWN` con `DEPENDENCY_UNAVAILABLE` entro 10 secondi e G03 restituisce lo stesso tentativo senza nuovo invio; riavviare Magazzino; G04 recupera lo stesso ID come RESERVED e G05 lo rilascia. Non includere questa cartella in un Run completo.

### Cosa non dimostra la GUI

Concorrenza, risposta persa dopo commit remoto, crash nelle finestre di guasto, rifiuti `MATERIAL_NOT_USABLE` e fabbisogno non definito richiedono dati o guasti controllati: li verificano i test Maven e il runner distribuito descritti nella guida, non una collection sequenziale. Prima di esportare di nuovo svuotare token, chiavi, ID, snapshot e `existing*`, rimuovere cookie e token OAuth memorizzati e non salvare risposte come esempi.

## Pianificazione delle lavorazioni — TSK-09

Due export nuovi, da importare con **Import → Files**; quelli di TSK-03 e TSK-04 restano invariati:

| File | Contenuto |
| --- | --- |
| `work-planning.postman_collection.json` | **ProtoForge - Pianificazione lavorazioni**: fermo di MC-CNC-02, anagrafica, piano, rifiuti di sequenza, compatibilità, qualifica e macchina ferma, assegnazione e riassegnazione, completamento, rilascio bloccato, conflitti fra due commesse, errori e permessi, rilettura dopo il riavvio |
| `work-planning-local.postman_environment.json` | Ambiente **ProtoForge locale TSK-09 (demo)**: URL di Produzione (8080) e Manutenzione (8083), issuer; token, ID e snapshot vuoti |

Prerequisiti: stack, provisioning e JAR avviati come nella [guida di sviluppo](../../docs/development.md#pianificazione-delle-lavorazioni--tsk-09). Da TSK-12 una macchina si ferma solo con un comando di Manutenzione: servono quindi anche quel servizio, `provision-maintenance.py` e `maintenanceToken` (`maintenance-demo`), oltre a `productionToken` (`production-demo`) e `viewerToken` (`viewer-demo`). Dopo la cartella di preparazione Manutenzione si può spegnere. I token sono ottenuti come per TSK-04 con password `demo-local-only` e copiati solo nel valore locale/sensibile.

**Giacenze.** La collection riserva 20 AL e 2.5 AUX per la prima commessa, 5 ST e 1.25 AUX per la seconda. Una riserva usata dal piano non si può rilasciare (`RESERVATION_IN_USE`) e il consumo non è ancora previsto: un giro completo lascia quelle quantità impegnate. Con le giacenze demo (30 AL) il percorso si esegue **una volta per volume**; per questo la guida usa un progetto Compose dedicato. Se 05 o 31 falliscono con «Giacenza insufficiente», il volume non ha più disponibilità: non cancellare volumi, creare un nuovo progetto come da guida.

### Ordine dei passi

1. Cartella **Preparazione - fermo di MC-CNC-02**: P1 legge lo stato della macchina, P2 registra il fermo, P3 attende che Produzione lo riceva. Se la macchina è già ferma, P2 viene saltata.
2. Cartella **Pianificazione - percorso principale** (anche con il Runner grafico): 01 anagrafica iniziale con MC-CNC-02 ferma; 02 crea una commessa nuova da 20 con codice generato; 03–04 piano senza riserva e rifiuto `MATERIALS_NOT_RESERVED`; 05 riserva (chiave generata); 06–13 rifiuti di sequenza, completamento non assegnato, macchina incompatibile, operatore non qualificato, risorse e lavorazione inesistenti; 14 piano invariato; 15–17 assegnazione, ripetizione identica e riassegnazione (versione 2, due voci di storico); 18 anagrafica con la macchina liberata; 19 rilascio bloccato; 20–22 completamento, ripetizione identica e rifiuto di riassegnazione; 23–26 seconda lavorazione, rilascio ancora bloccato, tentativo ancora RESERVED e commessa invariata in stato CREATED.
3. Cartella **Pianificazione - conflitti e macchina ferma**: seconda commessa da 5 con riserva; 32 macchina ferma; 33 alternativa compatibile; 34 `MACHINE_BUSY`; 35 riassegnazione; 36 `OPERATOR_BUSY`; 37–38 completamenti; 39 piano finale, salvato per il confronto dopo il riavvio.
4. Cartella **Pianificazione - errori e permessi**: 401 senza token e con token malformato, 403 con `viewer-demo` sulle quattro rotte (anche su commessa inesistente), 404, 400 e 415.
5. Arrestare il JAR di Produzione (Ctrl+C), fermare e riavviare PostgreSQL come indicato nella guida, riavviare il JAR e ottenere un nuovo token; eseguire la cartella **Persistenza - eseguire dopo il riavvio**: piano identico a quello salvato in 39 e stesso completamento della 20.

### Cosa non dimostra la GUI

Gare fra richieste simultanee, tentativi PENDING/UNKNOWN/RELEASE_PENDING e guasti del database richiedono condizioni controllate: li verificano `WorkPlanningTests` e `work-planning-distributed.py`. Prima di esportare di nuovo svuotare token, ID e snapshot, rimuovere cookie e token OAuth memorizzati e non salvare risposte come esempi.

## Qualità ed eventi — TSK-10

| File | Contenuto |
| --- | --- |
| `quality-events.postman_collection.json` | **ProtoForge - Qualità ed eventi**: lotto aperto dall'evento, elenco dei lotti, verifiche, pezzo respinto, rilavorazione, seconda verifica, commessa chiudibile, errori e permessi, rilettura dopo il riavvio |
| `quality-events-local.postman_environment.json` | Ambiente **ProtoForge locale TSK-10 (demo)**: URL di Produzione (8080) e Qualità (8082), issuer; token, ID e snapshot vuoti |

Prerequisiti: stack, i due provisioning e i tre JAR avviati come nella [guida di sviluppo](../../docs/development.md#qualità-ed-eventi--tsk-10). Servono `productionToken` (`production-demo`), `qualityToken` (`quality-demo`) e `viewerToken` (`viewer-demo`), ottenuti come per TSK-04 con password `demo-local-only` e copiati solo nel valore locale/sensibile. Un token ottenuto prima di `provision-quality.py` non contiene l'audience di Qualità: richiederne uno nuovo.

**Giacenze.** Ogni giro riserva 5 ST e 1.25 AUX, che il piano lascia impegnati: con le giacenze demo (10 ST) sono possibili **due giri per volume**. Se la 02 fallisce con «Giacenza insufficiente», controllare il caricamento come da guida oppure creare un nuovo progetto Compose; non cancellare volumi esistenti.

**Attesa degli eventi.** Un evento arriva in genere entro un secondo. Le richieste 08, 19, 27, 31 e 33 nel Runner si ripetono da sole ogni mezzo secondo, al massimo venti volte, poi falliscono. Inviandole a mano, se la scheda dei test è vuota il dato non è ancora arrivato: inviare di nuovo.

### Ordine dei passi

1. Cartella **Qualità - percorso principale** (anche con il Runner grafico), per intero e in ordine: 01–03 commessa nuova da 5, riserva e assegnazione; 04–05 lotto assente e verifica rifiutata con `LOT_NOT_OPEN`; 06–07 completamento dell'ultima lavorazione e ripetizione identica; 08–10 lotto aperto dall'evento, elenco dei lotti, nessun esito in Produzione; 11–16 prima verifica, ripetizione e rifiuti; 17–18 pezzo 2 respinto e riverifica troppo presto; 19–22 esiti in Produzione, senza le note interne, e rifiuti della rilavorazione; 23–26 decisione e completamento, entrambi ripetuti; 27–28 stesso pezzo con la verifica 2; 29–31 cinque verifiche ma quattro pezzi accettati, commessa non chiudibile; 32–33 ultimo pezzo e commessa chiudibile; 34–36 stato `CREATED`, lotto completo e fuori dall'elenco.
2. Cartella **Qualità - errori e permessi**: 401 senza token e con token malformato, 403 con gli utenti sbagliati anche su commesse inesistenti, 404, 400 e 415. Usa la commessa creata al passo 01.
3. Riavviare servizi, PostgreSQL e RabbitMQ come indicato nella guida, ottenere nuovi token ed eseguire **Persistenza - eseguire dopo il riavvio**: esiti, lotto e completamento uguali a quelli salvati in 33, 35 e 06.

### Cosa non dimostra la GUI

Gare fra richieste e fra consumatori, arresto fra commit e pubblicazione, tentativi ripetuti e riconsegne richiedono condizioni controllate: li verificano i test dei due servizi e `quality-events-distributed.py`. Duplicati, messaggi malformati e broker fermo si provano a mano con l'[interfaccia di gestione](../../docs/development.md#interfaccia-di-gestione-di-rabbitmq). Prima di esportare di nuovo svuotare token, ID e snapshot, rimuovere cookie e token OAuth memorizzati e non salvare risposte come esempi.

## Manutenzione, fermi e ripristini — TSK-12

| File | Contenuto |
| --- | --- |
| `maintenance.postman_collection.json` | **ProtoForge - Manutenzione, fermi e ripristini**: fermo, ripetizioni e rifiuti, lavorazione coinvolta e alternative in Produzione, riassegnazione, ripristino, controllo di versione, errori e permessi, rilettura dopo il riavvio |
| `maintenance-local.postman_environment.json` | Ambiente **ProtoForge locale TSK-12 (demo)**: URL di Produzione (8080) e Manutenzione (8083), issuer; token, ID, numeri dei fermi e snapshot vuoti |

Prerequisiti: stack, provisioning e JAR avviati come nella [guida di sviluppo](../../docs/development.md#manutenzione-fermi-e-ripristini--tsk-12). Magazzino serve solo per la prima cartella: poi si può spegnere e avviare Manutenzione. Servono `productionToken` (`production-demo`), `maintenanceToken` (`maintenance-demo`), `qualityToken` (`quality-demo`) e `viewerToken` (`viewer-demo`), ottenuti come per TSK-04 con password `demo-local-only` e copiati solo nel valore locale/sensibile. Un token ottenuto prima di `provision-maintenance.py` non contiene l'audience di Manutenzione: richiederne uno nuovo.

**Fermi e ripristini sono definitivi.** Non si correggono e non si annullano: controllare macchina, motivo e testo prima dell'invio. I numeri dei fermi li legge la 10 da Manutenzione. Se MC-SAW-01 o MC-CNC-01 sono già ferme, ripristinarle prima di cominciare.

**Giacenze.** Ogni giro riserva 20 AL per la prima commessa e 5 ST per la seconda, che il piano lascia impegnati: con le giacenze demo il percorso si esegue **una volta per volume**, e non dopo quello di TSK-09. Se la 02 o la 04 falliscono con «Giacenza insufficiente», creare un nuovo progetto Compose; non cancellare volumi esistenti.

**Attesa degli eventi.** Le richieste 18, 34, 41 e 44 nel Runner si ripetono da sole ogni mezzo secondo, al massimo venti volte, poi falliscono. Inviandole a mano, se la scheda dei test è vuota il dato non è ancora arrivato: inviare di nuovo.

### Ordine dei passi

1. Cartella **Manutenzione - commesse e assegnazioni**: 01–04 due commesse con i materiali riservati; 05–06 CUT su MC-SAW-01 e MILL su MC-CNC-01.
2. Cartella **Manutenzione - fermo e ripianificazione**: 10 elenco delle macchine; 11–12 ripristino senza fermo e numero inatteso; 13 fermo di MC-SAW-01; 14–16 ripetizione identica, contenuto diverso e secondo fermo; 17 elenco con il fermo aperto; 18–19 il fermo arriva in Produzione, con la lavorazione coinvolta e le alternative; 20–21 completamento rifiutato e piano invariato; 22–24 riassegnazione a MC-SAW-02, nessuna lavorazione coinvolta, rifiuto della macchina ferma.
3. Cartella **Manutenzione - ripristino**: 30–33 ripristino, ripetizioni e contenuto diverso; 34–36 macchina di nuovo disponibile e libera, CUT rimasta su MC-SAW-02 e completata.
4. Cartella **Manutenzione - fermo e ripristino senza ripianificare**: 40–42 fermo di MC-CNC-01, MILL coinvolta e non completabile; 43–46 ripristino, stessa assegnazione con la stessa versione, completamento; 47–49 storico e stato finale, salvati per il confronto dopo il riavvio.
5. Cartella **Produzione - decisioni sulla versione letta**: DRILL della prima commessa con `If-Match`: 50 versione corrente; 51 e 53 versione superata, 412 `OPERATION_CHANGED`; 52 stessa coppia ripetuta; 54 forma non valida; 55 completamento. Senza intestazione vale il comportamento delle altre cartelle.
6. Cartella **Manutenzione - errori e permessi**: 401 senza token e con token malformato, 403 con gli altri tre utenti anche su macchine inesistenti, 404, 400 (compresi NUL e surrogato isolato nei testi) e 415.
7. Riavviare servizi, PostgreSQL e RabbitMQ come indicato nella guida, ottenere nuovi token ed eseguire **Persistenza - eseguire dopo il riavvio**: macchine, storico e fermi uguali a quelli salvati in 47–49.

### Cosa non dimostra la GUI

Gare fra richieste e fra evento e comando, arresto fra commit e pubblicazione, tentativi ripetuti ed eventi fuori ordine richiedono condizioni controllate: li verificano i test dei due servizi e `machine-events-distributed.py`. Duplicati, messaggi malformati e broker fermo si provano a mano con l'[interfaccia di gestione](../../docs/development.md#postman-riavvio-e-arresto). Prima di esportare di nuovo svuotare token, ID e snapshot, rimuovere cookie e token OAuth memorizzati e non salvare risposte come esempi.

## Specifica della commessa — TSK-16

Le richieste stanno nella stessa collection di Qualità, `quality-events.postman_collection.json`, con lo stesso ambiente: importare di nuovo entrambi i file. Prerequisiti e token sono quelli di [TSK-10](#qualità-ed-eventi--tsk-10). Produzione apre anche la 9090, usata da Qualità: deve essere libera. Postman chiama solo le rotte REST.

**Dati di partenza.** Serve la commessa creata dalla cartella **Qualità - percorso principale**, con il lotto aperto: le richieste usano il suo `orderId`. Non consumano altre giacenze e si possono ripetere.

1. Cartella **Specifica della commessa**: 80 specifica con le tolleranze, salvata per i confronti; 81 stessa commessa letta in Produzione, con gli stessi valori; 82 ID non valido, 400; 83 commessa senza lotto, 404; 84 senza token, 401; 85–86 ruoli sbagliati, 403.
2. Fermare **soltanto** Produzione, con Ctrl+C nel suo terminale, ed eseguire **Specifica - eseguire con Produzione spenta**: 90 risponde 503 `SPECIFICATION_UNAVAILABLE` entro 5 secondi; 91 mostra che Qualità continua a rispondere.
3. Riavviare Produzione, attendere che sia pronta ed eseguire **Specifica - eseguire con Produzione riaccesa**: 92 restituisce la stessa specifica della 80, senza riavviare Qualità.

Le cartelle dei punti 2 e 3 si eseguono da sole, non in un giro completo della collection. I token durano 300 secondi: se scadono, ottenerne di nuovi.

**Cosa non dimostra la GUI.** Produzione lenta, molte letture insieme, numero di chiamate e assenza dei token nei log li verifica `work-order-specification-distributed.py`, descritto nella [guida](../../docs/development.md#prova-con-processi-reali-della-specifica). Prima di esportare di nuovo svuotare anche `specificationSnapshot`.
