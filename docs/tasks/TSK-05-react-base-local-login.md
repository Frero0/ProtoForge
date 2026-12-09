---
stato_documento: proposta
aggiornato: 2026-12-09
---
# TSK-05 — Base React con navigazione, client API e login locale

## Risultato e riferimenti

Nella fase 5 «Interfaccia e CI» della [sequenza](../project-sequence.md#5--interfaccia-e-ci), questa attività prepara la base della webapp: una persona apre il browser, entra con l’account dimostrativo locale, vede nome e ruolo e prova l’accesso alla diagnostica di Produzione. Layout, navigazione e un unico client HTTP saranno riutilizzabili dalle schermate successive. Il client HTTP è il punto comune che invia richieste e interpreta gli errori delle API; il login OIDC delega a Keycloak l’identificazione della persona, senza raccoglierne la password nella webapp.

Riferimenti: requisiti [R06/R07](../requirements/README.md), percorso [US02](../requirements/US02.md) come contesto delle future pagine, [architettura](../architecture.md), ADR accettati [0002](../adr/0002-struttura-backend-proposta.md) e [0003](../adr/0003-versioni-bootstrap-proposta.md), [contratto commessa](../../contracts/production/README.md) e [riserva](../../contracts/material-reservations/README.md), già disponibili e invariati. L’endpoint tecnico esistente è definito dalla [configurazione di sicurezza](../../backend/services/production/src/main/java/it/protoforge/production/infrastructure/security/SecurityConfiguration.java) e descritto in [sviluppo](../development.md#avvio-e-arresto-di-produzione). Scelte nuove in [ADR-0006 Proposta](../adr/0006-base-frontend-proposta.md); [fonti consultate](../../context/SOURCES.md#preparazione-di-tsk-05-del-9-dicembre-2026).

Responsabile **Davide**, revisore **Federico**; assegnazione e stato autorevoli nel [registro](BOARD.md). TSK-05 resta **Proposta**: questa consegna è soltanto documentale, non una presa in carico applicativa. La revisione della proposta non equivale all’accettazione dell’ADR o alla prova del software.

## Ambito

Nella futura esecuzione, dopo l’accordo:

- App React in `frontend/`, avviabile in sviluppo e costruibile, con toolchain dichiarata e lockfile; comandi effettivi di lint, typecheck, test e build documentati per Linux e Windows.
- Layout e navigazione iniziali, pagina pubblica di ingresso, pagina di prova protetta, callback del login e pagina non trovata; accesso mediante link diretto e refresh.
- Un unico client HTTP per le API proprie, con bearer limitato alla destinazione ammessa, caricamento ed errori espliciti.
- Login locale Keycloak tramite client pubblico dedicato e Authorization Code con PKCE S256: il codice restituito dal login è scambiato con un token provando il possesso di un verificatore temporaneo, senza segreto di client nel browser.
- Pagina di prova che chiama soltanto `GET /api/production/diagnostics`, mostra `200 {"service":"production"}`, identità e ruolo effettivo, oppure l’accesso negato. Nome e ruolo sono informativi; l’autorizzazione resta verificata da Produzione.
- Configurazione locale del client Keycloak solo se il team ne conferma qui la responsabilità; in alternativa è prerequisito di una PR backend separata da identificare. Nessuna modifica al realm in questa PR documentale.
- Uscita dalla sola sessione applicativa locale esclusivamente se confermata prima di Pronta, come precisato in AC05-09.

## Esclusioni

Modulo e dettaglio commessa sono TSK-06; schermata riserva TSK-08; pipeline e workflow GitHub Actions TSK-07. Google/GitHub, rinnovo dei token e configurazione production dell’autenticazione sono TSK-14. Nginx, immagine frontend e Compose production sono TSK-15. Nessuna modifica Spring, API, contratti o regole di dominio; nessuna chiamata diretta del browser a Magazzino né uso del segreto del client applicativo Produzione. Il client Postman esistente non viene riutilizzato o modificato. L’eventuale uscita locale non comprende logout federato o revoca: questi richiedono la definizione completa di TSK-14.

## Dipendenze e decisioni

TSK-03 e TSK-04 sono concluse; la diagnostica protetta e gli utenti demo sono disponibili dal bootstrap. ADR-0002/0003 non decidono la toolchain frontend: [ADR-0006](../adr/0006-base-frontend-proposta.md) è ancora **Proposta** e richiede accordo esplicito, incluse sessione e configurazione del realm. Le versioni esatte di Node/npm e dipendenze si fissano alla presa in carico applicativa, dopo verifica di compatibilità; qui si propongono le major.

TSK-05 precede TSK-06, che realizzerà le API della commessa nel browser; TSK-08 userà entrambe per la riserva. TSK-07 dovrà usare i comandi reali consegnati, senza diventare parte di TSK-05. TSK-14 completerà provider, rinnovo e uscita; TSK-15 definirà l’ingresso e lo stack production. La [roadmap](../roadmap.md) conserva gli incrementi generali; la sequenza descrive il percorso, non nuove assegnazioni.

Per rendere TSK-05 Pronta occorrono accordo registrato nell’ADR, risposte alle domande sotto, disponibilità della toolchain scelta sui due PC e definizione della consegna del client Keycloak. Se il client viene affidato a una PR backend separata, registrare task, responsabile, revisore e integrazione richiesta senza attribuirli implicitamente. Nessun avvio dipendente da una proposta irrisolta.

### Domande aperte da concordare con Federico

| Tema | Domanda da risolvere prima di Pronta |
| --- | --- |
| Client Keycloak | Configurazione del client pubblico dedicato in TSK-05 o in una PR backend separata? Nel secondo caso identificare incarico, responsabile, revisore e dipendenza concreta. |
| TSK-07 | A chi assegnare la CI e quando prepararne la scheda? La pipeline resta separata; concordare l’interfaccia dei comandi senza inventare un incarico. |
| Libreria OIDC | Confermare `oidc-client-ts` con `react-oidc-context` oppure scegliere `keycloak-js`? Verificare anche la lettura del ruolo realm per la sola visualizzazione. |
| Conservazione dei token | Confermare utente in memoria e stato del redirect nel default della libreria, oppure `sessionStorage`? Concordare comportamento al refresh e pulizia dei dati temporanei come in ADR-0006. |
| Uscita | Includere la sola uscita locale in TSK-05 o rinviarla a TSK-14? Precisare l’esito di AC05-09 prima di Pronta. |
| TypeScript e CSS | Confermare TypeScript 6.0.x per il supporto attuale del linter, rivalutando 7 se supportato, e scegliere CSS semplice/CSS Modules o altra soluzione motivata? |
| Node su Windows | Sul PC è presente Node 22.12.0: concordare come installare o affiancare la versione scelta e quale npm usare, preservando gli altri progetti. Nessuna installazione autorizzata da questa preparazione. |

Le risposte e l’accettazione saranno registrate in un commit successivo della stessa PR, dopo l’accordo; soltanto allora si potrà registrare Pronta con formulazioni valide anche dopo il merge. Il presente commit non attesta quell’accordo.

## Branch

| Uso | Branch e base | Destinazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-05-preparazione`, da main remoto `376ef7018d79bdaa5687cb3580517c739435d298`, verificato con fetch il 9 dicembre 2026 | PR verso `main`, senza merge in questo incarico |
| Futura esecuzione applicativa | Branch dedicato scelto da Davide, da main aggiornato dopo preparazione integrata e dipendenze risolte | PR verso `main`, revisione di Federico |

Preparazione in worktree separato; checkout originale, modifiche locali e worktree preesistenti conservati. La revisione di partenza applicativa andrà annotata alla presa in carico: il branch documentale non è una base alternativa implicita. Il revisore opera come nella [procedura](README.md#ruolo-del-revisore), senza scrivere sul branch dell’autore.

## Criteri di accettazione

**Proposti per l’implementazione futura, non eseguiti né già concordati.** Ogni criterio richiede evidenze distinte per Linux e Windows; un caso non eseguito non vale come superato.

| ID | Scenario e risultato osservabile | Verifica prevista |
| --- | --- | --- |
| AC05-01 | Toolchain riproducibile: versioni Node/npm e dipendenze dichiarate, `package-lock.json` versionato; `npm ci` riesce su Linux e Windows senza modificare manifest/lockfile o richiedere correzioni locali | Installazione da checkout pulito su entrambi i PC con versioni annotate e confronto Git prima/dopo |
| AC05-02 | Lint, typecheck, test in esecuzione singola e build hanno comandi documentati ed esito positivo sui due PC | Versioni, comando effettivo, exit code e risultati per ciascuna verifica; nessuno script fittizio o test saltato presentato come verde |
| AC05-03 | Navigazione iniziale, callback e pagina non trovata funzionano; pagina protetta raggiungibile da link diretto e dopo refresh senza perdere il percorso richiesto dopo il nuovo login eventualmente necessario | Browser su ogni sistema: ingresso, navigazione, URL diretto, refresh, URL inesistente e ritorno dal callback; stato di attesa visibile |
| AC05-04 | Client browser pubblico dedicato, PKCE S256, nessun segreto nel bundle o nella configurazione browser; redirect URI e web origin esatti, senza wildcard di origine | Esame configurazione realm e richieste OAuth in DevTools: code challenge S256 e callback registrato; ispezione bundle/configurazione, senza catturare token negli allegati |
| AC05-05 | `production-demo` vede nome e ruolo `production`; la pagina diagnostica ottiene 200 e il JSON atteso | Login e richiesta reali nel browser, ruolo derivato dal claim effettivo; conferma status/body sanitizzata |
| AC05-06 | `viewer-demo` vede il 403 come «Accesso negato» senza nuovo login forzato; senza sessione parte il login; un 401 da token prima valido e poi scaduto chiude la sessione applicativa e propone un nuovo accesso esplicito senza cicli | Browser con account distinti e token realmente scaduto oltre la tolleranza del servizio, senza rinnovo; conteggio redirect; test isolati degli stessi passaggi |
| AC05-07 | Il bearer è inviato soltanto alle API proprie ammesse; rete, 401, 403, altri 4xx e 5xx sono classificati e mostrati distintamente | Test del client con trasporto simulato per esiti e URL estranei, prefissi ingannevoli e redirect; DevTools conferma assenza di Authorization applicativo verso origini/percorsi non ammessi |
| AC05-08 | Utente/token e stato del redirect sono conservati e ripuliti secondo ADR-0006 una volta accettato; nessun token nei log o nella console | DevTools Storage/Network prima e dopo login, callback, refresh, scadenza ed eventuale uscita; controllo localStorage, sessionStorage e altre persistenze; evidenze senza valori sensibili |
| AC05-09 | Se confermata nell’ambito, l’uscita locale elimina utente/token applicativi e protegge le route; la sessione SSO Keycloak può rimanere attiva | Decisione annotata prima di Pronta; browser e test della guardia dopo uscita. Se rinviata, registrare esplicitamente «non applicabile: uscita in TSK-14», senza dichiararla verificata |
| AC05-10 | Keycloak oppure Produzione spenti danno un messaggio comprensibile e un percorso di recupero, senza schermata bianca o cicli di redirect | Prove separate e controllate nel browser, inclusi errore/cancellazione del callback e ripristino; il guasto del proxy non viene presentato come 401 |
| AC05-11 | `protoforge-postman` conserva la configurazione originale; dopo importazione del realm aggiornato in un container Keycloak nuovo lo smoke TSK-03 resta verde | Confronto strutturale del client prima/dopo e regressione con `production-smoke.py` e `work-orders-smoke.py`, con esiti Linux/Windows e ambiente demo isolato; non basta modificare un realm già in memoria |
| AC05-12 | Test automatici del client HTTP e della guardia delle route, eseguibili senza Keycloak reale | Vitest/Testing Library o strumenti concordati: bearer ammesso/vietato, classi d’errore, attesa auth, callback, accesso anonimo, scadenza/401, 403 e uscita se inclusa; sessione e rete simulate, nessuna dipendenza da account esterni |

## Piano dell’incaricato

Da sviluppare da Davide alla futura presa in carico, dopo Pronta. Traccia da precisare allora:

1. Aggiornare main, annotare base/branch e verificare Node/npm sui due PC; fissare versioni esatte compatibili nell’ADR/scheda e nel progetto, senza installazioni implicite.
2. Introdurre `frontend/`, manifest, lockfile e comandi reali; verificare installazione pulita e controlli locali su Linux e Windows.
3. Preparare layout, route pubbliche/protette, callback e stato di sessione; un solo client API con destinazioni ammesse e gestione degli errori.
4. Consegnare o attendere la configurazione Keycloak concordata; collegare login locale, diagnostica e gestione della scadenza senza rinnovo automatico.
5. Eseguire i test isolati e le prove browser sotto; ripetere la regressione TSK-03 con importazione su nuovo container; documentare comandi effettivi e limiti.
6. Consegnare evidenze separate, richiedere review a Federico e attendere integrazione prima di Conclusa.

## Piano delle verifiche e operazioni manuali

### Verifiche automatiche future

Comandi frontend da introdurre e documentare nell’implementazione: installazione `npm ci`, lint, controllo tipi, test singolo e build. Gli script npm non esistono ancora: non sono comandi eseguibili di questa PR. I test HTTP/route devono funzionare senza Keycloak reale e verificare che callback e stato iniziale non provochino redirect duplicati, che 403 non cancelli la sessione e che più risposte 401 chiudano una sola sessione senza rilanciare il login automaticamente. La guardia non sostituisce le autorizzazioni Spring.

Per AC05-11 riusare i comandi già presenti nella [guida Linux](../development.md#prova-linux-riproducibile) e nella [ripetizione Windows](../development.md#ripetizione-windows--verificata-da-davide), con `production-smoke.py` e `work-orders-smoke.py` (creazione e rilettura). Il futuro piano di importazione deve usare un ambiente demo separato: ricreare solo il container Keycloak destinato alla prova, conservare i volumi PostgreSQL e gli stack altrui, ottenere nuovi token dopo il cambio delle chiavi. Documentare allora nomi e comandi realmente eseguiti; questa PR non arresta container o servizi.

### Prove manuali future nel browser

Ogni persona prepara il proprio PC con la guida applicativa, verifica porta 5173 e servizi locali, apre DevTools ed esegue: link diretto senza sessione → login `production-demo` → callback → nome/ruolo e diagnostica 200 → refresh → pagina sconosciuta. Ripetere con `viewer-demo` usando un login che non riusi per errore l’altro account: atteso 403. Provare poi scadenza reale oltre la tolleranza e 401 senza loop, storage ed eventuale uscita locale. Fermare separatamente solo i servizi della demo per Keycloak indisponibile e Produzione indisponibile, poi ripristinarli. Non esportare HAR, screenshot, log o console con token/cookie/codici/verificatori.

Browser/IDE e sessioni personali richiedono l’accesso della persona al proprio PC; gli esiti manuali saranno attribuiti a chi li conferma. Una prova Postman non dimostra l’interfaccia React e un test isolato non dimostra il login reale.

### Registro da compilare separatamente

| Sistema e persona | Automatiche | Manuali browser | Evidenze richieste |
| --- | --- | --- | --- |
| Linux — Federico | Da eseguire: versioni, installazione pulita, lint/typecheck/test/build, regressione TSK-03 dopo nuovo import | Da eseguire: AC05-03–10 e controllo configurazione/import | SHA, data, versioni, comandi/exit code, risultati dei test, scenari browser e conferma personale senza token |
| Windows — Davide | Da eseguire: stesse verifiche automatiche su Windows | Da eseguire: stessi scenari reali nel browser Windows | Stessi dati, con shell/browser e differenze rilevate; nessun trasferimento automatico degli esiti Linux |

## Evidenze e passaggio di consegne

### Preparazione documentale — 9 dicembre 2026

Fetch eseguito: main remoto `376ef7018d79bdaa5687cb3580517c739435d298`, unico parent `ce75434ccd5a79eb568dc2f0b2fbbafc03ad5504`. Preparazione sul branch e sulla base sopra; nessuna modifica applicativa, al realm o ai contratti, nessun servizio o container avviato e nessuna installazione. Correzioni dello stato di TSK-04 limitate alla registrazione già integrata; rapporti, matrice e attribuzioni storiche conservati.

**Rilievo effettivo sul PC Windows di Davide:** `Get-Command node,npm`, `node --version` e `npm --version` eseguiti da PowerShell: Node **v22.12.0**, npm **10.9.0**, entrambi installati e richiamabili. È un inventario, non una prova di compatibilità con la proposta Node 26/Vite 8/Router 8; non è stata eseguita una build frontend. Linux non verificato in questa preparazione. L’installazione o l’affiancamento di Node su Windows resta da concordare.

Fonti ufficiali e data sono in SOURCES e nell’ADR; nessun accordo tecnico dedotto dalle sole fonti. Controlli di consegna limitati a soli Markdown, riferimenti relativi/ancore, struttura delle tabelle, diff e conservazione dei file applicativi rispetto alla base. Controlli documentali eseguiti: 10 soli Markdown nell’allowlist; 149 collegamenti relativi/ancore risolti; 23 tabelle (211 righe) con colonne coerenti; presenti esattamente i 12 criteri AC05-01–12; criteri e rapporti di verifica di TSK-04 identici alla base, esclusa la registrazione di chiusura aggiornata; `git diff --check` senza errori. Head SHA e collegamento della PR sono riportati nella PR stessa. Questi esiti non dimostrano il superamento di AC05-01–12.

Prossimo punto: Federico revisiona la proposta e il team risolve le domande aperte. Accettazione ADR-0006 e passaggio a Pronta restano da registrare in un commit successivo dopo l’accordo, senza merge in questo incarico.
