---
stato: accettata
aggiornato: 2026-12-26
---
# ADR-0010 — Accesso completo con Google e GitHub, rinnovo e uscita

Stato: **Accettata** da Federico il 26 dicembre 2026, secondo la [procedura](../tasks/README.md#revisione-indipendente) che consente a uno dei due componenti di accettare una decisione. Davide non ha partecipato: è informato nella PR della preparazione e questo documento non gli attribuisce accordi o verifiche.
Attività: [TSK-14](../tasks/TSK-14-accesso-completo.md), fase 8 «Webapp completa».
Base documentale: main `67bf5db0d12da7a9d30bd624e5dc72b94a33f5c1`.

## Contesto

Oggi si entra in ProtoForge solo con gli utenti di prova di Keycloak, il servizio che gestisce gli accessi. Il requisito [R07](../requirements/README.md) chiede anche due provider esterni, cioè servizi presso cui la persona ha già un account: Google e GitHub, come previsto dall'[ADR-0002](0002-struttura-backend-proposta.md).

L'[ADR-0006](0006-base-frontend-proposta.md#sessione-scadenza-e-uscita) ha scelto per la prima base del frontend la soluzione più semplice: il token, cioè il documento firmato che il browser presenta ai servizi, dura 5 minuti e non si rinnova. Ne derivano tre limiti:

- chi lavora deve rientrare ogni pochi minuti e perde il modulo che stava compilando;
- un 401, la risposta di un servizio a chi non ha un token valido, sostituisce la pagina;
- l'uscita chiude la sessione di Keycloak senza revocare il token di rinnovo.

Aprire l'accesso ad account esterni pone inoltre una domanda che con gli utenti di prova non esisteva: che cosa può fare chi si presenta per la prima volta. **Autenticare** significa accertare chi è la persona; **autorizzare** significa decidere che cosa può fare. Google e GitHub rispondono alla prima domanda, non alla seconda.

Termini usati qui:

- **Token di accesso:** quello presentato ai servizi. È un JWT, un testo firmato che i servizi controllano da soli con la chiave pubblica di Keycloak.
- **Refresh token:** token che serve solo a chiedere a Keycloak un nuovo token di accesso, senza rifare il login.
- **Sessione di Keycloak:** ricordo, tenuto da Keycloak, che la persona è entrata. Permette a un'altra scheda dello stesso browser di entrare senza password.
- **Realm:** spazio di Keycloak con i propri utenti, ruoli e impostazioni. Quello del progetto è `protoforge-local`.

## Decisione accettata

### 1. Primo accesso senza ruoli

Un utente nuovo da Google o GitHub entra **senza ruoli applicativi**. Il ruolo lo assegna l'amministratore dalla console di Keycloak. Non esistono ruoli applicativi predefiniti, né mapper, cioè regole di Keycloak che copiano dati del provider, che ricavino un ruolo dal provider.

I ruoli che aprono pagine di ProtoForge sono `production`, `quality` e `maintenance`. Il ruolo `inventory` vale solo per le letture dirette di Magazzino, tramite API, e non ha pagine.

Chi non ha un ruolo che apre pagine vede solo «In attesa di abilitazione», anche da un link diretto. Vale per chi non ha alcun ruolo e per chi ha solo `inventory`. Il menu mostra solo «Inizio». «Controlla di nuovo» rinnova il token: se ora c'è un ruolo che apre pagine, menu e pagine si aprono senza rifare il login.

I servizi restano l'unica autorizzazione e rispondono 403 a chi non ha il permesso. La pagina di attesa è solo un'informazione. Chi ha un ruolo che apre altre pagine, ma non quella richiesta, vede ancora «Accesso negato».

*Motivo.* Distingue autenticazione e autorizzazione: un account esterno non ottiene permessi da solo.

*Scartate.* **Ruolo predefinito ai nuovi utenti**: chiunque abbia un account Google o GitHub potrebbe agire sulla produzione. **Ruolo ricavato dal provider**: affiderebbe a un servizio esterno una decisione dell'azienda. **Menu completo a chi non ha un ruolo che apre pagine**, il comportamento precedente: mostra pagine che rispondono tutte con un rifiuto.

### 2. Stessa email o stesso nome utente

Se l'account esterno ha la stessa email o lo stesso nome utente di uno esistente, Keycloak chiede conferma e **prova di possesso** dell'account esistente, con il suo flusso standard di primo accesso. Il collegamento non è mai automatico. **Trust Email**, l'impostazione che considera verificata l'email ricevuta dal provider, resta disattivata.

Non c'è un server di posta, quindi la prova è un nuovo accesso all'account esistente: con la password oppure, se l'account non ne ha una, con il provider già collegato. Il secondo caso va dimostrato sulla versione in uso; se non funziona, l'esecuzione si ferma e la decisione si riprende.

*Motivo.* Conoscere o dichiarare un indirizzo non dimostra di possedere l'account che lo usa.

*Scartate.* **Collegamento automatico** e **Trust Email attivo**: l'accesso a un account dipenderebbe da come un altro servizio controlla le email.

*Limite.* Le password degli utenti di prova sono pubbliche: in locale chi le conosce può collegare il proprio account a uno di essi e riceverne il ruolo. TSK-15 non deve portare quegli utenti in production.

### 3. Credenziali dei provider

Le applicazioni Google e GitHub le crea Federico con i propri account. I segreti stanno in `infra/.env.identity-providers`, ignorato da Git; la repository contiene solo `infra/.env.identity-providers.example`, senza valori.

Uno script in `tools/development` configura i provider tramite l'API di amministrazione di Keycloak, come i provisioning esistenti. Accetta anche un solo provider, si può ripetere, non stampa segreti e non li riceve come argomenti. Chi clona senza credenziali usa gli utenti di prova e non vede i pulsanti dei provider.

I pulsanti stanno solo nella pagina di accesso di Keycloak: il frontend non conosce i provider.

*Motivo.* La repository è pubblica e deve funzionare anche per chi non ha le credenziali. Tenere i provider in Keycloak permette di aggiungerne o toglierne uno senza cambiare il frontend.

*Scartate.* **Provider nel file del realm**: richiederebbe un segreto versionato, oppure pulsanti che non funzionano. **Segreti come argomenti**: restano nella cronologia dei comandi e nell'elenco dei processi. **Pulsanti nel frontend**: duplicherebbero una configurazione di Keycloak.

### 4. Rinnovo

Il rinnovo è automatico, con refresh token, un minuto prima della scadenza. Utente e token restano solo in memoria. I valori sono scritti in modo esplicito nel realm:

| Impostazione | Valore |
| --- | --- |
| Durata del token di accesso | 5 minuti |
| Inattività massima della sessione | 30 minuti |
| Durata massima della sessione | 8 ore |
| Uso di ogni refresh token | Una sola volta: ogni rinnovo ne consegna uno nuovo |

Non si richiede `offline_access`, il permesso che farebbe durare il refresh token oltre la sessione.

*Motivo.* Un token di accesso breve limita il danno se viene sottratto; il rinnovo evita di pagarlo con un login ogni 5 minuti. Un refresh token monouso smette di valere appena è stato usato.

*Scartate.* **Rinnovo legato all'attività della persona**. **BFF**, *backend for frontend*, cioè un server che conserva i token al posto del browser: aggiunge un servizio. **Token nella memoria permanente del browser**: sopravvivrebbero alla chiusura della pagina e resterebbero leggibili dagli script.

*Limite.* Una scheda aperta rinnova anche senza attività della persona: il limite effettivo è la durata massima. I 30 minuti contano per una scheda chiusa o un PC sospeso.

### 5. Margine delle letture

Le letture si sospendono **20 secondi** prima della scadenza del token, invece di 10.

*Motivo.* Una lettura dura al massimo 10 secondi e due pagine, quella del pezzo in Qualità e quella delle lavorazioni in Produzione, ne fanno due in sequenza. Venti secondi le coprono entrambe anche se il rinnovo fallisce. Chiude il [seguito di TSK-11](../tasks/TSK-11-schermate-lavorazioni-qualita.md#limiti-e-seguiti).

*Scartata.* **Margine di 10 secondi, contando sul rinnovo**: il problema si ripresenterebbe proprio quando il rinnovo non riesce.

### 6. Sessione finita

La pagina resta visibile con un avviso. Il modulo si può leggere e copiare; dopo l'accesso va ricompilato. Vale anche per un 401. Nessuna bozza viene salvata nel browser. Nessun comando viene reinviato da solo: valgono le regole esistenti sull'[esito incerto](../tasks/TSK-11-schermate-lavorazioni-qualita.md#5-esito-incerto).

*Motivo.* Chi sta scrivendo non deve perdere il testo perché la sessione è finita, e un comando ripetuto senza che la persona lo chieda può registrare un fatto due volte o fuori tempo.

*Scartate.* **Pagina sostituita dalla richiesta di accesso**, il comportamento precedente con un 401. **Bozza salvata nel browser**: lascerebbe dati di lavoro su un PC condiviso. **Reinvio dopo l'accesso**: nel frattempo la situazione può essere cambiata.

### 7. Uscita

L'uscita chiude ProtoForge e la sessione di Keycloak e revoca il refresh token. Al nuovo accesso il provider fa scegliere l'account, tramite il parametro `prompt=select_account`. **Non si esce da Google o GitHub**, e l'interfaccia lo dice in breve.

Questa scelta definisce anche il «logout federato» che TSK-05 rinviava a TSK-14: l'uscita non si propaga ai provider.

*Motivo.* Chi esce da un'applicazione di lavoro non si aspetta di uscire anche dalla posta. La scelta dell'account evita che la persona successiva entri con quello precedente senza accorgersene.

*Scartate.* **Uscita anche dal provider**: chiuderebbe sessioni che non appartengono a ProtoForge. **Solo pulizia del browser**: la sessione di Keycloak resterebbe aperta.

*Limite.* I servizi verificano il token da soli, senza chiedere a Keycloak. Un token di accesso già emesso vale quindi fino alla scadenza più 60 secondi di tolleranza, anche dopo la revoca.

### 8. Confine con TSK-15

TSK-14 lavora sullo stack locale. Nginx, Compose production, indirizzi definitivi, HTTPS, Keycloak fuori dalla modalità di sviluppo `start-dev` e il suo database persistente appartengono a TSK-15.

*Motivo.* Indirizzi e certificati dipendono dall'ingresso, che nasce in TSK-15: configurarli prima significherebbe rifarli.

*Scartata.* **Configurazione production in TSK-14**, come indicava la scheda TSK-05: passa a TSK-15.

*Conseguenza.* Utenti, ruoli assegnati e collegamenti con i provider stanno nel container di Keycloak e **si perdono se viene ricreato**.

## Conseguenze

- Chi lavora non rientra più ogni 5 minuti: finché la pagina resta aperta, di norma si rientra una volta ogni 8 ore.
- Entrano in gioco un amministratore e un'attesa: un nuovo utente non può fare nulla finché non riceve un ruolo.
- Un ruolo tolto dalla console ha effetto sui servizi solo con il token successivo.
- La sessione è condivisa fra le schede dello stesso browser. Uscire da una chiude anche le altre, che lo scoprono al rinnovo successivo.
- Se la risposta a un rinnovo si perde, il refresh token risulta già usato: la sessione finisce con un avviso. È il prezzo del token monouso. Ritentare con un token già usato la fa finire **in tutte le schede dello stesso browser**, perché Keycloak tratta il riuso come possibile furto e scollega l'applicazione dalla sessione. *Scartata:* ammettere un riuso, perché indebolirebbe la garanzia.
- L'uso singolo del refresh token vale per tutto il realm, quindi anche per i token ottenuti con Postman. La configurazione del suo client non cambia.
- Le prove automatiche usano provider simulati: non dimostrano il comportamento dei veri Google e GitHub, che richiede un accesso reale.
- Servizi Spring, contratti, client Postman e versione di Keycloak, 26.8.2, restano invariati.

### Punti dell'ADR-0006 superati

Questa decisione sostituisce tre punti dell'[ADR-0006](0006-base-frontend-proposta.md#sessione-scadenza-e-uscita): nessun rinnovo, nessuna revoca all'uscita, 401 e scadenza che eliminano la sessione e la pagina. Restano validi utente e token in memoria, assenza di `offline_access`, PKCE, uscita tramite Keycloak, nessun login o reinvio automatico dopo un 401.

## Perimetro escluso

- Quanto elencato nel [confine con TSK-15](#8-confine-con-tsk-15).
- Altri provider, registrazione autonoma con password, recupero della password e server di posta.
- Schermate di ProtoForge per gestire utenti e ruoli: si usa la console di Keycloak.
- Revoca immediata dei token di accesso già emessi.
- Conservazione della sessione dopo il ricaricamento della pagina: resta il passaggio rapido da Keycloak previsto dall'ADR-0006.
