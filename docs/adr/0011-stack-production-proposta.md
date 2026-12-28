---
stato: accettata
aggiornato: 2026-12-28
---
# ADR-0011 — Nginx e stack completo in Compose production

Stato: **Accettata** da Federico il 27 dicembre 2026, secondo la [procedura](../tasks/README.md#revisione-indipendente) che consente a uno dei due componenti di accettare una decisione. Davide non ha partecipato: è informato nella PR della preparazione e questo documento non gli attribuisce accordi o verifiche.
Attività: [TSK-15](../tasks/TSK-15-stack-production.md), fase 8 «Webapp completa».
Base documentale: main `1a29db2e707135cf4bf371e735174ebe34caf4ab`.

## Contesto

Oggi ProtoForge si avvia a pezzi. Compose accende PostgreSQL, RabbitMQ e Keycloak; i quattro servizi Java e il frontend si lanciano a mano, ciascuno dalla propria finestra. Va bene per sviluppare, ma non è quello che chiede [R06](../requirements/README.md): frontend, ingresso e servizi in Compose, in modalità production, avviabili in modo ripetibile sul portatile del team.

Lo stack di sviluppo ha inoltre scorciatoie che non possono uscire da lì: password pubbliche scritte nella repository, utenti di prova con ruoli, Keycloak in modalità di sviluppo, traffico in HTTP. L'[ADR-0010](0010-accesso-completo-proposta.md#8-confine-con-tsk-15) ha lasciato a questo task proprio questi punti.

«Production» qui significa **configurazione da produzione eseguita su un portatile**, per la dimostrazione e la discussione. Non significa un sistema pubblicato su Internet.

Termini usati qui:

- **Ingresso:** il solo programma a cui il browser si collega. Riceve ogni richiesta e la passa al componente giusto. Qui è Nginx.
- **Immagine:** pacchetto pronto da eseguire, con il programma e tutto ciò che gli serve. Un **container** è un'immagine in esecuzione.
- **Certificato:** documento che permette al browser di usare HTTPS e di riconoscere il sito. Lo firma un'**autorità**, di cui il browser si fida.
- **Segreto:** password o chiave che non deve comparire nella repository, nei log o nelle immagini.
- **Emittente:** l'indirizzo che Keycloak scrive nel token per dire «l'ho firmato io». I servizi lo confrontano con quello atteso.
- **Realm, provider, token:** come nell'[ADR-0010](0010-accesso-completo-proposta.md#contesto).
- **Console:** pagina di amministrazione di Keycloak.

## Decisione accettata

### 1. Ruoli

Federico è autore, Davide revisore. Se Davide non è disponibile, rivede Federico in una sessione separata, e la revisione si registra come tale.

*Motivo.* Il task prosegue anche se una persona manca, e resta scritto chi ha verificato che cosa.

*Scartate.* **Attendere sempre Davide**: fermerebbe un requisito obbligatorio. **Nessuna revisione**: la [procedura](../tasks/README.md#revisione-indipendente) la richiede sempre.

*Conseguenza.* Scheda e registro dicono, per ogni PR, chi ha rivisto e in quale forma.

### 2. Indirizzo e HTTPS

L'indirizzo è **`https://localhost`**. Il certificato si crea con **mkcert**, uno strumento che genera un'autorità locale e la fa riconoscere al browser, **su ciascun PC**. La chiave dell'autorità locale non lascia il PC.

Le applicazioni Google e GitHub sono **nuove**, separate da quelle dello stack locale.

*Motivo.* Il browser mostra una connessione valida, senza avvisi da scavalcare durante la discussione. Google rifiuta gli indirizzi di ritorno con nomi non pubblici diversi da `localhost`, quindi un nome inventato come `protoforge.local` impedirebbe l'accesso con Google. Applicazioni separate evitano che un segreto dello stack locale apra quello production.

*Scartate.* **Certificato autofirmato**: il browser avvisa a ogni accesso e abitua a ignorare un avviso serio. **Dominio pubblico**: richiede acquisto, DNS e rinnovo per un sistema che gira su un portatile.

*Conseguenze.* Ogni PC ha certificato e autorità propri, da creare una volta. Chi possiede la chiave dell'autorità può impersonare qualunque sito su quel PC: non si copia, non si invia e non entra nella repository. Una copia del certificato non è riconosciuta sull'altro PC. HTTPS su `localhost` non deve obbligare il browser a usarlo sempre: l'intestazione HSTS, che Keycloak invia da solo, va **tolta** nei realm `master` e `protoforge` e fermata da Nginx, altrimenti può impedire lo sviluppo in HTTP sullo stesso nome.

### 3. Ingresso

Nginx è l'**unico ingresso degli utenti**. Serve il frontend, inoltra le API di Produzione, Qualità e Manutenzione e pubblica il login di Keycloak sotto **`/identity`**.

Restano interni Magazzino, database, broker, salute e metriche. La console di Keycloak sta su una **porta locale separata**.

*Motivo.* Una sola origine per pagina, API e login evita permessi fra siti diversi, e una sola porta da controllare riduce ciò che si può raggiungere per errore. Il percorso non è `/auth` perché il frontend usa già `/auth/callback` per il ritorno dal login. Magazzino resta interno perché il browser non lo chiama mai: lo chiama solo Produzione.

*Scartate.* **Chiudere solo i percorsi noti di amministrazione**: basta una forma non prevista dell'indirizzo per aggirare il divieto. **Console sull'ingresso**: metterebbe l'amministrazione alla portata di chiunque raggiunga l'applicazione. **Keycloak su porta propria**: aggiunge una seconda origine e un secondo ingresso per gli utenti.

Di Keycloak l'ingresso apre **soltanto** `/identity/realms/protoforge/` e `/identity/resources/`, cioè le pagine di accesso e i loro file. A ogni altro percorso sotto `/identity` risponde 404.

*Conseguenze.* Le letture dirette di Magazzino con il ruolo `inventory` non sono raggiungibili dall'ingresso: restano una funzione dello stack di sviluppo. Un elenco di ciò che è aperto protegge anche dai percorsi a cui non si è pensato, mentre un elenco di divieti lascia passare ciò che dimentica. Che quei due percorsi bastino per accesso, provider, rinnovo e uscita **è da provare**: se ne serve un altro, si aggiunge scrivendone il motivo. Restano quindi chiusi la console e il realm `master`, quello degli amministratori. Di conseguenza l'indirizzo di `master` deve puntare alla porta della console: altrimenti il suo login passerebbe dall'ingresso, che lo nega, e la console non si aprirebbe. L'impostazione deve essere **automatica alla prima accensione** e, da lì in poi, **non dipendere dall'amministratore iniziale**, che viene eliminato; il modo si sceglie e si prova nella PR B, secondo i [punti tecnici](../tasks/TSK-15-stack-production.md#console-di-amministrazione).

### 4. Keycloak

Keycloak gira in modalità **`start`**, non `start-dev`, con **database e ruolo propri** su PostgreSQL. Il realm è nuovo, **`protoforge`**, senza utenti e senza client Postman. Si importa **solo se manca**. Le durate di token e sessione sono quelle dell'[ADR-0010](0010-accesso-completo-proposta.md#4-rinnovo).

L'amministratore iniziale è **temporaneo**: Federico crea il proprio, elimina il primo e assegna i ruoli dalla console.

*Motivo.* Oggi utenti, ruoli e collegamenti si perdono se il container viene ricreato: con un database proprio restano. Le password degli utenti di prova sono pubbliche e chiunque le conosca potrebbe collegare il proprio account a un utente con ruoli. Importare solo se manca evita che un riavvio cancelli il lavoro dell'amministratore.

*Scartate.* **Amministratore iniziale fisso**: una credenziale che nasce in un file resterebbe valida per sempre. **Utenti dimostrativi**: riporterebbero in production le password pubbliche.

*Conseguenze.* Eliminato l'amministratore iniziale, lo stack deve potersi fermare, riavviare e ricreare con gli stessi volumi senza la sua password e senza farlo ricomparire. Vale anche per le impostazioni automatiche del realm `master`: indirizzo della console e rimozione di HSTS. Al primo avvio nessuno può lavorare: Federico entra, poi si assegna i ruoli. Una modifica al file del realm non raggiunge uno stack già avviato: si applica dalla console o con uno script. I database diventano cinque sullo stesso server, ciascuno con il proprio ruolo.

### 5. Segreti

I segreti stanno in **file ignorati da Git**, che i container leggono **come file**. Uno script genera quelli interni, cioè password di database e broker e segreto fra Produzione e Magazzino, **senza mostrarli**. Federico inserisce la password dell'amministratore iniziale e, se vuole i provider, le credenziali Google e GitHub.

Un **controllo preliminare** impedisce l'avvio se manca o ha un valore di prova:

- un segreto interno;
- il certificato, con la sua chiave;
- **alla prima accensione**, la password dell'amministratore iniziale. Dopo non serve più.

Le credenziali **Google e GitHub sono facoltative**. Senza, lo stack parte e la pagina di accesso non mostra i pulsanti, come nell'[ADR-0010](0010-accesso-completo-proposta.md#3-credenziali-dei-provider). Le controlla lo script dei provider, che rifiuta una coppia incompleta.

*Motivo.* Una variabile d'ambiente si legge con un semplice `docker inspect`; un file montato no. Generare i segreti interni toglie la tentazione di sceglierne di facili. Il controllo trasforma una dimenticanza in un rifiuto immediato e spiegato, invece che in uno stack acceso con password pubbliche.

*Scartate.* **Provider obbligatori per l'avvio**: chi verifica lo stack senza quelle credenziali, compresa la CI, non potrebbe accenderlo. **Tutto a mano**: lungo e facile da sbagliare. **Un solo file di variabili**: ogni container riceverebbe anche i segreti degli altri.

*Conseguenze.* Perdere i file significa non poter più aprire i database esistenti: fanno parte di ciò che va conservato. Keycloak non legge i segreti da file da solo: serve un adattamento, descritto nei [punti tecnici](../tasks/TSK-15-stack-production.md#segreti-e-file).

### 6. Immagini

Le immagini sono **sei**: i quattro servizi, Nginx con il frontend, Keycloak.

- Quelle dei servizi contengono il **JAR che ha superato i test nella stessa esecuzione della CI**, non uno ricompilato dopo.
- Girano tutte con un **utente non root**.
- L'etichetta è il **commit completo**; non si usa mai `latest`.
- Le PR **costruiscono senza pubblicare**. Solo `main` pubblica, su GitHub Container Registry, il registro di immagini di GitHub.

I pacchetti sono **pubblici**, e la scelta **non è reversibile**. *Corretto il 28 dicembre 2026:* il testo iniziale diceva che nascono privati e che Federico li rende pubblici. Alla prima pubblicazione sono risultati **già pubblici**, senza passaggi manuali. La [documentazione di GitHub](https://docs.github.com/en/packages/managing-github-packages-using-github-actions-workflows/publishing-and-installing-a-package-with-github-actions#default-permissions-and-access-settings-for-packages-modified-through-workflows) lo spiega: un pacchetto creato da un workflow con il suo token eredita la visibilità della repository, che qui è pubblica.

*Motivo.* Dall'etichetta si risale al codice esatto, e ciò che si prova è ciò che si esegue. Le immagini pubbliche si scaricano sui due PC senza credenziali; il codice è già pubblico e le immagini non contengono segreti.

*Scartate.* **Compilazione nel Dockerfile**: produrrebbe un secondo JAR, diverso da quello provato. **Immagini solo locali**: non sarebbero riconducibili alla CI e ogni PC dovrebbe costruirle.

*Conseguenze.* Un'immagine è pubblica **nel momento in cui viene pubblicata**: nessun passaggio manuale separa le due cose. Il controllo dei segreti va quindi fatto sempre **prima**, come fa già la CI, dove `publish` parte solo dopo la prova delle immagini. Un segreto finito per errore in un'immagine pubblica va considerato compromesso: si sostituisce, cancellare l'immagine non basta. PostgreSQL e RabbitMQ non sono fra le sei: si usano le immagini ufficiali, con versione fissata.

### 7. Compose

Lo stack production ha un **file proprio e completo**. `infra/compose.yaml` e il realm locale **non cambiano**.

Comprende reti interne, porte solo su `127.0.0.1`, controlli di salute, riavvio automatico, limiti di memoria, volumi e un backup con **ripristino provato**. La CI controlla che le versioni di PostgreSQL, RabbitMQ e Keycloak **coincidano** con quelle dello stack locale.

*Motivo.* Un file che si legge da solo dice esattamente che cosa parte, e nessuna comodità di sviluppo può entrarci per eredità. Il controllo in CI evita l'unico svantaggio di due file: sviluppare su una versione e dimostrare su un'altra.

*Scartate.* **Estensione del file locale**: porterebbe con sé password predefinite e porte aperte, da ricordarsi di togliere. **Base comune ai due**: cambierebbe lo stack di sviluppo, che funziona e da cui dipendono guida, prove e CI.

*Conseguenze.* Un aggiornamento di versione si fa in due file. Con il riavvio automatico lo stack si riaccende insieme a Docker, finché non lo si ferma con `stop`.

### 8. Memoria

Prima di decidere, i componenti sono stati avviati insieme sul PC Linux in una prova usa e getta. Nessun container è stato chiuso o riavviato e sotto carico tutti insieme ne occupavano circa 2,3 GiB, ma **la soglia fissata prima della prova non è stata superata**, cioè secondo quel criterio la prova non è riuscita: lo swap del PC, cioè lo spazio su disco usato quando la memoria scarseggia, è cresciuto di oltre 1 GiB contro un massimo di 512 MiB. Numeri, condizioni e motivo del nuovo criterio sono nella [scheda](../tasks/TSK-15-stack-production.md#memoria-misurata). Federico ha deciso di procedere con i limiti di partenza seguenti.

| Container | Limite di partenza | Picco misurato, nei due giri | Perché |
| --- | --- | --- | --- |
| Produzione | 512 MiB | 393 con limite 512; 373 con limite 384 | A 384 il margine è di soli 11 MiB |
| Qualità | 512 MiB | 366; 332 | Stesso limite per i quattro servizi |
| Manutenzione | 512 MiB | 360; 313 | Come sopra |
| Magazzino | 512 MiB | 294; 279 | Come sopra |
| Keycloak | 1024 MiB | 770; 714 | Limite provato |
| RabbitMQ | 512 MiB | 246; 222 | Limite provato |
| PostgreSQL | 384 MiB | 228; 172, con limite 256 | Margine più ampio; **il nuovo limite non è ancora provato** |
| Nginx | 128 MiB | 56; 58, con limite 64 | Margine più ampio; **il nuovo limite non è ancora provato** |

La somma è **4 GiB**. È un tetto, non il consumo. Nei servizi Java la memoria dei dati, lo heap, è al massimo metà del limite: `-XX:MaxRAMPercentage=50`.

Lo stack production **vieta lo swap ai container**.

Il criterio per lo stack definitivo è: tutti i container sani; nessuno chiuso per memoria o riavviato; almeno 1,5 GiB disponibili sul PC sotto carico; **nessun evento di memoria esaurita** nei contatori di ogni container durante il carico. Si registrano anche il margine fra picco e limite e lo swap del PC, che però non decidono.

Se un PC non regge, si procede **in quest'ordine**: ridurre la memoria di Java, chiudere altre applicazioni, usare l'altro PC. **Nessun servizio si toglie senza una decisione di Federico.** Ridurre la memoria di Java significa provare un valore intermedio o una percentuale più bassa e misurare di nuovo: 384 MiB è già scartato.

*Motivo.* I quattro servizi sono un requisito obbligatorio: la memoria si trova altrove. Un limite per container impedisce che un componente che consuma troppo fermi tutto il PC. Senza swap, un container che supera il limite si interrompe subito e si vede, invece di rallentare tutto il PC. Il criterio guarda i container perché lo swap del PC comprende ogni altra applicazione aperta e non dice se lo stack ha memoria a sufficienza.

*Scartate.* **Swap dei container pari a zero come criterio**: con lo swap vietato sarebbe soddisfatto per costruzione e non dimostrerebbe nulla; lo sostituiscono i contatori di memoria esaurita. **Nessun limite**: un errore in un servizio diventerebbe un blocco del portatile. **Limiti stimati senza misura**: il primo superamento chiuderebbe un container durante la dimostrazione. **384 MiB per i servizi Java**: Produzione è arrivata a 373.

*Limiti della misura.* JAR montati in un'immagine Java generica, non le immagini definitive; un solo PC, Linux; carico leggero; altre applicazioni aperte. La prova che conta è quella dello stack definitivo, un [criterio della PR B](../tasks/TSK-15-stack-production.md#pr-b--stack-completo). Windows non è stato misurato.

### 9. Dati

Un **comando esplicito** carica le scorte una sola volta. Le commesse si preparano **dal browser**; poi un backup diventa il punto di partenza della dimostrazione.

*Motivo.* Le scorte non hanno una schermata, quindi serve un comando; il caricamento esistente rifiuta già un database non vuoto. Le commesse create dal browser passano dalle stesse regole di quelle vere, e prepararle è anche una prova.

*Scartate.* **Script che crea le commesse**: dimostrerebbe lo script, non l'applicazione, e avrebbe bisogno di un utente con password. **Partenza da zero**: la discussione comincerebbe da un sistema vuoto.

*Conseguenza.* Ogni prova generale può ripartire dallo stesso punto, ripristinando il backup in un progetto nuovo. Il progetto ripristinato usa le **stesse porte**: prima di avviarlo l'originale si ferma con `stop`, e resta invariato.

### 10. Prove

La **CI** avvia lo stack completo con segreti e certificato usa e getta: login, commessa, riserva, evento verso Qualità, riavvio, rifiuto dei valori di prova.

Sui **due PC** si provano certificato, memoria, riavvio, backup e browser automatizzato nella revisione; su Windows le prove le svolge Davide, oppure si dichiarano non eseguite. A **Federico** restano accessi reali, console e giudizio sulle schermate.

*Motivo.* Uno stack con molti pezzi si rompe facilmente a distanza: la CI lo riavvia da zero a ogni modifica. Account reali, certificato riconosciuto dal browser e memoria di un portatile non si possono provare lì.

*Scartate.* **Solo prove manuali**: si ripetono di rado. **Credenziali reali in CI**: la repository è pubblica.

*Conseguenza.* Ogni PR richiede un job in più, che dura qualche minuto.

### 11. Ruolo «operatore»

Il ruolo «operatore» **si toglie dal disegno**. L'operatore è una **persona dell'anagrafica** assegnata a una lavorazione, non un utente che entra in ProtoForge.

*Motivo.* L'[architettura](../architecture.md#accesso) lo elencava fra i ruoli, ma nessuna storia gli assegna un'azione: [US02](../requirements/US02.md) e il [contratto della pianificazione](../../contracts/work-planning/README.md) lo trattano come una risorsa da scegliere, al pari di una macchina, e il completamento lo registra chi ha il ruolo `production`.

*Scartate.* **Realizzare il ruolo**: servirebbero schermate e regole che nessun requisito chiede. **Lasciarlo nel disegno**: R07 resterebbe aperto per una cosa che non si intende fare.

*Conseguenze.* I ruoli previsti sono quattro, `production`, `quality`, `maintenance` e `inventory`, e sono tutti realizzati. Architettura e R07 si correggono con questa preparazione; la presentazione si allinea con TSK-20.

## Conseguenze generali

- Lo stack di sviluppo e quello production convivono con progetti, porte, volumi, realm e applicazioni dei provider distinti. Con la memoria di questi PC conviene tenerne acceso uno solo.
- Il frontend non può più avere indirizzi fissi: li ricava dalla pagina, così la stessa immagine vale anche a un altro indirizzo.
- Nascono operazioni manuali da fare una volta per PC: certificato, segreti, amministratore e, se si vogliono Google e GitHub, provider.
- Servizi, API e contratti non cambiano comportamento: cambia la configurazione.
- La decisione non certifica l'implementazione, che è l'esecuzione di TSK-15.

## Perimetro escluso

- Kubernetes, che è TSK-17, e deploy automatico, non deliberato.
- Osservabilità, TSK-19, e resilienza, TSK-21.
- Nuove API e nuovi contratti.
- Pubblicazione su Internet, dominio pubblico, più copie dello stesso servizio.
