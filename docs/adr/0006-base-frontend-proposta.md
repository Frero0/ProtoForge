---
stato: proposta
aggiornato: 2026-12-09
---
# ADR-0006 — Base frontend React e login locale

Stato: **Proposta**. Non ancora accettata dal team.

Data: 2026-12-09.

Issue o PR: PR di preparazione del branch `docs/tsk-05-preparazione` verso main; attività [TSK-05](../tasks/TSK-05-react-base-local-login.md).

## Contesto

La fase 5 della [sequenza](../project-sequence.md#5--interfaccia-e-ci) porta nel browser le API di Produzione già disponibili. Prima delle schermate di commessa e riserva servono una base costruibile, navigazione e accesso locale. [ADR-0002](0002-struttura-backend-proposta.md) stabilisce il disegno dei servizi e dell’accesso finale, ma non sceglie toolchain o conservazione della sessione frontend. [ADR-0003](0003-versioni-bootstrap-proposta.md) fissa le versioni backend e non viene modificato da questa proposta.

Il realm locale dispone di `production-demo`, con ruolo realm `production`, e `viewer-demo`, senza quel ruolo. Il client pubblico `protoforge-postman` ha PKCE S256 e mapper audience `protoforge-production`; i suoi callback sono destinati a Postman e agli smoke, non alla webapp. La [configurazione di Produzione](../../backend/services/production/src/main/java/it/protoforge/production/infrastructure/security/SecurityConfiguration.java) richiede quel ruolo per `GET /api/production/diagnostics`. Non si modifica Spring né si abilita un nuovo contratto per provare il login.

## Alternative

Tutte le righe seguenti sono **proposte da concordare**, con alternative esplicite; le fonti ufficiali sono state consultate il **9 dicembre 2026**. I riferimenti SRC-17–31 sono descritti in [SOURCES](../../context/SOURCES.md#preparazione-di-tsk-05-del-9-dicembre-2026). Le major qui proposte delimitano il confronto; versioni esatte, requisiti `engines` e dipendenze effettive andranno fissati e verificati alla presa in carico applicativa. La compatibilità dichiarata dai produttori non costituisce una build del progetto.

| Scelta | Proposta e motivazione | Alternative e compromessi | Fonti ufficiali, consultazione 2026-12-09 |
| --- | --- | --- | --- |
| D01 · Runtime | Node **26 LTS**, per partire sulla linea LTS più recente; stessa versione esatta sui due PC alla presa in carico | Node **24 LTS**, con patch supportata dalla toolchain; più conservativo. Mantenere Node 22.12.0 rilevato su Windows non soddisfa i requisiti dichiarati di Router 8/npm 12 | [Node releases](https://nodejs.org/en/about/previous-releases), SRC-17/21/31 |
| D02 · Pacchetti | **npm 12**, `package-lock.json` versionato e `npm ci`; una procedura riproducibile senza aggiungere un gestore diverso | npm **11** da verificare con i pin scelti; pnpm/Yarn richiedono un’ulteriore scelta e gestione della distribuzione. Corepack non è più distribuito da Node 25, quindi non va presupposto disponibile | [Corepack Node 24](https://nodejs.org/docs/latest-v24.x/api/corepack.html), [npm ci](https://docs.npmjs.com/cli/v12/commands/npm-ci), SRC-18/31 |
| D03 · UI e build | React **19.x** con React DOM della stessa linea e Vite **8**: applicazione browser senza necessità di rendering server in questo incremento | Vite **7** ancora supportato ma con orizzonte più breve; un framework con rendering server aumenta la configurazione senza un requisito corrente. React 18 non soddisfa il minimo dichiarato di Router 8 | [React versions](https://react.dev/versions), [Vite releases](https://vite.dev/releases), SRC-19/20/21 |
| D04 · Navigazione | React Router **8** in modalità libreria **Declarative**, con `BrowserRouter`: pagine e guardia esplicite, senza adottare il framework del router | Modalità Data se servissero loader/actions condivisi; Framework per esigenze successive di rendering/build. Router **7** richiederebbe una motivazione separata; hash routing eviterebbe fallback del server ma modifica gli URL | [Modalità](https://reactrouter.com/start/modes), [changelog](https://reactrouter.com/changelog), SRC-21 |
| D05 · Tipi | TypeScript **6**, scegliendo inizialmente una patch **6.0.x** compatibile con il linter; typecheck separato dalla trasformazione Vite | TypeScript **7** è disponibile, ma non rientra nel supporto dichiarato del linter consultato (`>=4.8.4 <6.1.0`). Rivalutarlo prima dei pin se il supporto cambia; JavaScript ridurrebbe i controlli statici sui dati API | [TypeScript](https://www.typescriptlang.org/download/), [supporto typescript-eslint](https://typescript-eslint.io/users/dependency-versions/), SRC-22/31 |
| D06 · Architettura OAuth | Client browser **pubblico**, Authorization Code e **PKCE S256**; niente client secret. È l’incremento locale previsto, con dati demo | Un **Backend for Frontend (BFF)** custodisce i token sul server e offre maggiori garanzie; è valutato e rinviato, perché aggiunge un backend di sessione/proxy fuori da TSK-05. Implicit e password grant non sono alternative da adottare | [RFC 10017](https://www.rfc-editor.org/rfc/rfc10017.html), [adapter Keycloak](https://www.keycloak.org/securing-apps/javascript-adapter), SRC-23/24 |
| D07 · Client Keycloak | Client dedicato `protoforge-frontend-local`, pubblico, callback e origine di sviluppo esatti, mapper audience equivalente al mapper Produzione esistente | Riutilizzare `protoforge-postman` accoppia prove e applicazione: scartato. La configurazione può essere consegnata in TSK-05 oppure in una PR backend separata; responsabilità da concordare | [Configurazione adapter](https://www.keycloak.org/securing-apps/javascript-adapter), SRC-24 e realm versionato |
| D08 · Librerie OIDC | `oidc-client-ts` **3** con `react-oidc-context` **3**: protocollo OIDC e integrazione con lo stato React, senza implementare a mano PKCE o la validazione del callback | `keycloak-js` **26**, coerente con la major del server locale, evita l’adattatore React aggiuntivo ma richiede l’integrazione dello stato nel progetto. Versioni esatte e funzionamento con server 26.8.2 da provare | [oidc-client-ts](https://authts.github.io/oidc-client-ts/), [react-oidc-context](https://github.com/authts/react-oidc-context), [Keycloak](https://www.keycloak.org/securing-apps/javascript-adapter), SRC-24/25/26/31 |
| D09 · Conservazione | Utente e token in memoria mediante configurazione esplicita di `userStore`; `stateStore` del redirect nel default della libreria, oggi `localStorage`, con pulizia | `sessionStorage` per utente e/o stato sopravvive al refresh della scheda e semplifica l’uso, ma lascia token accessibili a JavaScript più a lungo. Il default di `userStore` è sessionStorage: lasciarlo implicito non realizza la proposta in memoria | [UserManagerSettings](https://authts.github.io/oidc-client-ts/interfaces/UserManagerSettings.html), [OidcClientSettings](https://authts.github.io/oidc-client-ts/interfaces/OidcClientSettings.html), [RFC 10017](https://www.rfc-editor.org/rfc/rfc10017.html), SRC-23/25 |
| D10 · API in sviluppo | Un client HTTP basato su `fetch`; URL relativi `/api/production/…` e proxy **Vite** verso Produzione. Per il browser pagina e API hanno la stessa origine; nessun CORS aggiunto a Spring | Chiamata diretta a Produzione con CORS nel servizio richiede origini e preflight configurati prima di Spring Security e una PR backend concordata. Una libreria HTTP aggiuntiva va motivata da esigenze concrete | [server.proxy](https://vite.dev/config/server-options#server-proxy), [CORS Spring Security](https://docs.spring.io/spring-security/reference/servlet/integrations/cors.html), SRC-20/27 |
| D11 · Collocazione e porta | Cartella **frontend/** alla radice; `http://localhost:5173`, porta **5173** fissa con `strictPort: true` per mantenere stabili callback e origine | Porta dinamica o host `127.0.0.1` cambiano l’origine e richiedono valori esatti aggiuntivi concordati nel realm; non si passa automaticamente a una porta libera. Una cartella annidata nel backend ne accoppierebbe la build | [server.port/strictPort](https://vite.dev/config/server-options), SRC-20 e ADR-0002 |
| D12 · Verifiche e stile | **Vitest 5**, **React Testing Library 16**, **ESLint 10** con **typescript-eslint 8**, per client e guardia senza Keycloak reale. CSS semplice o CSS Modules come proposta da discutere | Jest richiede una configurazione distinta da Vite; prove soltanto browser non isolano la gestione degli errori. ESLint **9** può essere valutato se un plugin richiede quella linea. Framework CSS e librerie di componenti richiedono una motivazione specifica | [Vitest](https://vitest.dev/guide/), [Testing Library](https://testing-library.com/docs/react-testing-library/intro/), [ESLint](https://eslint.org/docs/latest/use/getting-started), [compatibilità](https://typescript-eslint.io/users/dependency-versions/), SRC-22/28/29/30/31 |

## Decisione proposta

Nessuna decisione è ancora adottata. Si propone l’insieme sopra, con i dettagli osservabili seguenti e le [domande aperte della scheda](../tasks/TSK-05-react-base-local-login.md#domande-aperte-da-concordare-con-federico). Le risposte, l’eventuale revisione delle proposte e l’accettazione richiedono un commit successivo dopo l’accordo; non si passa automaticamente ad Accettata con la consegna o il merge di questa preparazione.

### Login e configurazione del realm

Usare il server locale già fissato da [Compose](../../infra/compose.yaml), senza aggiornarlo: Keycloak **26.8.2**, issuer `http://localhost:8180/realms/protoforge-local`. Proposta di parametri del nuovo client:

| Parametro | Valore proposto |
| --- | --- |
| Client ID | `protoforge-frontend-local` |
| Tipo e flussi | OpenID Connect; pubblico; standard flow abilitato; implicit, direct access grants e service account disabilitati |
| PKCE | S256 richiesto anche dal server; nessun client secret, nemmeno in variabili frontend |
| Redirect URI | `http://localhost:5173/auth/callback`, valore esatto |
| Web origin | `http://localhost:5173`, valore esatto; nessuna wildcard o `+` |
| Audience | Mapper `oidc-audience-mapper` con `included.custom.audience=protoforge-production`, `access.token.claim=true`, `id.token.claim=false`, come il mapper esistente |
| Scope richiesto | `openid profile`, per identità visualizzabile; verificare nome e ruolo realmente disponibili senza ampliare privilegi |

Il ruolo `production` proviene da `realm_access.roles` del token destinato a Produzione, non da un nome utente o da un ruolo inventato nel frontend. Se si legge il claim dal JWT per mostrarlo, non lo si tratta come verifica crittografica o autorizzazione: decide il resource server. `viewer-demo` deve restare autenticato ma senza quel ruolo e ottenere 403. Non serve concedere il ruolo per far funzionare l’interfaccia.

Il client Postman, i suoi redirect, mapper e impostazioni rimangono identici. Il futuro import va provato su un container Keycloak nuovo e isolato; il solo aggiornamento di un realm già esistente non dimostra l’importazione da JSON. Il team deve decidere dove consegnare questa configurazione prima di Pronta. Questa PR non modifica il JSON né gli export.

Il callback verifica stato e correlazione tramite la libreria, gestisce errore o cancellazione e rimuove i parametri OAuth dall’URL dopo l’elaborazione, come richiesto dalla documentazione di react-oidc-context. Il ritorno alla pagina originaria ammette soltanto percorsi interni controllati. Callback e pagina pubblica non rilanciano un login mentre la libreria sta elaborando il ritorno.

### Sessione, scadenza e uscita

Con la combinazione proposta, impostare esplicitamente `userStore` con `WebStorageStateStore` e `InMemoryWebStorage` in un’istanza stabile di UserManager. Questo evita di persistere l’oggetto User, che contiene i token, nel default browser `sessionStorage`. La libreria usa invece `localStorage` come default di `stateStore`: conserva temporaneamente dati di correlazione e il verificatore PKCE necessari a completare il redirect dopo il cambio di pagina. Non confondere questi dati con l’utente/token; verificarne contenuto e rimozione dopo callback o errore e pulire lo stato scaduto secondo le API della versione fissata. Alternativa esplicita: `sessionStorage` per lo stato del redirect e, se concordato, anche per User.

Un refresh perde l’utente in memoria: una route protetta avvia un nuovo login una sola volta e poi recupera il percorso. La sessione SSO di Keycloak può rendere quel passaggio rapido senza nuova password; non è il rinnovo del token applicativo. L’alternativa sessionStorage conserva la sessione applicativa dopo refresh della scheda, ma va accettata e provata come scelta diversa.

Disabilitare esplicitamente `automaticSilentRenew` (default documentato: true), senza invocare rinnovo, iframe silenzioso o refresh token. Non richiedere `offline_access`; se la risposta include un refresh token, non usarlo né persisterlo e rimuoverlo con l’utente. Token scaduto o risposta 401 eliminano la sessione applicativa e mostrano una richiesta di accesso esplicito, senza rilanciare automaticamente lo stesso login o la richiesta fallita. Un 403 mantiene l’identità e mostra «Accesso negato». Distinguere l’ingresso anonimo iniziale dalla sessione terminata per evitare cicli.

L’eventuale uscita locale cancella utente e token applicativi e torna alla pagina pubblica. Non dichiara terminata la sessione Keycloak, non revoca token e non sostituisce il logout completo di TSK-14. Confermare in ambito o rinviare esplicitamente prima di Pronta.

La conservazione in memoria riduce la persistenza, ma non protegge da codice malevolo già in esecuzione nel browser. RFC 10017 valuta il BFF e lo raccomanda fortemente per applicazioni aziendali, sensibili o con dati personali. Il rinvio qui riguarda soltanto l’incremento locale con dati dimostrativi: non è una decisione sulla sicurezza del deploy production. Non salvare token in URL, log, console o allegati delle prove.

### Client API, proxy e navigazione

Il browser chiama l’API mediante un solo client HTTP; ammettere il bearer soltanto per URL della stessa origine e percorso `/api/production/` con confini verificati, rifiutando destinazioni arbitrarie e redirect HTTP del trasporto che possano cambiare destinazione. Gli endpoint OIDC sono gestiti dalla libreria dedicata, senza ereditare l’header Authorization applicativo. Nessuna chiamata a Magazzino dal browser e nessun segreto di client credentials nella webapp.

In sviluppo proporre un proxy limitato a `/api/production/` verso `http://127.0.0.1:8080`, mantenendo il percorso: la diagnostica resta `/api/production/diagnostics`. La stessa origine riguarda **pagina e API**; le richieste OIDC a Keycloak restano verso l’issuer su porta 8180 e richiedono il web origin esatto nel client Keycloak. Il proxy Vite non è un BFF e non è l’ingresso production di TSK-15. Nessuna configurazione CORS in Spring viene introdotta da TSK-05.

Il client distingue guasto di rete, 401, 403, altri 4xx e 5xx, compresi gli errori del proxy quando Produzione non risponde. Layout e route mostrano caricamento o errore; callback, URL diretto, refresh e pagina sconosciuta devono avere un risultato leggibile. Le prove di fallback riguardano il server di sviluppo; costruire `dist` non dimostra la configurazione del futuro Nginx.

## Conseguenze

La base resta separata dalle schermate TSK-06/08, dalla CI TSK-07, dall’accesso completo TSK-14 e dall’ingresso/immagine/Compose production TSK-15. Non si aggiungono librerie di dominio condivise con i servizi né si modificano i contratti. Ogni nuova dipendenza ha lo scopo indicato nella tabella; eventuali ulteriori dipendenze richiedono motivazione nell’implementazione.

Prima di fissare le patch, rileggere versioni ufficiali, `engines` e peer dependency. Router 8 dichiara come baseline Node 22.22.0+, React 19.2.7+ e Vite 7+; la politica sulle linee LTS può alzare i minimi nelle minor. npm 12 richiede Node `^22.22.2` oppure `^24.15.0` oppure `>=26.0.0`. Quindi la sola presenza di Node 22.12.0/npm 10.9.0 su Windows non rende pronta la toolchain proposta. Non si installa nulla in questo incarico.

I metadati consultati dichiarano Vitest 5 compatibile con Vite 8, Testing Library 16 con React 19, react-oidc-context 3 con oidc-client-ts 3 e typescript-eslint 8 con ESLint 10/TypeScript 6.0.x. Sono vincoli dichiarati, non una matrice eseguita: `npm ci`, lint, typecheck, test e build devono riuscire da checkout pulito su entrambi i PC, senza modifiche al lockfile. La consegna applicativa documenterà i comandi effettivi; questa PR non crea script npm.

## Verifica e accordo ancora necessari

[AC05-01–12 e piano Linux/Windows](../tasks/TSK-05-react-base-local-login.md#criteri-di-accettazione) distinguono test isolati, smoke reali e conferme personali nel browser. Decisioni aperte e responsabilità di configurazione restano nella scheda autorevole. Nessun criterio applicativo è dichiarato superato; accettazione dell’ADR e stato Pronta non sono attestati da questa preparazione documentale.
