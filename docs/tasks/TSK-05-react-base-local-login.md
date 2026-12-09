---
stato_documento: accordo-registrato-pronta-da-integrazione
aggiornato: 2026-12-09
---
# TSK-05 — Base React con navigazione, client API e login locale

## Risultato e riferimenti

Nella fase 5 «Interfaccia e CI» della [sequenza](../project-sequence.md#5--interfaccia-e-ci), questa attività prepara la base della webapp: una persona apre il browser, entra con l’account dimostrativo locale, vede nome e ruolo e prova l’accesso alla diagnostica di Produzione. Layout, navigazione e un unico client HTTP saranno riutilizzabili dalle schermate successive. Il client HTTP è il punto comune che invia richieste e interpreta gli errori delle API; il login OIDC delega a Keycloak l’identificazione della persona, senza raccoglierne la password nella webapp.

Riferimenti: requisiti [R06/R07](../requirements/README.md), percorso [US02](../requirements/US02.md) come contesto delle future pagine, [architettura](../architecture.md), ADR accettati [0002](../adr/0002-struttura-backend-proposta.md) e [0003](../adr/0003-versioni-bootstrap-proposta.md), [contratto commessa](../../contracts/production/README.md) e [riserva](../../contracts/material-reservations/README.md), già disponibili e invariati. L’endpoint tecnico esistente è definito dalla [configurazione di sicurezza](../../backend/services/production/src/main/java/it/protoforge/production/infrastructure/security/SecurityConfiguration.java) e descritto in [sviluppo](../development.md#avvio-e-arresto-di-produzione). Scelte accettate in [ADR-0006](../adr/0006-base-frontend-proposta.md); [fonti consultate](../../context/SOURCES.md#preparazione-di-tsk-05-del-9-dicembre-2026).

Responsabile **Davide**, revisore **Federico**; assegnazione e stato autorevoli nel [registro](BOARD.md). L’[accordo del 9 dicembre](../adr/0006-base-frontend-proposta.md#accordo-del-team-del-9-dicembre-2026) accetta ADR-0006 e le decisioni sotto. **Pronta decorre dall’integrazione di questa preparazione**; prima del merge è una registrazione proposta. La conferma di Federico avviene mediante la review della [PR #18](https://github.com/Frero0/ProtoForge/pull/18); nessuna review o integrazione è qui dichiarata già avvenuta. La consegna resta soltanto documentale, senza presa in carico applicativa o criteri dichiarati superati.

## Ambito

Nella futura esecuzione, dopo l’integrazione della preparazione:

- App React in `frontend/`, avviabile in sviluppo e costruibile, con toolchain dichiarata e lockfile; comandi effettivi di lint, typecheck, test e build documentati per Linux e Windows.
- Layout e navigazione iniziali, pagina pubblica di ingresso, pagina di prova protetta, callback del login e pagina non trovata; accesso mediante link diretto e refresh.
- Un unico client HTTP per le API proprie, con bearer limitato alla destinazione ammessa, caricamento ed errori espliciti.
- Login locale Keycloak tramite client pubblico dedicato e Authorization Code con PKCE S256: il codice restituito dal login è scambiato con un token provando il possesso di un verificatore temporaneo, senza segreto di client nel browser.
- Pagina di prova che chiama soltanto `GET /api/production/diagnostics`, mostra `200 {"service":"production"}`, identità e ruolo effettivo, oppure l’accesso negato. Nome e ruolo sono informativi; l’autorizzazione resta verificata da Produzione.
- Configurazione del client Keycloak dedicato in TSK-05, a cura di Davide e con review di Federico, esclusivamente in `infra/keycloak/protoforge-local-realm.json`; nessuna modifica Spring. Nessuna modifica al realm in questa PR documentale.
- Uscita con pulizia locale e `signoutRedirect` all’end-session del Keycloak locale, con `id_token_hint` e post-logout redirect URI esatto `http://localhost:5173/` nel client dedicato; chiusura della sessione locale Keycloak per cambiare account fra `production-demo` e `viewer-demo`, come in AC05-09.

## Esclusioni

Modulo e dettaglio commessa sono TSK-06; schermata riserva TSK-08; pipeline e workflow GitHub Actions TSK-07. Google/GitHub, rinnovo dei token e configurazione production dell’autenticazione sono TSK-14. Nginx, immagine frontend e Compose production sono TSK-15. Nessuna modifica Spring, API, contratti o regole di dominio; nessuna chiamata diretta del browser a Magazzino né uso del segreto del client applicativo Produzione. Il client Postman esistente non viene riutilizzato o modificato. L’uscita dal Keycloak locale non comprende logout federato o revoca: questi restano TSK-14.

## Dipendenze e decisioni

TSK-03 e TSK-04 sono concluse; la diagnostica protetta e gli utenti demo sono disponibili dal bootstrap. L’[accordo del team](../adr/0006-base-frontend-proposta.md#accordo-del-team-del-9-dicembre-2026) accetta ADR-0006 il 9 dicembre, incluse sessione e configurazione del realm, sulla preparazione `d0a5ac7e298918b5c60fd1408d21191ef66a88c1`. La conferma di Federico è affidata alla review della PR #18, senza attribuirle un esito già pubblicato in questa registrazione. Le versioni esatte di Node/npm e dipendenze si fissano alla presa in carico applicativa, dopo verifica di compatibilità, entro le linee accettate.

TSK-05 precede TSK-06, che realizzerà le API della commessa nel browser; TSK-08 userà entrambe per la riserva. TSK-07 dovrà usare i comandi reali consegnati, senza diventare parte di TSK-05: responsabile Federico e revisore Davide, con scheda e riga del registro in una PR successiva al merge di questa, qui solo menzionate. TSK-14 completerà provider, rinnovo, revoca e logout federato; TSK-15 definirà l’ingresso e lo stack production. La [roadmap](../roadmap.md) conserva gli incrementi generali; la sequenza descrive il percorso, non nuove assegnazioni.

Ambito, criteri, assegnazioni, branch/base e decisioni sono definiti; Pronta decorre dall’integrazione di questa preparazione dopo la review pertinente. Prima del merge la riga Pronta è una registrazione proposta, non un’autorizzazione ad avviare lo sviluppo. Installare Node 26 LTS e npm 12 con un version manager, senza rimuovere il Node esistente, è il primo passo della presa in carico su ciascun PC, con evidenze separate: non è una condizione di Pronta. Nessuna PR di stato successiva è necessaria per rendere effettiva questa decorrenza.

<a id="domande-aperte-da-concordare-con-federico"></a>

### Decisioni concordate il 9 dicembre 2026

La tabella sostituisce le domande della preparazione iniziale; fonte e accettazione sono nell’[accordo del team](../adr/0006-base-frontend-proposta.md#accordo-del-team-del-9-dicembre-2026). La conferma di Federico tramite review è distinta dalla presente registrazione.

| Tema | Decisione concordata |
| --- | --- |
| Client Keycloak | In TSK-05, a cura di Davide, soltanto in `infra/keycloak/protoforge-local-realm.json`; nessuna modifica Spring. Federico revisiona. |
| TSK-07 | Responsabile Federico, revisore Davide. Scheda e riga del registro in una PR successiva al merge di questa; qui solo la menzione. |
| Libreria OIDC | `oidc-client-ts` 3 con `react-oidc-context` 3. |
| Conservazione dei token | Utente/token in memoria con `InMemoryWebStorage`; stato del redirect nel default della libreria, con pulizia; nessun rinnovo. |
| Uscita | In TSK-05: pulizia locale e `signoutRedirect` all’end-session del Keycloak locale, con `id_token_hint` e post-logout redirect URI esatto `http://localhost:5173/` nel client dedicato; sessione Keycloak chiusa e nuovo login con l’altro account demo. Revoca e logout federato in TSK-14. |
| TypeScript e CSS | TypeScript 6.0.x e CSS Modules, senza librerie di componenti. |
| Node e npm sui due PC | Node 26 LTS e npm 12; versione esatta Node in `frontend/.node-version`, versioni esatte Node/npm in `engines` di `frontend/package.json`. Ciascuno installa con un version manager senza rimuovere il Node esistente; primo passo della presa in carico con evidenze per persona, non condizione di Pronta. |

## Branch

| Uso | Branch e base | Destinazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-05-preparazione`, da main remoto `376ef7018d79bdaa5687cb3580517c739435d298`, verificato con fetch il 9 dicembre 2026 | PR verso `main`, senza merge in questo incarico |
| Futura esecuzione applicativa | Branch dedicato scelto da Davide, da main aggiornato dopo preparazione integrata e dipendenze risolte | PR verso `main`, revisione di Federico |

Preparazione in worktree separato; checkout originale, modifiche locali e worktree preesistenti conservati. La revisione di partenza applicativa andrà annotata alla presa in carico: il branch documentale non è una base alternativa implicita. Il revisore opera come nella [procedura](README.md#ruolo-del-revisore), senza scrivere sul branch dell’autore.

## Criteri di accettazione

**Concordati per l’implementazione futura nell’accordo del 9 dicembre, non ancora eseguiti.** Ogni criterio richiede evidenze distinte per Linux e Windows; un caso non eseguito non vale come superato.

| ID | Scenario e risultato osservabile | Verifica prevista |
| --- | --- | --- |
| AC05-01 | Toolchain riproducibile: versioni Node/npm e dipendenze dichiarate, `package-lock.json` versionato; `npm ci` riesce su Linux e Windows senza modificare manifest/lockfile o richiedere correzioni locali | Installazione da checkout pulito su entrambi i PC con versioni annotate e confronto Git prima/dopo |
| AC05-02 | Lint, typecheck, test in esecuzione singola e build hanno comandi documentati ed esito positivo sui due PC | Versioni, comando effettivo, exit code e risultati per ciascuna verifica; nessuno script fittizio o test saltato presentato come verde |
| AC05-03 | Navigazione iniziale, callback e pagina non trovata funzionano; pagina protetta raggiungibile da link diretto e dopo refresh senza perdere il percorso richiesto dopo il nuovo login eventualmente necessario | Browser su ogni sistema: ingresso, navigazione, URL diretto, refresh, URL inesistente e ritorno dal callback; stato di attesa visibile |
| AC05-04 | Client browser pubblico dedicato, PKCE S256, nessun segreto nel bundle o nella configurazione browser; redirect URI e web origin esatti, senza wildcard di origine; post-logout redirect URI esatto `http://localhost:5173/` autorizzato nel client dedicato | Esame configurazione realm e richieste OAuth in DevTools: code challenge S256, callback e post-logout redirect URI registrati esattamente; ispezione bundle/configurazione, senza catturare token negli allegati |
| AC05-05 | `production-demo` vede nome e ruolo `production`; la pagina diagnostica ottiene 200 e il JSON atteso | Login e richiesta reali nel browser, ruolo derivato dal claim effettivo; conferma status/body sanitizzata |
| AC05-06 | `viewer-demo` vede il 403 come «Accesso negato» senza nuovo login forzato; senza sessione parte il login; un 401 da token prima valido e poi scaduto chiude la sessione applicativa e propone un nuovo accesso esplicito senza cicli | Browser con account distinti e token realmente scaduto oltre la tolleranza del servizio, senza rinnovo; conteggio redirect; test isolati degli stessi passaggi |
| AC05-07 | Il bearer è inviato soltanto alle API proprie ammesse; rete, 401, 403, altri 4xx e 5xx sono classificati e mostrati distintamente | Test del client con trasporto simulato per esiti e URL estranei, prefissi ingannevoli e redirect; DevTools conferma assenza di Authorization applicativo verso origini/percorsi non ammessi |
| AC05-08 | Utente/token e stato del redirect sono conservati e ripuliti secondo ADR-0006 una volta accettato; nessun token nei log o nella console | DevTools Storage/Network prima e dopo login, callback, refresh, scadenza ed eventuale uscita; controllo localStorage, sessionStorage e altre persistenze; evidenze senza valori sensibili |
| AC05-09 | L’uscita elimina utente/token locali e chiude la sessione Keycloak locale mediante `signoutRedirect` all’end-session con `id_token_hint` e `post_logout_redirect_uri` esatto `http://localhost:5173/`; le route sono protette e un nuovo login permette l’altro account demo | Browser su entrambi i PC: `production-demo` → uscita → pulizia locale e sessione Keycloak chiusa → nuovo login come `viewer-demo` con esito 403; provare anche il cambio inverso con esito 200. Controllare endpoint/parametri senza conservarne i valori sensibili, ritorno pubblico senza login automatico e test isolati della guardia; revoca e logout federato esclusi |
| AC05-10 | Keycloak oppure Produzione spenti danno un messaggio comprensibile e un percorso di recupero, senza schermata bianca o cicli di redirect | Prove separate e controllate nel browser, inclusi errore/cancellazione del callback e ripristino; il guasto del proxy non viene presentato come 401 |
| AC05-11 | `protoforge-postman` conserva la configurazione originale; dopo importazione del realm aggiornato in un container Keycloak nuovo lo smoke TSK-03 resta verde | Confronto strutturale del client prima/dopo e regressione con `production-smoke.py` e `work-orders-smoke.py`, con esiti Linux/Windows e ambiente demo isolato; non basta modificare un realm già in memoria |
| AC05-12 | Test automatici del client HTTP e della guardia delle route, eseguibili senza Keycloak reale | Vitest/Testing Library o strumenti concordati: bearer ammesso/vietato, classi d’errore, attesa auth, callback, accesso anonimo, scadenza/401, 403 e uscita se inclusa; sessione e rete simulate, nessuna dipendenza da account esterni |

## Piano dell’incaricato

Da sviluppare da Davide alla futura presa in carico, dopo Pronta. Traccia da precisare allora:

1. Dopo l’integrazione della preparazione, aggiornare main e annotare base/branch applicativi. Come primo passo della presa in carico, ciascuno installa Node 26 LTS e npm 12 con un version manager, senza rimuovere il Node esistente; concordare le versioni esatte e registrare evidenze Linux/Federico e Windows/Davide. Non è un prerequisito dello stato Pronta.
2. Introdurre `frontend/`, versione esatta Node in `.node-version`, versioni esatte Node/npm in `engines` del manifest, lockfile e comandi reali; usare TypeScript 6.0.x e CSS Modules senza librerie di componenti. Verificare installazione pulita e controlli locali su Linux e Windows.
3. Preparare layout, route pubbliche/protette, callback e stato di sessione; un solo client API con destinazioni ammesse e gestione degli errori.
4. Davide configura il solo client dedicato in `infra/keycloak/protoforge-local-realm.json`, con review di Federico, senza modifiche Spring. Collegare login locale, diagnostica, scadenza senza rinnovo e uscita: pulizia locale, `signoutRedirect` con ID token ancora disponibile per l’hint, chiusura della sessione Keycloak, ritorno pubblico esatto e cambio account.
5. Eseguire i test isolati e le prove browser sotto; ripetere la regressione TSK-03 con importazione su nuovo container; documentare comandi effettivi e limiti.
6. Consegnare evidenze separate, richiedere review a Federico e attendere integrazione prima di Conclusa.

## Piano delle verifiche e operazioni manuali

### Verifiche automatiche future

Comandi frontend da introdurre e documentare nell’implementazione: installazione `npm ci`, lint, controllo tipi, test singolo e build. Gli script npm non esistono ancora: non sono comandi eseguibili di questa PR. I test HTTP/route devono funzionare senza Keycloak reale e verificare che callback e stato iniziale non provochino redirect duplicati, che 403 non cancelli la sessione e che più risposte 401 chiudano una sola sessione senza rilanciare il login automaticamente. La guardia non sostituisce le autorizzazioni Spring. Simulare anche end-session e ritorno dal logout, la disponibilità dell’ID token per l’hint e la pulizia locale in caso di errore, senza Keycloak reale.

Per AC05-11 riusare i comandi già presenti nella [guida Linux](../development.md#prova-linux-riproducibile) e nella [ripetizione Windows](../development.md#ripetizione-windows--verificata-da-davide), con `production-smoke.py` e `work-orders-smoke.py` (creazione e rilettura). Il futuro piano di importazione deve usare un ambiente demo separato: ricreare solo il container Keycloak destinato alla prova, conservare i volumi PostgreSQL e gli stack altrui, ottenere nuovi token dopo il cambio delle chiavi. Documentare allora nomi e comandi realmente eseguiti; questa PR non arresta container o servizi.

### Prove manuali future nel browser

Ogni persona prepara il proprio PC con la guida applicativa, verifica porta 5173 e servizi locali, apre DevTools ed esegue: link diretto senza sessione → login `production-demo` → callback → nome/ruolo e diagnostica 200 → refresh → pagina sconosciuta. Eseguire l’uscita con end-session, controllare pulizia locale e sessione Keycloak chiusa, poi accedere come `viewer-demo`: atteso 403. Ripetere il cambio inverso con nuovo login e 200, senza riusare silenziosamente l’account precedente. Provare poi scadenza reale oltre la tolleranza e 401 senza loop, storage e uscita come in AC05-09. Fermare separatamente solo i servizi della demo per Keycloak indisponibile e Produzione indisponibile, poi ripristinarli. Non esportare HAR, screenshot, log o console con token/cookie/codici/verificatori.

Browser/IDE e sessioni personali richiedono l’accesso della persona al proprio PC; gli esiti manuali saranno attribuiti a chi li conferma. Una prova Postman non dimostra l’interfaccia React e un test isolato non dimostra il login reale.

### Registro da compilare separatamente

| Sistema e persona | Automatiche | Manuali browser | Evidenze richieste |
| --- | --- | --- | --- |
| Linux — Federico | Da eseguire: versioni, installazione pulita, lint/typecheck/test/build, regressione TSK-03 dopo nuovo import | Da eseguire: AC05-03–10 e controllo configurazione/import | SHA, data, versioni, comandi/exit code, risultati dei test, scenari browser e conferma personale senza token |
| Windows — Davide | Da eseguire: stesse verifiche automatiche su Windows | Da eseguire: stessi scenari reali nel browser Windows | Stessi dati, con shell/browser e differenze rilevate; nessun trasferimento automatico degli esiti Linux |

## Evidenze e passaggio di consegne

### Preparazione documentale iniziale — 9 dicembre 2026

Registrazione storica precedente all’accordo: le domande e i prossimi passi allora pendenti sono risolti dall’accordo riportato nella sezione successiva. Inventario e verifiche sotto conservano la loro data e il loro ambito.

Fetch eseguito: main remoto `376ef7018d79bdaa5687cb3580517c739435d298`, unico parent `ce75434ccd5a79eb568dc2f0b2fbbafc03ad5504`. Preparazione sul branch e sulla base sopra; nessuna modifica applicativa, al realm o ai contratti, nessun servizio o container avviato e nessuna installazione. Correzioni dello stato di TSK-04 limitate alla registrazione già integrata; rapporti, matrice e attribuzioni storiche conservati.

**Rilievo effettivo sul PC Windows di Davide:** `Get-Command node,npm`, `node --version` e `npm --version` eseguiti da PowerShell: Node **v22.12.0**, npm **10.9.0**, entrambi installati e richiamabili. È un inventario, non una prova di compatibilità con la proposta Node 26/Vite 8/Router 8; non è stata eseguita una build frontend. Linux non verificato in questa preparazione. L’installazione o l’affiancamento di Node su Windows resta da concordare.

Fonti ufficiali e data sono in SOURCES e nell’ADR; nessun accordo tecnico dedotto dalle sole fonti. Controlli di consegna limitati a soli Markdown, riferimenti relativi/ancore, struttura delle tabelle, diff e conservazione dei file applicativi rispetto alla base. Controlli documentali eseguiti: 10 soli Markdown nell’allowlist; 149 collegamenti relativi/ancore risolti; 23 tabelle (211 righe) con colonne coerenti; presenti esattamente i 12 criteri AC05-01–12; criteri e rapporti di verifica di TSK-04 identici alla base, esclusa la registrazione di chiusura aggiornata; `git diff --check` senza errori. Head SHA e collegamento della PR sono riportati nella PR stessa. Questi esiti non dimostrano il superamento di AC05-01–12.

Prossimo punto: Federico revisiona la proposta e il team risolve le domande aperte. Accettazione ADR-0006 e passaggio a Pronta restano da registrare in un commit successivo dopo l’accordo, senza merge in questo incarico.


### Registrazione dell’accordo — 9 dicembre 2026

Head locale, remoto del branch e della PR #18 verificati invariati su `d0a5ac7e298918b5c60fd1408d21191ef66a88c1` dopo fetch; stesso worktree, pulito all’ingresso, con checkout e worktree preesistenti conservati. Accordo fra Davide e Federico registrato nell’[ADR-0006 Accettata](../adr/0006-base-frontend-proposta.md#accordo-del-team-del-9-dicembre-2026); La conferma di Federico è affidata alla review della PR, che questa registrazione non dichiara già pubblicata.

Decisioni e ambito aggiornati; soli AC05-04 e AC05-09 precisati per redirect di uscita e chiusura della sessione Keycloak locale. Gli altri dieci criteri sono conservati identici alla preparazione iniziale. Node 26 LTS/npm 12 saranno installati da ciascuno con un version manager alla presa in carico, mantenendo il Node esistente; l’inventario Windows precedente non viene trasformato in una prova dell’installazione futura. Nessuna installazione, modifica al realm, codice, test applicativo o servizio eseguito per questa registrazione.

Pronta decorre dall’integrazione di questa preparazione dopo la review pertinente; prima del merge resta una registrazione proposta. Non serve una successiva PR di stato e nessuna presa in carico applicativa è inclusa. Prima del merge occorrono review di Federico e integrazione da autorizzare separatamente; dopo il merge sono possibili la presa in carico applicativa e la PR successiva concordata per formalizzare TSK-07. Controlli della registrazione: 7 soli Markdown modificati, 124 collegamenti relativi/ancore risolti, 14 tabelle (133 righe) con colonne coerenti e `git diff --check` senza errori; confronto esatto dei dieci criteri diversi da AC05-04/09 e delle altre dieci righe storiche D01–D12, invariati. Head finale riportato nella PR #18.
