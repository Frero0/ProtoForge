---
stato_documento: conclusa
aggiornato: 2026-12-14
---
# TSK-07 — Build e test automatici su pull request e main

## Risultato e riferimenti

Nella fase 5 «Interfaccia e CI» della [sequenza](../project-sequence.md#5--interfaccia-e-ci), dopo TSK-05 e TSK-06 e accanto alla preparazione di TSK-08, questa attività introduce l’**integrazione continua** (CI): ogni modifica proposta viene costruita e verificata automaticamente su una macchina pulita, invece di affidarsi soltanto alle prove sui due PC. Lo strumento è **GitHub Actions**, il servizio di GitHub che esegue un *workflow* (un file YAML versionato in `.github/workflows/`) su una macchina virtuale temporanea, il *runner*. Il workflow è diviso in *job*, gruppi di passi eseguiti in parallelo; l’esito di un job compare nella pull request come *check*.

Risultato atteso: per ogni pull request verso `main` e per ogni push su `main`, il frontend esegue installazione pulita, lint, controllo dei tipi, test e build; Produzione e Magazzino eseguono `./mvnw -B verify` con PostgreSQL reale tramite Testcontainers. Un unico check riassuntivo, `ci`, diventa obbligatorio per integrare in `main`, che viene protetto da una regola del repository (*ruleset*). Il plugin `react-hooks` entra nel lint con due regole. La CI usa le versioni e i comandi effettivi del progetto, già documentati in [sviluppo](../development.md#installazione-pulita-e-controlli-frontend) e nelle schede precedenti.

Riferimenti: [ADR-0003](../adr/0003-versioni-bootstrap-proposta.md), che rinvia al task che introduce la CI la scelta della patch Java; [ADR-0004](../adr/0004-persistenza-prima-commessa-proposta.md), per Testcontainers e test saltati non validi; [ADR-0006](../adr/0006-base-frontend-proposta.md), per toolchain e verifiche frontend; [TSK-04](TSK-04-material-reservations.md) per i conteggi dei test Maven; seguiti `engines`/`engine-strict` e `react-hooks` dal [recepimento della review di TSK-05](TSK-05-react-base-local-login.md#recepimento-della-review--10-dicembre-2026); conteggio dei test frontend nelle [evidenze Linux di TSK-06](TSK-06-work-order-form-detail.md#evidenze-linux-di-federico--13-dicembre-2026); ricognizioni del corso del [2 dicembre](../course-updates/2026-12-02.md) e del [4 dicembre](../course-updates/2026-12-04.md). L’esempio Java 21 delle slide CI/CD illustra il meccanismo e non sostituisce Java 25.

Responsabile **Federico**, revisore **Davide**; assegnazione e stato autorevoli nel [registro](BOARD.md). TSK-07 è **Conclusa** nella presente registrazione: la [PR #26](https://github.com/Frero0/ProtoForge/pull/26), approvata da Davide su 9172cb6, è integrata con squash in 49d1e41, unico parent eb7a7c3 e albero identico all’head approvato; run su `main` e protezione di `main` verificati. La [chiusura documentale](#chiusura-documentale--14-dicembre-2026) distingue l’applicativo già integrato dalla presente registrazione: prima dell’integrazione della relativa PR documentale, Conclusa è proposta; con l’integrazione diventa corrente, senza ulteriori PR di stato. Pronta decorreva dal merge della preparazione PR #24 in 765952f.

## Ambito

Nell’esecuzione si possono modificare:

- `.github/`, per il nuovo workflow;
- `frontend/package.json`, `frontend/package-lock.json` ed `frontend/eslint.config.js`, per il plugin `react-hooks`;
- i documenti pertinenti: almeno [sviluppo](../development.md), questa scheda e i documenti di stato.

Anche `frontend/.npmrc` e i due `pom.xml` rientrano in TSK-07, ma non se ne prevedono modifiche: la CI usa i pin e i comandi esistenti.

## Esclusioni

- `src/` di frontend e backend, contratti, realm Keycloak, Postman e Compose locale.
- TSK-08 (interfaccia della riserva), preparata in parallelo; TSK-15 (Nginx, immagini, Compose production); TSK-17 (Kubernetes).
- Pubblicazione di artefatti o immagini e qualsiasi deploy.
- Prove end-to-end con Keycloak, smoke Python, Newman e `tools/testing/material-reservations-distributed.py`: possibile seguito, non richiesto qui.
- Coverage, Dependabot e scansioni di sicurezza.

## Dipendenze e decisioni

I comandi reali esistono su `main`: `./mvnw -B verify` per Produzione e Magazzino da TSK-03/04, i controlli npm da TSK-05/06. TSK-06 è Conclusa e non ci sono altre dipendenze aperte. TSK-08 non dipende da TSK-07 e viceversa; l’ordine di integrazione è trattato nel [piano delle verifiche](#ordine-con-tsk-08).

### Decisioni proposte

Sono scelte esecutive entro ADR-0003, ADR-0004 e ADR-0006: non serve un nuovo ADR. Diventano confermate con la review di Davide su questa preparazione; fino ad allora sono proposte.

| Tema | Proposta | Motivazione |
| --- | --- | --- |
| Piattaforma | GitHub Actions, un solo workflow CI in `.github/workflows/` | La repository è già su GitHub; nessun servizio esterno o account aggiuntivo. Un solo file rende leggibile l’intera pipeline |
| Eventi | `pull_request` verso `main` e `push` su `main`, senza filtri sui percorsi | Un check obbligatorio deve comparire su ogni PR: con filtri, una PR soltanto documentale lascerebbe `ci` in attesa e non integrabile. Il run su `main` verifica lo squash effettivamente integrato |
| Concorrenza | Sulle `pull_request` un gruppo per PR, annullando il run superato; sui push a `main` un gruppo distinto per ogni run (`github.run_id`), senza annullamenti | Un nuovo push sulla stessa PR rende inutile il run precedente. Per impostazione predefinita GitHub tiene un solo run in attesa per gruppo: con un gruppo per ref, un run di `main` in attesa potrebbe essere sostituito e il suo commit resterebbe senza esito. Con un gruppo per run ogni commit integrato conserva il proprio esito |
| Sicurezza | Permessi `contents: read`; nessun segreto; niente `pull_request_target`; action fissate per SHA completo con la versione a commento; `timeout-minutes` per ogni job | Il codice della PR non riceve token in scrittura né segreti. Un tag può essere spostato, uno SHA no. Il timeout chiude un run bloccato, per esempio un container che non parte |
| Runner | `ubuntu-26.04` esplicito, non `ubuntu-latest` | `ubuntu-latest` cambia immagine nel tempo senza modifiche alla repository; un’etichetta fissa rende visibile e deliberato ogni cambio |
| Job frontend | Node da `frontend/.node-version` (26.15.0), poi npm 12.2.3 prima di `npm ci --no-audit --no-fund`; quindi `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`; a fine job lockfile invariato, altrimenti errore | Node 26.15.0 distribuisce npm 11.21.3: con `engine-strict` e `engines` esatti `npm ci` fallirebbe. Stessi comandi della guida locale; il controllo finale rende visibile un lockfile modificato dalla pipeline |
| Job production e inventory | Un job per servizio: Temurin 25.0.5.1+2, Maven dal Wrapper, `./mvnw -B verify` nella directory del servizio | Stesso comando delle prove locali; il Wrapper scarica Maven 3.10.2 con il checksum versionato. Il checkout deve essere completo: i POM leggono `contracts/` e `tools/dataset/` con percorsi relativi |
| PostgreSQL | Testcontainers usa il Docker del runner e l’immagine `postgres:18.7` dichiarata nei test; nessun blocco `services:`. Senza Docker i test devono fallire, non essere saltati | ADR-0004: PostgreSQL reale e test saltati non validi. I test attuali non usano `disabledWithoutDocker`, quindi senza Docker falliscono; un container gestito dal workflow duplicherebbe quello dei test |
| Cache | Dipendenze Maven e distribuzione del Wrapper, chiave dai POM e da `maven-wrapper.properties`; cache dei download npm, chiave dal lockfile. Niente `node_modules` né immagini Docker | Riduce i download senza cambiare il risultato: `npm ci` ricrea comunque `node_modules`; le immagini sono grandi e il pull è già rapido |
| Check riassuntivo | Job `ci` che dipende da tutti gli altri, gira sempre (`if: always()`) e fallisce se uno non è `success`; è l’unico check richiesto | Un solo nome stabile per la protezione di `main`. GitHub considera superato un check richiesto *saltato*: il controllo esplicito tratta come rossi anche job falliti, annullati o saltati |
| Patch Java della CI | Temurin **25.0.5.1+2** | ADR-0003 chiede di fissare la patch CI nel task che la introduce. Questa versione corregge CVE-2026-114938 secondo la [guida Adoptium del 18 novembre 2026](https://adoptium.net/news/2026/11/temurin-november-2026-cspu-java4shell) e resta nella linea 25 accettata. Le patch dei PC locali non cambiano con questo task |
| `engines` ed `engine-strict` | Restano i pin esatti; il manifest non cambia per questo seguito. Aggiornare Node richiede una PR che modifica insieme `.node-version` ed `engines` | La CI legge `.node-version` e installa npm esatto: pin e pipeline restano allineati. Un pin esatto con `engine-strict` rende immediato un disallineamento, con `npm ci` che fallisce invece di usare silenziosamente un’altra versione |
| Plugin `react-hooks` | `eslint-plugin-react-hooks` **7.1.1** in versione esatta; attive soltanto `rules-of-hooks` (error) ed `exhaustive-deps` (warn), senza il preset `recommended` | Controlla le regole degli hook senza refactor di `src/`. Il peer dichiarato ammette ESLint `^10.0.0` (metadati del registro npm consultati il 13 dicembre 2026). Nuove dipendenze transitive nel lockfile, da motivare nella consegna |
| Protezione di `main` | Ruleset impostato a mano da Federico: PR obbligatoria, check `ci` richiesto, branch aggiornato rispetto a `main`, niente force push o cancellazione, nessun bypass, nessuna approvazione obbligatoria nelle impostazioni | Rende la CI vincolante anche per chi amministra. «Branch aggiornato» impedisce di integrare un branch verificato contro un `main` ormai cambiato. La review resta convenzione del team, come nella procedura, senza blocchi tecnici quando un membro non è disponibile |
| Attivazione della protezione | Dopo il merge applicativo di TSK-07 e il primo run verde su `main`; se TSK-08 è ancora aperta, prima del suo merge | GitHub permette di richiedere un check solo dopo averlo visto eseguito. Se TSK-08 è aperta, la protezione la fa passare dalla CI; se è già integrata, il run verde su `main` copre anche il suo codice, `react-hooks` compreso |

**Rilevamento preliminare del plugin**, su b146272 e da ripetere nell’esecuzione: con il preset `recommended`, 3 errori (regole del compiler `refs` e `set-state-in-effect`) e 1 avviso; con le sole due regole classiche, 0 errori e 1 avviso `exhaustive-deps` in [RequireSession.tsx](../../frontend/src/auth/RequireSession.tsx). Le regole del compiler e l’avviso restano seguiti: lint con avvisi termina comunque con exit 0 e `src/` non cambia in TSK-07.

## Branch

| Uso | Branch e base | Destinazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-07-preparazione`, da origin/main `b146272a91919a6b7ae076d1f1cbf6ea9053eb20`, verificato con fetch il 13 dicembre 2026 | PR verso `main`, review di Davide; dal merge decorre Pronta |
| Esecuzione applicativa | `chore/tsk-07-ci`, da `main` aggiornato dopo il merge della preparazione; SHA di partenza annotato alla presa in carico | PR verso `main`, review di Davide, merge con squash |
| Prova del rosso | `chore/tsk-07-prova-rossa`, dall’head di `chore/tsk-07-ci` con due errori voluti | PR verso `main` **mai integrata**, chiusa dopo la prova del blocco |
| Chiusura documentale | `docs/tsk-07-chiusura`, da `main` aggiornato dopo il merge applicativo verificato | PR verso `main`, con registrazione Conclusa decorrente dal suo merge |

Ogni branch usa un worktree separato fuori dal clone. Il revisore segue la [procedura](README.md#ruolo-del-revisore) e pubblica gli esiti nella PR senza modificare il branch dell’autore.

## Criteri di accettazione

Le colonne raccolgono evidenze distinte: **CI** (run su GitHub, con link, SHA ed esiti dei job), **Linux — Federico** e **Windows — Davide**. «Non previsto» indica che quella verifica non serve per il criterio. Le celle restano da verificare finché non vengono registrati esiti effettivi.

| ID | Risultato osservabile | Verifica prevista | CI | Linux — Federico | Windows — Davide |
| --- | --- | --- | --- | --- | --- |
| AC07-01 | Il workflow parte su PR verso `main` e su push a `main`; permessi `contents: read`, nessun segreto, niente `pull_request_target`, action fissate per SHA | Lettura del file e run effettivi da entrambi gli eventi | Superato per PR su d207d94: evento `pull_request`, [run 49144768681](https://github.com/Frero0/ProtoForge/actions/runs/49144768681); push su `main` in AC07-08 | Superato su d207d94: `contents: read`, nessun `secrets`, niente `pull_request_target`, tre action per SHA con versione a commento, `timeout-minutes` su ogni job; Actions abilitato | Non previsto |
| AC07-02 | Frontend con Node 26.15.0 e npm 12.2.3; `npm ci` e i quattro controlli con exit 0; lockfile invariato a fine job; stesso numero di test della revisione (221 alla base b146272), nessuno saltato | Log del job con versioni, exit code e riepilogo Vitest; confronto con l’esecuzione locale sulla stessa revisione | Superato su d207d94, [run 49144768681](https://github.com/Frero0/ProtoForge/actions/runs/49144768681) tentativi 1 e 2: Node v26.15.0, npm 12.2.3, `npm ci` 230 pacchetti, quattro controlli e controllo finale riusciti; 221 test in 9 file, nessuno saltato | Superato sul contenuto frontend di d207d94: stessi comandi exit 0, 221 test in 9 file, nessuno saltato; lockfile `0711c8dc…01c3` uguale prima/dopo `npm ci` | Superato su baff2e9, [review di Davide](https://github.com/Frero0/ProtoForge/pull/26#pullrequestreview-6321440731): Node v26.15.0 e npm 12.2.3 via fnm; `npm ci` (231 pacchetti), lint, typecheck, test e build exit 0; 221 test in 9 file, 0 falliti e 0 saltati; lockfile `0711c8dc…01c3` invariato, stato Git pulito |
| AC07-03 | Backend con Java 25.0.5.1+2 e Maven 3.10.2 dal Wrapper; Magazzino 4 e Produzione 26 test, 0 falliti e 0 saltati; PostgreSQL di Testcontainers visibile nei log | Log dei due job: `java -version`, versione Maven, riepilogo Surefire e avvio di `postgres:18.7` | Superato su d207d94, [run 49144768681](https://github.com/Frero0/ProtoForge/actions/runs/49144768681): Temurin-25.0.5.1+2 (build 25.0.5.1+2-LTS), Apache Maven 3.10.2, Docker 29.4.2; Produzione 26 e Magazzino 4 test, 0 falliti e 0 saltati; pull e avvio di `postgres:18.7` nei log | Non previsto: codice e POM invariati | Non previsto: codice e POM invariati, CI solo Linux |
| AC07-04 | Run verde sia a cache vuota sia con cache ripristinata | Primo run senza cache e run successivo con cache ripristinata nei log | Superato su d207d94: [run 49144768681](https://github.com/Frero0/ProtoForge/actions/runs/49144768681) tentativo 1 con cache npm, Maven e Wrapper non trovate e poi salvate; tentativo 2 con le stesse chiavi ripristinate, tutto verde | Non previsto | Non previsto |
| AC07-05 | `ci` rosso se un job fallisce, è annullato o saltato | Fallimento provocato in AC07-06; annullamento manuale di un run sulla PR di prova; caso saltato tramite lettura della condizione del job | Superato: [run 49145130479](https://github.com/Frero0/ProtoForge/actions/runs/49145130479) tentativo 1 con job falliti e `ci` rosso; tentativo 2 annullato, `production` e `inventory` annullati e `ci` rosso. Caso saltato verificato sulla condizione: ogni esito diverso da `success` fa fallire `ci` | Non previsto | Non previsto |
| AC07-06 | Su `chore/tsk-07-prova-rossa`, una violazione di `rules-of-hooks` e un test Magazzino fallito rendono rossi i job pertinenti e `ci`; sul branch reale tutto verde | PR di prova mai integrata, confronto con il run della PR applicativa | Superato su 27ced5d ([PR #27](https://github.com/Frero0/ProtoForge/pull/27)), [run 49145130479](https://github.com/Frero0/ProtoForge/actions/runs/49145130479): `frontend` rosso per `rules-of-hooks`, `inventory` rosso per ProvaRossaTest, `production` verde, `ci` rosso; branch reale verde in [run 49144768681](https://github.com/Frero0/ProtoForge/actions/runs/49144768681) | Non previsto | Non previsto |
| AC07-07 | Plugin 7.1.1 e le due regole attivi; lint con exit 0; `src/` invariato | Manifest, lockfile e configurazione ESLint; diff vuoto su `frontend/src/`; lint nel job e in locale | Superato su d207d94, [run 49144768681](https://github.com/Frero0/ProtoForge/actions/runs/49144768681): lint exit 0 con un solo avviso `exhaustive-deps` in RequireSession.tsx | Superato sul contenuto di d207d94: lint exit 0, 0 errori e 1 avviso; diff vuoto su `frontend/src/` | Superato su baff2e9, [review di Davide](https://github.com/Frero0/ProtoForge/pull/26#pullrequestreview-6321440731): lint exit 0, 0 errori e 1 avviso `exhaustive-deps` in RequireSession.tsx; plugin 7.1.1 con le sole due regole; `frontend/src/` invariato rispetto a main |
| AC07-08 | Il run da push su `main` dopo lo squash è verde sullo SHA integrato | Run dell’evento push con lo SHA del commit di squash | Superato su 49d1e41, [run 49148047411](https://github.com/Frero0/ProtoForge/actions/runs/49148047411): evento `push` su `main`, quattro job `success` | Non previsto | Non previsto |
| AC07-09 | Protezione attiva: una PR rossa non è integrabile e una PR arretrata deve essere aggiornata; configurazione registrata. Nessun tentativo reale di force push | Pagina della PR di prova dopo il merge applicativo (rossa e arretrata); configurazione del ruleset trascritta nella scheda | Superato il 14 dicembre 2026: con il ruleset attivo la [PR #27](https://github.com/Frero0/ProtoForge/pull/27) su 4953553 risulta con `ci` richiesto e fallito, `BEHIND` e merge bloccato; chiusa senza merge | Superato: ruleset 29481825 impostato da Federico e trascritto dalla lettura delle API; nessun tentativo di merge o force push | Non previsto |
| AC07-10 | Diff nell’ambito; [sviluppo](../development.md) descrive job, comandi, riproduzione locale e lettura di un run rosso | Controllo del diff e lettura della guida | Non previsto | Superato su d207d94: diff limitato a `.github/`, manifest, lockfile, `eslint.config.js` e documenti; sezione CI in sviluppo con job, comandi, riproduzione locale e lettura di un run rosso | Superato su baff2e9, [review di Davide](https://github.com/Frero0/ProtoForge/pull/26#pullrequestreview-6321440731): otto file nell’ambito; guida CI comprensibile per job, comandi, riproduzione locale e individuazione del controllo fallito |

## Piano dell’incaricato

Piano di riferimento della preparazione, secondo la [procedura](README.md#avvio); Federico lo sviluppa alla presa in carico. Ordine previsto:

1. Implementazione su `chore/tsk-07-ci`: workflow, plugin con le due regole, guida in [sviluppo](../development.md). Ripetere prima il rilevamento del plugin e controllare l’etichetta del runner e le versioni correnti delle action.
2. PR verso `main` con run verde e verifiche locali Linux.
3. PR di prova rossa da `chore/tsk-07-prova-rossa`, con run rosso e un run annullato.
4. Review di Davide, comprese le verifiche Windows sull’head.
5. Merge con squash della PR applicativa.
6. Run da push su `main` verde sullo SHA dello squash.
7. Impostazione del ruleset.
8. Prova del blocco sulla PR di prova, ora rossa e arretrata.
9. Chiusura della PR di prova senza merge.
10. PR di chiusura `docs/tsk-07-chiusura`.

## Piano delle verifiche e operazioni manuali

### Nella CI

I log del run sono l’evidenza principale: annotare link, evento, SHA, esito di ogni job e le righe con versioni e conteggi. Per AC07-04 il primo run parte senza cache; il secondo deve mostrare la cache ripristinata. Nessun valore sensibile può comparire nei log, perché il workflow non usa segreti.

### Nel clone locale

**Linux — Federico.** Nel worktree dell’esecuzione, con fnm attivo solo nel terminale come nella [guida](../development.md#installazione-affiancata-della-toolchain): `npm ci --no-audit --no-fund`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` in `frontend/`, confronto del lockfile prima/dopo e diff vuoto su `frontend/src/`.

**Windows — Davide.** Sull’head della PR applicativa, in PowerShell da `frontend/`, gli stessi cinque comandi: il lockfile cambia, quindi `npm ci` è necessario. Registrare versioni, exit code e numero di test. Il backend Windows non è richiesto: codice e POM non cambiano e la CI è solo Linux.

### Operazioni manuali su GitHub

Richiedono l’accesso personale all’account e alla repository, non il solo clone: verificare che Actions sia abilitato; annullare a mano un run sulla PR di prova; impostare il ruleset (Federico); controllare il blocco del merge sulla PR di prova; chiuderla senza integrarla. Non provare un force push reale.

### Ordine con TSK-08

Chi integra per secondo tra TSK-07 e TSK-08 aggiorna il proprio branch da `main` e ripete i controlli; lo fa l’autore di quella PR. Se TSK-08 viene integrata prima, il plugin `react-hooks` va verificato anche sul suo codice. Dopo l’attivazione del ruleset, ogni PR, compresa la chiusura di TSK-07, deve essere aggiornata rispetto a `main` prima del merge.

### Pendenti dichiarati

Il video CI del 3/12 non è stato visionato e la sintesi CI/CD della docente va ricontrollata su Moodle. Non bloccano TSK-07: si registrano se e quando vengono consultati.

## Evidenze e passaggio di consegne

### Preparazione documentale — 13 dicembre 2026

Base remota verificata con fetch: `b146272a91919a6b7ae076d1f1cbf6ea9053eb20`, corrispondente alla revisione attesa. Preparazione nel branch dedicato e in un worktree separato fuori dal clone; checkout e altri worktree conservati. Lette le fonti indicate nei riferimenti, i due POM, il manifest, `.npmrc`, `.node-version` ed `eslint.config.js`. Consultate il 13 dicembre la guida Adoptium citata (JDK 25.0.5.1+2 fra le versioni corrette per CVE-2026-114938) e i metadati del registro npm di `eslint-plugin-react-hooks` 7.1.1 (peer ESLint fino a `^10.0.0`), senza installare nulla.

Questa consegna riguarda soltanto quattro Markdown: la scheda, la riga e il raccordo nel registro, le frasi su TSK-07 in STATE e la riga in INDEX. Nessun workflow, codice, installazione, servizio o test applicativo. Il prossimo passaggio è la review di Davide, con conferma delle decisioni proposte e dei criteri; dal merge decorre Pronta, senza PR di stato successive.

### Presa in carico applicativa — 13 dicembre 2026

Federico prende in carico TSK-07; revisore Davide. La preparazione [PR #24](https://github.com/Frero0/ProtoForge/pull/24) è approvata da Davide su `43892a5` e integrata con squash in `765952f88c7485fb1594fe26c489e7be0165c8c3`, unico parent `b146272` e albero identico all’head approvato. Base applicativa verificata con fetch: origin/main `765952f88c7485fb1594fe26c489e7be0165c8c3`, nessun commit successivo. Branch `chore/tsk-07-ci` in un worktree separato fuori dal clone; checkout, file locali non versionati e altri worktree conservati. Node 26.15.0 e npm 12.2.3 tramite fnm attivato soltanto nel terminale.

**Controlli iniziali dalle fonti ufficiali, 13 dicembre 2026.**

| Elemento | Esito |
| --- | --- |
| GitHub Actions nella repository | Abilitato, tutte le action ammesse; fissaggio per SHA non imposto dalla repository, applicato dal workflow |
| Runner | `ubuntu-26.04` presente nell’elenco ufficiale delle immagini (x64); oggi coincide con `ubuntu-latest`, che non viene usato. L’immagine dichiara Docker Server 29.4.2 |
| Action, ultima release e SHA del commit | `actions/checkout` v7.0.1 `3d3c42e5aac5ba805825da76410c181273ba90b1`; `actions/setup-node` v7.2.0 `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`; `actions/setup-java` v6.3.0 `d1374f8ac74474200d16ef8ecee22c7ae7a51880` |
| Notazione Java | L’API Adoptium elenca `25.0.5.1+2-LTS` con semver `25.0.5+100000002.0.LTS`; setup-java v6.3.0 accetta la notazione JEP 322 `25.0.5.1+2`. La versione effettiva si controlla nel log con `java -version` |

Le cache usano le funzioni integrate di setup-node e setup-java: `actions/cache` non serve.

**Rilevamento del plugin su una copia di `frontend/` a `765952f`**, con `eslint-plugin-react-hooks` 7.1.1 e ESLint 10.16.0, senza toccare il worktree: con `recommended` 3 errori (`react-hooks/refs` in SessionProvider.tsx; `react-hooks/set-state-in-effect` in Diagnostics.tsx e WorkOrderDetail.tsx) e 1 avviso; con le sole `rules-of-hooks` ed `exhaustive-deps`, 0 errori e 1 avviso `exhaustive-deps` in RequireSession.tsx, exit 0. Il risultato coincide con il rilevamento preliminare.

**Piano esecutivo.** Segue il [piano dell’incaricato](#piano-dellincaricato): workflow, plugin con le due regole e guida in sviluppo; verifiche locali Linux con hash del lockfile; PR verso main con run verde e secondo run con cache ripristinata; PR di prova `chore/tsk-07-prova-rossa`, non draft e mai da integrare, con run rosso e run annullato; registrazione delle evidenze e passaggio In revisione. Merge, ruleset e chiusura restano passaggi successivi alla review.

### Consegna alla revisione applicativa — 13 dicembre 2026

**Modifiche.** Nuovo workflow [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) con i job `frontend`, `production`, `inventory` e `ci`, secondo la tabella delle decisioni. `eslint-plugin-react-hooks` 7.1.1 in `devDependencies`, versione esatta, con le sole `rules-of-hooks` (error) ed `exhaustive-deps` (warn) sui file di `src/`. Il lockfile aggiunge 36 pacchetti di sviluppo, dipendenze del plugin, senza rimuoverne o aggiornarne altri: `npm ci` installa ora 230 pacchetti. Nuova sezione CI in [sviluppo](../development.md#integrazione-continua--tsk-07). Nessuna modifica a `src/`, POM, `.npmrc`, `.node-version`, contratti o realm. Le decisioni della preparazione restano invariate.

Scelte esecutive entro le decisioni:
- Java richiesto come `25.0.5.1+2`. Il log di setup-java riporta la semver Adoptium `25.0.5+100000002.0.LTS`, mentre `java -version` riporta esattamente Temurin-25.0.5.1+2. Un controllo nel job fallisce se la JDK o Maven 3.10.2 non corrispondono.
- Cache tramite setup-node (download npm, chiave dal lockfile) e setup-java (dipendenze Maven per servizio, chiave da POM e `maven-wrapper.properties`; distribuzione del Wrapper in una voce separata). La cache della JDK di setup-java è disattivata, come previsto per le voci non elencate.
- Checkout senza credenziali persistite. Il job `frontend` termina controllando che manifest, lockfile e albero di `frontend/` siano invariati.
- Il gruppo di concorrenza è per numero di PR sulle `pull_request` e per `github.run_id` sui push.

**Verifiche locali Linux, Federico.** Worktree separato; Node v26.15.0 e npm 12.2.3 tramite fnm nel solo terminale. Sul contenuto frontend poi registrato in d207d94: `npm ci --no-audit --no-fund` 230 pacchetti, `npm run lint` exit 0 con 0 errori e 1 avviso, `npm run typecheck` exit 0, `npm test` exit 0 con **221 test in 9 file, tutti superati**, `npm run build` exit 0. Lockfile SHA-256 `3821a6ed…f90c` alla base, `0711c8dc…01c3` dopo l’aggiunta del plugin, invariato prima e dopo `npm ci` e i controlli. `git status` senza altre modifiche, nessun cambiamento in `frontend/src/`. Il backend non è rieseguito in locale: codice e POM sono invariati e fa fede la CI. JDK locale Temurin 25.0.4.1+1, diversa dalla patch fissata in CI.

**Run della CI.** Runner `ubuntu-26.04`, immagine 20261129.15.1.

| Run | Evento e SHA | Esito |
| --- | --- | --- |
| [49144768681, tentativo 1](https://github.com/Frero0/ProtoForge/actions/runs/49144768681) | `pull_request`, PR #26, d207d94 | Tutti i job verdi; cache npm, Maven e Wrapper non trovate e poi salvate; download della JDK 25.0.5.1+2 |
| [49144768681, tentativo 2](https://github.com/Frero0/ProtoForge/actions/runs/49144768681) | Stesso evento e SHA | Tutti i job verdi con cache npm, Maven e Wrapper ripristinate dalle stesse chiavi |
| [49145130479, tentativo 1](https://github.com/Frero0/ProtoForge/actions/runs/49145130479) | `pull_request`, PR #27, 27ced5d | `frontend` fallito (`useState` chiamato in una condizione, 1 errore e 1 avviso), `inventory` fallito (5 test, 1 fallimento voluto), `production` verde, `ci` fallito |
| [49145130479, tentativo 2](https://github.com/Frero0/ProtoForge/actions/runs/49145130479) | Stesso evento e SHA, annullato con `gh run cancel` | `production` e `inventory` annullati, `frontend` fallito prima dell’annullamento, `ci` fallito |

Nei due run verdi: Node v26.15.0, npm 12.2.3, 221 test in 9 file; Temurin-25.0.5.1+2 (build 25.0.5.1+2-LTS), Apache Maven 3.10.2, Docker server 29.4.2; Produzione 26 e Magazzino 4 test con 0 fallimenti, 0 errori e 0 saltati; Testcontainers scarica e avvia `postgres:18.7`. Unica annotazione l’avviso `exhaustive-deps` noto.

**PR di prova.** La [PR #27](https://github.com/Frero0/ProtoForge/pull/27) «PROVA, NON INTEGRARE», non draft, parte dall’head verde d207d94 di `chore/tsk-07-ci` e aggiunge soltanto `frontend/src/ProvaRossa.tsx` e un test Magazzino che fallisce. Resta aperta, non va revisionata né integrata, e serve anche per AC07-09 dopo il merge applicativo.

**Aggiornamento da main.** Durante la consegna main è avanzato a `eb7a7c3`, integrazione della preparazione di TSK-08 con soli Markdown; la PR #26 era in conflitto e il workflow `pull_request` non partiva. Il branch è aggiornato con un merge di main, senza riscrivere la storia: conflitto soltanto nel registro, risolto conservando la riga e il paragrafo di TSK-08 e aggiornando solo la riga TSK-07. Frontend, backend e workflow restano identici a d207d94, quindi i controlli locali e i run sopra restano validi; la preparazione di TSK-08 non aggiunge codice da sottoporre al plugin.

**Da completare.** Windows su Davide: `npm ci`, lint, typecheck, test e build sull’head della PR, con il lockfile cambiato. Dopo la review: merge con squash, run da push su `main` (AC07-08), ruleset e prova del blocco (AC07-09), chiusura della PR di prova senza merge, chiusura documentale. L’esito di `ci` sull’head finale di questa consegna è riportato in un commento alla [PR #26](https://github.com/Frero0/ProtoForge/pull/26). TSK-07 è **In revisione**: questa registrazione non attesta review, integrazione o protezione di `main`.

### Recepimento della review — 13 dicembre 2026

Fonte: [review di Davide](https://github.com/Frero0/ProtoForge/pull/26#pullrequestreview-6321440731) su `baff2e944f701fdfd7944e03769a3fda622165d3`, con main `eb7a7c3`. Tipo COMMENT, senza approvazione: dopo il recepimento Davide verifica il nuovo head.

**Evidenze Windows attestate da Davide.** Worktree separato di revisione, PowerShell 7.7.0 su Windows NT 10.0.26300, fnm 1.39.0 attivato soltanto nel processo, Node v26.15.0 e npm 12.2.3. In `frontend/`:

| Comando | Exit | Esito dichiarato |
| --- | --- | --- |
| `npm ci --no-audit --no-fund` | 0 | Installazione pulita, 231 pacchetti su Windows |
| `npm run lint` | 0 | 0 errori, 1 avviso `react-hooks/exhaustive-deps` in RequireSession.tsx:14:6 |
| `npm run typecheck` | 0 | Nessun errore |
| `npm test` | 0 | Vitest 5.1.2: 221 test in 9 file, 0 falliti e 0 saltati |
| `npm run build` | 0 | Typecheck e build Vite 8.4.2 riusciti |

Lockfile SHA-256 `0711c8dcb1c2d40783348c39eef75b50e46b038ddfdad023d4189be6002401c3` invariato prima e dopo, `git status --porcelain` vuoto. Nessun test backend locale, come previsto. Il conteggio dei pacchetti installati è 231 su Windows e 230 su Linux; il lockfile è lo stesso.

**Controlli della review.** Davide dichiara otto file nell’ambito, con `frontend/src/`, backend e POM, contratti, realm, Compose, `.npmrc` e `.node-version` invariati rispetto a main. Il workflow è conforme alla tabella delle decisioni; il plugin 7.1.1 ha soltanto le due regole; il lockfile aggiunge 36 pacchetti senza rimuoverne o modificarne altri. Decisioni e criteri AC07-01–10 sono identici a main, con evidenze aggiornate; riga e paragrafo di TSK-08 sono conservati nel merge di main. Davide ha letto direttamente i log dei run 49144768681 (tentativi 1 e 2), 49145845288 e 49145130479 (tentativi 1 e 2), con esiti coincidenti con quelli registrati sopra. Il caso di job saltato è verificato soltanto staticamente. I punti da discutere della PR sono ritenuti coerenti con implementazione e log.

| Rilievo | Recepimento |
| --- | --- |
| «Prossima azione» in STATE descriveva ancora come futuri il merge della preparazione e la presa in carico | Aggiornata allo stato effettivo, con i passaggi successivi in ordine; aggiornato anche il punto TSK-07 di STATE. Nessuna modifica a criteri, decisioni, codice o workflow |

Le colonne Windows di AC07-02, AC07-07 e AC07-10 riportano le verifiche attestate dalla review; le altre restano «Non previsto». AC07-08 e AC07-09 restano da verificare dopo il merge: run da push sullo SHA integrato, ruleset, prova del blocco con la PR #27, poi chiusura senza merge della PR di prova e chiusura documentale. TSK-07 resta **In revisione** fino alla chiusura documentale; l’approvazione finale di Davide sul nuovo head e il merge della PR #26 sono passaggi distinti, non attestati da questa registrazione.

### Run su main e protezione — 13 e 14 dicembre 2026

**Integrazione applicativa.** La [PR #26](https://github.com/Frero0/ProtoForge/pull/26) è approvata da Davide su **9172cb6b8137d0bc0608ec2a2259552be3ed8fc2** nella [review 6321497891](https://github.com/Frero0/ProtoForge/pull/26#pullrequestreview-6321497891) del 13 dicembre alle 18:36:48 UTC, dopo il recepimento della review COMMENT su baff2e9. Prima del merge erano verificati: head invariato, nessuna richiesta di modifiche aperta, `ci` success e main a eb7a7c3. Il merge con squash vincolato all’head approvato è avvenuto alle 18:38:09 UTC: commit **49d1e41fe4cbe3bd9f3acf8e052725430cd94858**, unico parent **eb7a7c3aa0a72272e89d272508e3c9f515d28aec**. L’albero del commit e quello dell’head approvato sono entrambi **8f29dc82102dd34de46fa128d056269cc6a5d651**. Il branch `chore/tsk-07-ci` è conservato.

**AC07-08, run da push su main.** Il [run 49148047411](https://github.com/Frero0/ProtoForge/actions/runs/49148047411), evento `push` su `main` con SHA 49d1e41, termina con `success` su runner `ubuntu-26.04`, immagine 20261129.15.1.

| Job | Esito e valori dal log |
| --- | --- |
| `frontend` | `success`; Node v26.15.0, npm 12.2.3; 221 test in 9 file superati |
| `production` | `success`; Temurin-25.0.5.1+2 (build 25.0.5.1+2-LTS), Apache Maven 3.10.2, Docker server 29.4.2; 26 test, 0 fallimenti, 0 errori, 0 saltati; container `postgres:18.7` avviato da Testcontainers |
| `inventory` | `success`; stesse versioni; 4 test, 0 fallimenti, 0 errori, 0 saltati; container `postgres:18.7` avviato |
| `ci` | `success`; riporta `success` per i tre job |

Le cache risultano non trovate nel run su `main`, come previsto: GitHub non rende disponibili su `main` le cache create dai branch delle PR, e questo primo run ha creato le cache di `main`. AC07-04 resta dimostrato dai run della PR.

**Aggiornamento della PR di prova.** Dopo lo squash la PR #27 era in conflitto con `main`. Il branch `chore/tsk-07-prova-rossa` è stato aggiornato con un merge di 9172cb6, l’head approvato della PR #26, e non di `main`: doveva restare arretrato rispetto a 49d1e41. Il nuovo head è **4953553c759fcb22dc2b29f7ab77b0d03f7d802d**, senza force push. Unito a `main`, aggiunge soltanto `frontend/src/ProvaRossa.tsx` e `ProvaRossaTest.java`. Nel [run 49148475363](https://github.com/Frero0/ProtoForge/actions/runs/49148475363), evento `pull_request`, `frontend` fallisce per `rules-of-hooks` (1 errore, 1 avviso), `inventory` per il test voluto (5 test, 1 fallimento), `production` termina verde e `ci` fallisce.

**AC07-09, protezione di main.** Ruleset impostato da Federico il 14 dicembre alle 13:56:36 UTC e letto in sola lettura tramite le API alle 13:59:26 UTC:

| Voce | Valore |
| --- | --- |
| Identificativo e nome | 29481825, `protezione-main`, ruleset della repository |
| Stato e target | `active`; branch, include `~DEFAULT_BRANCH` (`main`), nessuna esclusione |
| Bypass | Nessuno; `current_user_can_bypass: never` |
| Cancellazione e force push | Regole `deletion` e `non_fast_forward` attive |
| Pull request | Obbligatoria; 0 approvazioni richieste, nessun revisore obbligatorio, nessun obbligo di code owner, ultima push o risoluzione delle discussioni; metodi ammessi merge, squash e rebase |
| Parametro predefinito | `require_extra_approval_for_unattributed_changes: true`, attivo per impostazione predefinita. Secondo la documentazione GitHub chiede un’approvazione in più soltanto per PR aperte da Copilot senza autore umano e non ha effetto con zero approvazioni richieste |
| Check richiesti | Soltanto `ci`, emesso da GitHub Actions; `strict_required_status_checks_policy: true`, cioè branch aggiornato rispetto a `main` |

La configurazione corrisponde alla decisione «Protezione di main». Alla stessa ora la [PR #27](https://github.com/Frero0/ProtoForge/pull/27), head 4953553, risultava: `ci` unico check richiesto e fallito; `frontend` e `inventory` falliti ma non richiesti; stato di merge `BEHIND`, indietro di un commit rispetto a `main`; merge non consentito, anche senza possibilità di forzarlo come amministratore. Non sono stati tentati merge o force push. La PR è stata chiusa senza merge alle 14:00:07 UTC, con un commento di riepilogo; il branch di prova è conservato.

### Chiusura documentale — 14 dicembre 2026

Responsabile **Federico**, revisore **Davide**. Il branch `docs/tsk-07-chiusura` parte da origin/main **49d1e41fe4cbe3bd9f3acf8e052725430cd94858**, verificato con fetch e identico alla revisione attesa, in un worktree separato fuori dal clone. Checkout, file locali non versionati, branch e altri worktree sono conservati.

L’applicativo è approvato e integrato come descritto sopra: approvazione di Davide su 9172cb6, squash 49d1e41, unico parent eb7a7c3 e albero 8f29dc8 identico all’head approvato. AC07-08 e AC07-09 sono verificati; gli altri criteri conservano le evidenze CI, Linux e Windows già registrate. Questa registrazione porta TSK-07 **Conclusa** nel registro e nei documenti di stato. Prima dell’integrazione della relativa PR documentale, la registrazione Conclusa è proposta e soggetta alla review di Davide; con l’integrazione diventa corrente, senza PR di stato successive.

La chiusura modifica soltanto Markdown: questa scheda, la riga TSK-07 del registro, i punti TSK-07 di STATE, la riga TSK-07 di INDEX e una nota sulla protezione di `main` nella guida di sviluppo. Criteri, decisioni, codice, workflow ed evidenze precedenti sono invariati, salvo le celle di AC07-08 e AC07-09. Non sono eseguiti nuovi test applicativi.

Seguiti fuori da TSK-07: le regole del compiler `react-hooks` e l’avviso `exhaustive-deps` in RequireSession.tsx; prove end-to-end, smoke, Newman e runner distribuito in CI; coverage, Dependabot e scansioni di sicurezza. Restano da ricontrollare il video CI del 3/12 e la sintesi CI/CD della docente. Con la protezione attiva, ogni PR verso `main`, compresa questa, richiede `ci` verde e branch aggiornato prima del merge.
