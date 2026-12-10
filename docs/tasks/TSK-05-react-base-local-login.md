---
stato_documento: conclusa
aggiornato: 2026-12-10
---
# TSK-05 — Base React con navigazione, client API e login locale

## Risultato e riferimenti

Nella fase 5 «Interfaccia e CI» della [sequenza](../project-sequence.md#5--interfaccia-e-ci), questa attività prepara la base della webapp: una persona apre il browser, entra con l’account dimostrativo locale, vede nome e ruolo e prova l’accesso alla diagnostica di Produzione. Layout, navigazione e un unico client HTTP saranno riutilizzabili dalle schermate successive. Il client HTTP è il punto comune che invia richieste e interpreta gli errori delle API; il login OIDC delega a Keycloak l’identificazione della persona, senza raccoglierne la password nella webapp.

Riferimenti: requisiti [R06/R07](../requirements/README.md), percorso [US02](../requirements/US02.md) come contesto delle future pagine, [architettura](../architecture.md), ADR accettati [0002](../adr/0002-struttura-backend-proposta.md) e [0003](../adr/0003-versioni-bootstrap-proposta.md), [contratto commessa](../../contracts/production/README.md) e [riserva](../../contracts/material-reservations/README.md), già disponibili e invariati. L’endpoint tecnico esistente è definito dalla [configurazione di sicurezza](../../backend/services/production/src/main/java/it/protoforge/production/infrastructure/security/SecurityConfiguration.java) e descritto in [sviluppo](../development.md#avvio-e-arresto-di-produzione). Scelte accettate in [ADR-0006](../adr/0006-base-frontend-proposta.md); [fonti consultate](../../context/SOURCES.md#preparazione-di-tsk-05-del-9-dicembre-2026).

Responsabile **Davide**, revisore **Federico**; assegnazione e stato autorevoli nel [registro](BOARD.md). Questa registrazione chiude TSK-05 **Conclusa**, conseguentemente alla [PR #19](https://github.com/Frero0/ProtoForge/pull/19) approvata da Federico sull’head `4c0fe7092bafabe1e6b89b137c593d338ecb09f8` e integrata con squash in `5cdd4c1a03334890ec356adb46b6411974eecd92`. Parent, identità dell’albero, review conclusiva ed evidenze Windows/Linux sono nella [chiusura](#chiusura-documentale--10-dicembre-2026). Prima dell’integrazione della relativa PR documentale, la registrazione Conclusa è proposta; con la sua integrazione diventa corrente, senza ulteriori PR di stato. Storia, criteri ed evidenze restano distinti e conservati. L’[accordo del 9 dicembre](../adr/0006-base-frontend-proposta.md#accordo-del-team-del-9-dicembre-2026) definisce le scelte accettate.

## Ambito

L’esecuzione applicativa, dopo l’integrazione della preparazione, comprende:

- App React in `frontend/`, avviabile in sviluppo e costruibile, con toolchain dichiarata e lockfile; comandi effettivi di lint, typecheck, test e build documentati per Linux e Windows.
- Layout e navigazione iniziali, pagina pubblica di ingresso, pagina di prova protetta, callback del login e pagina non trovata; accesso mediante link diretto e refresh.
- Un unico client HTTP per le API proprie, con bearer limitato alla destinazione ammessa, caricamento ed errori espliciti.
- Login locale Keycloak tramite client pubblico dedicato e Authorization Code con PKCE S256: il codice restituito dal login è scambiato con un token provando il possesso di un verificatore temporaneo, senza segreto di client nel browser.
- Pagina di prova che chiama soltanto `GET /api/production/diagnostics`, mostra `200 {"service":"production"}`, identità e ruolo effettivo, oppure l’accesso negato. Nome e ruolo sono informativi; l’autorizzazione resta verificata da Produzione.
- Configurazione del client Keycloak dedicato in TSK-05, a cura di Davide e con review di Federico, esclusivamente in `infra/keycloak/protoforge-local-realm.json`; nessuna modifica Spring. La preparazione PR #18 non modificava il realm; il nuovo client è introdotto nell’esecuzione applicativa di questa scheda.
- Uscita con pulizia locale e `signoutRedirect` all’end-session del Keycloak locale, con `id_token_hint` e post-logout redirect URI esatto `http://localhost:5173/` nel client dedicato; chiusura della sessione locale Keycloak per cambiare account fra `production-demo` e `viewer-demo`, come in AC05-09.

## Esclusioni

Modulo e dettaglio commessa sono TSK-06; schermata riserva TSK-08; pipeline e workflow GitHub Actions TSK-07. Google/GitHub, rinnovo dei token e configurazione production dell’autenticazione sono TSK-14. Nginx, immagine frontend e Compose production sono TSK-15. Nessuna modifica Spring, API, contratti o regole di dominio; nessuna chiamata diretta del browser a Magazzino né uso del segreto del client applicativo Produzione. Il client Postman esistente non viene riutilizzato o modificato. L’uscita dal Keycloak locale non comprende logout federato o revoca: questi restano TSK-14.

## Dipendenze e decisioni

TSK-03 e TSK-04 sono concluse; la diagnostica protetta e gli utenti demo sono disponibili dal bootstrap. L’[accordo del team](../adr/0006-base-frontend-proposta.md#accordo-del-team-del-9-dicembre-2026) accetta ADR-0006 il 9 dicembre, incluse sessione e configurazione del realm, sulla preparazione `d0a5ac7e298918b5c60fd1408d21191ef66a88c1`. La conferma di Federico è avvenuta nella review della PR #18, approvata e integrata in d5eb9ae. Le versioni esatte di Node/npm e dipendenze sono state fissate e verificate alla presa in carico, entro le linee accettate.

TSK-05 precede TSK-06, che realizzerà le API della commessa nel browser; TSK-08 userà entrambe per la riserva. TSK-07 dovrà usare i comandi reali consegnati, senza diventare parte di TSK-05: responsabile Federico e revisore Davide, con scheda e riga del registro in una PR successiva alla preparazione PR #18, qui solo menzionate. TSK-14 completerà provider, rinnovo, revoca e logout federato; TSK-15 definirà l’ingresso e lo stack production. La [roadmap](../roadmap.md) conserva gli incrementi generali; la sequenza descrive il percorso, non nuove assegnazioni.

Ambito, criteri, assegnazioni, branch/base e decisioni sono definiti. Storico: Pronta decorreva dall’integrazione della preparazione PR #18 in d5eb9ae dopo la review; prima di quel merge la riga era una registrazione proposta. La presa in carico applicativa e la consegna In revisione sono registrate sotto. Installare Node 26 LTS e npm 12 con un version manager, senza rimuovere il Node esistente, è il primo passo della presa in carico su ciascun PC, con evidenze separate: non è una condizione di Pronta. Nessuna PR di stato successiva è necessaria per rendere effettiva questa decorrenza.

<a id="domande-aperte-da-concordare-con-federico"></a>

### Decisioni concordate il 9 dicembre 2026

La tabella sostituisce le domande della preparazione iniziale; fonte e accettazione sono nell’[accordo del team](../adr/0006-base-frontend-proposta.md#accordo-del-team-del-9-dicembre-2026). La conferma di Federico tramite review è distinta dalla presente registrazione.

| Tema | Decisione concordata |
| --- | --- |
| Client Keycloak | In TSK-05, a cura di Davide, soltanto in `infra/keycloak/protoforge-local-realm.json`; nessuna modifica Spring. Federico revisiona. |
| TSK-07 | Responsabile Federico, revisore Davide. Scheda e riga del registro in una PR successiva alla preparazione PR #18; qui solo la menzione. |
| Libreria OIDC | `oidc-client-ts` 3 con `react-oidc-context` 3. |
| Conservazione dei token | Utente/token in memoria con `InMemoryWebStorage`; stato del redirect nel default della libreria, con pulizia; nessun rinnovo. |
| Uscita | In TSK-05: pulizia locale e `signoutRedirect` all’end-session del Keycloak locale, con `id_token_hint` e post-logout redirect URI esatto `http://localhost:5173/` nel client dedicato; sessione Keycloak chiusa e nuovo login con l’altro account demo. Revoca e logout federato in TSK-14. |
| TypeScript e CSS | TypeScript 6.0.x e CSS Modules, senza librerie di componenti. |
| Node e npm sui due PC | Node 26 LTS e npm 12; versione esatta Node in `frontend/.node-version`, versioni esatte Node/npm in `engines` di `frontend/package.json`. Ciascuno installa con un version manager senza rimuovere il Node esistente; primo passo della presa in carico con evidenze per persona, non condizione di Pronta. |

## Branch

| Uso | Branch e base | Destinazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-05-preparazione`, da main remoto `376ef7018d79bdaa5687cb3580517c739435d298`, verificato con fetch il 9 dicembre 2026 | PR #18 integrata in `d5eb9ae` |
| Esecuzione applicativa | `feat/frontend-base`, da main `d5eb9ae583ee76e50f5e5ce9c37d250c79ba20a3`; worktree separato annotato nella presa in carico | PR #19 approvata da Federico e integrata in `5cdd4c1` |
| Chiusura documentale | `docs/tsk-05-chiusura`, da main aggiornato `5cdd4c1a03334890ec356adb46b6411974eecd92`; worktree separato fuori dal checkout originale | PR verso `main`, review di Federico; decorrenza della registrazione descritta nella chiusura |

Preparazione in worktree separato; checkout originale, modifiche locali e worktree preesistenti conservati. La revisione di partenza applicativa è annotata nella presa in carico: il branch documentale non è una base alternativa implicita. Il revisore opera come nella [procedura](README.md#ruolo-del-revisore), senza scrivere sul branch dell’autore.

## Criteri di accettazione

**Concordati nell’accordo del 9 dicembre; gli esiti effettivi sono nella matrice delle evidenze applicative, senza presumere superati i casi pendenti.** Ogni criterio richiede evidenze distinte per Linux e Windows; un caso non eseguito non vale come superato.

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

Piano assunto da Davide il 9 dicembre, dopo l’integrazione della preparazione. I passaggi e i relativi esiti sono registrati nelle evidenze applicative:

1. Dopo l’integrazione della preparazione, aggiornare main e annotare base/branch applicativi. Come primo passo della presa in carico, ciascuno installa Node 26 LTS e npm 12 con un version manager, senza rimuovere il Node esistente; concordare le versioni esatte e registrare evidenze Linux/Federico e Windows/Davide. Non è un prerequisito dello stato Pronta.
2. Introdurre `frontend/`, versione esatta Node in `.node-version`, versioni esatte Node/npm in `engines` del manifest, lockfile e comandi reali; usare TypeScript 6.0.x e CSS Modules senza librerie di componenti. Verificare installazione pulita e controlli locali su Linux e Windows.
3. Preparare layout, route pubbliche/protette, callback e stato di sessione; un solo client API con destinazioni ammesse e gestione degli errori.
4. Davide configura il solo client dedicato in `infra/keycloak/protoforge-local-realm.json`, con review di Federico, senza modifiche Spring. Collegare login locale, diagnostica, scadenza senza rinnovo e uscita: pulizia locale, `signoutRedirect` con ID token ancora disponibile per l’hint, chiusura della sessione Keycloak, ritorno pubblico esatto e cambio account.
5. Eseguire i test isolati e le prove browser sotto; ripetere la regressione TSK-03 con importazione su nuovo container; documentare comandi effettivi e limiti.
6. Consegnare evidenze separate, richiedere review a Federico e attendere integrazione prima di Conclusa.

## Piano delle verifiche e operazioni manuali

### Verifiche automatiche

Comandi frontend effettivi: `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` (esecuzione singola) e `npm run build`, documentati nella [guida TSK-05](../development.md#base-react-e-login-locale--tsk-05). Gli esiti Windows e il rapporto Linux di Federico sono registrati sotto con le rispettive revisioni; le verifiche sul codice corretto sono distinte. I test HTTP/route devono funzionare senza Keycloak reale e verificare che callback e stato iniziale non provochino redirect duplicati, che 403 non cancelli la sessione e che più risposte 401 chiudano una sola sessione senza rilanciare il login automaticamente. La guardia non sostituisce le autorizzazioni Spring. Simulare anche end-session e ritorno dal logout, la disponibilità dell’ID token per l’hint e la pulizia locale in caso di errore, senza Keycloak reale.

Per AC05-11 riusare i comandi già presenti nella [guida Linux](../development.md#prova-linux-riproducibile) e nella [ripetizione Windows](../development.md#ripetizione-windows--verificata-da-davide), con `production-smoke.py` e `work-orders-smoke.py` (creazione e rilettura). L’importazione usa un ambiente demo separato: ricreare solo il container Keycloak destinato alla prova, conservare i volumi PostgreSQL e gli stack altrui, ottenere nuovi token dopo il cambio delle chiavi. Nomi e comandi effettivi sono nella guida e nelle evidenze applicative sotto; durante la preparazione non erano stati arrestati container o servizi.

### Prove manuali nel browser

Ogni persona prepara il proprio PC con la guida applicativa, verifica porta 5173 e servizi locali, apre DevTools ed esegue: link diretto senza sessione → login `production-demo` → callback → nome/ruolo e diagnostica 200 → refresh → pagina sconosciuta. Eseguire l’uscita con end-session, controllare pulizia locale e sessione Keycloak chiusa, poi accedere come `viewer-demo`: atteso 403. Ripetere il cambio inverso con nuovo login e 200, senza riusare silenziosamente l’account precedente. Provare poi scadenza reale oltre la tolleranza e 401 senza loop, storage e uscita come in AC05-09. Fermare separatamente solo i servizi della demo per Keycloak indisponibile e Produzione indisponibile, poi ripristinarli. Non esportare HAR, screenshot, log o console con token/cookie/codici/verificatori.

Browser/IDE e sessioni personali richiedono l’accesso della persona al proprio PC; gli esiti manuali saranno attribuiti a chi li conferma. Una prova Postman non dimostra l’interfaccia React e un test isolato non dimostra il login reale.

### Evidenze distinte per sistema

| Sistema e persona | Automatiche | Manuali browser | Evidenze richieste |
| --- | --- | --- | --- |
| Linux — Federico | Eseguite su 9e652ce: versioni, installazione pulita, lint/typecheck/test/build e regressione dopo nuovo import | Confermati da Federico su 9e652ce: AC05-03–10 e configurazione/import; uscita offline non provata | Ambiente, comandi, matrice e limiti nel rapporto Linux sotto; le correzioni successive non sono dichiarate riprovate su Linux |
| Windows — Davide | Eseguite: versioni, npm ci, lint/typecheck/test/build e regressione TSK-03 su nuovo import | Confermati personalmente: AC05-03–10, con recuperi e limiti descritti sotto | SHA, comandi, exit code e conferme personali nella matrice; nessun trasferimento automatico degli esiti a Linux |

## Evidenze e passaggio di consegne

### Preparazione documentale iniziale — 9 dicembre 2026

Registrazione storica precedente all’accordo: le domande e i prossimi passi allora pendenti sono risolti dall’accordo riportato nella sezione successiva. Inventario e verifiche sotto conservano la loro data e il loro ambito.

Fetch eseguito: main remoto `376ef7018d79bdaa5687cb3580517c739435d298`, unico parent `ce75434ccd5a79eb568dc2f0b2fbbafc03ad5504`. Preparazione sul branch e sulla base sopra; nessuna modifica applicativa, al realm o ai contratti, nessun servizio o container avviato e nessuna installazione. Correzioni dello stato di TSK-04 limitate alla registrazione già integrata; rapporti, matrice e attribuzioni storiche conservati.

**Rilievo effettivo sul PC Windows di Davide:** `Get-Command node,npm`, `node --version` e `npm --version` eseguiti da PowerShell: Node **v22.12.0**, npm **10.9.0**, entrambi installati e richiamabili. È un inventario, non una prova di compatibilità con la proposta Node 26/Vite 8/Router 8; non è stata eseguita una build frontend. Linux non verificato in questa preparazione. L’installazione o l’affiancamento di Node su Windows resta da concordare.

Fonti ufficiali e data sono in SOURCES e nell’ADR; nessun accordo tecnico dedotto dalle sole fonti. Controlli di consegna limitati a soli Markdown, riferimenti relativi/ancore, struttura delle tabelle, diff e conservazione dei file applicativi rispetto alla base. Controlli documentali eseguiti: 10 soli Markdown nell’allowlist; 149 collegamenti relativi/ancore risolti; 23 tabelle (211 righe) con colonne coerenti; presenti esattamente i 12 criteri AC05-01–12; criteri e rapporti di verifica di TSK-04 identici alla base, esclusa la registrazione di chiusura aggiornata; `git diff --check` senza errori. Head SHA e collegamento della PR sono riportati nella PR stessa. Questi esiti non dimostrano il superamento di AC05-01–12.

Prossimo punto: Federico revisiona la proposta e il team risolve le domande aperte. Accettazione ADR-0006 e passaggio a Pronta restano da registrare in un commit successivo dopo l’accordo, senza merge in questo incarico.


### Registrazione dell’accordo — 9 dicembre 2026

Head locale, remoto del branch e della PR #18 verificati invariati su `d0a5ac7e298918b5c60fd1408d21191ef66a88c1` dopo fetch; stesso worktree, pulito all’ingresso, con checkout e worktree preesistenti conservati. Accordo fra Davide e Federico registrato nell’[ADR-0006 Accettata](../adr/0006-base-frontend-proposta.md#accordo-del-team-del-9-dicembre-2026); la conferma di Federico è affidata alla review della PR, che questa registrazione non dichiara già pubblicata.

Decisioni e ambito aggiornati; soli AC05-04 e AC05-09 precisati per redirect di uscita e chiusura della sessione Keycloak locale. Gli altri dieci criteri sono conservati identici alla preparazione iniziale. Node 26 LTS/npm 12 saranno installati da ciascuno con un version manager alla presa in carico, mantenendo il Node esistente; l’inventario Windows precedente non viene trasformato in una prova dell’installazione futura. Nessuna installazione, modifica al realm, codice, test applicativo o servizio eseguito per questa registrazione.

Pronta decorre dall’integrazione di questa preparazione dopo la review pertinente; prima del merge resta una registrazione proposta. Non serve una successiva PR di stato e nessuna presa in carico applicativa è inclusa. Prima del merge occorrono review di Federico e integrazione da autorizzare separatamente; dopo il merge sono possibili la presa in carico applicativa e la PR successiva concordata per formalizzare TSK-07. Controlli della registrazione: 7 soli Markdown modificati, 124 collegamenti relativi/ancore risolti, 14 tabelle (133 righe) con colonne coerenti e `git diff --check` senza errori; confronto esatto dei dieci criteri diversi da AC05-04/09 e delle altre dieci righe storiche D01–D12, invariati. Head finale riportato nella PR #18.


### Presa in carico applicativa — 9 dicembre 2026

Davide prende in carico TSK-05, revisore Federico. Preparazione PR #18 integrata; base applicativa verificata con fetch: `d5eb9ae583ee76e50f5e5ce9c37d250c79ba20a3`, unico parent `376ef7018d79bdaa5687cb3580517c739435d298`. Branch `feat/frontend-base`; worktree separato fuori dal checkout originale. Checkout originale su `docs/tsk-01-sintesi` e worktree preesistenti conservati; nuovo worktree pulito all’ingresso.

Piano esecutivo: (1) conferma personale del version manager, poi installazione affiancata Node 26/npm 12 e pin esatti; (2) base React/Vite/Router, layout CSS Modules e client HTTP con test isolati; (3) sessione OIDC in memoria, callback, diagnostica e uscita, client dedicato aggiunto soltanto al realm; (4) comandi e guida Linux/PowerShell, controlli automatici Windows e regressione TSK-03 su progetto Compose isolato; (5) prove browser guidate con conferme personali di Davide; (6) aggiornamento da main, evidenze, PR prima in bozza e poi pronta alla review soltanto dopo le conferme. Nessun merge.

Version manager proposto: fnm per utente, con attivazione nei soli terminali di lavoro e senza rimuovere Node esistente o modificare il profilo PowerShell. Installazione confermata da Davide il 9 dicembre e poi eseguita: fnm **1.39.0**, Node **26.15.0**, npm **12.2.3**; Node preesistente **22.12.0** verificato ancora richiamabile dal suo percorso originale. Archivio fnm ufficiale verificato con SHA-256 `8183bed4348cb78fdfd8abb3d1247fbeab7b2082f941363929c61e747c001e10`. Binario per utente, attivazione nei soli processi di lavoro; profilo PowerShell e PATH persistente non modificati. Linux resta da verificare da Federico.


### Primo incremento applicativo stabile — 9 dicembre 2026

Registrazione storica del primo incremento: le pendenze qui descritte sono state affrontate nelle consegne successive sotto.

Introdotti frontend React/Vite/Router, layout CSS Modules, callback, diagnostica, client HTTP con destinazioni ammesse e sessione OIDC in memoria senza rinnovo, con uscita Keycloak locale. Aggiunto soltanto il client browser dedicato nel JSON del realm; il client Postman originale resta identico. Pin esatti nel manifest e nel lockfile, Node in `.node-version`, Node/npm in `engines`; nessuna libreria di componenti. I tipi React/Node supportano il controllo statico, jsdom e Testing Library il rendering isolato dei componenti; il plugin React integra sviluppo e build con Vite.

Windows, toolchain sopra: `npm install --no-audit --no-fund` completato; `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` con exit 0. Ultima suite: **42 test, 5 file, 0 fallimenti e nessuno saltato**. Un test di indisponibilità ha rilevato una conversione errata di caratteri durante una modifica: ripristinato UTF-8 esplicito, poi suite e build riuscite. Nessun errore OAuth o token reale registrato nei log. Build generata in dist, non versionata.

Questo è un primo incremento stabile consegnato in bozza, non il completamento: installazione `npm ci` da checkout pulito, regressione AC05-11 con container nuovo e prove browser AC05-03–10 restano da eseguire. Nessuna prova manuale di Davide o Linux di Federico è attestata qui. La review formale e il passaggio In revisione attendono le prove personali concordate.


<a id="evidenze-automatiche-windows--9-dicembre-2026"></a>

### Matrice delle evidenze Windows — 9 dicembre 2026

Revisione del primo incremento: `3ce39903de470a4d03dd9ff0478c57e15a0163c7`; Windows, PowerShell, fnm 1.39.0, Node 26.15.0, npm 12.2.3, Temurin Java 25.0.5.1, Docker Engine 28.3.2. Stato storico al 9 dicembre: Linux risultava allora pendente, con esiti successivi nella sezione Linux. I file applicativi della prova sono quelli del commit; la favicon aggiunta successivamente riguarda soltanto la pagina pubblica. Le verifiche automatiche non attestano prove Linux o azioni personali nel browser; le conferme personali successive sono attribuite a Davide nelle righe pertinenti.

| Criterio | Esito Windows e limite |
| --- | --- |
| AC05-01 | `npm ci --no-audit --no-fund` da checkout pulito riuscito, exit 0; lockfile SHA-256 prima/dopo identico `3821a6ed380b90b1eb9c288159f5be5c91942d69195fe96742156a3d15e6f90c`, Git senza modifiche. Linux pendente |
| AC05-02 | `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`: exit 0. Vitest 42 test in 5 file, 0 fallimenti e nessuno saltato; build Vite riuscita. Linux pendente |
| AC05-03 | Verificato su Windows: test isolati riusciti e ispezione automatica della pagina pubblica a 1280×900 e 320×780 senza overflow. Davide conferma personalmente link diretto e ritorno con URL pulito, refresh con 200, navigazione Inizio → Diagnostica con 200, pagina inesistente e ritorno alla homepage; layout stretto e focus mediante Tab verificati. Linux pendente |
| AC05-04 | Verificato su Windows: configurazione JSON e client importato con redirect/origine/logout/PKCE esatti; Davide conferma nel browser client_id dedicato, response_type code, S256, callback esatto, code_verifier presente e client_secret assente nella richiesta token. Login e logout reali già confermati. Linux pendente |
| AC05-05 | Verificato su Windows: smoke reale diagnostics production-demo 200 riuscito; Davide conferma personalmente nel browser nome visibile, ruolo production e diagnostica 200 con JSON atteso dopo il login. Linux pendente |
| AC05-06 | Verificato su Windows: accesso anonimo e 403 viewer confermati personalmente; dopo scadenza reale Davide verifica diagnostics 401 in Network, messaggio Sessione terminata, nessun login o ciclo automatico nei 15 s successivi e recupero 200 con Accedi di nuovo. Smoke e test isolati coerenti. Linux pendente |
| AC05-07 | Verificato su Windows: test automatici per URL, bearer ed errori riusciti; guasto HTTP del proxy con il solo JAR arrestato produce 502 e marker unavailable. Davide conferma in Network URL diagnostics corretto e Authorization Bearer nelle API previste, assente nelle richieste OIDC e negli asset controllati. Linux pendente |
| AC05-08 | Verificato su Windows: test User in memoria e stato del redirect riusciti; Davide conferma Local Storage e Session Storage completamente vuoti dopo il login, nessun residuo oidc.*, console con tutti i livelli incluso Verbose senza dati sensibili. Nessun token reale acquisito nelle evidenze. Linux pendente |
| AC05-09 | Verificato su Windows: test isolati di signoutRedirect, hint e URI esatto riusciti. Davide conferma personalmente uscita alla homepage senza nome/ruolo, ricomparsa del modulo di login dopo ogni logout, nuovo login viewer con diniego e cambio inverso production con 200. Linux pendente |
| AC05-10 | Verificato su Windows: Davide conferma Produzione spenta con 502 e messaggio chiaro; dopo il riavvio, recupero 200 con nuovo accesso. Conferma Keycloak spento con messaggio esplicito, pagina utilizzabile e nessuna schermata bianca/redirect/tentativo automatico nei 15 s successivi; dopo il riavvio dello stesso container, ritorno a /diagnostica, errore scomparso e 200. Linux pendente |
| AC05-11 | Verificato su Windows: unica aggiunta al JSON il client frontend; resto e protoforge-postman identici alla base. Nuovo progetto protoforge-tsk05 con import da JSON su Keycloak nuovo e PostgreSQL 18.7 proprio; production-smoke.py e work-orders-smoke.py (creazione e --read) exit 0, anche dopo reimport. Container/volumi TSK-03/04 conservati. Linux pendente |
| AC05-12 | Verificato automaticamente su Windows: 42 test, senza Keycloak reale; client HTTP, guardia, callback, pagine e sessione. Linux resta da verificare da Federico |

Gli smoke con Keycloak/PostgreSQL reali sono separati dai 42 test Vitest. Produzione costruita con `.\mvnw.cmd -B -DskipTests package`, BUILD SUCCESS: test Maven non rieseguiti. La guida di sviluppo contiene comandi effettivi e distinzione Windows verificato/Linux da verificare. Storico del primo incremento: stato In corso e PR #19 in bozza fino alle conferme personali del browser, ora registrate sotto. Nessun criterio globale Linux/Windows è dichiarato completato per la sola prova Windows.


Il comando di reimport della guida è stato poi eseguito: ricreato soltanto Keycloak di protoforge-tsk05, PostgreSQL e volume conservati. Dopo l’import sul nuovo container, ripetuti production-smoke.py e work-orders-smoke.py (creazione e --read), tutti exit 0 con le nuove chiavi. I container TSK-03/04 conservano gli stessi ID e stato di arresto osservati all’ingresso; nessun volume rimosso. Produzione e Vite sono lasciati disponibili per le prove guidate.

Controlli della consegna intermedia: 116 link/ancore e 12 tabelle validi; 12 criteri AC05 identici al main accettato; versioni dirette del lockfile coerenti con il manifest; frontend UTF-8/LF, nessuna password demo nel bundle; backend, contratti, export Postman e Compose invariati. Build dopo l’aggiunta della favicon riuscita. Fetch prima della consegna intermedia: main ancora `d5eb9ae583ee76e50f5e5ce9c37d250c79ba20a3`, quindi nessun rebase necessario.

Le conferme personali successive completano le prove Windows nella sezione seguente. Il primo incremento e i suoi controlli automatici restano identificati separatamente; il passaggio In revisione deriva dalla consegna delle evidenze e non dal solo esito dei test isolati.


### Conferme personali browser Windows — 9 dicembre 2026

Revisione applicativa provata: `fb1eaaa614c88395f1945203c2f3250da38890a1`. La fonte degli esiti seguenti è la conferma personale di Davide, raccolta dopo ciascun gruppo; non sono attribuiti all’osservazione automatica né trasferiti a Linux. Nessun token, codice o verificatore acquisito nelle evidenze.

| Gruppo | Esiti confermati personalmente da Davide |
| --- | --- |
| Accesso production-demo | Link diretto a /diagnostica, login e ritorno con URL senza parametri OAuth; nome visibile, ruolo production e diagnostica 200 con JSON service=production |
| Navigazione e accessibilità | Refresh con ritorno autenticato e 200; Inizio → Diagnostica con 200; pagina inesistente con messaggio corretto e ritorno alla homepage; layout stretto e navigazione Tab con focus visibile verificati. Il ritorno autenticato dopo refresh non prova la conservazione dei token attraverso il reload |
| Logout e cambio account | Uscita alla homepage senza nome/ruolo, pulsante Accedi con Keycloak; modulo di login ricomparso dopo ogni logout. Login viewer-demo con diniego, ripetibile mantenendo identità e senza login automatico; nuovo logout e login production-demo con 200 |
| Scadenza reale | Dopo attesa per la scadenza, diagnostics 401 osservato in Network, messaggio Sessione terminata e nessun login o ciclo di redirect nei 15 s successivi; Accedi di nuovo riporta a 200 |
| PKCE e client pubblico | client_id dedicato, response_type code, S256 e redirect_uri esatto; code_verifier presente e client_secret assente nella richiesta token |
| Bearer, storage e console | URL diagnostics corretto; Authorization Bearer presente nelle API previste, assente in OIDC e negli asset controllati. Local Storage e Session Storage completamente vuoti, senza residui oidc.*; console con tutti i livelli incluso Verbose senza dati sensibili, con soli normali messaggi Vite/React |
| Produzione spenta e recupero | Con il solo JAR arrestato, messaggio di Produzione non raggiungibile, pagina e navigazione utilizzabili e 502 in Network; nessun messaggio di sessione terminata o login automatico durante il guasto. Dopo il riavvio, prima ripetizione con sessione terminata, poi nuovo accesso e diagnostica 200 |
| Keycloak spento e recupero | Con il solo Keycloak TSK-05 arrestato, nuovo accesso dalla homepage in nuova scheda: messaggio esplicito di indisponibilità, pagina utilizzabile e nessuna schermata bianca, redirect o tentativo automatico nei 15 s successivi. Dopo il riavvio dello stesso container, nuovo accesso con ritorno a /diagnostica, errore scomparso e 200 |

**Osservazioni conservate.** Prima del test dedicato di scadenza, Davide aveva riferito una sessione terminata dopo un periodo di attesa e rientro senza reinserire le credenziali; i successivi refresh/navigazioni erano riusciti. Per quell’episodio non erano stati osservati status HTTP e istante di scadenza: non gli viene attribuita retroattivamente una causa certa. Analogamente, il recupero di Produzione sopra è confermato dopo un nuovo accesso, senza attribuire continuità alla stessa sessione o uno status HTTP non osservato alla prima ripetizione. La sessione Keycloak è distinta dalla sessione applicativa in memoria; il test dedicato del 401 resta la prova specifica della scadenza.

### Consegna per revisione — 9 dicembre 2026

Registrazione storica riferita a 9e652ce: non descrive gli input o le pendenze della correzione successiva.

Tutte le prove personali Windows richieste AC05-03–10 sono confermate da Davide; AC05-01/02/11/12 hanno le evidenze automatiche Windows sopra. TSK-05 è consegnata **In revisione** nella [PR #19](https://github.com/Frero0/ProtoForge/pull/19), con evidenze che consentono il passaggio a pronta per la review; non è Conclusa. Per la chiusura occorrono evidenze Linux, review di Federico e integrazione: questa consegna non le attesta già soddisfatte. Federico pubblica gli esiti nella PR come previsto dal ruolo del revisore; l’autore li consolida nei documenti.

L’ultimo aggiornamento di consegna riguarda soltanto Markdown: frontend, realm e input delle verifiche restano identici alla revisione applicativa provata. I 42 test e le verifiche di installazione/build non sono ripetuti senza variazioni degli input; controllati i blob e i modi dei file pertinenti. Criteri AC05-01–12 invariati rispetto alla preparazione accettata.

Fetch finale: main remoto `d5eb9ae583ee76e50f5e5ce9c37d250c79ba20a3`, invariato rispetto alla base applicativa; nessun rebase necessario. Servizi di TSK-05 ripristinati e disponibili; container e volumi TSK-03/04 conservati. Nessun merge eseguito. Head finale e controlli documentali sono riportati nella PR, mantenendo identificabili le revisioni effettivamente provate.

### Evidenze Linux di Federico — 9 e 10 dicembre 2026

Fonte: [rapporto Linux di Federico](https://github.com/Frero0/ProtoForge/pull/19#issuecomment-7588463733), eseguito e confermato da Federico in un worktree separato in detached HEAD. SHA esaminato: `9e652ce1a0f87e9162b2f9b0407b13044b373460`, base main `d5eb9ae583ee76e50f5e5ce9c37d250c79ba20a3`. Rispetto a `fb1eaaa614c88395f1945203c2f3250da38890a1` cambiano soltanto quattro Markdown: il codice applicativo provato sui due PC è identico. Il rapporto seguente si riferisce a quella revisione, non alle successive correzioni dell’uscita. Gli esiti non sono attribuiti a Davide e non sono una nuova esecuzione automatica su Linux.

#### Ambiente
| Voce | Valore |
| --- | --- |
| Sistema | Ubuntu 26.04.1 LTS, x86_64 |
| Browser | Firefox 161.0, con DevTools (Network con Persist Logs, Storage, Console) |
| Docker | Engine 29.1.3, Compose 2.40.3 |
| Java | Temurin 25.0.4.1 |
| Python | 3.14.4 |
| Node / npm | **26.15.0 / 12.2.3** tramite fnm 1.39.0. Federico ha usato il binario ufficiale `fnm-linux.zip`, con SHA-256 uguale al digest della release, installato per utente senza modificare il profilo della shell. Il binario di Node coincide con quello del tarball ufficiale, verificato su SHASUMS256. Il Node di sistema (22.22.1 con npm 9.2.0) è conservato. |

#### Comandi
- In `frontend/`: `npm ci --no-audit --no-fund`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
- Stack: `docker compose -p protoforge-tsk05-linux -f infra/compose.yaml up -d --wait --wait-timeout 180`, con Keycloak nuovo e PostgreSQL 18.7 propri e il solo volume `protoforge-tsk05-linux_production-data`.
- Produzione: `./mvnw -B -DskipTests package`, poi `java -jar target/production-0.0.1-SNAPSHOT.jar`.
- Regressione: `python3 tools/testing/production-smoke.py`, poi `work-orders-smoke.py --receipt <nuova ricevuta>` e la sua ripetizione con `--read`.
- Reimport: `docker compose -p protoforge-tsk05-linux -f infra/compose.yaml up -d --force-recreate --no-deps --wait --wait-timeout 180 keycloak`, poi gli stessi smoke.
- Frontend: `npm run dev` su http://localhost:5173/.

#### Esiti per criterio (Linux)
| Criterio | Esito Linux |
| --- | --- |
| AC05-01 | **Superato.** `npm ci` exit 0 da checkout pulito, 194 pacchetti. SHA-256 del lockfile identico prima e dopo (`3821a6ed…f90c`, uguale a quello registrato su Windows), `package.json` invariato e `git status` pulito. `engine-strict` verificato: con npm 9 e Node 22 il comando fallisce con EBADENGINE. |
| AC05-02 | **Superato.** lint, typecheck, test e build con exit 0. Vitest: **42 test in 5 file, 0 falliti, 0 saltati**. Build Vite riuscita. |
| AC05-03 | **Superato.** Link diretto a `/diagnostica`, login e ritorno con URL pulito. F5 ripristina la sessione con 200, la navigazione Inizio → Diagnostica dà 200, la pagina inesistente mostra il messaggio e il ritorno funziona. A 320 px nessuno scroll orizzontale; con Tab compaiono lo skip link e il focus visibile. |
| AC05-04 | **Superato.** Il realm aggiunge soltanto `protoforge-frontend-local`, con i parametri dell'ADR (pubblico, standard flow, PKCE S256, redirect, origine e post-logout esatti, mapper audience uguale a quello Postman). Nel browser: `client_id` dedicato, `response_type=code`, `code_challenge` con S256 e `redirect_uri` esatto; nella richiesta token `code_verifier` presente e `client_secret` assente. Il bundle non contiene la password demo né segreti: `client_secret` vi compare solo come identificatore interno della libreria. |
| AC05-05 | **Superato.** `production-demo` vede nome, ruolo `production` e 200 con `{"service":"production"}`. |
| AC05-06 | **Superato.** `viewer-demo` vede «Accesso negato» con 403, ripetibile mantenendo l'identità. Dopo circa 7 minuti (token di 300 s più la tolleranza di 60 s) la diagnostica dà 401 e compare «Sessione terminata». Nei 15 s successivi nessun redirect e nessun ciclo; «Accedi di nuovo» riporta al 200. |
| AC05-07 | **Superato.** `Authorization: Bearer` presente solo sulla diagnostica e assente su `openid-configuration` e sugli asset. Con il solo JAR arrestato il proxy risponde 502 con il marcatore e la pagina mostra «Produzione non raggiungibile», senza sessione terminata. Federico ha controllato anche il codice e i test del client per origine, prefisso, redirect e classi d'errore. |
| AC05-08 | **Superato.** Local Storage e Session Storage di `:5173` vuoti dopo il login e dopo l'uscita, nessuna chiave `oidc.*`. In console solo messaggi di Vite e React. |
| AC05-09 | **Superato.** L'uscita torna sulla homepage senza nome né ruolo. La richiesta all'end-session contiene `id_token_hint`, `post_logout_redirect_uri=http://localhost:5173/` e il `client_id` dedicato. Il modulo di login ricompare, quindi la sessione Keycloak è chiusa. Il cambio verso `viewer-demo` dà 403 e quello inverso verso `production-demo` dà 200. |
| AC05-10 | **Superato.** Con Produzione spenta: 502, messaggio chiaro e navigazione utilizzabile; dopo il riavvio 200. Con il solo Keycloak del progetto Linux spento: messaggio esplicito, nessuna schermata bianca e nessun tentativo nei 15 s; dopo il riavvio dello stesso container login e 200. Un callback con `error=access_denied` e uno stato estraneo mostra un messaggio leggibile, l'URL viene ripulito, non ci sono cicli e il nuovo accesso dà 200. |
| AC05-11 | **Superato.** `protoforge-postman` è strutturalmente identico a main nel JSON. Dopo l'import, quello che Keycloak espone dall'API di amministrazione è equivalente: cambiano solo l'ordine dei redirect e un valore predefinito che Keycloak aggiunge al mapper. `production-smoke.py`, `work-orders-smoke.py` (creazione) e `--read` danno exit 0. Il reimport ricrea il solo Keycloak (container nuovo, PostgreSQL invariato); gli smoke ripetuti danno exit 0, compreso il `--read` della ricevuta creata prima del reimport. Gli stack e i volumi di TSK-03 e TSK-04 sono intatti. |
| AC05-12 | **Superato, con le osservazioni della review.** I 42 test girano senza Keycloak reale e coprono client HTTP, guardia, callback, sessione (401 multipli, 403, uscita e relativo errore, login duplicati, Keycloak spento) e pagine. |

#### Limiti e prove non eseguite
- Test Maven non rieseguiti: il backend è invariato nel diff e il JAR è costruito con `-DskipTests`.
- Prove nel browser solo con Firefox; Chrome e Chromium non usati.
- Uscita con Keycloak irraggiungibile non provata nel browser. Non rientra negli scenari dei criteri; il comportamento ricavato dal codice è descritto nella review.
- Istante esatto di scadenza non misurato: il 401 è osservato una volta, dopo circa 7 minuti.
- Il PC è stato sospeso una notte e riavviato due volte il 10 dicembre. Federico ha riavviato i servizi sugli stessi container e sullo stesso volume e ripetuto `production-smoke.py` (exit 0) dopo ogni ripresa.
- Le evidenze Windows della scheda non sono ripetute qui. Federico ne ha verificato solo la coerenza: hash del lockfile, numero di test e differenze fra `3ce3990`, `fb1eaaa` e l'head.
- Nessun token, codice o verificatore riportato in queste evidenze.

### Recepimento della review — 10 dicembre 2026

Registrazione storica del recepimento su 4c0fe70, precedente al ricontrollo conclusivo di Federico e al merge della PR #19. Le pendenze di revisione e integrazione descritte qui sono risolte nella chiusura sotto.

La [review APPROVE di Federico](https://github.com/Frero0/ProtoForge/pull/19#pullrequestreview-6281253576) approva `9e652ce`: **nessun bloccante**, tre correzioni non bloccanti e suggerimenti distinti sotto. L’approvazione storica non viene attribuita automaticamente alla revisione successiva. TSK-05 resta **In revisione**, senza merge o registrazione Conclusa.

| Punto | Intervento o seguito |
| --- | --- |
| Uscita con Keycloak spento | Prima di signoutRedirect viene ripetuto il controllo fresco dell’issuer, senza usare i metadata in cache. Se fallisce, removeUser e messaggio esplicito di uscita remota non confermata; nessuna navigazione verso il server spento. Hint acquisito prima della pulizia e ritorno esatto conservati. Test isolati per rete assente, risposta non positiva e uscita disponibile |
| Preparazione superata | BOARD e sezioni operative della scheda riportano PR #18 approvata e integrata in d5eb9ae; le registrazioni del 9 dicembre conservano il contesto storico, senza presentarlo come stato corrente |
| Guida Linux | Binario ufficiale fnm 1.39.0 verificato con SHA-256 e attivazione nel solo terminale; nessuna modifica al profilo e Node di sistema conservato |
| returnPath fisso | **Seguito TSK-06:** generalizzare con le nuove route, accettando soltanto percorsi interni ammessi; nessun cambiamento anticipato in TSK-05 |
| engines esatti ed engine-strict | **Valutazione TSK-07:** CI con Node da .node-version e scelta motivata sul vincolo di patch; pin e lockfile attuali conservati |
| Timeout HTTP | Aggiunto test con timer simulati del limite di 10 s: errore network, senza scadenza della sessione |
| Callback | Test del collegamento dei callback in main.tsx, pulizia URL, riconoscimento del ritorno di uscita e Callback con stato di ritorno interno o estraneo. Le prove isolate non sostituiscono l’integrazione browser con la libreria |
| Lint | globals.node limitato ai file di configurazione; sorgenti browser con globals.browser. **Valutazione TSK-07:** plugin react-hooks, motivazione della dipendenza e compatibilità ESLint prima di aggiornare manifest/lockfile |
| Status diagnostica | **Seguito TSK-06:** esporre lo status HTTP effettivo dal client e mostrarlo nella pagina. Il client oggi restituisce solo il corpo JSON: cambiare il valore di ritorno e tutti gli utilizzatori amplierebbe la correzione di uscita; resta il comportamento corrente per l’endpoint con risposta attesa 200 |

#### Nuove verifiche Windows

Revisione applicativa corretta: `15d949012d4312999c6cf67e9a4e2e95c9fa68aa`, da `9e652ce`, sullo stesso branch e worktree. Windows, PowerShell, fnm 1.39.0, Node 26.15.0 e npm 12.2.3. Rispetto a `fb1eaaa`, il solo comportamento applicativo modificato è il controllo fresco dell’issuer prima dell’uscita; aggiunti test isolati e corretta la separazione dei globali ESLint. Nessuna modifica al realm o alla configurazione del protocollo.

`npm run lint`, `npm run typecheck`, `npm test` e `npm run build`: tutti exit 0. Vitest: **52 test in 6 file, 0 fallimenti e nessuno saltato**, senza Keycloak reale. Il primo typecheck aveva segnalato il nome errato del campo nella nuova fixture di test: corretto in userState e poi rieseguiti tutti e quattro i controlli con esito positivo. Manifest e lockfile identici a `9e652ce`; SHA-256 lockfile `3821a6ed380b90b1eb9c288159f5be5c91942d69195fe96742156a3d15e6f90c`, invariato anche dopo i controlli. `npm ci` non ripetuto. I 12 criteri AC05 sono identici alla preparazione accettata. Frontend, health Produzione e discovery Keycloak disponibili con 200 prima delle prove.

Controlli documentali preliminari: cinque Markdown modificati, 126 collegamenti censiti con destinazioni/ancore locali valide e 14 tabelle corrette; git diff --check pulito. Backend, contratti, Postman, Compose e configurazione del realm invariati rispetto alla consegna precedente. Dopo le verifiche automatiche, Davide ripete guidato l’uscita con il solo Keycloak TSK-05 spento e la regressione di uscita normale con nuovo login. **Uscita con Keycloak spento — confermata da Davide il 10 dicembre sulla revisione applicativa `15d949012d4312999c6cf67e9a4e2e95c9fa68aa`.** Davide era autenticato come production-demo con nome, ruolo production e diagnostica 200; è stato arrestato soltanto Keycloak del progetto protoforge-tsk05, lasciando frontend e Produzione disponibili con 200. Premendo Esci, nome e ruolo sono scomparsi ed è comparso «Sessione locale chiusa. Non è stato possibile confermare l’uscita da Keycloak». Davide conferma pagina utilizzabile, nessuna schermata bianca o pagina d’errore del browser e nessun redirect automatico nei 15 secondi successivi. La prova attesta la pulizia locale e l’avviso di uscita remota non confermata, non la chiusura della sessione Keycloak mentre il server era spento. Nessun token o URL di end-session acquisito nelle evidenze.

**Ripristino e uscita normale — confermati da Davide il 10 dicembre sulla stessa revisione `15d9490`.** Riavviato il solo Keycloak TSK-05 con `docker compose -p protoforge-tsk05 -f infra/compose.yaml up -d --no-deps --wait --wait-timeout 180 keycloak`: ID del container identico prima/dopo, healthy e discovery 200; nessun reimport, ricreazione o rimozione di volumi. Davide conferma: rientro come production-demo con nome, ruolo production e diagnostica 200; Esci riporta alla homepage esatta `http://localhost:5173/`, senza nome, ruolo o avviso di uscita non confermata; il successivo accesso mostra nuovamente il modulo di login; nuovo login production-demo e diagnostica 200. La ricomparsa del modulo dopo l’uscita normale conferma la chiusura della sessione Keycloak locale. Hint e URI esatto restano verificati dai test isolati del flusso; nessun valore sensibile acquisito nelle evidenze.

Le due nuove prove Windows sono concluse con conferma personale di Davide. I risultati Linux di Federico e l’APPROVE restano riferiti a 9e652ce; il nuovo controllo dell’uscita non è dichiarato riprovato su Linux. Non viene attribuita automaticamente una nuova approvazione alla revisione corretta. TSK-05 resta In revisione: correzioni ed evidenze disponibili per la verifica del revisore, integrazione pendente. Nessun merge eseguito.

Le evidenze precedenti restano identificate per revisione. Realm, impostazioni OIDC, client HTTP, guardia, callback e diagnostica non cambiano nel comportamento; restano pertinenti le prove di configurazione, PKCE/bearer/storage, 401/403, navigazione e regressione backend su `fb1eaaa`/`9e652ce`. Il flusso di uscita è cambiato e richiede le nuove prove; lint e suite vengono rieseguiti perché cambiano configurazione e test. Nessun test Maven né smoke backend aggiuntivo viene dichiarato eseguito.


#### Consegna del recepimento

Main remoto verificato ancora `d5eb9ae583ee76e50f5e5ce9c37d250c79ba20a3`, senza necessità di rebase. Il commit successivo alla revisione applicativa `15d9490` consolida soltanto documentazione ed esiti confermati; nessuna variazione al codice provato. Head della consegna e file modificati sono riportati nella PR #19. Frontend, Produzione e Keycloak ripristinati; stack e volumi altrui conservati. Nessuna prova manuale registrata prima della conferma personale.

Controlli finali della consegna: sei Markdown della PR, 167 collegamenti censiti con destinazioni e ancore locali valide, 16 tabelle corrette; tutti i 12 criteri AC05 invariati e righe del rapporto Linux confrontate con la fonte. Git diff --check pulito.


### Integrazione applicativa verificata — 10 dicembre 2026

La [review conclusiva APPROVED di Federico](https://github.com/Frero0/ProtoForge/pull/19#pullrequestreview-6282191054), pubblicata il 10 dicembre sull’head esatto `4c0fe7092bafabe1e6b89b137c593d338ecb09f8`, conferma la risoluzione dei tre rilievi, l’esito positivo dei controlli Linux e delle prove di uscita, senza rilievi bloccanti o da correggere. Il [rapporto Linux del ricontrollo](https://github.com/Frero0/ProtoForge/pull/19#issuecomment-7589979459) resta la fonte delle nuove prove eseguite e confermate personalmente da Federico. L’approvazione precedente su `9e652ce` e il relativo rapporto Linux sono conservati come passaggi distinti.

| Riscontro | Valore verificato |
| --- | --- |
| PR applicativa | [#19 integrata con squash](https://github.com/Frero0/ProtoForge/pull/19), stato MERGED |
| Head finale approvato e integrato | `4c0fe7092bafabe1e6b89b137c593d338ecb09f8` |
| Commit effettivo su main | `5cdd4c1a03334890ec356adb46b6411974eecd92` |
| Unico parent del commit di main | `d5eb9ae583ee76e50f5e5ce9c37d250c79ba20a3` |
| Albero Git comune all’head approvato e allo squash | `8e9ed88db582375f630b58de7fab0e1a4a60df16` |

Dopo il merge sono stati aggiornati i riferimenti remoti e letti direttamente parent e albero del commit: unico parent corrispondente e albero identico all’head approvato. Lo stato MERGED non è usato da solo come prova. Frontend, realm e documenti integrati sono quindi quelli esaminati nella review conclusiva. Main aggiornato alla presa in carico della chiusura: `5cdd4c1a03334890ec356adb46b6411974eecd92`.

### Sintesi delle evidenze alla chiusura — 10 dicembre 2026

| Sistema e persona | Revisione e verifiche effettive | Limiti e riuso delle evidenze |
| --- | --- | --- |
| Windows — Davide | Matrice iniziale e prove browser su `fb1eaaa`, codice identico a `9e652ce`. Sulla correzione `15d9490`, codice identico a `4c0fe70`: lint, typecheck, test e build exit 0; **52 test in 6 file, 0 fallimenti e nessuno saltato**. Davide ha confermato personalmente uscita offline con pulizia locale e avviso, assenza di redirect per 15 s, ripristino dello stesso container e uscita normale con ritorno esatto, modulo di login ricomparso e nuovo accesso production-demo con 200 | Installazione pulita e lockfile invariato già provati nell’incremento iniziale; npm ci non ripetuto sul seguito con manifest/lockfile identici. Le prove precedenti su navigazione, PKCE/bearer/storage, 401/403 e regressione backend restano riferite ai file invariati. Nessun nuovo test Maven dichiarato |
| Linux — Federico | Matrice AC05-01–12 su `9e652ce`, Ubuntu 26.04.1 x86_64 e Firefox 161.0. Ricontrollo su `4c0fe70`: Node 26.15.0/npm 12.2.3 con fnm 1.39.0 attivato nel solo terminale; lint, typecheck, test e build exit 0, **52 test in 6 file, 0 falliti e 0 saltati**. Confermati personalmente uscita offline, ripristino e uscita normale con cambio account verso viewer-demo e 403 | Stesso ambiente del rapporto precedente, con Docker 29.1.3, Temurin 25.0.4.1 e Compose 2.40.3. Usati node_modules già installati sullo stesso lockfile; npm ci, matrice completa, work-orders e reimport non ripetuti. Backend invariato: JAR già costruito e production-smoke.py exit 0, nessun test Maven. Browser solo Firefox |

Nel ricontrollo Linux, con il solo Keycloak del progetto isolato arrestato, Federico ha osservato nome e ruolo rimossi, messaggio di uscita remota non confermata, pagina utilizzabile su localhost:5173, nessuna richiesta all’end-session e nessun redirect o tentativo nei 15 s successivi. La pagina Diagnostica proponeva un nuovo accesso esplicito. Ripristinato lo stesso container, issuer 200, modulo di login e production-demo con 200. Nell’uscita normale: homepage esatta senza identità o avvisi, end-session con id_token_hint, post_logout_redirect_uri esatto e client dedicato; modulo di login ricomparso e viewer-demo con diniego 403. Questi esiti sono attribuiti a Federico, separatamente dalle conferme Windows di Davide.

L’uscita offline dimostra pulizia locale e avviso, non la chiusura della sessione remota mentre Keycloak è spento. Nessun token, codice, verificatore o URL di end-session è conservato nelle evidenze. Il lockfile SHA-256 resta `3821a6ed380b90b1eb9c288159f5be5c91942d69195fe96742156a3d15e6f90c`. I file invariati consentono il riuso delle prove precedenti, senza trasformarle in nuove esecuzioni sulla revisione finale. Tutti i criteri AC05-01–12 sono verificati attraverso le evidenze distinte e il ricontrollo del comportamento cambiato; i criteri stessi non sono modificati.

### Chiusura documentale — 10 dicembre 2026

Responsabile **Davide**, revisore **Federico**. Il branch `docs/tsk-05-chiusura` parte da main aggiornato `5cdd4c1a03334890ec356adb46b6411974eecd92`, dopo la verifica dello squash, in un worktree separato fuori dal checkout originale. Checkout, modifiche locali, branch e altri worktree sono conservati.

Questa registrazione porta TSK-05 **Conclusa** nel registro e nei documenti di stato, conseguentemente all’applicativo approvato e integrato della PR #19. Prima dell’integrazione della relativa PR documentale, la registrazione è proposta e soggetta alla review di Federico; con l’integrazione diventa corrente senza ulteriori PR di stato. La chiusura applicativa già verificata e l’integrazione della sua registrazione documentale sono passaggi distinti.

La modifica di chiusura riguarda soltanto Markdown: nessuna variazione al codice, ai criteri, al realm, ai contratti, agli export o ai comandi di avvio. In questa registrazione non sono eseguiti nuovi test applicativi né avviati servizi o container. Le prove già completate restano identificate per persona, sistema e revisione.

La prossima azione è preparare **TSK-06**, modulo e dettaglio della commessa nel browser, secondo la [fase 5 della sequenza](../project-sequence.md#5--interfaccia-e-ci), usando TSK-05 e contratto/API di TSK-03 come dipendenze disponibili. Ambito, assegnazioni, criteri e scheda di TSK-06 vanno formalizzati prima di dichiararla Pronta; questa chiusura non ne avvia lo sviluppo. Restano i seguiti già registrati: returnPath e status HTTP effettivo in TSK-06; engines/engine-strict e valutazione react-hooks in TSK-07. TSK-07 resta soltanto menzionata, senza nuova scheda, riga di registro o implementazione in questa PR. Ricognizione Moodle e scelta del servizio terzo A03 restano questioni separate.
