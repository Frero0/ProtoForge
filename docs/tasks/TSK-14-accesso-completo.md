---
stato_documento: conclusa
aggiornato: 2026-12-31
---
# TSK-14 — Accesso completo

## Risultato e riferimenti

TSK-14 apre la fase 8 «Webapp completa» della [sequenza](../project-sequence.md#8--webapp-completa). Completa l'accesso locale di TSK-05 e porta avanti [R07](../requirements/README.md), che chiede due provider esterni.

Al termine una persona entra in ProtoForge con Google, GitHub o un utente di prova. Se è nuova, attende che l'amministratore le dia un ruolo e poi prosegue senza rifare il login. Lavora senza rientrare ogni 5 minuti; se la sessione finisce, la pagina e il testo che stava scrivendo restano visibili. Quando esce, chiude ProtoForge e Keycloak.

Termini usati qui:

- **Provider:** servizio esterno presso cui la persona ha già un account, qui Google e GitHub.
- **Provider simulato:** un altro realm di Keycloak che si comporta da provider. Serve alle prove automatiche, senza account reali.
- **Token di accesso, refresh token, sessione di Keycloak, realm:** come nell'[ADR-0010](../adr/0010-accesso-completo-proposta.md#contesto).
- **Rinnovo:** richiesta di un nuovo token di accesso con il refresh token. Ogni refresh token vale una volta sola.
- **Revoca:** richiesta a Keycloak di non accettare più un refresh token.
- **Collegamento:** associazione fra un account del provider e un utente già presente in Keycloak.
- **Console:** pagina di amministrazione di Keycloak.
- **Lettura periodica, comando, esito incerto, proxy di sviluppo:** come in [TSK-11](TSK-11-schermate-lavorazioni-qualita.md#risultato-e-riferimenti).

Riferimenti: [R07](../requirements/README.md); ADR accettate [0010](../adr/0010-accesso-completo-proposta.md) per questo task e [0006](../adr/0006-base-frontend-proposta.md) per la base del frontend; [seguito di TSK-11](TSK-11-schermate-lavorazioni-qualita.md#limiti-e-seguiti) sul margine.

Responsabile e autore **Federico**. Assegnazione e stato autorevoli nel [registro](BOARD.md). Preparazione e applicativo sono integrati con le PR #48 e #49: TSK-14 è **Conclusa** nella [chiusura](#chiusura-documentale--26-dicembre-2026).

## Ambito

L'esecuzione applicativa, dopo l'integrazione della preparazione, comprende:

- **Realm:** durata dei token e della sessione, uso singolo del refresh token, in `infra/keycloak/protoforge-local-realm.json`.
- **Provider:** `infra/.env.identity-providers.example` e uno script in `tools/development` che li configura.
- **Frontend:** pagina di attesa, menu, rinnovo, margine, sessione finita, uscita.
- **Prove:** test isolati, uno script in `tools/testing` con provider simulati, un job nuovo in `.github/workflows/ci.yml`.
- **Documenti:** [guida di sviluppo](../development.md) e documenti di stato.

## Esclusioni

La preparazione modifica soltanto documenti. L'esecuzione esclude:

- quanto l'ADR-0010 lascia [fuori dal perimetro](../adr/0010-accesso-completo-proposta.md#perimetro-escluso);
- modifiche ai servizi Spring, ai contratti, al client Postman, a `infra/compose.yaml` e alla versione di Keycloak;
- nuove dipendenze del frontend;
- provider simulati nello stack normale;
- prove nel browser eseguite dalla CI.

La scheda [TSK-05](TSK-05-react-base-local-login.md#esclusioni) assegna a TSK-14 anche la «configurazione production dell'autenticazione». **Passa a TSK-15**: la scheda TSK-05 resta com'è, come storia. Sul «logout federato», citato dalla stessa scheda, vale l'[ADR-0010](../adr/0010-accesso-completo-proposta.md#7-uscita): non si esce dai provider.

Non nascono API, quindi non serve una collection Postman nuova.

## Dipendenze e decisioni

TSK-05, TSK-11 e TSK-13 sono Concluse: login locale, lettura periodica, comandi e tutte le schermate sono disponibili. Gli accessi reali richiedono le due applicazioni che crea Federico; il resto del lavoro procede anche senza.

Le dieci decisioni sono accettate da Federico il 26 dicembre 2026, con decorrenza dall'integrazione di questa preparazione. Davide non vi ha partecipato: ne è informato nella PR e può proporre modifiche anche dopo il merge, secondo la [procedura](README.md#revisione-indipendente).

| N. | Tema | Dove si trova, con motivo e alternative |
| --- | --- | --- |
| 1 | Ruoli | [Qui sotto](#1-ruoli) |
| 2 | Primo accesso | [ADR-0010 §1](../adr/0010-accesso-completo-proposta.md#1-primo-accesso-senza-ruoli) |
| 3 | Stessa email o stesso nome utente | [ADR-0010 §2](../adr/0010-accesso-completo-proposta.md#2-stessa-email-o-stesso-nome-utente) |
| 4 | Credenziali | [ADR-0010 §3](../adr/0010-accesso-completo-proposta.md#3-credenziali-dei-provider) |
| 5 | Rinnovo | [ADR-0010 §4](../adr/0010-accesso-completo-proposta.md#4-rinnovo) |
| 6 | Margine | [ADR-0010 §5](../adr/0010-accesso-completo-proposta.md#5-margine-delle-letture) |
| 7 | Sessione finita | [ADR-0010 §6](../adr/0010-accesso-completo-proposta.md#6-sessione-finita) |
| 8 | Uscita | [ADR-0010 §7](../adr/0010-accesso-completo-proposta.md#7-uscita) |
| 9 | Prove | [Qui sotto](#9-prove) |
| 10 | Confine con TSK-15 | [ADR-0010 §8](../adr/0010-accesso-completo-proposta.md#8-confine-con-tsk-15) |

### 1. Ruoli

Federico è autore. La [revisione indipendente](README.md#revisione-indipendente) la avvia Federico in una sessione separata. Davide può subentrare in un ruolo durante il task: in quel caso si registra qui e nel registro da quale punto.

*Motivo:* il task procede anche se una persona non è disponibile, e resta scritto chi ha fatto che cosa.

**Subentro, 26 dicembre 2026:** Davide è il revisore dell'applicativo, a partire dalla [PR #49](https://github.com/Frero0/ProtoForge/pull/49). La preparazione, PR #48, resta rivista da Federico in una sessione separata.

### 9. Prove

- Progetto Compose nuovo, **`protoforge-tsk14`**, separato dagli altri.
- Provider simulati in realm separati, creati dallo script di prova e assenti dallo stack normale.
- Un job nuovo in CI, compreso nei prerequisiti di `ci`, avvia Keycloak ed esegue lo script.
- L'accesso reale a Google e GitHub lo fa Federico.

*Motivo:* la CI non può usare account personali, ma deve accorgersi se una modifica rompe accesso, collegamento o rinnovo.

*Scartate:* credenziali reali nella CI; soli provider simulati, che non dimostrano i collegamenti veri.

### Scelte d'autore

Non sono decisioni di Federico: sono proposte della preparazione, da guardare nella revisione.

- **Chi non ha ancora fatto l'accesso** vede il menu di oggi. La regola «solo Inizio» riguarda chi è entrato senza un ruolo che apre pagine.
- **La pagina di attesa** sostituisce ogni pagina, compresi Inizio, Diagnostica e indirizzi inesistenti o malformati. Mostra il nome utente da comunicare all'amministratore.
- **Ruolo tolto mentre si lavora:** al rinnovo successivo compare la pagina di attesa e il modulo aperto si perde.
- **Tentativi:** se Keycloak non risponde si riprova ogni 5 secondi finché il token vale.
- **Ritorno con il token scaduto:** si prova il rinnovo per al massimo 30 secondi, perché la rete di un PC appena riattivato può tardare; poi la sessione è finita.
- **Comando inviato mentre quel rinnovo è in corso:** lo attende. Se il rinnovo fallisce il comando non parte e la pagina lo dice.
- **Sessione finita:** restano visibili menu e nome dell'ultimo accesso. Aprire un'altra pagina mostra la richiesta di accesso, non una pagina vuota.
  - *Superato il 31 dicembre 2026 per menu e nome:* per decisione di Federico non si vedono più; avviso e modulo compilato restano. Vedi [TSK-24](TSK-24-redesign-interfaccia.md#chiusura-documentale--31-dicembre-2026).
- **Uscita a sessione finita:** non è offerta, come oggi. Se la sessione di Keycloak è ancora aperta, «Accedi di nuovo» può rientrare senza password; per uscire si rientra e si sceglie Esci.
- **Revoca non riuscita con Keycloak raggiungibile:** l'uscita prosegue, perché chiudere la sessione rende inutilizzabile anche il refresh token.
- **Script dei provider ripetuto:** aggiorna client ID e segreto dal file; se trova altre impostazioni diverse dalle attese si ferma e lo dice; non rimuove un provider tolto dal file.

## Punti tecnici

Osservazioni sul codice di `67bf5db`, sui sorgenti di Keycloak 26.8.2 e su oidc-client-ts 3.5.0, la libreria di accesso già in uso. Sono lette nel codice, **non provate**: l'esecuzione le dimostra o si ferma.

### Rinnovo

- **Un solo rinnovo alla volta per scheda.** Il refresh token è monouso: rinnovo automatico e «Controlla di nuovo» insieme si invaliderebbero. Chi arriva secondo attende l'esito del primo. La libreria non lo garantisce per chiamate concorrenti.
- **Il rinnovo automatico della libreria non basta.** Dopo un errore riprova solo se era un timeout. Serve una gestione propria, con `automaticSilentRenew` ancora disattivato.
- **Guasto temporaneo o rifiuto.** Errore di rete, timeout, 5xx e risposte non leggibili si ritentano. Il codice `invalid_grant` è un rifiuto definitivo e porta alla sessione finita. Conta il codice, non il tipo di errore: anche un 5xx può contenere un corpo d'errore OAuth.
- **Risposta persa dopo l'uso del refresh token.** Il tentativo successivo riceve `invalid_grant`. Esito atteso: sessione finita con avviso.
- **Niente iframe.** Se manca il refresh token la libreria tenta il rinnovo in una pagina nascosta, che qui non è configurata: va trattato come rifiuto.
- **La pagina non si deve smontare.** Il rinnovo di `react-oidc-context` passa dallo stato «in caricamento», che oggi sostituisce la pagina e cancella i moduli. Va usato direttamente il gestore della libreria.
- **Le letture non devono ripartire a ogni rinnovo.** In `useReader` la nuova scadenza ricrea il lettore: il piano, che non è periodico, si rileggerebbe da solo e un comando in corso perderebbe il proprio lettore. La scadenza va letta senza ricrearlo.
- **Rinnovo che finisce dopo l'uscita o la fine della sessione.** Non deve rimettere l'utente in memoria.
- **Ultimo minuto delle 8 ore.** Keycloak accorcia il token per non superare la durata massima. Se la nuova scadenza non è più avanti della precedente non si rinnova ancora, altrimenti si ripeterebbe ogni secondo.
- **`offline_access`:** gli scope restano `openid profile`.

### Schede, sospensione e uscita

- **Due schede dello stesso utente.** Ogni accesso ha la propria catena di refresh token, quindi dovrebbero rinnovare in modo indipendente: da provare.
- **Uscita in una scheda.** Le schede condividono la sessione di Keycloak. Le altre lo scoprono al rinnovo successivo; fino ad allora il loro token di accesso vale ancora.
- **Scheda nascosta.** Il browser può rallentare i timer. Al ritorno, se il token è in scadenza o scaduto, prima si rinnova e poi si legge.
- **PC sospeso.** Entro 30 minuti dall'ultimo rinnovo il refresh token è ancora valido e la pagina riprende. Oltre, il rinnovo è rifiutato: sessione finita, con il modulo visibile.
- **Ordine dell'uscita.** Conservare l'ID token, il documento che identifica la persona presso Keycloak; revocare il refresh token; chiudere la sessione con `id_token_hint`. La revoca può già chiudere la sessione: l'uscita deve riuscire comunque.
- **Keycloak spento durante l'uscita.** Come oggi: la sessione locale si chiude e la pagina dice che l'uscita da Keycloak non è confermata.

### Sessione finita e margine

- **401.** Oggi `RequireSession` mostra i figli solo a sessione valida: per questo un 401 sostituisce la pagina. Una pagina già aperta deve restare montata.
- **Comando in corso.** La risposta che arriva dopo la fine della sessione si mostra. Un 401 al primo invio è un rifiuto certo; dopo Ripeti l'esito resta incerto. Senza sessione non si rilegge né si ripete.
- **Margine.** La costante è una sola, in `useTokenExpiry.ts`, e vale per tutte le letture. Le pagine con due letture in sequenza sono solo `PieceInspection` e `WorkPlanning`.
- **Ordine dei tempi.** Rinnovo a 60 secondi dalla scadenza, sospensione delle letture a 20: restano circa 40 secondi per ritentare senza che la persona noti nulla.

### Keycloak e provider

- **Indirizzi del provider simulato.** Il browser usa `http://localhost:8180`; Keycloak, dal proprio container, raggiunge se stesso su `http://localhost:8080`. L'indirizzo di autorizzazione usa il primo, quelli di token e chiavi il secondo; l'emittente resta sulla porta 8180.
- **`prompt=select_account`.** Nel codice di Keycloak il parametro vale per tutti i provider OAuth, ma la documentazione non lo elenca fra i campi di Google e GitHub. Si imposta tramite API e si controlla nell'indirizzo verso il provider.
- **Riaccesso con il provider già collegato.** La documentazione lo prevede e il codice mostra, in quel passaggio, solo i provider già collegati all'utente. È il caso senza password dell'ADR: **se non funziona ci si ferma e si decide**.
- **Email di GitHub.** Keycloak prende quella principale, senza controllare che sia verificata. È un motivo in più per tenere Trust Email disattivata.
- **Profilo incompleto.** GitHub può non fornire nome e cognome: Keycloak chiede di completarli prima di creare l'utente.
- **Segreto mascherato.** Keycloak non restituisce il segreto salvato: lo script non può confrontarlo, quindi lo riscrive a ogni esecuzione.
- **ID token nell'indirizzo di uscita.** L'uscita lo passa a Keycloak come `id_token_hint`, come già oggi. Gli indirizzi dell'applicazione non contengono token.

### Stack esistenti

Keycloak importa il file del realm solo quando il realm non esiste ancora: **i nuovi valori valgono per i container nuovi**. Nessuno stack esistente va modificato dal task.

| Situazione | Che cosa accade |
| --- | --- |
| Stack esistente riavviato con `start` | Conserva il realm precedente: token di 5 minuti, durate predefinite di Keycloak, refresh token riutilizzabile. Il frontend nuovo funziona, ma senza queste garanzie |
| Container di Keycloak ricreato | Importa il file aggiornato e perde utenti aggiunti, ruoli assegnati, collegamenti e provider: vanno ripetuti provisioning e configurazione |
| `up` lanciato da un'altra cartella della repository | Può ricreare il container, perché cambia il percorso del file montato: stesso effetto del caso precedente |

### Test esistenti che cambiano

Controllati i quattordici file di test che usano `test/app.tsx`, `test/session.ts` o una sessione propria, più `auth/oidc.test.ts`. Percorsi in `frontend/src`.

**Cambia il comportamento atteso.** Quelli che aprono l'applicazione intera o la guardia delle pagine richiedono anche un ruolo nella sessione finta.

| File | Che cosa cambia |
| --- | --- |
| `components/Layout.test.tsx` | Senza un ruolo che apre pagine il menu mostra solo «Inizio», non tutte le voci. Il caso di chi non è entrato resta |
| `auth/oidc.test.ts` | Revoca attiva per il solo refresh token; testo per chi non ha un ruolo che apre pagine |
| `auth/SessionProvider.test.tsx` | 401 concorrenti, uscita con revoca, rinnovo |
| `auth/RequireSession.test.tsx` | A sessione finita la pagina già aperta resta; senza un ruolo che apre pagine compare l'attesa |
| `pages/access.test.tsx` | 401 e scadenza conservano la pagina |
| `reading/useReader.test.tsx` | Margine a 20 secondi: il caso che scade dopo 32 secondi avvisa dopo 12, non 22. Ritorno da scheda nascosta con rinnovo |
| `pages/Quality.test.tsx`, `pages/WorkPlanning.test.tsx`, `pages/Maintenance.test.tsx` | Tempi e testi dell'avviso di scadenza |

**Serve solo un ruolo nella sessione finta.** Oggi non ne ha: senza, comparirebbe la pagina di attesa. Le attese esistenti restano.

| File | Sessione usata |
| --- | --- |
| `pages/WorkOrderOutcomes.test.tsx`, `pages/StoppedMachines.test.tsx` | Condivisa: `production` |
| `commands/uncertain.test.tsx` | Condivisa: `production`, `quality` o `maintenance`, secondo il comando |
| `App.test.tsx`, `pages/WorkOrders.test.tsx`, `pages/MaterialReservation.test.tsx` | Propria: `production`. I casi con 401 controllano il messaggio e la fine della sessione; la conservazione della pagina va provata in più |

La sessione condivisa è in `test/session.ts`, usata anche da `test/app.tsx` quando il test non ne indica una: il ruolo va reso esplicito lì o nei singoli test.

Cambia anche una prova nel browser: **`viewer-demo` non vede più il menu completo né «Accesso negato»**, ma la pagina di attesa. Il 403 dei servizi per questo utente resta provato dagli script e dalla collection. «Accesso negato» si prova con un ruolo che apre altre pagine, per esempio `quality-demo` che apre una commessa: la sola `/commesse` è un modulo di ricerca e non chiama il servizio.

## Testi mostrati alla persona

Testi di riferimento: l'esecuzione può migliorarli senza cambiarne il significato.

| Situazione | Testo | Azioni |
| --- | --- | --- |
| Pagina iniziale, prima dell'accesso | «Accedi con il tuo account per seguire commesse, lavorazioni, verifiche e fermi delle macchine.» | Accedi con Keycloak |
| Nessun ruolo che apre pagine | **In attesa di abilitazione.** «L'accesso è riuscito, ma il tuo account non ha ancora un ruolo che apre le pagine di ProtoForge. Comunica all'amministratore il nome utente *nome*. Quando il ruolo è assegnato, usa Controlla di nuovo.» | Controlla di nuovo, Esci |
| Controllo senza novità | «Il tuo account non ha ancora un ruolo che apre le pagine di ProtoForge.» | Come sopra |
| Controllo con Keycloak spento | «Keycloak non risponde. Riprova fra poco.» | Come sopra |
| Rinnovo non riuscito, token negli ultimi 20 secondi | **Rinnovo della sessione in corso.** «Keycloak non risponde. Gli aggiornamenti sono sospesi; nuovo tentativo automatico.» | Nessuna |
| Sessione finita | **Sessione scaduta.** «I dati già letti restano visibili, ma possono non essere più attuali. Se stavi compilando un modulo, copia il testo: dopo l'accesso va ricompilato.» | Accedi di nuovo |
| Comando non partito per la sessione finita | «Il comando non è stato inviato.» | Accedi di nuovo |
| Sessione finita con comando dall'esito incerto | L'avviso esistente di esito incerto, più: «Dopo l'accesso controlla se risulta registrato prima di ripeterlo.» | Accedi di nuovo |
| Dopo l'uscita | «Sei uscito da ProtoForge e da Keycloak. Se sei entrato con un account esterno, per esempio Google o GitHub, quell'account resta aperto nel browser.» | Accedi con Keycloak |
| Uscita con Keycloak spento | «Sessione locale chiusa. Non è stato possibile confermare l'uscita da Keycloak.» | Accedi con Keycloak |
| Ruolo che apre altre pagine, ma non quella richiesta | «Accesso negato», come oggi | Invariate |

Le pagine di accesso, conferma e collegamento sono quelle standard di Keycloak.

## Branch

| Uso | Branch e base | Destinazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-14-preparazione`, da origin/main `67bf5db0d12da7a9d30bd624e5dc72b94a33f5c1`, verificato con fetch il 26 dicembre 2026 | PR verso main, revisione indipendente; Pronta decorre dall'integrazione |
| Esecuzione applicativa | `feat/tsk-14-accesso-completo`, da main aggiornato dopo l'integrazione della preparazione; annotare la revisione alla presa in carico | PR verso main con revisione indipendente, `ci` verde e branch aggiornato |
| Chiusura documentale | `docs/tsk-14-chiusura`, da main aggiornato dopo il merge applicativo verificato | PR verso main, revisione indipendente; Conclusa decorre dall'integrazione della chiusura |

Worktree separato dal clone principale. Chi verifica segue la [procedura](README.md#revisione-indipendente), in un altro worktree, e non modifica il branch dell'autore.

## Criteri di accettazione

Tipi di prova, da registrare separatamente:

- **I**, test isolati del frontend, con servizi e tempo simulati;
- **S**, script con Keycloak vero e provider simulati, in locale e in CI;
- **B**, browser automatizzato durante la revisione, sullo stack `protoforge-tsk14`;
- **R**, accesso reale di Federico;
- **W**, Windows, eseguita o dichiarata non eseguita.

| ID | Risultato osservabile | Verifica prevista |
| --- | --- | --- |
| AC14-01 | Se nessun utente esistente ha la stessa email o lo stesso nome utente, il primo accesso con ciascun provider crea un utente senza ruoli applicativi. Si vede solo «In attesa di abilitazione», anche da link diretto, e il menu mostra solo «Inizio». Se invece l'utente esiste, valgono AC14-05, AC14-06 e AC14-07, e dopo il collegamento restano i ruoli dell'utente esistente. Chi ha solo il ruolo `inventory`, come `inventory-demo`, vede la stessa pagina e lo stesso menu, ma conserva le letture dirette di Magazzino | I, anche con il solo ruolo `inventory`; S; B, con una lettura diretta di Magazzino per `inventory-demo`; R con entrambi i provider |
| AC14-02 | Un utente senza alcun ruolo applicativo riceve 403 dai quattro servizi sulle API protette da un ruolo. Non riguarda chi ha `inventory`, che può leggere Magazzino | B, con chiamate ai servizi e token del [client Postman](#token-per-le-chiamate-dirette) |
| AC14-03 | Assegnato dalla console un ruolo che apre pagine, «Controlla di nuovo» apre menu e pagine senza un nuovo login. Se manca ancora, o con Keycloak spento, lo dice e resta sulla pagina | I, S per il nuovo token, B; R |
| AC14-04 | Nessuno dei quattro ruoli, `production`, `quality`, `maintenance` e `inventory`, è predefinito o ricavato dal provider, nemmeno se il provider dichiara un ruolo con lo stesso nome | S, con i quattro nomi di ruolo nel provider simulato |
| AC14-05 | Stessa email di un utente locale: Keycloak chiede conferma e la password. Con la prova riuscita l'utente è uno solo, con i propri ruoli; con password errata o annullamento non nasce alcun collegamento | S, B |
| AC14-06 | Stessa email fra due provider, con account senza password: la prova è l'accesso con il provider già collegato. Riuscita, fallita e annullata come sopra. Se non funziona, il task si ferma | S, B; R se i due account reali hanno la stessa email |
| AC14-07 | Stesso nome utente ed email diversa: nessun collegamento automatico. Trust Email risulta disattivata in entrambi i provider | S |
| AC14-08 | Senza credenziali lo stack si avvia, il login con gli utenti di prova funziona e la pagina di Keycloak non mostra pulsanti di provider | S, B |
| AC14-09 | Lo script dei provider accetta uno o due provider, si può ripetere, si ferma su impostazioni diverse dalle attese e non mostra segreti in uscita, errori o argomenti | S, con credenziali fittizie; R |
| AC14-10 | Il realm nuovo ha i valori dell'[ADR-0010 §4](../adr/0010-accesso-completo-proposta.md#4-rinnovo). Una pagina resta in uso oltre i 5 minuti senza login, perdita del modulo o riletture non previste. Il rinnovo automatico parte quando mancano 60 secondi alla scadenza, non prima | S per i valori; I, anche per la soglia; B |
| AC14-11 | Un refresh token già usato è rifiutato. Rinnovo automatico e «Controlla di nuovo» insieme producono una sola richiesta | S, I |
| AC14-12 | Due schede dello stesso utente rinnovano più volte senza invalidarsi | S, B |
| AC14-13 | Alla durata massima il rinnovo è rifiutato e la sessione finisce con l'avviso, senza richieste ripetute nell'ultimo minuto. Valori ridotti solo nell'ambiente di prova | S, I |
| AC14-14 | Keycloak spento durante il rinnovo: nuovi tentativi finché il token vale. Se torna in tempo il lavoro prosegue; se non torna la sessione finisce con l'avviso | I, B |
| AC14-15 | Risposta del rinnovo persa: sessione finita con avviso, senza ripetizioni continue | I |
| AC14-16 | Scheda nascosta o PC sospeso oltre la scadenza: al ritorno prima il rinnovo, poi la lettura. Oltre i 30 minuti, sessione finita con il modulo visibile | I; B con valori ridotti |
| AC14-17 | Sessione finita, anche per un 401: pagina e modulo restano leggibili e copiabili, nulla è salvato nel browser. Un rinnovo che termina dopo il 401 non ripristina la sessione. Dopo l'accesso stessa pagina, modulo vuoto | I, anche per il rinnovo tardivo; B |
| AC14-18 | Sessione finita con un comando in corso: l'esito noto si mostra, quello incerto resta incerto e nessun comando parte o si ripete da solo. Con il token scaduto, un comando inviato mentre il rinnovo è in corso lo attende: parte una sola volta se il rinnovo riesce; se fallisce non parte e la pagina lo dice. Con il token ancora valido il comando parte subito | I, anche per il comando in attesa, con rinnovo riuscito e fallito; B |
| AC14-19 | Se il token non è stato rinnovato, le letture si sospendono quando mancano 20 secondi alla scadenza, non prima. Due letture in sequenza iniziate appena prima del margine finiscono entro la scadenza, anche se il rinnovo fallisce, nella pagina del pezzo e nel piano | I, per la soglia e per le due pagine |
| AC14-20 | Con Keycloak raggiungibile l'uscita chiude ProtoForge e la sessione di Keycloak e revoca il refresh token, che poi è rifiutato; l'altra scheda lo scopre al rinnovo successivo. Se la revoca fallisce, la sessione di Keycloak si chiude comunque e il refresh token è rifiutato. Se Keycloak è irraggiungibile, la sessione locale si chiude e la pagina dice che l'uscita remota non è confermata. Un rinnovo che termina dopo l'uscita non ripristina la sessione | I per revoca fallita, Keycloak irraggiungibile e rinnovo tardivo; S per il refresh token rifiutato, dopo la revoca e dopo la sola chiusura della sessione; B per uscita, altra scheda e Keycloak spento |
| AC14-21 | La richiesta al provider contiene `prompt=select_account`. Dopo l'uscita la sessione del provider è ancora aperta e l'interfaccia lo dice | S per il parametro, B; R per la scelta dell'account |
| AC14-22 | Nessun token in localStorage, sessionStorage, console, indirizzi dell'applicazione o log. Nessun segreto nella repository, nella PR o nell'uscita della CI | S, B, ricerca nel diff e nei log |
| AC14-23 | Il job nuovo è fra i prerequisiti di `ci`, che è verde sull'head e fallisce se il job fallisce. I provider simulati non compaiono nello stack normale | CI, S |
| AC14-24 | Regressioni: `lint`, `typecheck`, `test` e `build` riusciti; percorsi dei task precedenti con i ruoli `production`, `quality` e `maintenance`; «Accesso negato» con un ruolo che apre altre pagine; token ottenibile con il client Postman esistente | I, B |
| AC14-25 | Pagina di attesa e avvisi usabili da tastiera, annunciati ai lettori di schermo e senza scorrimento orizzontale a 320 px | B, giudizio di Federico |
| AC14-26 | Guida aggiornata con comandi provati, creazione delle applicazioni e avvertenza sulla perdita dei dati se Keycloak viene ricreato | Rilettura e comandi eseguiti |
| AC14-27 | Le prove sono registrate per tipo, con head, sistema e chi le ha eseguite. Windows è eseguita o dichiarata non eseguita | Scheda e PR |

Un provider simulato è di tipo OIDC generico: **S e B non dimostrano i collegamenti veri con Google e GitHub**, che dipendono solo da R.

### Token per le chiamate dirette

Un servizio accetta solo i token che lo indicano fra i destinatari, l'audience. Il client del frontend non ha quella di Magazzino, perché il browser non lo chiama: con il suo token Magazzino risponderebbe 401, non 403. Il client Postman le ha tutte e quattro dopo i provisioning. Le chiamate dirette di AC14-01 e AC14-02 usano quindi un token ottenuto con quel client, senza modificarlo.

## Piano dell'incaricato

**Presa in carico:** Federico, 26 dicembre 2026. Branch `feat/tsk-14-accesso-completo` da origin/main `f705659af509cf7b8ef46d8939240f38894ba1ad`, squash della PR #48, verificato dopo il fetch. Worktree separato dal clone principale.

Controlli di partenza su Linux (Ubuntu, kernel 7.0.0-48): Python 3.14.4, Docker 29.1.3, Docker Compose 2.40.3, immagine `quay.io/keycloak/keycloak:26.8.2` già presente. Nessun container attivo, porta 8180 libera, 5,7 GiB di memoria disponibile. Le tappe 1–3 usano il progetto Compose usa e getta `protoforge-tsk14-prove`, con il solo servizio `keycloak`; `protoforge-tsk14` non è ancora stato creato.

Ogni tappa termina con test verdi, commit, push e aggiornamento della tabella.

| Tappa | Contenuto | Criteri | Stato |
| --- | --- | --- | --- |
| 1. Keycloak e provider simulati | Valori del realm, script di prova, riaccesso con provider già collegato. Per prima, perché può fermare il task | AC14-04, 05, 06, 07, 10, 11, 12, 13, 20, 21 | Conclusa per la parte S, con AC14-01 e AC14-03; [evidenze](#tappa-1--26-dicembre-2026) |
| 2. Script dei provider | File di esempio, script, prove con credenziali fittizie | AC14-08, 09 | Conclusa per la parte S; [evidenze](#tappa-2--26-dicembre-2026) |
| 3. CI | Job nuovo e prerequisito di `ci` | AC14-23 | Conclusa; [evidenze](#tappa-3--26-dicembre-2026) |
| 4. Rinnovo e margine | Rinnovo unico, tentativi, lettura stabile, margine, soglie di 60 e 20 secondi | AC14-10, 11, 13, 14, 15, 16, 19 | Conclusa per la parte I; [evidenze](#tappa-4--26-dicembre-2026) |
| 5. Sessione finita, attesa e uscita | Pagina conservata, comandi, anche in attesa del rinnovo, pagina di attesa, menu, uscita e revoca con i casi di errore | AC14-01, 03, 17, 18, 20 | Conclusa per la parte I; [evidenze](#tappa-5--26-dicembre-2026) e [prova nel browser](#prova-nel-browser-dellautore--26-dicembre-2026) |
| 6. Consegna | Regressioni, guida, accesso reale, PR e prove della revisione | AC14-02, 22, 24, 25, 26, 27 | Conclusa: [regressioni e guida](#tappa-6-stack-regressioni-e-guida--26-dicembre-2026), [accesso reale](#accesso-reale--26-dicembre-2026), [consegna](#consegna--26-dicembre-2026), [prove ed esiti](#chiusura-documentale--26-dicembre-2026) |

### Script di prova

- Usa soltanto la libreria standard di Python, come gli script esistenti.
- Crea due realm che fanno da provider, con utenti inventati su `example.invalid`.
- Riduce le durate del realm di prova solo per i casi che lo richiedono, poi le ripristina.
- Alla fine rimuove realm, provider e utenti che ha creato. Rifiuta di partire se il realm contiene già provider Google o GitHub, per non toccare una configurazione reale.
- Non stampa token o segreti.

Per il browser la durata ridotta del token di accesso deve restare sopra i 60 secondi, altrimenti il rinnovo scatterebbe di continuo: per esempio 90.

Nel job della CI c'è solo Keycloak: il 403 dei servizi si prova sullo stack `protoforge-tsk14`.

## Operazioni manuali di Federico

**Email, nomi reali, segreti, token e schermate che li mostrano non vanno mai nella repository o nella PR: sono pubbliche.** Nelle evidenze si scrive solo l'esito, per esempio «accesso Google riuscito, utente senza ruoli».

I nomi dei comandi a schermo vengono dalla documentazione consultata il 26 dicembre 2026, elencata nelle [fonti](#fonti-consultate). Se una schermata è diversa, seguire la schermata e annotarlo.

### 1. Applicazione Google

1. Aprire la [Google Cloud Console](https://console.cloud.google.com/), creare un progetto dedicato e aprire **Google Auth Platform**.
2. Scegliere **Get started** e compilare nome dell'applicazione ed email di assistenza. Come pubblico, **Audience**, scegliere **External**. Completare email di contatto e condizioni.
3. In **Audience** controllare che lo stato sia **Testing** e aggiungere fra gli utenti di prova i propri account Google.
4. In **Clients** scegliere **Create client**, tipo **Web application**.
5. Fra gli indirizzi di ritorno autorizzati, **Authorized redirect URIs**, inserire esattamente:
   `http://localhost:8180/realms/protoforge-local/broker/google/endpoint`
6. Copiare subito client ID e segreto nel [file locale](#3-file-locale): il segreto si vede solo dopo la creazione. L'ID termina con `.apps.googleusercontent.com`, il segreto comincia con `GOCSPX-`: non vanno scambiati.

Se il segreto non è stato copiato se ne aggiunge uno nuovo dalla pagina del client, nel riquadro **Client secret**. In una finestra stretta il riquadro si apre con l'icona ⓘ in alto a destra.

Le modifiche possono richiedere da 5 minuti ad alcune ore per avere effetto.

**L'elenco degli utenti di prova non è una barriera.** Google lo esclude per le applicazioni che chiedono solo nome, email e profilo, come questa. Chi può agire lo decidono i ruoli.

### 2. Applicazione GitHub

1. Su GitHub aprire **Settings**, poi **Developer settings**, **OAuth apps** e **New OAuth App**. Se non se ne è mai creata una, il pulsante si chiama **Register a new application**.
2. Compilare **Application name** e **Homepage URL**, `http://localhost:5173`. Il nome è visibile a chi accede: non inserire dati riservati.
3. In **Authorization callback URL** inserire esattamente:
   `http://localhost:8180/realms/protoforge-local/broker/github/endpoint`
4. Lasciare disattivato **Enable Device Flow** e scegliere **Register application**.
5. Generare un segreto e copiarlo subito, con il client ID, nel [file locale](#3-file-locale).

La scadenza dei token di GitHub, attiva o no, non influisce: Keycloak li usa solo durante l'accesso e non li conserva.

### 3. File locale

1. Copiare `infra/.env.identity-providers.example` in `infra/.env.identity-providers`.
2. Compilare i valori con un editor, senza passarli in un comando. Per un solo provider lasciare vuoti quelli dell'altro.

   ```text
   GOOGLE_CLIENT_ID=
   GOOGLE_CLIENT_SECRET=
   GITHUB_CLIENT_ID=
   GITHUB_CLIENT_SECRET=
   ```

3. Limitare la lettura al proprio utente, su Linux con `chmod 600 infra/.env.identity-providers`.
4. Controllare con `git status --short --ignored infra` che il file compaia come ignorato, cioè preceduto da `!!`.

Se un segreto finisce per errore in un commit, in una schermata o in un messaggio, va sostituito presso il provider: cancellarlo non basta.

### 4. Stack e provider

1. Fermare gli altri stack con `stop`, senza rimuovere volumi: usano le stesse porte.
2. Avviare `protoforge-tsk14` con la [guida](../development.md#stack-locale-senza-cancellare-volumi-1), sostituendo il nome del progetto, ed eseguire i provisioning esistenti.
3. Eseguire lo script dei provider con il comando che la guida riporterà.
4. Aprire la pagina di accesso di Keycloak: compaiono i pulsanti dei provider configurati.

Da qui in poi non ricreare il container di Keycloak: si perderebbero utenti, ruoli e collegamenti.

### 5. Accesso reale

Usare **una sola finestra privata per tutta la prova**. Le finestre private aperte insieme [condividono la sessione](https://support.google.com/chrome/answer/95464?hl=en): aprirne un'altra non isola i casi. Li separa «Esci», che chiude la sessione di Keycloak e lascia aperta quella del provider. La console di amministrazione si usa in una finestra normale, separata.

Prima di cominciare controllare nelle impostazioni di GitHub se l'email principale è uguale a quella dell'account Google. Nelle evidenze si scrive solo «stessa email» o «email diverse», mai l'indirizzo.

| Passo | Quando | Che cosa fare | Risultato atteso |
| --- | --- | --- | --- |
| a. GitHub, primo accesso | Sempre | Accedi con Keycloak, poi GitHub; completare il profilo se Keycloak lo chiede. Aprire anche `/commesse`. Poi Esci | Nuovo utente senza ruoli, «In attesa di abilitazione» su entrambe le pagine, menu con solo «Inizio» |
| b. Eliminare l'utente di prova | Solo stessa email | Nella console, realm `protoforge-local`, **Users**: controllare che il nome sia quello mostrato al passo a, poi eliminare quell'utente | L'utente non c'è più. È **definitivo** e riguarda solo l'utente di prova dello stack `protoforge-tsk14`; l'account GitHub non cambia |
| c. Google, primo accesso | Sempre | Accedi con Keycloak, poi Google; scegliere l'account | Nuovo utente senza ruoli, «In attesa di abilitazione» |
| d. Ruolo | Sempre | Assegnarlo dalla console, come [sotto](#6-assegnare-un-ruolo), poi «Controlla di nuovo» | Menu e pagine del ruolo, senza nuovo login |
| e. Uscita e ritorno con Google | Sempre | Esci, poi di nuovo Google. Infine Esci | L'interfaccia dice che l'account esterno resta aperto. Compare la scelta dell'account e il ruolo c'è ancora |
| f. GitHub di nuovo | Email diverse | Accedi con Keycloak, poi GitHub | Scelta dell'account e rientro nell'utente del passo a, ancora in attesa |
| f. GitHub di nuovo | Stessa email | Accedi con Keycloak, poi GitHub. Alla richiesta di conferma non proseguire e tornare alla pagina iniziale di ProtoForge; controllare nella console, scheda **Identity provider links** dell'utente. Poi ripetere, confermare e completare la prova con Google | Dopo l'annullamento c'è solo il collegamento con Google. Dopo la prova: un solo utente, due provider, ruolo conservato |
| g. Ritorno con GitHub | Solo stessa email | Esci, poi di nuovo GitHub | Scelta dell'account e ruolo presente |
| h. Fine | Sempre | Esci | Pagina iniziale con l'avviso di uscita |

Se le email sono diverse, il collegamento resta provato solo con i provider simulati: va dichiarato.

### 6. Assegnare un ruolo

1. Aprire `http://localhost:8180/admin/` ed entrare con l'amministratore locale descritto nella [guida](../development.md).
2. Scegliere il realm `protoforge-local`, poi **Users** e l'utente con il nome mostrato nella pagina di attesa.
3. Aprire **Role mapping**, scegliere **Assign role** e poi i ruoli del realm, **Realm roles**, non quelli dei client; selezionare `production`, `quality` o `maintenance` fra i ruoli del realm e confermare con **Assign**.
4. Nella pagina di ProtoForge scegliere «Controlla di nuovo».

### 7. Giudizio sulle schermate

Federico guarda pagina di attesa, avviso di sessione finita e pagina dopo l'uscita, anche a 320 px, e registra se sono chiare. È un giudizio distinto dalle prove automatizzate.

### Alla fine

Fermare lo stack con `stop`, conservando container e volumi. Se le applicazioni non servono più si eliminano presso i provider.

### Casi provati solo nei test isolati

- **Risposta del rinnovo persa** dopo che Keycloak l'ha elaborato.
- **Due letture di 10 secondi in sequenza** a ridosso della scadenza.
- **Rinnovo che termina dopo l'uscita o dopo un 401.**
- **Soglie esatte:** rinnovo a 60 secondi dalla scadenza e sospensione delle letture a 20, non prima.
- **Comando in attesa del rinnovo** con il token scaduto, con rinnovo riuscito e fallito.
- **Revoca fallita con Keycloak raggiungibile,** dal lato del browser. Lo script prova con Keycloak vero che la sola chiusura della sessione rende inutilizzabile il refresh token.

La durata massima vera, 8 ore, e l'inattività vera, 30 minuti, non si attendono: si provano con valori ridotti.

### Revisione e Windows

La revisione svolge con un browser automatizzato i casi **B** sullo stack `protoforge-tsk14`, con i provider simulati e senza gli account reali di Federico. Riporta head, sistema, browser, casi eseguiti e non eseguiti.

Lo script rifiuta un realm con provider reali: la revisione usa quindi lo stack prima della configurazione reale, oppure un container di Keycloak nuovo.

Su Windows, se Davide è disponibile, i quattro comandi del frontend e l'accesso con gli utenti di prova su uno stack proprio. Altrimenti la prova si dichiara non eseguita.

## Fonti consultate

Lette il 26 dicembre 2026; tutte raggiungibili. Le pagine possono cambiare: ricontrollarle all'esecuzione.

| Fonte | Che cosa conferma |
| --- | --- |
| Google: [primi passi](https://support.google.com/cloud/answer/15544987), [Audience](https://support.google.com/cloud/answer/15549945), [Clients](https://support.google.com/cloud/answer/15549257) | Creazione, stato Testing con al massimo 100 utenti di prova, eccezione per nome, email e profilo, `localhost` ammesso senza HTTPS, segreto visibile solo dopo la creazione |
| Google: [OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) | `prompt=select_account`; l'email non va usata come identificativo della persona |
| GitHub: [creare un'applicazione OAuth](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app), [autorizzazione](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps) | Passaggi, indirizzo di ritorno, `prompt=select_account` |
| Keycloak: [primo accesso da un provider](https://www.keycloak.org/docs/latest/server_admin/#_identity_broker_first_login), [Google](https://www.keycloak.org/docs/latest/server_admin/#_google), [GitHub](https://www.keycloak.org/docs/latest/server_admin/#_github), [durate](https://www.keycloak.org/docs/latest/server_admin/#_timeouts), [assegnazione dei ruoli](https://www.keycloak.org/docs/latest/server_admin/#proc-assigning-role-mappings_server_administration_guide) | Conferma e nuovo accesso, configurazione dei provider, sessioni e uso singolo del refresh token, percorso nella console |
| Keycloak: [sorgenti e documentazione della versione 26.8.2](https://github.com/keycloak/keycloak/tree/26.8.2) | Comportamenti indicati nei [punti tecnici](#punti-tecnici) |

Limiti della consultazione:

- la guida di Keycloak è stata letta nelle sole parti pertinenti;
- le pagine lette di Google non descrivono il pulsante esatto per aggiungere gli utenti di prova;
- quelle di GitHub non dicono se il segreto resti visibile dopo la generazione: per prudenza va copiato subito;
- nessuna applicazione è stata creata e nessun passaggio è stato eseguito.

## Evidenze e passaggio di consegne

### Preparazione documentale — 26 dicembre 2026

Solo documenti, dal branch e dalla base indicati [sopra](#branch). Decisioni accettate da Federico; a Davide non viene attribuito alcun accordo, prova o verifica. Nessun comportamento descritto esiste ancora: nessuno stack è stato avviato e nessuna prova applicativa eseguita. Verifiche documentali e loro limiti sono nella PR.

**Prossimo punto alla consegna della preparazione:** dopo l'integrazione, presa in carico su `feat/tsk-14-accesso-completo` e tappa 1.

### Tappa 1 — 26 dicembre 2026

Eseguita da Federico su Linux, con Keycloak 26.8.2 appena creato nel progetto `protoforge-tsk14-prove`. Comando: `python3 tools/testing/identity-access.py`, circa 20 secondi, esito 0. Riguarda solo la parte **S** dei criteri; i provider sono simulati.

- **Il caso che poteva fermare il task funziona** con il flusso standard: un utente nato dal provider A, senza password, dà la prova con A e resta un solo utente con due collegamenti. Nella pagina di prova compare solo il provider già collegato.
- Coperti AC14-01, 03, 04, 05, 06, 07, 10, 11, 12, 13, 20 e 21. Dopo ogni prova fallita o annullata i collegamenti sono controllati dall'API di amministrazione.
- Le durate ridotte di AC14-13 (token 10 secondi, sessione 15) valgono solo in una copia temporanea del realm, creata dallo stesso file: `protoforge-local` non cambia mai durata, nemmeno se la prova si interrompe.
- Alla fine lo script confronta realm, ruoli, provider, utenti ed elenco dei realm con lo stato iniziale.
- Lo script segnala davvero gli errori: con Trust Email attiva fallisce AC14-01, con un altro valore di `prompt` fallisce AC14-21. Le due modifiche erano temporanee.

Comportamenti osservati, da tenere presenti nelle tappe 4 e 5 e nella revisione:

1. **Riusare un refresh token chiude anche le altre schede.** Keycloak rifiuta il token già usato e scollega l'applicazione dalla sessione: smettono di valere anche il refresh token nuovo e quello di un'altra scheda dello stesso browser. Due schede che rinnovano regolarmente non si disturbano; se in una si perde la risposta e si ritenta, come in AC14-15, la sessione finisce in tutte. È una conseguenza del token monouso, più ampia di quella descritta nell'ADR-0010.
2. **A un utente locale senza collegamenti Keycloak propone, nella prova di possesso, anche gli altri provider.** Nei [punti tecnici](#keycloak-e-provider) era atteso solo l'elenco di quelli già collegati. Non è un varco: un account non collegato viene rifiutato e non nascono utenti o collegamenti. Lo script lo prova sotto AC14-05.

### Tappa 2 — 26 dicembre 2026

Eseguita da Federico su Linux, stesso progetto usa e getta. Comando: `python3 tools/testing/identity-providers-config.py`, circa 5 secondi, esito 0. Le credenziali sono finte, in file temporanei fuori dalla repository; nessuna richiesta raggiunge Google o GitHub.

- **AC14-08:** senza eseguire lo script, e poi con il file di esempio non compilato, la pagina di Keycloak non ha pulsanti di provider ed entrano `production-demo` e `viewer-demo`.
- **AC14-09:** nessun provider, uno, due; ripetizione; provider tolto dal file; client ID cambiato; Trust Email, conservazione dei token e `prompt` diversi dalle attese; client ID senza segreto e viceversa; file assente o non valido; Keycloak non raggiungibile; password dell'amministratore errata. Dopo ogni rifiuto entrambi i provider risultano invariati.
- **Segreto cambiato:** Keycloak lo restituisce mascherato, quindi la sostituzione è provata con un provider simulato, tramite la stessa funzione: con il segreto vecchio l'accesso fallisce, dopo la riscrittura riesce.
- **Segreti:** mai presenti nell'uscita, negli errori o negli argomenti dei processi, osservati in `/proc` mentre lo script è in esecuzione.
- **AC14-21:** configurati con credenziali finte, i provider Google e GitHub di Keycloak mandano davvero `prompt=select_account` e l'indirizzo di ritorno indicato in questa scheda. Il comportamento dei due servizi resta da provare con l'accesso reale.
- Con il container di Keycloak spento, lo script dei provider e la prova di accesso si fermano con un messaggio chiaro ed esito 1.

Scelta d'autore in più: `syncMode` è `IMPORT`, cioè i dati del provider si copiano solo alla creazione dell'utente. Un successivo cambio di nome o email presso il provider non modifica l'utente di ProtoForge.

### Tappa 3 — 26 dicembre 2026

Il job `identity` avvia solo Keycloak da `infra/compose.yaml`, esegue le due prove ed è fra i prerequisiti di `ci`. Applicativo nella [PR #49](https://github.com/Frero0/ProtoForge/pull/49), in bozza.

| Run | Head | Che cosa dimostra | Esito |
| --- | --- | --- | --- |
| [51957215851](https://github.com/Frero0/ProtoForge/actions/runs/51957215851) | `d049149` | Commit temporaneo che altera solo un valore atteso della prova | `identity` e `ci` rossi, gli altri cinque job verdi |
| [51957533003](https://github.com/Frero0/ProtoForge/actions/runs/51957533003) | `4ed4144` | Commit che lo annulla | Tutti i job verdi |

Nel run rosso il log indica criterio, motivo, file e riga. Nei log di `identity` di un run verde e di quello rosso non risultano token, codici o segreti.

**Prova completa finale:** su Linux, con un container di Keycloak appena creato, i due script eseguiti due volte di seguito: esito 0 e uscite identiche. Provati anche l'arresto forzato a metà, seguito da un'esecuzione riuscita, e il rifiuto di partire con un provider già presente.

### Limiti e dubbi delle tappe 1–3

- I provider simulati sono di tipo OIDC generico: non dimostrano i collegamenti veri con Google e GitHub.
- L'annullamento presso il provider è simulato inviando a Keycloak la risposta che il provider manderebbe, `access_denied`; non è premuto un pulsante.
- Per AC14-08 è stato avviato solo Keycloak, non l'intero stack: resta la parte **B**.
- Windows non provato. Il controllo degli argomenti dei processi vale solo su Linux.
- Keycloak segnala come deprecata l'impostazione «Full scope allowed» dei client. Non incide oggi; la configurazione dei client è rimasta invariata.
- **Riuso di un refresh token, chiuso:** chiude anche le altre schede, come descritto nella [tappa 1](#tappa-1--26-dicembre-2026). Il 26 dicembre 2026 Federico conferma il token monouso con questo comportamento, ora nelle [conseguenze dell'ADR-0010](../adr/0010-accesso-completo-proposta.md#conseguenze) e provato dallo script sotto AC14-11.

### Tappa 4 — 26 dicembre 2026

Eseguita da Federico su Linux, con Node 26.15.0 e npm 12.2.3, da `frontend`: `npm run lint`, `npm run typecheck`, `npm test`. Prima della tappa 1045 test riusciti, dopo 1094. Riguarda la parte **I**: Keycloak e i servizi sono simulati, la libreria di accesso e l'applicazione sono quelle vere.

- **Un solo punto rinnova la sessione,** `auth/Renewal.ts`. Chi chiede un rinnovo mentre uno è in corso ne riceve l'esito; `automaticSilentRenew` resta disattivato.
- **Tempo massimo di un rinnovo: 15 secondi.** Va indicato a ogni chiamata, perché la libreria altrimenti non applica alcun limite.
- **La pagina non si accorge del rinnovo:** stesso modulo, stesso focus, stesse letture. Una nuova scadenza fa partire solo una lettura che era stata saltata.
- **Durata massima:** un token appena rinnovato che vale meno di circa un minuto arriva alla fine della sessione e non si rinnova più.
- Coperti AC14-10, 11, 13, 14, 15, 16 e 19, con le soglie di 60 e 20 secondi provate un millisecondo prima e all'istante esatto.

### Tappa 5 — 26 dicembre 2026

Eseguita da Federico su Linux, stessi strumenti e comandi della tappa 4. Dopo la tappa 1143 test riusciti in 37 file.

- **Sessione finita:** la pagina già aperta resta montata, con un solo avviso sopra. Menu e nome restano, «Esci» no; «Aggiorna» e «Ripeti» non sono disponibili. Un'altra pagina mostra la richiesta di accesso. Se Keycloak è spento, «Accedi di nuovo» lo dice e il modulo resta.
  - *Superato il 31 dicembre 2026 per menu e nome:* per decisione di Federico non si vedono più; avviso e modulo compilato restano. Vedi [TSK-24](TSK-24-redesign-interfaccia.md#chiusura-documentale--31-dicembre-2026).
- **Comandi:** un invio senza sessione non parte e la pagina lo dice. L'unico che attende è quello dato con il token scaduto e il rinnovo in corso. Se è un «Ripeti» che non parte, il primo invio resta incerto.
- **Risposte arrivate a sessione finita:** una commessa creata o una riserva confermata si mostrano nella pagina in cui si è, con il collegamento. Prima la pagina si spostava sul dettaglio, che ora chiederebbe l'accesso.
- **Attesa:** sostituisce ogni pagina, anche per chi ha solo `inventory`. Il ritorno dal login si completa prima. «Esci» è quello dell'intestazione, sempre visibile.
- **Uscita:** revoca del refresh token, controllo che Keycloak risponda, chiusura della sessione con l'ID token. L'avviso «Sei uscito…» compare solo dopo un ritorno da Keycloak confermato dalla libreria.
- Coperti AC14-01, 03, 17, 18 e 20 per la parte I. Dodici alterazioni temporanee del codice, fatte in una copia, fra cui le due soglie spostate di un millisecondo: dieci rilevate subito, una dopo aver aggiunto un test; l'ultima riguardava un'istruzione superflua, tolta.

**Test esistenti cambiati,** solo per i motivi dell'[elenco](#test-esistenti-che-cambiano):

| File | Modifica |
| --- | --- |
| `Layout`, `oidc` | Menu e testo di chi non ha un ruolo che apre pagine; revoca del solo refresh token |
| `access`, `useReader`, `Quality`, `Maintenance`, `WorkPlanning` | Margine a 20 secondi, testo dell'avviso, ruolo nella sessione finta |
| `StoppedMachines`, `App`, `WorkOrders`, `MaterialReservation` | Solo la sessione finta: ruolo e campi nuovi del tipo. Attese invariate |
| `SessionProvider`, `RequireSession` | Solo la sessione o il gestore finto; casi nuovi aggiunti |

`WorkOrderOutcomes` e `uncertain` non cambiano: il ruolo viene da `test/app.tsx`. In `main`, `client` e `Reader` ci sono soltanto casi aggiunti.

### Prova nel browser dell'autore — 26 dicembre 2026

Prova **automatizzata dell'autore**, distinta dalla revisione: non chiude la parte B dei criteri. Linux, Chromium 161 senza finestra, frontend in sviluppo, Keycloak 26.8.2 nel progetto `protoforge-tsk14-prove`, servizi spenti. Token di accesso ridotto a 90 secondi solo in quel container.

| Caso | Esito |
| --- | --- |
| `viewer-demo` da `/commesse` e da Inizio: solo l'attesa, menu con «Inizio», nome utente | Riuscito |
| «Controlla di nuovo» da tastiera senza novità; poi ruolo `production` assegnato tramite API: si apre `/commesse` senza login | Riuscito |
| Modulo di una commessa compilato durante due rinnovi: stesso campo, testo e focus | Riuscito |
| 401 simulato dal browser su un comando: avviso, modulo conservato, nessun altro rinnovo; dopo l'accesso stessa pagina e modulo vuoto | Riuscito |
| Due schede: tre rinnovi ciascuna senza rifiuti. Uscita in una: l'altra lo scopre al rinnovo, conserva il modulo e non insiste | Riuscito |
| Uscita: avviso, indirizzo pulito, una revoca; al nuovo accesso Keycloak chiede la password | Riuscito |
| Keycloak spento e riacceso durante il rinnovo: riprende da solo al terzo tentativo, modulo conservato | Riuscito |
| Keycloak spento fino alla scadenza: avviso di rinnovo dopo 69 secondi, sessione scaduta dopo 90, poi nessun tentativo | Riuscito |
| Uscita con Keycloak spento: chiusura locale e avviso | Riuscito |
| localStorage, sessionStorage, indirizzi dell'applicazione e console senza token | Riuscito |
| Attesa, rinnovo non riuscito, sessione finita e pagina dopo l'uscita a 320 px, senza scorrimento orizzontale | Riuscito |

Nella prima esecuzione il controllo «modulo vuoto dopo l'accesso» è fallito per un errore dello script, che leggeva la pagina prima del ritorno da Keycloak; corretto e riuscito nella seconda.

**Non provati nel browser:** scheda nascosta e PC sospeso, comando in attesa del rinnovo, pagine con dati dei servizi, 401 reale di un servizio, provider simulati, lettore di schermo, altri browser.

### Limiti e dubbi delle tappe 4 e 5

- Al ritorno con più di 20 secondi di validità la lettura parte subito, insieme all'eventuale rinnovo: il token è ancora valido. Sotto i 20 secondi, o a token scaduto, prima si rinnova.
- Un ritorno a token scaduto con Keycloak lento non mostra avvisi finché il primo tentativo non è fallito, al massimo dopo 15 secondi.
- Negli ultimi 20 secondi della durata massima compare già «Sessione scaduta», mentre un comando può ancora partire.
- Dopo l'accesso la pagina di attesa riceve il focus e appare con il contorno arancione. È coerente con gli altri avvisi; lo valuta Federico con AC14-25.

### Tappa 6, stack, regressioni e guida — 26 dicembre 2026

Prove dell'autore su Linux, applicativo all'head `5b3338d`, nel progetto nuovo `protoforge-tsk14`: provisioning di Magazzino, Qualità e Manutenzione, un solo seed, servizi avviati uno alla volta e mai più di due insieme. Durate del realm originali: token di accesso di 5 minuti.

**Chiamate dirette, AC14-02 e AC14-01.** Token ottenuti con il client Postman e PKCE, mai stampati:

| Utente | Produzione | Magazzino | Qualità | Manutenzione |
| --- | --- | --- | --- | --- |
| `viewer-demo` | 403 | 403 | 403 | 403 |
| `inventory-demo` | 403 | 200, giacenza letta | 403 | 403 |

**Browser automatizzato,** Chromium 161 senza finestra, con servizi e dati veri. È distinto dalla revisione e non la sostituisce.

| Caso | Esito |
| --- | --- |
| `production-demo`: diagnostica, commessa creata, materiali riservati, lavorazione assegnata, esiti e macchine ferme | Riuscito |
| Attesa di 5 minuti e mezzo con piano, Macchine ferme e modulo di fermo compilato: un rinnovo per pagina, il primo dopo circa 4 minuti | Riuscito |
| Nello stesso tempo: nessuna rilettura del piano; 65 letture per ciascuna delle altre due pagine, sempre a 5 secondi; nessun 401, avviso o modulo perso | Riuscito |
| `maintenance-demo` dopo il rinnovo: fermo e ripristino registrati e visti da Produzione | Riuscito |
| `production-demo` dopo il rinnovo: completamento, un solo invio | Riuscito |
| `quality-demo`: lotto aperto dall'evento e verifica registrata | Riuscito |
| `quality-demo` su commessa, lavorazioni, esiti e macchine ferme: «Accesso negato» dal 403 del servizio, una sola lettura, sessione conservata | Riuscito |
| `viewer-demo` e `inventory-demo` su `/commesse`: attesa, menu con solo «Inizio», nessuna chiamata ai servizi | Riuscito |
| Pagina di Keycloak senza credenziali: nessun pulsante di provider | Riuscito |
| Nessun token in localStorage, sessionStorage, indirizzi e console | Riuscito |

Nelle prime due esecuzioni della prova con `quality-demo` alcuni controlli sono falliti per errori dello script: cercava «Accesso negato» sulla pagina di ricerca, che non chiama il servizio, e contava come chiamate anche i file sorgente del frontend. Corretto lo script, tutto è riuscito. Nessun difetto dell'applicazione.

**Guida, AC14-26.** Comandi dello stack eseguiti, compresi `stop` e riaccensione: stessi container, utenti e commessa. Una simulazione di Compose mostra che `up` da un'altra cartella ricreerebbe i container, quindi si perderebbero utenti, ruoli e provider: l'avvertenza è nella [guida](../development.md#accesso-completo--tsk-14).

### Accesso reale — 26 dicembre 2026

Accesso reale di Federico con i propri account Google e GitHub, su Linux, stack `protoforge-tsk14`. **Email diverse.** Accessi, scelta degli account, autorizzazioni e segreti sono suoi; il resto della navigazione è stato svolto da un browser guidato in automatico, sotto il suo controllo.

| Passo | Esito |
| --- | --- |
| a. GitHub, primo accesso | Riuscito: utente senza ruoli, attesa su Inizio e Commesse, menu con solo «Inizio» |
| b. Eliminare l'utente di prova | Non applicabile, email diverse |
| c. Google, primo accesso | Riuscito al secondo tentativo: utente senza ruoli, attesa |
| d. Ruolo `production` dalla console, «Controlla di nuovo» | Riuscito: menu e ricerca delle commesse senza un nuovo login |
| e. Uscita e ritorno con Google | Riuscito: avviso sull'account esterno, scelta dell'account, ruolo conservato |
| f. GitHub di nuovo | Riuscito: scelta dell'account, utente del passo a ancora in attesa |
| g. Ritorno con GitHub dopo il collegamento | Non applicabile, email diverse |
| h. Fine | Riuscito: pagina iniziale con l'avviso di uscita |

- **Controllo successivo in Keycloak,** dall'API di amministrazione: due utenti esterni, uno per provider, senza password; `production` solo a quello di Google; nessuna sessione rimasta aperta; Trust Email e conservazione dei token disattivate.
- **Collegamento fra Google e GitHub con la stessa email, AC14-06:** provato solo con i provider simulati, perché le email sono diverse.
- **Primo tentativo del passo c fallito:** nel file locale il segreto Google conteneva l'ID del client. Google rispondeva 401 `invalid_client` e Keycloak mostrava un errore generico. Corretto il file e rieseguito lo script dei provider, che ha conservato gli utenti, il passo è riuscito. Non era un difetto del progetto.
- **Differenza dalle istruzioni:** usato un browser integrato, non una finestra privata dichiarata tale, con la console di Keycloak in un'altra scheda. Le uscite hanno separato i casi come previsto.
- **Avviso nei log di Keycloak:** a ogni uscita compare `LOGOUT_ERROR` con `session_expired`. È l'effetto dell'[ordine dell'uscita](#schede-sospensione-e-uscita): la revoca chiude già la sessione. Verificato con un utente di prova che l'uscita riesce, non resta alcuna sessione e il nuovo accesso chiede la password.

### Giudizio di Federico sulle schermate — 26 dicembre 2026

Viste a larghezza normale e a 320 px, AC14-25.

| Schermata | Giudizio |
| --- | --- |
| Pagina di attesa, con il contorno arancione all'apertura | «Sì, confermo tutto»: si capisce che cosa manca e che cosa fare, il contorno va bene, a 320 px è leggibile |
| Pagina dopo l'uscita | «Sì, si capisce ed è tutto leggibile» |
| Sessione finita | «Si capisce ed è leggibile», a entrambe le larghezze |

**Sessione finita senza attendere 8 ore.** La sessione di `production-demo` è stata chiusa dall'API di amministrazione di Keycloak due minuti dopo l'accesso; la pagina se n'è accorta al rinnovo, circa 4 minuti dopo l'accesso. Il modulo compilato, il menu e il nome sono rimasti, «Esci» no. Dopo «Accedi di nuovo»: stessa pagina, modulo vuoto. Anche questa prova è stata svolta con un browser guidato in automatico. Il primo giudizio registrato veniva dal rapporto di quella prova; Federico ha poi confermato di aver guardato di persona l'avviso, anche a 320 px, e il giudizio in tabella è il suo.

### Consegna — 26 dicembre 2026

Eseguiti da Federico su Linux, sull'applicativo invariato da `5b3338d`; Node 26.15.0 e npm 12.2.3.

| Comando | Esito |
| --- | --- |
| `npm ci`, `npm run lint`, `npm run typecheck`, `npm run build` | Riusciti; resta il solo avviso ESLint già presente in `RequireSession.tsx` |
| `npm test` | 1143 test in 37 file, riusciti |
| `identity-access.py` | 36 controlli riusciti |
| `identity-providers-config.py` | 26 controlli riusciti |

I due script hanno usato un Keycloak nuovo nel progetto usa e getta `protoforge-tsk14-prove`, poi eliminato, con `protoforge-tsk14` fermo.

**Criteri per tipo di prova:**

| Prova | Criteri coperti |
| --- | --- |
| I, test isolati | AC14-01, 03, 10, 11, 13–20, 24 |
| S, script con provider simulati | AC14-01, 03–13, 20–23 |
| Browser automatizzato e chiamate dirette, **dell'autore** | AC14-01, 02, 03, 08, 10, 12, 14, 17, 20, 22, 24, 25 |
| R, accesso reale | AC14-01, 03, 09, 21 |
| Giudizio di Federico | AC14-25 |
| Rilettura e comandi eseguiti | AC14-26, 27 |
| W, Windows | **Non eseguita** |

**Aperti per la revisione:**

- la parte B di AC14-01, 02, 03, 05, 06, 08, 10, 12, 14, 16, 17, 18, 20, 21, 22, 24 e 25: le prove nel browser dell'autore non la sostituiscono;
- fra questi l'autore non ha provato nel browser AC14-05, 06, 16, 18 e la parte B di AC14-21;
- AC14-06 con account reali: non applicabile, perché le email sono diverse;
- lettore di schermo e altri browser: non provati.

Lo stack `protoforge-tsk14` è fermo e contiene provider e utenti reali: mai `down`, `up` solo dalla cartella in cui è nato. Per i casi con provider simulati la revisione usa un Keycloak nuovo in un altro progetto.

### Revisione di Davide su `8861a5f` — 26 dicembre 2026

Esito: **modifiche richieste**. Prove, limiti ed esito di ogni criterio sono nel [commento di revisione](https://github.com/Frero0/ProtoForge/pull/49#issuecomment-8100757477); valgono per quell'head.

- **Prove Windows riuscite:** `npm ci`, lint, typecheck, build e 1143 test; i due script di accesso, 36 e 26 controlli; stack, provisioning e browser automatizzato con provider simulati.
- **AC14-16 non superato:** se il PC si sospende con un rinnovo già cominciato, in corso o fallito, al ritorno la sessione finisce subito, senza riprovare.
- **Non eseguiti:** accessi reali con Google e GitHub, lettore di schermo, altri browser, sospensione fisica del PC, attese vere di 30 minuti e 8 ore.

### Correzione dopo la revisione — 26 dicembre 2026

Eseguita da Federico su Linux, con Node 26.15.0 e npm 12.2.3, nel commit `1873bfe`. Cambia solo `auth/Renewal.ts`; decisioni e criteri sono invariati.

**Causa.** Il termine oltre il quale la sessione finisce si calcolava una volta sola, all'inizio del rinnovo. Al ritorno era già passato.

**Ora.** Un controllo che scatta con più di 2 secondi di ritardo rivela la sospensione, sia al ritorno sulla scheda sia con la scheda sempre visibile. Se il termine è passato, si concedono 30 secondi da quel momento. Una richiesta ancora in corso si attende, senza inviarne un'altra. Il rifiuto resta definitivo e senza sospensione la sessione finisce alla scadenza del token, come prima.

- **Scheda nascosta:** anche il browser ritarda i timer, fino a un minuto. I 30 secondi si concedono quindi una volta sola per token, così i tentativi finiscono.
- **Durata massima:** nessuna tolleranza. Corretto anche un caso vicino, non segnalato: «Controlla di nuovo» fallito nell'ultimo minuto faceva ripartire i tentativi e poteva superare la scadenza.

**Test nuovi: 22,** nessuno di quelli esistenti è cambiato. Scritti prima della correzione: 16 falliscono sul codice di `8861a5f`; gli altri proteggono comportamenti che dovevano restare uguali.

| Caso | File |
| --- | --- |
| Sospensione con il rinnovo in corso, che poi riesce, fallisce o non risponde | `Renewal.test.ts` |
| Sospensione con tentativi falliti: riprende; oppure finisce a 30 secondi esatti, non un millisecondo prima; rifiuto definitivo | `Renewal.test.ts` |
| Seconda sospensione durante i 30 secondi; cambio di scheda senza sospensione | `Renewal.test.ts` |
| Scheda nascosta: ripresa del PC; timer a un minuto con Keycloak spento, la sessione finisce | `Renewal.test.ts` |
| Ultima fase: nessuna tolleranza, anche dopo un controllo fallito | `Renewal.test.ts` |
| Comando dato al ritorno: parte una sola volta se il rinnovo riesce, non parte se fallisce | `Renewal.test.ts`, `session.test.tsx` |

Alterazioni temporanee della correzione, fra cui i 30 secondi spostati di un millisecondo: tutte rilevate dai test, tranne un'istruzione superflua, tolta.

| Comando | Esito |
| --- | --- |
| `npm ci`, `npm run lint`, `npm run typecheck`, `npm run build` | Riusciti; resta il solo avviso ESLint già presente. Manifest e lockfile invariati |
| `npm test` | 1165 test in 37 file, riusciti |

**Limiti.** La sospensione è simulata spostando l'orologio: il PC non è stato sospeso davvero e la correzione non è stata provata nel browser. Una sospensione di meno di 2 secondi a cavallo della scadenza non è riconosciuta. A scheda nascosta, con i timer rallentati e Keycloak spento, la sessione può finire poco più di un minuto dopo la scadenza del token.

**Prossimo punto alla consegna della correzione:** verifica di Davide sul nuovo head, a partire da AC14-16 e dal subentro registrato per AC14-27. Fino ad allora AC14-16 resta non superato. L'esito della verifica è nella [chiusura](#chiusura-documentale--26-dicembre-2026).

### Chiusura documentale — 26 dicembre 2026

Responsabile e autore di TSK-14 **Federico**. Il branch `docs/tsk-14-chiusura` parte da origin/main `bf622577d7417ff95a2462c8b9a0a91e68aea779`, verificato con fetch, in un worktree separato dal clone principale. La chiusura modifica solo documenti. Gli esiti provengono dalle sezioni precedenti, dalle PR e dai loro commenti: nessuna prova è stata ripetuta per questa registrazione.

| Integrazione verificata | Valore |
| --- | --- |
| Preparazione | [PR #48](https://github.com/Frero0/ProtoForge/pull/48), squash `f705659af509cf7b8ef46d8939240f38894ba1ad`; genitore unico `67bf5db0d12da7a9d30bd624e5dc72b94a33f5c1`; albero `1d16be86822ae4eba0d759cedda17e0be08f22fe`, identico a quello dell'head approvato `973ebd89792173d30fc198c86033dd30d06229fe` |
| Applicativo (squash) su main | [PR #49](https://github.com/Frero0/ProtoForge/pull/49), `bf622577d7417ff95a2462c8b9a0a91e68aea779` |
| Genitore unico | `f705659af509cf7b8ef46d8939240f38894ba1ad` |
| Albero | `a4b94e1c78754544308774f98655189f62b27408`, identico a quello dell'head approvato `18f46499ed26d2280a74f8b30a94fe198cca9a79` |
| CI su main | [run 51997606708](https://github.com/Frero0/ProtoForge/actions/runs/51997606708) da push, verde al primo tentativo: frontend, identity, inventory, maintenance, production, quality e ci |

Il contenuto integrato coincide con quello approvato. TSK-14 è **Conclusa nella presente registrazione**; prima dell'integrazione di questa PR documentale la registrazione è proposta; con l'integrazione diventa corrente, senza PR di stato successive.

#### Persone

- **Federico:** autore di preparazione e applicativo; in una sessione separata, revisore della preparazione.
- **Davide:** revisore dell'applicativo, dalla PR #49. Non ha partecipato alle decisioni né alla preparazione.

#### Prove e loro attribuzione

Le prove sono di tipo diverso e nessuna sostituisce le altre. I provider simulati non dimostrano i collegamenti veri con Google e GitHub.

| Prova | Persona, sistema e browser | Head | Esito |
| --- | --- | --- | --- |
| Revisione della preparazione | Federico, in una sessione separata; Linux | `973ebd8` | [APPROVATA](https://github.com/Frero0/ProtoForge/pull/48#issuecomment-8094273333), dopo una prima richiesta di modifiche |
| **Test isolati** | Federico; Linux, Node 26.15.0 | `5b3338d`, poi `1873bfe` | 1143 test, poi 1165 con la correzione, in 37 file; `lint`, `typecheck` e `build` riusciti |
| **Script con provider simulati** | Federico; Linux, Keycloak 26.8.2 | `5b3338d` | 36 e 26 controlli [riusciti](#consegna--26-dicembre-2026) |
| **Browser automatizzato dell'autore** e chiamate dirette | Federico; Linux, Chromium 161 | Tappa 5, poi `5b3338d` | [Prima prova](#prova-nel-browser-dellautore--26-dicembre-2026) senza servizi, [seconda](#tappa-6-stack-regressioni-e-guida--26-dicembre-2026) con servizi e dati veri: riuscite |
| **Accesso reale** con Google e GitHub | Federico; Linux, browser integrato | `5b3338d` | [Riuscito](#accesso-reale--26-dicembre-2026). Accessi, scelta degli account e autorizzazioni di Federico; resto della navigazione guidato in automatico |
| **Giudizio sulle schermate** | Federico | `5b3338d` | [Chiare e leggibili](#giudizio-di-federico-sulle-schermate--26-dicembre-2026), anche a 320 px. Non è una prova dei criteri tecnici |
| **Revisione su Windows:** codice, test isolati, script e browser automatizzato | Davide; Windows 11, Chromium 159, Keycloak 26.8.2 | `8861a5f` | [MODIFICHE RICHIESTE](https://github.com/Frero0/ProtoForge/pull/49#issuecomment-8100757477) per AC14-16; gli altri controlli eseguiti sono riusciti |
| **Ricontrollo su Windows:** correzione, 1165 test, browser automatizzato | Davide; stesso sistema | `18f4649` | [APPROVATA](https://github.com/Frero0/ProtoForge/pull/49#issuecomment-8101429241), con una nota non bloccante |
| CI della PR | GitHub Actions, Ubuntu | `18f4649` | [Run 51994406638](https://github.com/Frero0/ProtoForge/actions/runs/51994406638) verde, compresi i due script nel job `identity` |

Fra `5b3338d` e `8861a5f` cambiano solo documenti. Fra `8861a5f` e `18f4649` cambiano `auth/Renewal.ts`, due file di test e tre documenti: per le parti non toccate Davide ha confermato, senza ripeterle, le prove su `8861a5f`.

#### Esito dei criteri

**I** test isolati, **S** script con Keycloak e provider simulati, **B** browser automatizzato o chiamate dirette, **R** accesso reale. «—» indica che nel ricontrollo il criterio non ha avuto prove proprie: vale l'esito su `8861a5f`. La suite completa dei test isolati è stata comunque rieseguita da Davide su `18f4649`.

| Criterio | Autore, Linux | Davide su `8861a5f`, Windows | Davide su `18f4649`, Windows | Esito |
| --- | --- | --- | --- | --- |
| AC14-01 | I, S, B; R con entrambi i provider | I, S, B | — | Riuscito |
| AC14-02 | B | B | — | Riuscito |
| AC14-03 | I, S, B; R dalla console | I, S, B; ruolo assegnato tramite API | — | Riuscito |
| AC14-04 | S | S e rilettura | — | Riuscito |
| AC14-05 | S | S, B | — | Riuscito |
| AC14-06 | S; R non applicabile, email diverse | S, B | — | Riuscito, solo con provider simulati |
| AC14-07 | S | S | — | Riuscito |
| AC14-08 | S, B | S, B | — | Riuscito |
| AC14-09 | S, R | S | — | Riuscito |
| AC14-10 | I, S, B | I, S, B con le durate originali | B, un rinnovo normale con token ridotto a 90 secondi | Riuscito |
| AC14-11 | I, S | I, S | — | Riuscito |
| AC14-12 | S, B | S, B | — | Riuscito |
| AC14-13 | I, S con valori ridotti | I, S con valori ridotti | I, nuovi casi sull'ultima fase | Riuscito |
| AC14-14 | I, B | I, B con Keycloak fermato davvero | B, Keycloak fermato senza sospensione | Riuscito |
| AC14-15 | I | I | — | Riuscito |
| AC14-16 | I | **Non superato** | I, B con sospensione simulata | Riuscito dopo la [correzione](#difetto-trovato-in-revisione) |
| AC14-17 | I, B | I, B | — | Riuscito |
| AC14-18 | I | I, B | I, nuovi casi sul comando al ritorno | Riuscito |
| AC14-19 | I | I | — | Riuscito |
| AC14-20 | I, S, B | I, S, B | B, uscita dopo un rinnovo | Riuscito |
| AC14-21 | S; R per la scelta dell'account con Google e GitHub | S, B per il parametro e la sessione del provider simulato | — | Riuscito; la scelta vera dell'account è dimostrata solo dall'accesso di Federico |
| AC14-22 | S, B, ricerca nel diff e nei log | S, B, rilettura e log della CI | Ricerca nei nuovi contenuti | Riuscito; una ricerca non esclude ogni caso |
| AC14-23 | S, CI, con un run rosso voluto | S, CI | CI verde sull'head | Riuscito |
| AC14-24 | I, B | I, B con dati reali dei tre ruoli | I quattro comandi del frontend | Riuscito |
| AC14-25 | B; giudizio di Federico | B: tastiera, semantica e 320 px | — | Riuscito, **senza lettore di schermo** |
| AC14-26 | Rilettura e comandi eseguiti | Rilettura e comandi eseguiti | — | Riuscito |
| AC14-27 | Scheda e PR | Evidenze distinte; mancava il subentro | Subentro e giudizio registrati | Riuscito |

#### Difetto trovato in revisione

**AC14-16, bloccante.** Se il PC si sospendeva con un rinnovo già cominciato, in corso o fallito, al ritorno la sessione finiva subito. Davide lo ha riprodotto con due test esterni e nel browser. La [correzione](#correzione-dopo-la-revisione--26-dicembre-2026), in `1873bfe`, concede fino a 30 secondi di tentativi e aggiunge 22 test. Sull'head `18f4649` Davide ha ripetuto i suoi due test, ora riusciti, e i casi nel browser.

#### Deviazioni dal piano

- **Revisore:** previsto Federico in una sessione separata; dalla PR #49 è [subentrato Davide](#1-ruoli).
- **Accesso reale:** in parte guidato in automatico e in un browser integrato, non in una finestra privata dichiarata tale.
- **Stack della revisione:** Davide ha usato un progetto proprio, `protoforge-tsk14-revisione`, perché `protoforge-tsk14` contiene provider reali.

#### Limiti

- **Riconoscere una sospensione è un'euristica.** Un controllo in ritardo di oltre 2 secondi è trattato come una sospensione, ma non la dimostra: anche un PC sotto carico può farlo scattare. L'effetto è prolungare i tentativi fino a 30 secondi. Con la scheda visibile un nuovo ritardo può concederne altri. Con la scheda nascosta si concedono una volta sola per token: con timer simulati a un minuto Davide ha visto finire la sessione 89 secondi dopo la scadenza. Quanto spesso accada non è stato misurato.
- **Non provati:** sospensione fisica del PC, attese vere di 30 minuti e di 8 ore, lettore di schermo, altri browser.
- **Google e GitHub con la stessa email:** collegamento provato solo con provider simulati.
- **Dopo l'uscita** un token di accesso già emesso vale fino alla scadenza più 60 secondi di tolleranza dei servizi, come scritto nell'[ADR-0010](../adr/0010-accesso-completo-proposta.md#7-uscita).
- **Riuso di un refresh token:** la sessione finisce in tutte le schede dello stesso browser, come [confermato](#limiti-e-dubbi-delle-tappe-13) da Federico.
- **Dati del provider:** con `syncMode` `IMPORT` nome ed email restano quelli del primo accesso.
- **«Full scope allowed»:** Keycloak segnala come deprecata questa impostazione dei client.
- **Avviso ESLint** in `RequireSession.tsx`, già noto.

#### Seguiti

Il seguito di [TSK-11](TSK-11-schermate-lavorazioni-qualita.md#limiti-e-seguiti) sul **margine alla scadenza del token** è chiuso: le letture si fermano a 20 secondi e AC14-19 lo prova, con test isolati, nella pagina del pezzo e nel piano.

**Per TSK-15**, da preparare e non assegnato:

- Keycloak fuori dalla modalità `start-dev` e con un database persistente;
- indirizzi definitivi e HTTPS;
- client Google e GitHub per i nuovi indirizzi;
- utenti e password di prova da non portare in production: le password sono pubbliche e permetterebbero di collegare il proprio account a un utente con ruoli.

**Senza un task assegnato:**

- presentare la soglia di 2 secondi come euristica anche nel commento di `auth/Renewal.ts`, quando si toccherà quel file;
- impostazione «Full scope allowed» dei client;
- avviso ESLint in `RequireSession.tsx`;
- prove con lettore di schermo e altri browser.

#### Stack protoforge-tsk14

È sul PC Linux di Federico, fermo, con container e volumi conservati. Contiene provider e utenti **reali**.

- **Riaccenderlo** solo dalla cartella in cui è nato, il worktree del branch `feat/tsk-14-accesso-completo`, con i comandi della [guida](../development.md#stack-protoforge-tsk14). Da un'altra cartella Compose ricreerebbe Keycloak e si perderebbero utenti, ruoli e provider.
- **Conservare quel worktree** finché lo stack esiste.
- **Mai** `down` né un altro `--seed`.

Lo stack della revisione, `protoforge-tsk14-revisione`, è sul PC di Davide, fermo e conservato con il proprio worktree.

La fase 8 prosegue con TSK-15. Questa chiusura non lo prepara, non lo assegna e non lo avvia.
