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

Gli URL seguono `issuer` nell'ambiente; nell’export Auth URL aggiunge `?prompt=login` per scegliere esplicitamente l’utente a ogni prova. Il callback alternativo Postman `https://oauth.pstmn.io/v1/callback` è autorizzato nel realm; il callback HTTP loopback è riservato allo script locale. Non scegliere password grant.

Accedere con `production-demo` / `demo-local-only`, poi **Use Token** e inviare la richiesta: atteso 200 e `{"service":"production"}`. Non abilitare condivisione/sincronizzazione del token. Le credenziali sono solo per la fixture locale.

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
