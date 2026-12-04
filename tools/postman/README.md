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
