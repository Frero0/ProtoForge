---
stato_documento: conclusa
aggiornato: 2026-12-31
---
# TSK-15 — Nginx e stack completo in Compose production

## Risultato e riferimenti

TSK-15 completa la fase 8 «Webapp completa» della [sequenza](../project-sequence.md#8--webapp-completa). Porta avanti [R06](../requirements/README.md), che chiede frontend, ingresso e servizi in Compose in modalità production, e la parte production di [R07](../requirements/README.md).

Al termine, su un PC preparato una volta, **un solo comando** avvia tutto ProtoForge. La persona apre `https://localhost`, entra con Google o GitHub e percorre [US02](../requirements/US02.md) e [US03](../requirements/US03.md) dal browser. Dopo un riavvio ritrova dati, utenti e ruoli. Se un segreto necessario manca o è rimasto quello di prova, lo stack si rifiuta di partire e dice quale. Google e GitHub sono facoltativi.

Termini usati qui:

- **Ingresso, immagine, container, certificato, segreto, emittente, console:** come nell'[ADR-0011](../adr/0011-stack-production-proposta.md#contesto).
- **Volume:** spazio su disco che Docker conserva anche quando il container viene eliminato e ricreato.
- **Rete interna:** rete di Docker raggiungibile solo dai container che ne fanno parte.
- **Controllo di salute:** domanda che Docker ripete a un container per sapere se è pronto. Un container **sano** ha risposto.
- **Service account:** identità con cui un programma, e non una persona, chiede un token a Keycloak. Produzione ne usa una per chiamare Magazzino. Il **soggetto** è il suo identificativo nel token.
- **HSTS:** intestazione con cui un sito dice al browser «d'ora in poi usa solo HTTPS con me».
- **Outbox, DLQ:** come nell'[ADR-0008](../adr/0008-qualita-eventi-proposta.md): eventi salvati e non ancora pubblicati; coda dei messaggi non elaborabili.

Riferimenti: [ADR-0011](../adr/0011-stack-production-proposta.md) per questo task; [ADR-0010](../adr/0010-accesso-completo-proposta.md) per accesso, durate e provider; [ADR-0008](../adr/0008-qualita-eventi-proposta.md) per il broker; [seguiti di TSK-14](TSK-14-accesso-completo.md#seguiti).

Responsabile e autore **Federico**. Assegnazione e stato autorevoli nel [registro](BOARD.md). Preparazione, PR A e PR B sono integrate con le PR #51, #52 e #54: TSK-15 è **Conclusa** nella [presente registrazione](#chiusura-documentale--29-dicembre-2026).

## Ambito

L'esecuzione, dopo l'integrazione della preparazione, è divisa in **due PR applicative**.

| PR | Contenuto |
| --- | --- |
| **A** | Immagini dei quattro servizi, di Nginx con il frontend e di Keycloak; configurazione production di servizi e frontend; costruzione in CI e pubblicazione da `main` |
| **B** | Configurazione completa di Nginx e di Keycloak, realm `protoforge`, segreti e controllo preliminare, file Compose production, prova completa in CI, backup e ripristino, guida |

Segue la chiusura documentale. Le PR aggiornano anche la [guida di sviluppo](../development.md) e i documenti di stato.

## Esclusioni

La preparazione modifica soltanto documenti. L'esecuzione esclude:

- quanto l'ADR-0011 lascia [fuori dal perimetro](../adr/0011-stack-production-proposta.md#perimetro-escluso): Kubernetes, deploy automatico, osservabilità, resilienza, nuove API e contratti;
- modifiche a `infra/compose.yaml`, al realm locale e al client Postman;
- utenti dimostrativi e collection Postman sullo stack production;
- schermate nuove, compresa la gestione di utenti, ruoli o scorte.

## Dipendenze e decisioni

TSK-07 e TSK-09–TSK-14 sono Concluse: CI, quattro servizi, schermate e accesso con provider sono disponibili. Gli accessi reali richiedono le applicazioni che crea Federico; il resto procede anche senza.

Le undici decisioni sono accettate da Federico il 27 dicembre 2026, con decorrenza dall'integrazione di questa preparazione. Davide non vi ha partecipato: ne è informato nella PR e può proporre modifiche anche dopo il merge, secondo la [procedura](README.md#revisione-indipendente). Motivi, alternative scartate e conseguenze sono nell'ADR.

| N. | Tema | In breve | Dettaglio |
| --- | --- | --- | --- |
| 1 | Ruoli | Federico autore, Davide revisore; se manca, Federico in sessione separata, registrata come tale | [ADR-0011 §1](../adr/0011-stack-production-proposta.md#1-ruoli) |
| 2 | Indirizzo e HTTPS | `https://localhost`, certificato mkcert per ciascun PC, applicazioni dei provider nuove | [§2](../adr/0011-stack-production-proposta.md#2-indirizzo-e-https) |
| 3 | Ingresso | Solo Nginx; login sotto `/identity`, con due soli percorsi aperti; console su porta locale separata | [§3](../adr/0011-stack-production-proposta.md#3-ingresso) |
| 4 | Keycloak | `start`, database proprio, realm `protoforge` senza utenti, amministratore iniziale temporaneo | [§4](../adr/0011-stack-production-proposta.md#4-keycloak) |
| 5 | Segreti | File ignorati da Git, generati da uno script, con controllo preliminare; credenziali dei provider facoltative | [§5](../adr/0011-stack-production-proposta.md#5-segreti) |
| 6 | Immagini | Sei, dal JAR provato, non root, etichetta uguale al commit, pubblicate solo da `main` | [§6](../adr/0011-stack-production-proposta.md#6-immagini) |
| 7 | Compose | File separato e completo; stack locale invariato | [§7](../adr/0011-stack-production-proposta.md#7-compose) |
| 8 | Memoria | [Limiti di partenza](#limiti-di-partenza) dalla misura; prova definitiva nella PR B; nessun servizio si toglie senza Federico | [§8](../adr/0011-stack-production-proposta.md#8-memoria) |
| 9 | Dati | Scorte con un comando, commesse dal browser, poi backup | [§9](../adr/0011-stack-production-proposta.md#9-dati) |
| 10 | Prove | Stack completo in CI; due PC; accessi reali a Federico | [§10](../adr/0011-stack-production-proposta.md#10-prove) |
| 11 | Ruolo «operatore» | Tolto dal disegno: è una persona dell'anagrafica, non un utente | [§11](../adr/0011-stack-production-proposta.md#11-ruolo-operatore) |

### Scelte d'autore

Non sono decisioni di Federico: sono proposte della preparazione, da guardare nella revisione. L'esecuzione può cambiarle annotando il motivo.

- **Porte:** ingresso su 443, la porta normale di HTTPS, così l'indirizzo resta `https://localhost`; console su 9443. Entrambe solo su `127.0.0.1`.
- **Nomi:** progetto Compose `protoforge-production`, file in `infra/production/`, client del frontend `protoforge-frontend`, immagini `ghcr.io/frero0/protoforge-<componente>`.
- **Versione da avviare:** il commit si indica in modo esplicito. Se manca, lo stack non parte: non esiste un valore predefinito.
- **Immagini prima del merge della PR B:** per prove e revisione si costruiscono **in locale dal branch**, con gli stessi Dockerfile e l'etichetta del commit del branch. Non si pubblicano mai e non valgono come prova definitiva. I passi sono in [Revisione e Windows](#revisione-e-windows).
- **HTTP sulla porta 80:** non si apre. Chi scrive `http://localhost` non trova ProtoForge.
- **API sconosciute:** l'ingresso risponde 404 a ogni `/api/` diversa dalle tre previste, Magazzino compreso, invece di restituire la pagina del frontend.

### Scelte confermate da Federico per la PR B — 28 dicembre 2026

Confermate alla [presa in carico](#piano-dellincaricato). Precisano l'ADR-0011 senza cambiarlo.

| N. | Scelta | Motivo |
| --- | --- | --- |
| 1 | **Un solo programma** in Python, senza librerie esterne, uguale su Linux e Windows. Comandi per preparare i segreti, controllare, avviare, vedere lo stato, fermare e caricare le scorte; backup e ripristino si aggiungono in B6. L'avvio esegue **sempre** prima il controllo | Python serve già per gli altri strumenti della repository. Un programma solo evita due script, uno per sistema, che col tempo si comportano diversamente, e toglie la possibilità di avviare saltando il controllo |
| 2 | Lo stack definitivo si chiama `protoforge-production`; il nome si può cambiare per prove e ripristini | Il nome decide container e volumi: con un nome diverso una prova non può toccare i dati veri, e un ripristino nasce accanto all'originale |
| 3 | Il commit delle immagini si indica in modo **esplicito** e resta registrato per gli avvii successivi. Nessun valore predefinito come `latest` | Si sa sempre quale codice gira. Registrarlo evita di ricopiarlo a ogni avvio e di accendere per errore una versione diversa sugli stessi dati |
| 4 | Console su `https://localhost:9443`, attraverso Nginx, con lo stesso certificato dell'ingresso. La porta 80 non si apre | Un solo programma riceve le connessioni del browser: intestazioni, HSTS e percorsi si controllano in un punto solo, e basta un certificato. Senza la porta 80 nessuno usa per errore la versione non protetta |
| 5 | La configurazione di `master` si riconosce dal suo **stato reale**, non dall'esistenza di un volume. A ogni avvio si controlla dall'esterno, senza credenziali, se l'indirizzo della console è impostato e HSTS è assente. Se manca si applica con l'amministratore iniziale; se manca e la sua password non c'è, l'avvio fallisce e lo spiega | Un volume può esistere anche dopo una prima accensione interrotta a metà. Guardando lo stato reale basta ripetere il comando, e dopo l'eliminazione dell'amministratore iniziale nessun avvio ne ha più bisogno |
| 6 | [AC15-34](#pr-b--stack-completo): la CI confronta le **versioni** di PostgreSQL, RabbitMQ e Keycloak. L'impronta di Keycloak è fissata solo nell'immagine production, perché `infra/compose.yaml` non cambia. La [differenza di ricostruzione](#limiti-e-prove-non-eseguite) resta documentata e non fa fallire la CI | La stessa versione può essere ricostruita con aggiornamenti del sistema di base. Pretendere la stessa impronta obbligherebbe a cambiare lo stack di sviluppo, che la [decisione 7](../adr/0011-stack-production-proposta.md#7-compose) lascia invariato |

## Punti tecnici

Tre livelli di certezza, da non confondere:

- **Letto:** visto nel codice di `1a29db2` o nella documentazione ufficiale.
- **Provato nella misura:** osservato il 27 dicembre 2026 nella [prova usa e getta](#preparazione-documentale--27-dicembre-2026), con JAR montati e configurazione provvisoria. Non è una prova dello stack definitivo.
- **Da provare:** l'esecuzione lo dimostra o si ferma.

### Frontend

- **Indirizzi fissi.** *Letto.* `frontend/src/auth/oidc.ts` contiene `http://localhost:5173`, `http://localhost:8180/realms/protoforge-local` e il client `protoforge-frontend-local`. In production origine ed emittente si ricavano dall'indirizzo della pagina, con percorso `/identity` e realm `protoforge`; in sviluppo restano quelli attuali.
- **Stessa immagine, altro indirizzo.** *Da provare.* Nessun indirizzo deve entrare nei file compilati: la prova apre la stessa immagine a un'origine diversa e controlla dove manda il login.
- **Le API usano già l'origine della pagina.** *Letto.* `api/client.ts` rifiuta altre origini: l'ingresso unico non richiede modifiche.
- **Collegamenti diretti e ricaricamento.** *Letto.* Le pagine esistono solo nel browser: per un percorso come `/commesse/…` Nginx deve restituire `index.html`. Per un file mancante o un'API sconosciuta deve invece rispondere 404.

### Servizi

- **Ascolto.** *Provato nella misura.* I servizi ascoltano su `127.0.0.1`, che in un container non è raggiungibile dagli altri. Le variabili `PRODUCTION_ADDRESS`, `INVENTORY_ADDRESS`, `QUALITY_ADDRESS` e `MAINTENANCE_ADDRESS` esistono già: con `0.0.0.0` funzionano senza modifiche al codice. Il valore predefinito resta quello di oggi.
- **Emittente pubblico, chiavi dalla rete interna.** *Provato nella misura.* Il servizio verifica l'emittente pubblico, ma scarica le chiavi di Keycloak dall'indirizzo interno: basta impostare insieme `issuer-uri` e `jwk-set-uri`, senza toccare il codice. Su **Produzione** il token giusto è accettato con 200; uno firmato con la **stessa chiave** ma con altro emittente è rifiutato con 401, «The iss claim is not valid». Dal container l'indirizzo pubblico non era raggiungibile, quindi le chiavi arrivavano dalla rete interna. *Da provare* il rifiuto su Magazzino, Qualità e Manutenzione: è AC15-06.
- **Protocollo nelle risposte 401.** *Provato nella misura.* L'intestazione `WWW-Authenticate` riporta un indirizzo con `http://` anche se la richiesta è arrivata in HTTPS, perché il servizio non conosce il protocollo dell'ingresso. Il frontend non la usa; l'esecuzione decide se correggerla e lo annota.
- **Token fra Produzione e Magazzino.** *Provato nella misura.* Produzione lo chiede a Keycloak sull'indirizzo interno; il token porta comunque l'emittente pubblico, perché l'indirizzo di Keycloak è fissato, e Magazzino lo accetta.
- **Timeout del database.** *Letto.* `connectTimeout`, `socketTimeout` e `cancelSignalTimeout` stanno **dentro** l'indirizzo JDBC predefinito. Chi cambia `PRODUCTION_DB_URL` e simili li perde senza alcun avviso: vanno riscritti nel nuovo indirizzo e controllati.
- **Valori di prova come predefiniti.** *Letto.* In `application.properties` ogni password mancante diventa quella pubblica dello sviluppo. In production il servizio non si collegherebbe, ma l'errore sarebbe oscuro: per questo il controllo preliminare viene prima.

### Nginx

- **Servizio non raggiungibile.** *Letto.* Il frontend riconosce il caso dall'intestazione `X-ProtoForge-Proxy-Error: unavailable`. Il proxy di sviluppo risponde 502 con questa intestazione e con `PRODUCTION_UNAVAILABLE`, `QUALITY_UNAVAILABLE` o `MAINTENANCE_UNAVAILABLE` nel corpo. Nginx deve fare lo stesso quando l'errore è **suo**: servizio spento, connessione caduta, risposta non arrivata.
- **Errori dei servizi invariati.** *Da provare.* Un 503 `DATABASE_UNAVAILABLE` prodotto dal servizio deve passare com'è, con corpo e tipo originali e **senza** l'intestazione. Nginx non deve quindi intercettare gli errori che riceve.
- **Nessuna ripetizione.** *Letto nella documentazione.* Nginx può riprovare da solo una richiesta su un altro indirizzo del servizio, e considera ripetibili anche i PUT. I comandi di ProtoForge hanno già regole proprie sull'esito incerto: la ripetizione va disattivata.
- **Container ricreati.** *Da provare.* Un container ricreato può cambiare indirizzo interno. Nginx, di norma, risolve i nomi solo all'avvio: deve chiederli di nuovo al DNS di Docker, altrimenti resterebbe collegato a un indirizzo morto.
- **HSTS.** Non basta non aggiungerlo: **Keycloak lo invia da solo**, con durata di un anno e sottodomini compresi, anche attraverso Nginx. L'invio è *provato nella misura*; l'effetto nel browser no. HSTS vale per il nome, qualunque sia la porta: può quindi rompere lo sviluppo su `http://localhost:5173`. Va tolto in **entrambi i realm**, `master` e `protoforge`, e Nginx non deve farlo passare, né dall'ingresso né dalla porta della console. La prova deve controllare **le risposte di `/identity`**, non solo quelle del frontend.
- **Intestazioni verso Keycloak.** *Letto nella documentazione.* Nginx deve **sovrascrivere** le `X-Forwarded-*` ricevute dal browser, non aggiungersi: altrimenti chiunque potrebbe dichiarare un indirizzo falso.
- **Utente non root.** *Da provare.* L'immagine ufficiale parte come root: servono porte interne alte e cartelle scrivibili adatte.

### Keycloak

- **Percorso e salute.** *Provato nella misura.* Con `/identity` anche il controllo di salute sulla porta 9000 cambia: risponde `/identity/health/ready`, mentre `/health/ready` dà 404.
- **Immagine ottimizzata.** *Provato nella misura.* Database, salute e percorso si fissano costruendo l'immagine con `kc.sh build`; poi `start --optimized`. Indirizzi e credenziali restano impostazioni di avvio e non entrano nell'immagine.
- **Realm importato solo se manca.** *Letto nella documentazione.* Keycloak salta l'importazione se il realm esiste. È il comportamento voluto, ma significa che modificare il file non aggiorna uno stack esistente.
- **Uscita verso Internet.** *Letto.* Per completare un accesso Keycloak contatta Google e GitHub: non può stare soltanto su una rete senza uscita. I servizi e i database sì.
- **Due soli percorsi aperti.** L'ingresso inoltra soltanto `/identity/realms/protoforge/` e `/identity/resources/`, e risponde 404 a ogni altro percorso sotto `/identity`. *Letto nella documentazione:* dichiarare un indirizzo separato per la console non blocca le stesse API sull'indirizzo pubblico. *Da provare:* che i due percorsi bastino per accesso, provider, rinnovo e uscita. Se ne serve un altro, si aggiunge con il motivo.
- **Forme diverse dello stesso indirizzo.** *Da provare.* `admin`, `realms/master`, `health` e `metrics` vanno provati con e senza barra finale e con caratteri codificati, per esempio `%61dmin` o `..%2f`. Nginx sceglie la regola sull'indirizzo decodificato, ma può inoltrare quello originale: i due programmi non devono leggerlo in modo diverso.

#### Console di amministrazione

La console sta su una porta locale separata, tramite `hostname-admin`. La prova ha mostrato che **da solo non basta**.

- **Senza altra impostazione.** *Provato nella misura.* La pagina della console si apre sulla sua porta, ma il login del realm `master` passa dall'indirizzo pubblico. Con `master` chiuso dall'ingresso la console resta **vuota**.
- **Con l'indirizzo del realm `master` sulla porta della console.** *Provato nella misura.* L'attributo `frontendUrl` di `master` sposta lì tutto il login: la console si apre con un browser vero e nessuna richiesta arriva all'ingresso. L'emittente del realm dell'applicazione non cambia.
- **Automatico alla prima accensione.** *Da provare.* L'impostazione deve esserci **prima** che Federico apra la console, perché senza di essa non può entrare a farla. Il modo si sceglie nella PR B: per esempio il comando di avvio può scriverla tramite l'API di amministrazione sulla porta locale, che nella misura rispondeva già prima della modifica, oppure si può importare la configurazione del realm.
- **Senza l'amministratore iniziale.** *Da provare.* Dopo la prima accensione indirizzo di `master` e rimozione di HSTS dallo stesso realm restano nel database di Keycloak e **non dipendono più da quell'amministratore**. Gli avvii successivi possono controllarli dall'esterno, senza credenziali, ma non devono averne bisogno per riscriverli. Un avvio che usasse ogni volta la password iniziale fallirebbe appena l'account viene eliminato.
- **Perché un elenco di percorsi aperti.** *Provato nella misura:* con un elenco di divieti, una regola scritta solo con la barra finale lasciava passare `/identity/realms/master`. Aprendo soltanto i [due percorsi necessari](#keycloak), una dimenticanza chiude invece di aprire.

Nella prova il browser ha aperto la console e l'elenco utenti di `master`. La gestione del realm dell'applicazione dalla console resta da provare: è in AC15-25.

### Segreti e file

- **Chi legge i file da solo.** *Da provare.* Spring può caricare una cartella di file come proprietà e l'immagine di PostgreSQL accetta un file per la password dell'amministratore.
- **Script dei database.** *Letto.* Quelli in `infra/postgres/` ricevono le password dei ruoli applicativi da variabili: servono versioni production, più una per Keycloak.
- **Keycloak non legge segreti da file.** *Letto nella documentazione,* che offre variabili, file di configurazione o un archivio di chiavi Java. *Da provare:* un piccolo avvio che legge i file e passa i valori al solo processo, così non compaiono in `docker inspect`.
- **Permessi su Linux.** *Provato nella misura.* Compose monta i file dei segreti così come sono e **ignora** proprietario e permessi scritti nel file Compose, avvisando. Un file leggibile solo dal proprietario è negato all'utente non root del container; uno leggibile da tutti funziona. Si può tenere il file leggibile dentro una **cartella accessibile solo al proprietario**: sul PC gli altri utenti non vi entrano, il container sì. *Da provare* con le immagini definitive.
- **Permessi su Windows.** *Da provare.* Docker Desktop presenta i file con permessi propri: la prova Linux non dice nulla su Windows.
- **Controllo preliminare.** Blocca l'avvio per i segreti interni, il certificato con la sua chiave e, **solo alla prima accensione**, la password dell'amministratore iniziale: file mancanti, vuoti o uguali a un valore pubblico della repository. Controlla anche che le porte siano libere e nomina **tutto** ciò che non va, senza mostrare valori. Non guarda Google e GitHub.
- **Riconoscere la prima accensione.** *Da provare.* Il controllo deve distinguere uno stack nuovo da uno con dati, per esempio dall'esistenza del volume dei database.
- **File che può mancare.** *Da provare.* Compose può rifiutare un segreto il cui file non esiste: dopo la prima accensione la password iniziale non deve essere necessaria nemmeno per lui.

### RabbitMQ

- **Definizioni production.** *Letto.* `tools/development/rabbitmq-definitions.py` ricava dal contratto degli eventi utenti, permessi, code e collegamenti, ma con password pubbliche e sale fisso. Serve una variante che calcoli gli hash dai segreti generati, con sale casuale, e lasci identica la topologia. Il file che ne deriva è privato e ignorato da Git.
- **Controllo della topologia.** Va confrontata con il contratto, esclusi gli hash, come fa oggi `--check`.
- **Nome del nodo.** *Letto.* La cartella dei dati dipende dal nome della macchina: `hostname` resta fisso, altrimenti un container ricreato ripartirebbe vuoto pur avendo lo stesso volume.
- **Interfaccia di gestione.** Resta interna. Lo stato delle code si legge dall'interno del container.

### Identità fra Produzione e Magazzino

- **Situazione attuale.** *Letto.* Magazzino accetta Produzione solo se il token arriva dal client `protoforge-production-service` **e** ha il soggetto atteso, `INVENTORY_SERVICE_SUBJECT`. Oggi lo conosce soltanto dopo che lo script di preparazione ha creato il client in Keycloak e lo ha riletto.
- **Senza passaggi manuali.** *Da provare.* Lo script dei segreti genera in anticipo sia il segreto del client sia l'identificativo del service account, e il file del realm li riceve all'importazione. Servizi e Keycloak conoscono così gli stessi valori dal primo avvio. *Alternativa,* se l'importazione non conserva l'identificativo: leggerlo dopo il primo avvio, dentro lo stesso comando.
- **«Senza utenti».** Il service account è un'identità tecnica: il realm nasce comunque senza persone.

### Provider esterni

- **Script attuale.** *Letto.* `provision-identity-providers.py` accetta solo realm locali in HTTP. Va esteso all'indirizzo HTTPS della console, conservando il rifiuto di indirizzi non locali.
- **Facoltativi.** Senza credenziali lo stack parte e la pagina di accesso non mostra pulsanti, come nell'[ADR-0010](../adr/0010-accesso-completo-proposta.md#3-credenziali-dei-provider). *Letto:* lo script accetta un solo provider e rifiuta già una coppia incompleta, cioè un client ID senza segreto o viceversa.
- **Fuori dal file del realm.** I provider restano una configurazione separata, come vuole l'[ADR-0010](../adr/0010-accesso-completo-proposta.md#3-credenziali-dei-provider).
- **Amministratore usato.** Eliminato quello iniziale, lo script deve poter usare quello personale, senza password negli argomenti.
- **Certificato e Python.** *Da provare* su entrambi i sistemi: lo script deve fidarsi dell'autorità locale, non disattivare il controllo.

### Backup

- **Quando.** Prima si controlla che non ci siano eventi in attesa: outbox senza righe da pubblicare e code vuote. Un messaggio in una DLQ blocca il backup e viene segnalato, perché il broker non fa parte della copia. Poi si fermano i servizi, si ricontrolla e si copiano i **cinque** database.
- **Ripristino.** Solo in un **progetto nuovo**, mai sopra uno esistente. Usa le **stesse porte**, perché indirizzo e provider restano `https://localhost`: prima di avviarlo l'originale si ferma con `stop`, e resta invariato. Per tornare all'originale si ferma il ripristinato. Servono gli **stessi segreti**: il database di Keycloak contiene quello del client di Produzione.
- **Contenuto riservato.** La copia contiene email, segreti dei provider e chiavi di firma: file privato, ignorato da Git, mai allegato a una PR.

### CI e immagini

- **Stesso JAR.** Il job che esegue `verify` consegna il JAR; quello dell'immagine lo riceve e ne confronta l'impronta. Nessuna ricompilazione.
- **Permesso di pubblicare.** *Letto.* Oggi la CI ha solo lettura. La scrittura sui pacchetti va data **soltanto** al job che pubblica, che parte solo su `main` e solo se tutto il resto è verde.
- **Collegamento alla repository.** *Letto nella documentazione.* Le etichette standard `org.opencontainers.image.source` e `revision` indicano repository e commit.
- **Versioni coincidenti.** Un controllo confronta PostgreSQL, RabbitMQ e Keycloak fra `infra/compose.yaml`, file production e immagine di Keycloak.

## Memoria misurata

Prova usa e getta del 27 dicembre 2026: quattro servizi Java, Keycloak, PostgreSQL, RabbitMQ e Nginx accesi insieme sul PC Linux, due volte.

**Condizioni.** PC con circa 14,3 GiB di memoria e 4 GiB di swap, alla corrente. Servizi con `-XX:MaxRAMPercentage=50`, JAR di `1a29db2` montati in `eclipse-temurin:25-jre-noble`; Keycloak 26.8.2 ottimizzato in modalità `start` su PostgreSQL 18.7; RabbitMQ 4.4.2; Nginx 1.30.9. Swap vietato ai container. Carico: accesso con PKCE attraverso Nginx, commessa, riserva, assegnazione, completamento, evento ricevuto da Qualità, fermo ricevuto da Produzione, poi 10 minuti di letture da quattro lettori.

**Applicazioni aperte.**

- *Primo giro:* VS Code, altre applicazioni desktop non necessarie all'esame e un Chrome vuoto aperto per la prova, perché all'avvio non c'era un browser. Durante le letture è stato aperto anche Firefox: l'istante non è registrato, ma la memoria disponibile inizia a scendere dopo circa sette minuti dall'avvio.
- *Secondo giro:* VS Code, Firefox e le altre applicazioni desktop; alla fine era aperto anche Obsidian. Chrome era stato chiuso.

### Esito rispetto alla soglia iniziale

| Verifica | Soglia iniziale | Servizi a 512 MiB | Servizi a 384 MiB |
| --- | --- | --- | --- |
| Container sani | Tutti | 8 su 8 | 8 su 8 |
| Chiusi per memoria o riavviati | Nessuno | Nessuno | Nessuno |
| Memoria disponibile minima sul PC | Almeno 1536 MiB | 2480 MiB | 2972 MiB |
| **Crescita massima dello swap del PC** | Meno di 512 MiB | **1059 MiB**, da 0 | **1073 MiB**, da 1390 |
| Avvio completo | Da registrare | 33 s | 28 s |
| Letture eseguite, errori | Da registrare | 22.803, nessuno | 22.833, nessuno |

**La soglia iniziale non è stata superata, in nessuno dei due giri, per il solo swap.**

### Memoria per container

Valori in MiB. *Riposo* e *carico* sono mediane; il *picco* è il massimo registrato dal sistema, compresa la memoria usata per i file.

| Container | Limite nei due giri | Primo giro: riposo, carico, picco | Secondo giro: riposo, carico, picco |
| --- | --- | --- | --- |
| Produzione | 512; 384 | 270, 355, 393 | 241, 335, 373 |
| Qualità | 512; 384 | 256, 338, 366 | 246, 299, 332 |
| Manutenzione | 512; 384 | 243, 304, 360 | 220, 285, 313 |
| Magazzino | 512; 384 | 247, 272, 294 | 212, 228, 279 |
| Keycloak | 1024 | 677, 712, 770 | 589, 614, 714 |
| PostgreSQL | 256 | 163, 174, 228 | 123, 142, 172 |
| RabbitMQ | 512 | 144, 145, 246 | 146, 147, 222 |
| Nginx | 64 | 38, 46, 56 | 34, 45, 58 |

Sotto carico i container occupavano insieme al massimo circa 2,3 GiB nel primo giro e 2,1 nel secondo.

### Perché il criterio cambia dopo la misura

Cambiare un criterio dopo averlo mancato va spiegato. La soglia guardava lo swap **dell'intero PC**, che comprende ogni applicazione aperta, mentre la domanda era se lo **stack** ha memoria a sufficienza. Nel primo giro lo swap è rimasto sotto 200 MiB per circa sette minuti, con i container già a regime; poi è salito mentre il loro consumo restava stabile.

Che la crescita dipenda dalle altre applicazioni è **un'interpretazione, non una prova**: lo swap dei container è stato controllato **solo a fine prova**, quando era zero, e la configurazione usata lo vietava comunque. La misura non esclude nemmeno che lo stack, occupando memoria, abbia spinto le altre applicazioni nello swap.

**Criterio nuovo**, deciso da Federico il 27 dicembre 2026 per lo stack definitivo:

- tutti i container sani;
- nessun container chiuso per memoria o riavviato;
- almeno 1,5 GiB disponibili sul PC sotto carico;
- **nessun evento di memoria esaurita** nei contatori di ogni container durante il carico.

Si registrano anche il margine fra picco e limite di ogni container e lo swap del PC, che però non decidono. La prova definitiva è [AC15-33](#pr-b--stack-completo).

**Perché il quarto punto non è lo swap dei container.** Lo stack production lo **vieta**, come la misura: un container che supera il limite si interrompe subito e si vede, invece di rallentare tutto il PC. Uno swap pari a zero sarebbe quindi soddisfatto **per costruzione** e non dimostrerebbe nulla. I contatori del sistema, `oom` e `oom_kill` nel file `memory.events` di ogni container, registrano invece la memoria esaurita e i processi chiusi per questo. Servono anche quando il container resta acceso: in PostgreSQL o Nginx il sistema può chiudere un solo processo. Si leggono **prima e dopo il carico**, perché un container riavviato riparte da zero. Nella misura è stato letto `oom_kill`: zero in tutti i container, in entrambi i giri.

### Limiti di partenza

| Container | Limite | Provato |
| --- | --- | --- |
| Quattro servizi Java | 512 MiB ciascuno, `MaxRAMPercentage=50` | Sì. 384 è scartato: Produzione è arrivata a 373 |
| Keycloak | 1024 MiB | Sì |
| RabbitMQ | 512 MiB | Sì |
| PostgreSQL | 384 MiB, invece di 256 | **No**: con 256 il picco è stato 228 |
| Nginx | 128 MiB, invece di 64 | **No**: con 64 il picco è stato 58 |

La somma è 4 GiB: è un tetto, non il consumo. La colonna «Provato» riguarda la misura della preparazione; con questi limiti la [prova definitiva](#chiusura-documentale--29-dicembre-2026) è riuscita.

## Branch

| Uso | Branch e base | Destinazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-15-preparazione`, da origin/main `1a29db2e707135cf4bf371e735174ebe34caf4ab`, verificato con fetch il 27 dicembre 2026 | PR verso main, revisione indipendente; Pronta decorre dall'integrazione |
| PR A | `feat/tsk-15-immagini`, da main aggiornato dopo l'integrazione della preparazione; annotare la revisione alla presa in carico | PR verso main con revisione indipendente, `ci` verde e branch aggiornato |
| PR B | `feat/tsk-15-stack`, da main aggiornato dopo l'integrazione della PR A | Come sopra |
| Chiusura documentale | `docs/tsk-15-chiusura`, da main `9ff6dd3d92048b34884b609e9ff962fead120ddd`, dopo il merge della PR B verificato | PR verso main, revisione indipendente; Conclusa decorre dall'integrazione della chiusura |

Worktree separato dal clone principale. Chi verifica segue la [procedura](README.md#revisione-indipendente), in un altro worktree, e non modifica il branch dell'autore.

## Criteri di accettazione

Tipi di prova, da registrare separatamente:

- **I**, test isolati, senza lo stack;
- **C**, CI, con segreti e certificato usa e getta;
- **S**, stack locale su Linux;
- **B**, browser automatizzato durante la revisione;
- **R**, accesso reale e giudizio di Federico;
- **W**, Windows, eseguita o dichiarata non eseguita.

### PR A — immagini e configurazione

| ID | Risultato osservabile | Verifica prevista |
| --- | --- | --- |
| AC15-01 | Le sei immagini esistono e girano con un utente non root. Nessuna usa `latest`, né come etichetta né come base | C, con lettura dell'utente effettivo di ogni immagine |
| AC15-02 | L'etichetta di ogni immagine pubblicata è il commit completo di `main`, e le etichette interne indicano lo stesso commit e la repository | C; controllo dopo il merge |
| AC15-03 | Il JAR dentro l'immagine ha la stessa impronta di quello che ha superato `verify` nella stessa esecuzione | C |
| AC15-04 | Una PR costruisce le immagini e non pubblica nulla: il permesso di scrittura esiste solo nel job di `main` | C, su una PR reale; lettura del workflow |
| AC15-05 | Il frontend compilato ricava origine, emittente e ritorno dal login dall'indirizzo della pagina. La stessa immagine, aperta a un altro indirizzo, usa quello. In sviluppo gli indirizzi restano quelli di oggi | I; C con due indirizzi |
| AC15-06 | Con emittente pubblico e chiavi dalla rete interna ogni servizio accetta un token giusto e rifiuta con 401 un token firmato con la stessa chiave ma con altro emittente. Nella misura è provato solo su Produzione | C, sui **quattro** servizi, uno per uno |
| AC15-07 | Nei container i servizi rispondono agli altri container; fuori dai container l'ascolto predefinito resta `127.0.0.1`. I timeout JDBC sono gli stessi di oggi | I per i valori predefiniti; C |
| AC15-08 | Nessun segreto nelle immagini, nei loro strati o nei log della costruzione | C, ricerca nei file e nella storia delle immagini |
| AC15-09 | I job esistenti restano verdi e quelli nuovi sono fra i prerequisiti di `ci`, che fallisce se uno fallisce | C |

**Precisazione su AC15-09, dall'esecuzione.** Fra i prerequisiti di `ci` c'è il job nuovo `images`, che costruisce e prova. Il job `publish` **non può** esserlo: nelle PR viene saltato e `ci` considera un errore ogni job saltato. È `publish`, al contrario, a dipendere da `ci`.

### PR B — stack completo

| ID | Risultato osservabile | Verifica prevista |
| --- | --- | --- |
| AC15-10 | Su un PC preparato, un comando avvia tutto e termina quando ogni container è sano | C, S, W |
| AC15-11 | L'avvio è rifiutato, senza accendere container, per **ciascun** segreto interno mancante, vuoto o con un valore pubblico della repository, per il certificato o la chiave mancanti e, alla prima accensione, per la password dell'amministratore iniziale. Il messaggio nomina ciò che manca e non mostra valori. Le credenziali Google e GitHub non bloccano l'avvio: una coppia incompleta la rifiuta lo script dei provider | I, un caso per ogni voce; C |
| AC15-12 | Lo script genera i segreti interni senza mostrarli. Ripetuto, non sostituisce quelli esistenti | I, S |
| AC15-13 | Le sole porte aperte sul PC sono ingresso e console, entrambe su `127.0.0.1` | C e S, con elenco delle porte |
| AC15-14 | Dall'ingresso non si raggiungono Magazzino e interfaccia del broker. Sotto `/identity` rispondono solo `/identity/realms/protoforge/` e `/identity/resources/`, più eventuali aggiunte motivate; ogni altro percorso dà 404. Sono provati `admin`, `realms/master`, `health` e `metrics`, con e senza barra finale e con caratteri codificati | C, una richiesta per ciascun caso |
| AC15-15 | US02 si completa attraverso Nginx: commessa, riserva, assegnazione, completamento, evento verso Qualità, verifica e rilavorazione | C fino all'evento; B per intero |
| AC15-16 | US03 si completa attraverso Nginx: fermo, blocco, ripianificazione, ripristino | B; S |
| AC15-17 | Un collegamento diretto a una pagina e il ricaricamento funzionano. Un file o un'API inesistente dà 404, non la pagina | C, B |
| AC15-18 | Con un servizio spento la risposta ha l'intestazione e il codice del proxy di sviluppo e il frontend dice quale servizio non è raggiungibile. Un errore prodotto dal servizio arriva invariato, senza quell'intestazione | C per le risposte; B per la pagina |
| AC15-19 | Nginx non ripete mai una richiesta: un comando interrotto arriva al servizio una volta sola | C o S, contando le richieste ricevute |
| AC15-20 | Un servizio ricreato, anche con un altro indirizzo interno, è di nuovo raggiungibile senza riavviare Nginx | C o S |
| AC15-21 | Nessuna risposta dell'ingresso o della console contiene `Strict-Transport-Security`, e i realm `master` e `protoforge` non lo impostano. Dopo l'uso dello stack, lo sviluppo in HTTP su `localhost` funziona ancora **nello stesso browser** | C per intestazioni e realm; B e R, con certificato riconosciuto |
| AC15-22 | Accesso, rinnovo oltre i 5 minuti, uscita e revoca funzionano in HTTPS, con i soli percorsi aperti dall'ingresso e con le durate dell'[ADR-0010](../adr/0010-accesso-completo-proposta.md#4-rinnovo) | C per accesso e valori; B |
| AC15-23 | Google e GitHub reali funzionano con le applicazioni nuove e con i soli percorsi aperti dall'ingresso. Il nuovo utente vede «In attesa di abilitazione»; dopo l'assegnazione del ruolo entra senza rifare il login | R |
| AC15-24 | Il realm `protoforge` nasce senza persone, senza client Postman e senza provider. Nessuna password di prova vi permette l'accesso. Senza credenziali dei provider lo stack parte e la pagina di accesso non mostra i loro pulsanti | C |
| AC15-25 | Dalla **prima accensione**, senza interventi, la console si apre e si usa dalla sola porta locale, login compreso, e vi si gestisce il realm `protoforge`. Dall'ingresso la stessa console e il login di `master` danno 404, nei casi di AC15-14 | C per percorsi e indirizzo di `master`; S, B |
| AC15-26 | Creato l'amministratore personale ed eliminato quello iniziale, la vecchia credenziale è rifiutata. Lo stack si ferma, si riavvia e si ricrea con gli stessi volumi, senza la password iniziale: torna sano, la console funziona, HSTS resta assente e l'amministratore iniziale **non ricompare** | C e S con un amministratore di prova; R |
| AC15-27 | Produzione riserva materiali al primo avvio senza che qualcuno copi segreti o identificativi | C |
| AC15-28 | Topologia, permessi e utenti del broker coincidono con il contratto; gli hash derivano dai segreti generati e quelli pubblici sono rifiutati | I, C |
| AC15-29 | Le scorte si caricano con un comando esplicito. Un secondo tentativo è rifiutato e non cambia nulla | C |
| AC15-30 | Dopo un riavvio, e dopo la ricreazione dei container con gli stessi volumi, restano commesse, scorte, utenti, ruoli e provider. Un messaggio in attesa nel broker viene consegnato | C; S |
| AC15-31 | Un container che si interrompe riparte da solo | S |
| AC15-32 | Il backup rifiuta di partire con eventi in attesa. Ripristinato in un progetto nuovo restituisce gli stessi dati, utenti e ruoli. L'originale, fermato prima con `stop` perché le porte sono le stesse, resta invariato e si riaccende. Il ripristino su un progetto esistente è rifiutato | C con dati di prova; S |
| AC15-33 | Prova definitiva della memoria, con le immagini pubblicate, PC appena riavviato e aperti solo VS Code e browser: limiti applicati, tutti i container sani, nessuno chiuso per memoria o riavviato, almeno 1,5 GiB disponibili sotto carico, nessun evento di memoria esaurita nei contatori `oom` e `oom_kill` di ogni container **durante il carico**. Lo swap è vietato ai container. Si registrano margine fra picco e limite e swap del PC. Si svolge dopo il merge della PR B e prima della chiusura | S; W svolta da Davide, oppure Windows dichiarato non eseguito |
| AC15-34 | Le versioni di PostgreSQL, RabbitMQ e Keycloak coincidono con lo stack locale; una differenza fa fallire la CI | I, con una differenza simulata; C |
| AC15-35 | `infra/compose.yaml` e il realm locale sono invariati; stack di sviluppo e prove esistenti funzionano ancora | C; S |
| AC15-36 | Nessun segreto, certificato o copia di backup nella repository, nella PR, nei log o in `docker inspect` | C, S; ricerca nel diff e nei log |
| AC15-37 | La guida porta una persona da un PC senza configurazione allo stack acceso, con comandi provati, arresto, backup e problemi comuni | Rilettura e comandi eseguiti; W |
| AC15-38 | Certificato riconosciuto senza avvisi in **ogni browser usato**, compreso Firefox su Ubuntu, che può essere installato come snap e avere un archivio di certificati proprio | R, un esito per browser; W |
| AC15-39 | Federico giudica chiare le schermate sullo stack production | R |
| AC15-40 | Le prove sono registrate per tipo, con head, sistema e chi le ha eseguite. Windows è eseguita o dichiarata non eseguita | Scheda e PR |

La CI usa utenti creati dalla prova e nessun account reale: **C e B non dimostrano gli accessi veri con Google e GitHub**, che dipendono solo da R.

## Piano dell'incaricato

**Presa in carico della PR A:** Federico, 27 dicembre 2026. Branch `feat/tsk-15-immagini` da origin/main `47d4d7885c4b9f19a743f9c03b520b39a3b5a42c`, squash della PR #51, verificato dopo il fetch: unico genitore `1a29db2e707135cf4bf371e735174ebe34caf4ab`, albero `d61c4ea6ffe535694dd1aa9410d313aa11b134a5`, `ci` verde. Worktree separato dal clone principale.

**Strumenti sul PC Linux:** Ubuntu 26.04, Docker 29.1.3 senza buildx, Compose 2.40.3, Temurin 25.0.4.1+1, Maven 3.10.2 dal Wrapper, Node 26.15.0 e npm 12.2.3 tramite fnm, Python 3.14.4, Chrome 159. PC alla corrente. La patch di Java differisce da quella della CI, 25.0.5.1+2, come [già registrato](../development.md#riprodurre-un-job-in-locale).

**Presa in carico della PR B:** Federico, 28 dicembre 2026. Branch `feat/tsk-15-stack` da origin/main `5575915a3dcac17a677114a774ab9eca1996247f`, squash della PR #52, verificato dopo il fetch: unico genitore `47d4d7885c4b9f19a743f9c03b520b39a3b5a42c`, `ci` verde. Worktree separato dal clone principale. Strumenti e PC come sopra, con OpenSSL 3.5.5; PC alla corrente. La prima sessione copre B1–B4, le successive B5–B7 sullo stesso branch.

Ogni tappa termina con test verdi, commit, push e aggiornamento della tabella; B8, che segue il merge, si registra nella chiusura.

| PR | Tappa | Contenuto | Criteri | Stato |
| --- | --- | --- | --- | --- |
| A | A1. Frontend | Indirizzi ricavati dalla pagina, sviluppo invariato | AC15-05 | Svolta |
| A | A2. Servizi | Configurazione da container, emittente e chiavi, timeout | AC15-06, 07 | Svolta |
| A | A3. Immagini | Sei Dockerfile, utente non root, etichette | AC15-01, 08 | Svolta |
| A | A4. CI | JAR provato, costruzione nelle PR, pubblicazione da `main` | AC15-02, 03, 04, 09 | Svolta |
| B | B1. Segreti e permessi | Generazione, controllo preliminare, lettura da utenti non root. Per prima, perché tutto il resto ne dipende | AC15-11, 12, 28 | Svolta |
| B | B2. Keycloak e identità | Realm, database, console, service account, script dei provider | AC15-24, 25, 26, 27 | Svolta |
| B | B3. Nginx | Percorsi, errori, nessuna ripetizione, nomi risolti di nuovo, HSTS | AC15-14, 17, 18, 19, 20, 21 | Svolta |
| B | B4. Compose production | Reti, porte, salute, riavvio, limiti senza swap, volumi, versioni. Prima lettura della memoria con immagini locali, non definitiva | AC15-10, 13, 30, 31, 34 | Svolta |
| B | B5. Prova completa in CI | Stack da zero con segreti usa e getta | AC15-15, 22, 29, 35, 36 | Svolta |
| B | B6. Backup e guida | Copia, ripristino in un progetto nuovo, istruzioni | AC15-32, 37 | Svolta; guida completata con B7 e, in parte, su Windows |
| B | B7. Consegna | Accessi reali, browser automatizzato, Windows, giudizio | AC15-16, 23, 38, 39, 40 | Svolta; [revisione su Windows](#revisione-di-davide-della-pr-b--28-e-29-dicembre-2026) con due correzioni, poi approvata |
| B | B8. Prova definitiva, **dopo il merge** della PR B e prima della chiusura | Memoria con le immagini pubblicate; l'esito entra nella PR di chiusura | AC15-33 | Svolta il 29 dicembre 2026: [riuscita](#chiusura-documentale--29-dicembre-2026) |

**Fra le due PR.** Dopo il merge della PR A, `main` ha pubblicato le prime immagini, risultate [già pubbliche](#4-pacchetti-pubblici). La PR B usa in CI immagini costruite nella propria esecuzione, quindi non ne dipende. Sui PC, prima del merge, si usano [immagini costruite in locale](#immagini-locali-dal-branch); quelle pubblicate servono per AC15-33 e per la dimostrazione.

**Prova della memoria e immagini pubblicate.** Solo `main` pubblica. Le immagini definitive dello stack esistono quindi sul registro **solo dopo il merge della PR B**. AC15-33 è stato quindi provato subito dopo, prima della chiusura documentale: [riuscito](#chiusura-documentale--29-dicembre-2026).

**Quando fermarsi.** Se un punto «da provare» fallisce e nessuna alternativa scritta qui funziona, l'esecuzione si ferma e la decisione si riprende con Federico.

## Operazioni manuali di Federico

**Email, nomi reali, segreti, chiavi, token e schermate che li mostrano non vanno mai nella repository o nella PR: sono pubbliche.** Nelle evidenze si scrive solo l'esito.

I comandi esatti sono nella [guida](../development.md#guida-dal-pc-vuoto-allo-stack-acceso); l'ordine per B7 è nei [passi di Federico](#passi-di-federico-per-b7). I nomi delle schermate vengono dalla documentazione [consultata](#fonti-consultate): se una schermata è diversa, seguirla e annotarlo.

### 1. Certificato, una volta per PC

1. Installare **mkcert** seguendo la [pagina ufficiale](https://github.com/FiloSottile/mkcert). Su Linux serve anche `certutil`, dal pacchetto `libnss3-tools`; su Windows si può usare Chocolatey o Scoop.
2. Creare l'autorità locale e farla riconoscere al PC: `mkcert -install`. Può chiedere la password di amministratore.
3. Creare il certificato nella cartella ignorata da Git che la guida indicherà:

   ```bash
   mkcert -cert-file localhost.pem -key-file localhost-key.pem localhost
   ```

4. Chiudere e riaprire il browser.

La cartella mostrata da `mkcert -CAROOT` contiene `rootCA-key.pem`: chi lo possiede può intercettare le connessioni sicure di quel PC. **Non copiarlo, non inviarlo, non portarlo sull'altro PC.** Sull'altro PC si ripetono tutti i passi.

5. Aprire `https://localhost` in **ogni browser che si userà** e controllare che non compaiano avvisi. Prima che lo stack esista il controllo non si può fare: si ripete al primo avvio.

Firefox usa un archivio di certificati proprio e su Ubuntu può essere installato come **snap**, cioè un pacchetto isolato dal resto del sistema: l'autorità locale può non arrivarci. Lo stesso vale per Chromium installato come snap. Se compare un avviso non va scavalcato: si aggiunge l'autorità dalle impostazioni dei certificati di quel browser, oppure se ne usa un altro, e si annota.

### 2. Applicazioni Google e GitHub nuove

Servono per l'accesso reale, non per avviare lo stack. Seguire i passi già provati per [Google](TSK-14-accesso-completo.md#1-applicazione-google) e [GitHub](TSK-14-accesso-completo.md#2-applicazione-github), creando applicazioni **nuove** e lasciando invariate quelle locali. Cambiano solo gli indirizzi, da copiare esattamente:

| Campo | Valore |
| --- | --- |
| Google, **Authorized redirect URIs** | `https://localhost/identity/realms/protoforge/broker/google/endpoint` |
| GitHub, **Homepage URL** | `https://localhost` |
| GitHub, **Redirect URI** | `https://localhost/identity/realms/protoforge/broker/github/endpoint` |

Il 28 dicembre 2026 GitHub chiama il campo **Redirect URI**; prima si chiamava «Authorization callback URL», come nei passi di TSK-14. Per Google basta un client nuovo, anche nello stesso progetto già usato per lo sviluppo.

Protocollo, maiuscole e barra finale contano. Il segreto va copiato subito nel file indicato al passo 3. Per Google le modifiche possono richiedere da 5 minuti ad alcune ore.

### 3. Segreti

1. Eseguire lo script che genera i segreti interni: dice quali file ha creato, non che cosa contengono.
2. Con un editor, senza passarli in un comando, compilare la password dell'amministratore iniziale: serve per la **prima accensione**. Client ID e segreto di Google e GitHub sono **facoltativi** e si possono aggiungere dopo; per ciascun provider servono entrambi, oppure nessuno dei due.
3. Controllare con `git status --short --ignored` che la cartella compaia come ignorata, preceduta da `!!`.
4. Conservare una copia della cartella in un posto privato: senza quei segreti i database esistenti e i backup non si aprono.

Se un segreto finisce in un commit, in una schermata o in un messaggio va **sostituito**: cancellarlo non basta.

### 4. Pacchetti pubblici

**Nessuna operazione da svolgere.** La preparazione prevedeva di rendere pubblici a mano i sei pacchetti; il 28 dicembre 2026, dopo la prima pubblicazione, erano **già pubblici**. Un pacchetto creato da un workflow con il suo token [eredita la visibilità della repository](https://docs.github.com/en/packages/managing-github-packages-using-github-actions-workflows/publishing-and-installing-a-package-with-github-actions#default-permissions-and-access-settings-for-packages-modified-through-workflows), che è pubblica.

Quindi non c'è un momento, dopo la pubblicazione, in cui ricontrollare prima che gli altri vedano: il controllo dei segreti, AC15-08, va fatto **sempre prima**, come fa già la CI. Una visibilità pubblica non si può revocare.

Lo scaricamento senza accesso a GitHub è riuscito sul PC Linux; su Windows non è stato eseguito.

### 5. Primo avvio e amministratore personale

1. Avviare lo stack con il comando della guida e attendere che tutto sia sano.
2. Aprire la console sulla porta locale ed entrare con l'amministratore iniziale.
3. Nel realm **`master`**, in **Users**, creare il proprio utente. In **Credentials** impostare una password non temporanea. In **Role mapping** assegnare il ruolo di realm **admin**.
4. Uscire e **rientrare con il proprio utente**. Controllare di poter aprire il realm `protoforge` e modificare un utente.
5. Solo adesso eliminare l'amministratore iniziale, controllando bene il nome.
6. Uscire e verificare che la vecchia credenziale sia rifiutata.
7. Fermare e riavviare lo stack: deve tornare sano, con la console funzionante e senza l'amministratore iniziale. La sua password non serve più.

L'ordine conta: eliminare il primo amministratore prima di aver provato il secondo può lasciare Keycloak senza nessuno che lo amministri.

### 6. Provider, accesso e ruoli

1. Eseguire lo script dei provider: compaiono i pulsanti nella pagina di accesso. Se una coppia è incompleta lo script si ferma e lo dice.
2. Da `https://localhost` entrare con GitHub, poi uscire ed entrare con Google. Un utente nuovo vede «In attesa di abilitazione». Se le due email sono uguali vale il percorso di [TSK-14](TSK-14-accesso-completo.md#5-accesso-reale).
3. Nella console scegliere il realm **`protoforge`**, **Users**, l'utente con il nome mostrato nella pagina di attesa, poi **Role mapping** e **Assign role**: `production`, `quality` o `maintenance`.
4. In ProtoForge scegliere «Controlla di nuovo»: si entra senza rifare il login.

### 7. Dati della dimostrazione

1. Caricare le scorte con il comando esplicito, una volta sola.
2. Preparare le commesse dal browser.
3. Eseguire il backup e provarne il ripristino in un progetto nuovo. Le porte sono le stesse: **prima** fermare l'originale con `stop`, mai con `down -v`; poi avviare il ripristinato.

### 8. Giudizio sulle schermate

Federico percorre US02 e US03 su `https://localhost` e registra se le schermate sono chiare. È un giudizio distinto dalle prove automatizzate.

### Alla fine

Fermare con `stop`, conservando container e volumi. Non usare `down -v` sullo stack production: cancella i volumi, quindi dati, utenti e ruoli.

## Revisione e Windows

### Immagini locali dal branch

Prima del merge della PR B il registro non contiene ancora le immagini di quella versione. Chi prova o rivede, autore o revisore, Linux o Windows, se le costruisce:

1. Aprire un worktree sul commit esatto da provare, senza modifiche locali: altrimenti l'etichetta indicherebbe un codice diverso.
2. Costruire i quattro JAR e il frontend da quel commit, con i comandi della [guida](../development.md).
3. Costruire le sei immagini con **gli stessi Dockerfile** della CI ed etichettarle con il commit completo del branch.
4. Avviare lo stack indicando quel commit. Non pubblicare le immagini.

I passi 2 e 3 sono un [comando unico](../development.md#costruire-e-provare-le-immagini), nato con la PR A; il passo 4 arriva con la PR B. La garanzia «stesso JAR provato» di AC15-03 riguarda **solo la CI**: qui il JAR viene dalla costruzione locale dello stesso commit. Nelle evidenze si scrive «immagini locali» con il commit. Non sostituiscono la [prova definitiva della memoria](#pr-b--stack-completo), AC15-33, che si fa dopo il merge con le immagini pubblicate e prima della chiusura.

### Istruzioni per il revisore della PR B

Serve uno **stack proprio**, con nome, segreti e utenti creati per l'occasione. Lo stack `protoforge-production` e gli account reali di Federico non si usano. Nel rapporto: head, sistema, browser, casi eseguiti e **non** eseguiti.

**Prima di cominciare.** Circa 4 GiB di memoria disponibile (`free -m`; con Docker Desktop, memoria assegnata a Docker), porte 443 e 9443 libere, un solo stack acceso. Servono Docker, Java 25, Node 26.15.0, Python 3.12 o più recente e `openssl` nel PATH. Chiudere i programmi pesanti **prima** di costruire: sul PC Windows la costruzione della PR A aveva lasciato liberi 842 MiB; durante lo stack della PR B il minimo è stato 2461 MiB.

**Su Linux.** Dalla cartella di un worktree pulito sull'head della PR:

| # | Comando o prova | Durata sul PC di Federico | Criteri |
| --- | --- | --- | --- |
| 1 | `python3 tools/development/build-images.py` | 30 secondi, con le dipendenze già scaricate | Preparazione |
| 2 | `python3 tools/testing/production-checks.py` | 3 secondi | AC15-11, 12, 28, 34 |
| 3 | `python3 tools/testing/production-stack.py` | Circa 6 minuti; crea ed elimina da sé il proprio stack | AC15-10, 13, 15, 16, 22, 24–27, 29–32, 36 |
| 4 | Stack per il browser, con i comandi sotto | Mezzo minuto per accenderlo | AC15-10, 12 |
| 5 | Dalla console creare un utente con `production`, `quality` e `maintenance`; percorrere [US02](../requirements/US02.md) e [US03](../requirements/US03.md) nel browser | Non misurata | AC15-15, 16, 17, 25 |
| 6 | Lasciare ferma una pagina **oltre sei minuti**, poi «Aggiorna» | Almeno 6 minuti e mezzo | AC15-22 |
| 7 | Fermare Qualità con `docker stop protoforge-revisione-b-quality-1`, aprire la pagina, riaccenderla con `docker start` | Un minuto | AC15-18 |
| 8 | Chiudere lo stack con `ferma`, avviare il frontend di sviluppo e aprire `http://localhost:5173` nello **stesso** browser | Un minuto | AC15-21 |

```bash
python3 tools/production/stack.py segreti --progetto protoforge-revisione-b --segreti <cartella privata fuori dalla repository>
python3 tools/production/stack.py avvia --progetto protoforge-revisione-b --segreti <la stessa cartella> --commit <head della PR>
python3 tools/production/stack.py scorte --progetto protoforge-revisione-b --segreti <la stessa cartella>
```

Fra il primo e il secondo comando servono certificato e password del primo amministratore, come nella [guida](../development.md#3-creare-il-certificato), ma **nella cartella scelta**. Il passo 8 vale solo se il browser riconosce il certificato: con un avviso scavalcato HSTS viene ignorato e la prova riuscirebbe sempre. Alla fine, controllato il nome: `docker compose -p protoforge-revisione-b down --volumes`.

**Su Windows**, in PowerShell con `python` al posto di `python3`:

| # | Prova | Attenzione |
| --- | --- | --- |
| 1 | Passi 1 e 2 di Linux | Sul PC di Davide 126 secondi la costruzione, **351 secondi** `production-checks.py` |
| 2 | `python tools/testing/production-stack.py --part operation` | **Circa 12 minuti** sul PC di Davide, 3 su Linux. Non serve impostare variabili. La fase di rete deve riuscire e dire che il blocco di Nginx verso Internet non è garantito. La parte `copies` **non va eseguita**: usa segnali e permessi di Linux |
| 3 | mkcert, segreti e avvio dello stack con i tre comandi sopra | AC15-10, 37, 38. Annotare avvisi del browser e se i container leggono i file dei segreti |
| 4 | `ferma`, `avvia`, `stato` | AC15-30 |
| 5 | `backup --destinazione <cartella privata>`, poi `ferma` e `ripristina --copia <cartella della copia> --progetto protoforge-revisione-b2` | AC15-32: sostituisce la parte `copies` |
| 6 | Memoria di Docker Desktop: assegnata, e minimo osservato con lo stack acceso | Indicazione, non AC15-33 |

**Che cosa può restare non eseguito**, purché sia scritto: tutto Windows, o i soli passi che la memoria del PC non permette; Chromium snap; gli accessi con Google e GitHub, che richiedono applicazioni e account personali; il riavvio del PC con lo stack acceso. AC15-33 **non** si prova adesso: servono le immagini pubblicate dopo il merge. Non può mancare, su almeno un sistema: passi 1, 2, 3, 5 e 6 di Linux.

## Fonti consultate

Lette il 27 dicembre 2026. Le pagine possono cambiare: ricontrollarle all'esecuzione.

| Fonte | Che cosa conferma |
| --- | --- |
| Google: [OAuth 2.0 per applicazioni web](https://developers.google.com/identity/protocols/oauth2/web-server) | HTTPS obbligatorio salvo `localhost`; nomi con dominio pubblico; corrispondenza esatta di protocollo, maiuscole e barra finale |
| GitHub: [creare un'applicazione OAuth](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app), [autorizzazione](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps) | Indirizzo di ritorno e regole di corrispondenza |
| GitHub: [Container registry](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry), [visibilità dei pacchetti](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility) | Scaricamento anonimo dei pacchetti pubblici, visibilità pubblica non reversibile. Queste pagine dicono anche che un pacchetto nasce privato: **non è ciò che si è osservato**, vedere la riga seguente |
| GitHub: [pubblicare da un workflow](https://docs.github.com/en/packages/managing-github-packages-using-github-actions-workflows/publishing-and-installing-a-package-with-github-actions), letta il 28 dicembre 2026 | Un pacchetto creato da un workflow con `GITHUB_TOKEN` eredita la visibilità della repository. Concorda con l'osservato: i sei pacchetti erano pubblici dalla prima pubblicazione |
| [mkcert](https://github.com/FiloSottile/mkcert) | Installazione, comandi, avvertenza su `rootCA-key.pem` |
| Keycloak: [indirizzi](https://www.keycloak.org/server/hostname), [proxy](https://www.keycloak.org/server/reverseproxy), [interfaccia di gestione](https://www.keycloak.org/server/management-interface), [container](https://www.keycloak.org/server/containers), [importazione](https://www.keycloak.org/server/importExport), [amministratore iniziale](https://www.keycloak.org/server/bootstrap-admin-recovery), [configurazione](https://www.keycloak.org/server/configuration) | Console su altro indirizzo, percorsi da non esporre, percorso ereditato dal controllo di salute, importazione saltata se il realm esiste, amministratore iniziale temporaneo, assenza di segreti letti direttamente da file |
| Docker: [segreti in Compose](https://docs.docker.com/reference/compose-file/secrets/), [uso dei segreti](https://docs.docker.com/compose/how-tos/use-secrets/) | Segreti da file montati in `/run/secrets` |
| Nginx: [modulo proxy](https://nginx.org/en/docs/http/ngx_http_proxy_module.html) | Ripetizione verso un altro indirizzo e modo di disattivarla |

Limiti della consultazione:

- le pagine sono state lette nelle sole parti pertinenti, alcune attraverso un riassunto: le regole di Google sugli indirizzi e la visibilità non reversibile dei pacchetti vanno rilette alla fonte prima di eseguire il passo;
- la documentazione di Keycloak consiglia 2 GB per le installazioni piccole e almeno 750 MB: il limite di questa scheda viene dalla misura, non da quel consiglio;
- nessuna applicazione, pacchetto o certificato mkcert è stato creato.

## Evidenze e passaggio di consegne

### Preparazione documentale — 27 dicembre 2026

Solo documenti, dal branch e dalla base indicati [sopra](#branch). Decisioni accettate da Federico; a Davide non viene attribuito alcun accordo, prova o verifica.

La misura usa e getta ha usato soltanto file fuori dalla repository, in un progetto Compose dedicato, eliminato alla fine con i suoi volumi. Container, volumi e reti degli altri stack sono risultati invariati. Esiti nella [memoria misurata](#memoria-misurata) e nei punti segnati «provato nella misura».

**Non provato:** immagini definitive, realm `protoforge`, certificato mkcert, applicazioni nuove di Google e GitHub, lettura dei segreti da file nei servizi, backup, i nuovi limiti di PostgreSQL e Nginx, rifiuto dell'altro emittente su tre servizi, Windows. Verifiche documentali e loro limiti sono nella PR.

**Prossimo punto alla consegna della preparazione:** dopo l'integrazione, presa in carico su `feat/tsk-15-immagini` e tappa A1.

### PR A — immagini e configurazione — 27 dicembre 2026

Autore Federico, PC Linux e versioni della [presa in carico](#piano-dellincaricato). Le revisioni di Davide sono registrate [più sotto](#prima-revisione-di-davide--27-dicembre-2026).

| ID | Esito | Prova |
| --- | --- | --- |
| AC15-01 | Riuscito | C e locale: sei immagini, utente letto dal processo in esecuzione: 10001 per i servizi, 101 per il frontend, 1000 per Keycloak. Basi con versione precisa e digest |
| AC15-02 | Riuscito il 28 dicembre 2026, dopo il merge | C: run di `main` [52279861794](https://github.com/Frero0/ProtoForge/actions/runs/52279861794), sei immagini con etichetta `5575915a3dcac17a677114a774ab9eca1996247f`. [Impronte](#immagini-pubblicate--28-dicembre-2026) |
| AC15-03 | Riuscito | C: impronta calcolata nel job che ha eseguito `verify`, confrontata con il JAR estratto dall'immagine. Lo stesso per il frontend. Un'impronta diversa fa fallire la prova |
| AC15-04 | Riuscito | C, sulla PR della consegna: `publish` saltato. Lettura del workflow: `packages: write` compare solo lì, insieme a `contents: read`, che serve a leggere lo script di pubblicazione |
| AC15-05 | Riuscito | I: sviluppo, build su HTTPS e build a un altro indirizzo, con uscita e controllo dell'emittente. C e locale: la stessa immagine aperta con Chrome da `localhost` e da `127.0.0.1` manda il login all'indirizzo da cui è aperta. In sviluppo, login e uscita con Keycloak vero in un browser automatizzato |
| AC15-06 | Riuscito | C e locale, sui quattro servizi: 200 con il token giusto; 401 con altro emittente e stessa chiave; 401 con altra audience. Il motivo del rifiuto è letto nella risposta |
| AC15-07 | Riuscito | I: `127.0.0.1` e indirizzo del database invariati senza profilo; stessi tre tempi massimi con il profilo, in tutti e quattro. C e locale: ogni servizio risponde a un altro container |
| AC15-08 | Riuscito | C e locale: file di ogni strato, anche dentro i JAR, storia, variabili e log della costruzione. La ricerca riconosce segreti messi apposta in un file, in uno strato poi cancellato e in una variabile |
| AC15-09 | Riuscito | C: job esistenti verdi; su un branch usa e getta un'immagine guasta fa fallire `images` e quindi `ci` |

**Password pubbliche nei JAR.** `application.properties` contiene i valori predefiniti di sviluppo, che restano nel JAR perché non viene modificato: `production-local-only`, `production-broker-local-only`, `inventory-local-only`, `quality-local-only`, `quality-broker-local-only`, `maintenance-local-only`, `maintenance-broker-local-only`. La prova ammette solo questi, in quel solo file. Il profilo production li sostituisce tutti: se manca il valore vero, il servizio non parte. La ricerca trova anche sette chiavi private **dimostrative e pubbliche** dentro librerie di terzi, sei in GnuTLS e una in Netty, ammesse una per una con la loro impronta.

**Dimensioni e tempi.** Spazio occupato sul disco e, fra parentesi, dimensione compressa, cioè quella da scaricare. Gli strati comuni ai quattro servizi si scaricano una volta sola.

| Produzione | Magazzino | Qualità | Manutenzione | Frontend | Keycloak |
| --- | --- | --- | --- | --- | --- |
| 551 MB (161) | 540 MB (157) | 550 MB (161) | 550 MB (161) | 102 MB (29) | 756 MB (268) |

Il job `images` dura da 2 a 3 minuti. In locale le prove durano circa 50 secondi a immagini costruite. Per il passaggio al job che pubblica, le sei immagini occupano insieme 593 MB.

**Prove della CI su un branch usa e getta**, con la [PR #53](https://github.com/Frero0/ProtoForge/pull/53), chiusa senza integrarla e senza pubblicare nulla. [Primo run](https://github.com/Frero0/ProtoForge/actions/runs/52091466114): le immagini passano da un job all'altro e gli identificativi coincidono. [Secondo run](https://github.com/Frero0/ProtoForge/actions/runs/52092243120): con l'immagine del frontend modificata per girare come root, `images` fallisce, `ci` diventa rossa e il job che pubblica non parte.

**Etichette immutabili**, provate su Linux in locale e nel job `images` con `tools/testing/publish-images.py`, che usa immagini minuscole. I casi sono dodici: tre inviano davvero a un registro usa e getta, nove usano un server che ne fa le veci e annota le richieste. Per rendere visibile una sovrascrittura, nel registro ci sono contenuti diversi da quelli locali con la stessa etichetta.

| Caso | Con Docker Desktop | Esito |
| --- | --- | --- |
| Nessuna etichetta presente | Non eseguito | Sei pubblicate, sei impronte nel log |
| Due presenti, come dopo un run interrotto | Non eseguito | Quattro pubblicate; le due conservano la propria impronta |
| Tutte presenti nel registro usa e getta | Non eseguito | Impronte invariate |
| Tutte presenti, senza accesso e con accesso tramite token: due casi | Eseguiti | Nessun invio, sei impronte nel log |
| Registro non raggiungibile | Eseguito | Il comando fallisce, nulla è inviato |
| Permesso negato o errore del registro su una sola immagine; 404 che non viene da un registro; accesso senza credenziali o con credenziali errate: cinque casi | Eseguiti | Il comando fallisce, nulla è inviato: neppure le altre immagini |
| Immagine diversa da quella provata | Eseguito | Il comando fallisce, nulla è inviato |

Il comportamento con Docker Desktop è provato su Linux e in CI con una **simulazione**: un comando `docker` che si dichiara Docker Desktop, nelle forme `Docker Desktop` e `Docker Desktop (containerized)`. In entrambe risultano nove casi riusciti, tre dichiarati non eseguiti, nessun invio e nessun registro acceso; con `--complete` la prova fallisce, quindi la CI non può ridursi senza accorgersene. Se invece il comando dichiara un motore Linux, `Ubuntu 26.04.1 LTS`, i dodici casi si eseguono tutti.

**Impronte delle basi**, lette dai registri ufficiali il 27 dicembre 2026. Tutte e tre indicano un **indice**, cioè l'elenco delle varianti per architettura, e contengono `linux/amd64`.

| Base | Indice usato | Variante `linux/amd64` |
| --- | --- | --- |
| `eclipse-temurin:25.0.5.1_2-jre-noble` | `sha256:e1f57368…` | `sha256:24dd15ea…` |
| `nginx:1.30.9-alpine` | `sha256:83cc137b…` | `sha256:e34b30a4…` |
| `keycloak:26.8.2` | `sha256:8671e6d0…` | `sha256:0b4b4b81…`, creata il 14 dicembre 2026 |

**Keycloak 26.8.2 è stata ricostruita** dopo le registrazioni di [TSK-02](TSK-02-bootstrap-production.md) e delle [fonti](../../context/SOURCES.md), che riportano `sha256:7e66a96e…`. Anche quello è un indice valido, con `linux/amd64` creata il 19 novembre 2026. Le due dichiarano la stessa versione e lo stesso commit di origine, ma tutti e quattro gli strati sono diversi. Il registro conserva traccia di un'altra ricostruzione, del 7 dicembre. L'immagine production usa la più recente, a cui oggi punta l'etichetta.

**Regressione.** Suite complete dei quattro servizi in locale, una alla volta: Produzione 149 test, Magazzino 13, Qualità 50, Manutenzione 42, tutti riusciti al primo tentativo. Frontend: lint con il solo avviso già noto, controllo dei tipi, 1183 test e build. Script `identity-access.py` e `identity-providers-config.py` riusciti su un Keycloak nuovo; definizioni di RabbitMQ uguali al contratto. `infra/compose.yaml`, realm locale, contratti e client Postman sono invariati; nessuna dipendenza applicativa nuova.

#### Prima revisione di Davide — 27 dicembre 2026

[Revisione](https://github.com/Frero0/ProtoForge/pull/52) su `5cfa63d1d964a4da2f713b5694f80b0a2a20f3f0`, Windows 11 Home build 26300, Docker 28.3.2 con Docker Desktop. Esito: **modifiche richieste**, per un solo problema bloccante. La [seconda](#seconda-revisione-di-davide--27-dicembre-2026) è più sotto.

| Prova su Windows | Esito |
| --- | --- |
| Costruzione delle sei immagini | Riuscita, 238 secondi |
| `images.py`, tutti i gruppi | Riuscito, 202 secondi, dopo un primo tentativo con Docker spento |
| Frontend: lint, controllo dei tipi, 1183 test, build | Riusciti |
| `ProductionProfileTest` nei quattro servizi | 42 test riusciti |
| Browser automatizzato: login e uscita in sviluppo, fondo pagina nei due casi, larghezza di 320 px | Riuscito |
| `publish-images.py` | **Fallito** al primo caso |

**Difetto e correzione.** Con Docker Desktop il motore è in una macchina virtuale e non raggiunge una porta aperta solo sul `127.0.0.1` di Windows: Python vedeva il registro di prova, `docker push` no. **Decisione di Federico, 27 dicembre 2026:** il registro di prova non si apre ad altre interfacce e la configurazione di Docker non si cambia, perché la pubblicazione avviene solo in CI, su Linux. Lo script riconosce Docker Desktop da ciò che dichiara il motore, esegue i nove casi senza invio e dichiara non eseguiti gli altri tre.

**Nota non bloccante, corretta.** In `images.py` la chiusura del browser lasciava due errori `ConnectionResetError` nel log. Ora si ignora solo l'interruzione della connessione da parte del browser; gli altri errori restano visibili.

**Memoria su Windows.** Minimo di 842 MiB liberi durante la prima costruzione, partendo da 3318. È un'indicazione per la PR B e **non è AC15-33**, che misura lo stack completo.

#### Seconda revisione di Davide — 27 dicembre 2026

Su `a961f1c0fda3a16f4a992f217458f03992b1c1f9`, stesso PC Windows. Esito: **modifiche richieste**, per un solo problema bloccante.

| Prova su Windows | Esito |
| --- | --- |
| `publish-images.py`, senza opzioni e con `--complete` | **Falliti** al primo invio, con il registro di prova acceso |
| Costruzione delle sei immagini | Riuscita, 128 secondi |
| `images.py --only login` | Riuscito, senza più errori `ConnectionResetError` |

**Difetto e correzione.** Il motore di quel PC si dichiara `Docker Desktop (containerized)`, mentre lo script cercava esattamente `Docker Desktop`: non lo riconosceva e tentava gli invii. La simulazione usava la stessa forma esatta e non poteva accorgersene. Ora conta l'inizio della dichiarazione, senza distinguere maiuscole e minuscole, e la prova comincia scrivendo che cosa dichiara il motore e quale ramo segue. La simulazione copre entrambe le forme e un motore Linux, e controlla che con `--complete` l'errore dipenda dai casi non eseguiti.

**Memoria.** Minimo osservato di 5567 MiB liberi durante i quattro comandi, partendo da 6973. Anche questa lettura non è AC15-33.

#### Scelte d'autore

Da guardare nella revisione; il motivo è accanto.

- **Dockerfile in `infra/images/`**, uno per componente, e costruzione dalla radice con un elenco di ciò che può entrare. Un file nuovo resta fuori anche se nessuno ci pensa.
- **Solo il nome della macchina del database è configurabile.** Porta, database e tempi massimi sono nel profilo: non si possono perdere riscrivendo l'indirizzo, che era il rischio segnalato [qui sopra](#servizi).
- **Obbligatori anche gli indirizzi interni**, non solo le password: un valore di sviluppo rimasto per errore darebbe un errore oscuro.
- **Un controllo proprio dei valori mancanti**, uguale nei quattro servizi e senza codice condiviso. Spring, da solo, userebbe come password il testo del segnaposto non risolto.
- **Lettura dei segreti da file predisposta e provata** con il meccanismo di Spring: un file in `/run/secrets/` con il nome del valore. I criteri sui segreti restano della PR B.
- **`MaxRAMPercentage=50` nell'immagine**, come variabile che Compose può cambiare se servisse [ridurre la memoria](../adr/0011-stack-production-proposta.md#8-memoria).
- **Nginx nella variante Alpine**, più piccola. La misura della memoria aveva usato quella Debian: la prova definitiva resta AC15-33.
- **`/identity` risponde 404** finché la PR B non lo inoltra: con la pagina al suo posto il frontend crederebbe Keycloak raggiungibile.
- **Il log di Nginx non riporta i parametri** degli indirizzi: quello di ritorno dal login contiene un codice riservato.
- **Protocollo nelle risposte 401: non corretto.** Correggerlo significa fidarsi delle intestazioni `X-Forwarded-*` in tutti i servizi, per un'informazione che il frontend non legge.
- **Passaggio delle immagini fra i job come file**, con confronto degli identificativi prima di pubblicare. Avviene solo su `main`.
- **Pubblicazione in uno script**, `tools/development/publish-images.py`, e non nel workflow: così le regole si provano con un registro locale. Considera assente un'etichetta solo se il registro risponde 404 con il proprio codice di errore; ogni altra risposta ferma tutto prima del primo invio.

#### Limiti e prove non eseguite

- **Windows, ramo Docker Desktop di `publish-images.py`:** l'autore lo ha provato solo con la simulazione; le prove su un Windows vero sono quelle delle revisioni di Davide. I tre casi con un invio non si eseguono lì per scelta.
- **Windows, suite complete dei servizi:** non ripetute, vale la CI.
- **Pubblicazione sul registro vero:** non eseguibile nella PR, è avvenuta [dopo il merge](#immagini-pubblicate--28-dicembre-2026).
- Il login con il client `protoforge-frontend` si ferma alla richiesta inviata: il realm `protoforge` nasce con la PR B. L'uscita dalla build è provata solo con test isolati.
- La ricerca di segreti riconosce forme note, nomi di file e le password della repository: non può dimostrare l'assenza di un segreto di forma sconosciuta.
- Dopo un'interruzione conviene rilanciare **i soli job falliti**: riusano le immagini già provate, conservate per un giorno. Rilanciando tutto il run le immagini si ricostruiscono: quelle già pubblicate restano, le mancanti vengono dalla nuova costruzione dello stesso commit.
- **Lo stack locale può avere un Keycloak diverso** da quello production, pur con la stessa versione: `infra/compose.yaml` usa l'etichetta senza impronta, quindi ogni PC conserva la ricostruzione scaricata la prima volta. Il controllo delle versioni di [AC15-34](#pr-b--stack-completo), se confronta solo l'etichetta, non lo rileva.

**Fondo pagina: decisione di Federico, 27 dicembre 2026.** In sviluppo resta «ProtoForge · Ambiente locale di sviluppo»; nella build compilata si legge soltanto «ProtoForge». Provato con test isolati nei due casi e con la ricerca del testo nei file dell'immagine.

*Superata il 31 dicembre 2026:* per decisione di Federico il fondo pagina non c'è più. Vedi [TSK-24](TSK-24-redesign-interfaccia.md#chiusura-documentale--31-dicembre-2026).

#### Immagini pubblicate — 28 dicembre 2026

Dopo il merge della PR A, il [run di `main`](https://github.com/Frero0/ProtoForge/actions/runs/52279861794) ha pubblicato le sei immagini, tutte con etichetta `5575915a3dcac17a677114a774ab9eca1996247f`. Impronte dal log di `publish`:

| Immagine | Impronta nel registro |
| --- | --- |
| `protoforge-production` | `sha256:8dcc11fe96899ac1bfe019e216c06d31ad04319546e0962c1c135e3e29e1e02c` |
| `protoforge-inventory` | `sha256:9828a7b97181f210bc8d610c51b92da6e46db7143db1744246cc26181d027ec9` |
| `protoforge-quality` | `sha256:bf411e35e62d1253fbd222f60629e09821ae77a226d5f046b30f1243f55a5cc1` |
| `protoforge-maintenance` | `sha256:a3cedb36bb14f134cda46ba9dad0d67cef513060ce7fca9f4bf1dbb50b166401` |
| `protoforge-frontend` | `sha256:558b308601d2078f2b1e6478e45130788794be9f8831d78c9885323ae4975b59` |
| `protoforge-keycloak` | `sha256:171647ce0bd669641737f8048d340d9ea1330ecbb705d5090f4c2d2afe594e50` |

Lo stesso giorno le sei immagini sono state scaricate **senza accesso a GitHub** sul PC Linux: impronte ed etichette interne sono uguali a quelle del log. Su Windows lo scaricamento **non è stato eseguito**. I pacchetti erano [già pubblici](#4-pacchetti-pubblici).

### PR B — stack completo

Autore Federico, PC Linux e versioni della [presa in carico](#piano-dellincaricato). Sessione del 28 dicembre 2026, tappe B1–B4.

#### B1. Segreti e controllo preliminare

Il programma unico è `tools/production/stack.py`. La cartella predefinita dei segreti è `infra/production/secrets/`, ignorata da Git ed esclusa dalla costruzione delle immagini; le prove ne usano una temporanea. La prova isolata è `tools/testing/production-checks.py`: 13 gruppi di casi, circa tre secondi, senza Docker. Gira anche nel nuovo job `stack`, richiesto da `ci`.

| ID | Esito | Prova |
| --- | --- | --- |
| AC15-11 | Riuscito nei test isolati | I: un caso per ciascun segreto, mancante, vuoto o pubblico; certificato e chiave mancanti, illeggibili, scaduti, per un altro nome o non corrispondenti; porte, commit, Docker; sette problemi insieme in un solo elenco. In ogni caso nessuna richiesta a Docker di accendere container e nessun valore nel messaggio |
| AC15-12 | Riuscito nei test isolati | I: creazione senza mostrare valori, ripetizione senza sostituzioni, ricreazione del solo file mancante, permessi |
| AC15-28 | Riuscito nei test isolati | I: topologia, permessi e utenti del contratto; hash dai segreti generati con sale casuale; definizioni pubbliche o alterate rifiutate |

Scelte d'autore, da guardare nella revisione:

- **«Valore pubblico» è qualunque testo già presente nella repository**, non un elenco da tenere aggiornato: il controllo cerca ogni segreto in tutti i file seguiti da Git. Rifiuta così anche parole comuni.
- **Almeno 12 caratteri**, e nessuno spazio, accento, `$` o `\`, nella password scritta a mano: alcuni programmi interpreterebbero questi caratteri. Un a capo di Windows alla fine è ammesso.
- **Un segreto perso non si ricrea se lo stack ha già dati**: quello nuovo non li aprirebbe. Il programma chiede di rimetterlo dalla propria copia.
- **La password del primo amministratore sta in una cartella propria**, che Keycloak riceve intera: dopo la prima accensione il file può mancare senza che Compose rifiuti l'avvio.
- **Su Linux i file sono leggibili da tutti dentro una cartella accessibile solo al proprietario**, come nei [punti tecnici](#segreti-e-file). Su Windows il programma non cambia i permessi: valgono quelli della cartella personale. Su Windows i container leggono i file: lo stack [si è acceso](#revisione-di-davide-della-pr-b--28-e-29-dicembre-2026).

#### B2. Keycloak e identità

| ID | Esito | Prova |
| --- | --- | --- |
| AC15-24 | Riuscito sul PC Linux; il confronto fra i realm anche in CI | S: realm acceso uguale al file; nessuna persona, client Postman o provider; cinque utenti di prova dello stack locale rifiutati; pagina di accesso senza pulsanti. C: 84 voci confrontate con il realm locale dopo gli script di sviluppo |
| AC15-25 | Riuscito sul PC Linux | S: console configurata dalla prima accensione, realm `master` sulla sola porta 9443. B: login nella console, poi utenti, ruoli e provider del realm `protoforge`, senza richieste all'ingresso |
| AC15-26 | Riuscito con un amministratore di prova; con quello reale in [B7](#b7-accessi-reali-browser-e-quadro-dei-criteri) | S: iniziale eliminato e rifiutato, file della password tolto; dopo arresto e riavvio e dopo la ricreazione la console funziona, HSTS è assente e l'iniziale non ricompare |
| AC15-27 | Riuscito sul PC Linux | S: commessa e riserva attraverso Nginx al primo avvio, scorte diminuite in Magazzino |

Le differenze volute fra i due realm sono elencate, una per una e con il motivo, in `tools/testing/realm-parity.py`: una in più o una in meno fa fallire la CI.

Scelte d'autore:

- **Il primo amministratore si controlla prima di accendere Keycloak.** Keycloak lo crea solo insieme a `master`: accenderlo senza password lascerebbe la console senza nessuno, e una password aggiunta dopo sarebbe ignorata. L'avvio guarda quindi il database e, se la prima accensione si era interrotta a metà, crea l'amministratore con il comando di Keycloak previsto per questo.
- **Indirizzo della console e HSTS si scrivono con una sola richiesta**: o ci sono entrambi o nessuno dei due.
- **Lo script dei provider usa la modalità `--production`**, senza password predefinita. Un certificato non riconosciuto lo ferma prima di inviare la password. Un file vuoto da compilare nasce insieme ai segreti.
- **L'identificativo del service account** è generato con i segreti e scritto nel realm all'importazione: Magazzino lo conosce già.

#### B3. Nginx

| ID | Esito | Prova |
| --- | --- | --- |
| AC15-14 | Riuscito | C e locale: otto percorsi vietati sull'ingresso e sei sulla console, fino a 50 forme ciascuno, con e senza barra finale, codificati una e due volte: sempre 404 e nessuna richiesta arrivata a Keycloak |
| AC15-17 | Riuscito | C e locale: pagina per ogni indirizzo del frontend, 404 per file e API inesistenti. B: ricarica di una pagina riservata |
| AC15-18 | Riuscito | C e locale: servizio spento, stessa intestazione e stesso codice del proxy di sviluppo; 503 di un servizio invariato. B: con Qualità spenta la pagina dice «Qualità non è raggiungibile» |
| AC15-19 | Riuscito | C e locale: POST, PUT e GET interrotti da un servizio finto con due indirizzi, arrivati una volta sola. Controprova: con le ripetizioni attive il PUT arriva due volte e la prova fallisce |
| AC15-20 | Riuscito | C e locale: servizio ricreato con un altro indirizzo, raggiunto senza riavviare Nginx |
| AC15-21 | Riuscito per le risposte; lo sviluppo in HTTP nello stesso browser è provato in [B7](#b7-accessi-reali-browser-e-quadro-dei-criteri) | C e locale: HSTS inviato da un servizio finto e fermato su entrambe le porte. S e B: nessuna risposta con HSTS durante accesso, console e prove dello stack |

Intestazioni aggiunte alle pagine del frontend. Non hanno prodotto errori nel browser durante accesso, ricarica e uscita:

| Intestazione | Perché |
| --- | --- |
| `Content-Security-Policy` | La pagina carica solo file e dati della stessa origine e nessun altro sito può incorporarla |
| `X-Content-Type-Options: nosniff` | Il browser non interpreta un file come un tipo diverso da quello dichiarato |
| `Referrer-Policy: no-referrer` | L'indirizzo della pagina non arriva ad altri siti |

Alle risposte dei servizi e di Keycloak non si aggiunge nulla: hanno già le proprie.

Scelte d'autore:

- **Un indirizzo ambiguo si rifiuta, non si interpreta.** Barre, punti e percentuali codificati, `;`, `\` e doppie barre danno 404. Nessun indirizzo di ProtoForge li usa.
- **Nei log non compaiono i parametri degli indirizzi**, perché al ritorno dal login contengono un codice riservato. Per lo stesso motivo gli errori di Nginx si registrano solo dal livello `crit`: l'esito di ogni richiesta resta nel registro degli accessi.
- **Il controllo di salute di Nginx** risponde solo dentro il container.

#### B4. Compose production

| ID | Esito | Prova |
| --- | --- | --- |
| AC15-10 | Riuscito sul PC Linux; su Windows nella [revisione](#revisione-di-davide-della-pr-b--28-e-29-dicembre-2026) | S: da zero a otto container sani in 30 secondi con un comando. Un servizio che non può partire viene nominato, con il suo log e senza segreti |
| AC15-13 | Riuscito sul PC Linux | S: sole porte 443 e 9443, su `127.0.0.1` |
| AC15-29 | Riuscito sul PC Linux e in CI | S: scorte caricate, secondo tentativo rifiutato, contenuto identico |
| AC15-30 | Riuscito sul PC Linux | S: dopo arresto e riavvio, e dopo la ricreazione con gli stessi volumi, restano commessa, scorte, riserva, persona, ruoli e provider. Un evento di Manutenzione in attesa nel broker è consegnato a Produzione in entrambi i casi |
| AC15-31 | Riuscito sul PC Linux | S: gli otto programmi interrotti insieme dall'interno ripartono e tornano sani da soli |
| AC15-34 | Riuscito | I e C: versioni uguali; una differenza simulata per ciascun componente è riconosciuta |
| AC15-36 | Completato con [B5](#b5-prova-completa-in-ci) e [B6](#b6-backup-e-guida) | S: 19 segreti cercati in `docker inspect`, argomenti dei processi, log e uscite del programma, nessuno presente |

Prove in più, senza un criterio proprio: 56 direzioni fra i container, di cui 34 aperte e tutte necessarie; uscita verso Internet del solo Keycloak, **con Docker Engine su Linux** (con Docker Desktop il blocco di Nginx [non è garantito](#revisione-di-davide-della-pr-b--28-e-29-dicembre-2026)); a ogni container soltanto i propri segreti; limiti e assenza di swap letti dal kernel; utente non root e file system in sola lettura per tutti.

**Memoria, prima lettura non definitiva.** Immagini locali del commit `6a88c39`, stack appena acceso, 18000 letture in dieci secondi da otto connessioni:

| Container | Riposo, MiB | Dopo il carico | Picco | Limite |
| --- | --- | --- | --- | --- |
| postgres | 203 | 210 | 224 | 384 |
| rabbitmq | 155 | 155 | 207 | 512 |
| keycloak | 702 | 734 | 735 | 1024 |
| inventory | 274 | 275 | 284 | 512 |
| production | 303 | 354 | 357 | 512 |
| quality | 288 | 288 | 313 | 512 |
| maintenance | 267 | 337 | 338 | 512 |
| nginx | 10 | 11 | 30 | 128 |
| **Somma** | 2202 | 2364 | 2488 | 4096 |

Contatori `oom` e `oom_kill` a zero per tutti. Il picco comprende l'avvio. Non sostituisce AC15-33.

Scelte d'autore:

- **Undici reti piccole invece di poche grandi**: due container condividono una rete solo se si parlano. Le sottoreti sono esplicite perché Docker, da solo, ne offre circa trenta in tutto; il programma sceglie un prefisso libero.
- **Le scorte le carica un secondo container di Magazzino**, con le regole del servizio stesso, eliminato subito dopo.
- **I database si preparano a ogni avvio** creando soltanto ciò che manca: così una prima accensione interrotta si completa ripetendo il comando.
- **L'attesa massima per la salute è di 300 secondi.**

#### Limiti di B1–B4

- **Windows non eseguito** in queste tappe: vedere la [revisione](#revisione-di-davide-della-pr-b--28-e-29-dicembre-2026).
- **Browser**: Chrome sul PC Linux, con il controllo del certificato disattivato **solo in quella finestra di prova**, perché l'autorità era usa e getta. Il certificato riconosciuto senza avvisi e gli accessi reali sono in [B7](#b7-accessi-reali-browser-e-quadro-dei-criteri).
- **Provider con credenziali finte** in queste tappe.
- **Rifiuto 401 dei servizi**: l'intestazione `WWW-Authenticate` contiene un indirizzo `http://localhost`, costruito dal servizio che non conosce l'ingresso HTTPS. Il frontend non lo usa. Codice dei servizi non toccato.
- **GitGuardian segnala tre «password» nel file `tools/testing/production-checks.py`.** Sono falsi positivi: le parole «pubblico», «manca» e «vuoto», scritte nei test accanto ai nomi dei segreti. Vanno chiuse dal suo pannello; non sono fra i controlli di `ci`.

#### B5. Prova completa in CI

Il job `stack-run` accende lo stack da zero con `tools/production/stack.py`, lo prova con `tools/testing/production-stack.py` e lo elimina. Gira in due parti parallele, ciascuna su un proprio runner: `operation` per l'uso e i guasti, `copies` per backup e ripristino. Riceve le immagini dal job `images` come file e ne confronta gli identificativi: sono le stesse che `publish` pubblica su `main`. Ha solo permessi di lettura ed è fra i prerequisiti di `ci`.

| ID | Esito | Prova |
| --- | --- | --- |
| AC15-15 | Riuscito via API, per intero; nel browser in [B7](#b7-accessi-reali-browser-e-quadro-dei-criteri) | C, S: commessa, riserva, assegnazione, completamento, lotto aperto in Qualità dall'evento, uno scarto su cinque pezzi, rilavorazione dello stesso pezzo, seconda verifica, commessa chiudibile |
| AC15-16 | Riuscito via API; nel browser in [B7](#b7-accessi-reali-browser-e-quadro-dei-criteri) | C, S: fermo di una macchina assegnata, completamento rifiutato con `MACHINE_STOPPED`, alternativa scelta, ripristino senza effetti automatici, lavorazione completata |
| AC15-22 | Riuscito per accesso, valori, rinnovo, uscita e revoca; qui i cinque minuti non si attendono, l'attesa vera è in [B7](#b7-accessi-reali-browser-e-quadro-dei-criteri) | C, S: PKCE applicato; 5 e 30 minuti letti nei token, 8 ore lette nel realm; refresh token usato, revocato o di una sessione chiusa rifiutato. |
| AC15-29 | Riuscito | C, S |
| AC15-35 | Riuscito | C: script identity e confronto dei realm. S: progetto nuovo dalla configurazione di sviluppo, quattro servizi Java avviati uno alla volta, ciascuno sano, 401 senza token e accesso con un token valido |
| AC15-36 | Riuscito | C, S: segreti cercati in `docker inspect`, argomenti, log e uscite del programma; ricerca nel diff |

**Nessuna fase è saltata sul runner.** Se una lo fosse, il riepilogo finale direbbe «PROVA NON COMPLETA» con i nomi.

**Se qualcosa fallisce** il job mostra la causa, poi stato e ultime 40 righe di ogni container. Segreti, token e parametri degli indirizzi sono sostituiti da `***`.

**La prova del contrario.** Su un branch usa e getta Keycloak era guasto di proposito: `stack-run` è fallito in entrambe le parti, `ci` è diventata rossa e `publish` è stato saltato ([esecuzione](https://github.com/Frero0/ProtoForge/actions/runs/52303695625)). La PR #55 è stata chiusa senza merge. Il rapporto nominava Keycloak e mostrava il suo messaggio; nei log scaricati non ci sono segreti, token o codici.

**Un difetto trovato dalla CI.** Una volta la parte `copies` è fallita con «messaggio di prova non inviato». La causa più probabile, riprodotta a parte, è una password casuale che iniziava con `-`, scambiata per un'opzione dal comando di prova. Riguardava solo il test, che è corretto e mostra il motivo del fallimento. Ora quattro segreti iniziano sempre con `-`: lo stack funziona anche così.

**Tempi.** Tutta la CI prima di B5: 6 min 37 s. Con B5: 10 min 51 s, di cui 4 min 47 s per la parte `operation`, la più lunga ([esecuzione](https://github.com/Frero0/ProtoForge/actions/runs/52301679041)). Nessun job supera i 10 minuti. La misura dell'ultimo commit è nella descrizione della PR.

Scelte d'autore:

- **Due parti parallele** invece di una: ogni parte prepara da sé i dati che le servono. Sul PC, senza `--part`, si eseguono tutte sullo stesso stack.
- **Le immagini passano come file anche nelle PR.** Prima accadeva solo su `main`. Restano un giorno e non arrivano al registro.

#### B6. Backup e guida

| ID | Esito | Prova |
| --- | --- | --- |
| AC15-32 | Riuscito | C, S, con dati di prova: vedere sotto |
| AC15-37 | Guida scritta e riletta; provati su Linux i comandi segnati | S. mkcert, accessi reali e passi nella console sono provati in [B7](#b7-accessi-reali-browser-e-quadro-dei-criteri), una parte su Windows nella [revisione](#revisione-di-davide-della-pr-b--28-e-29-dicembre-2026) |

Casi di AC15-32, tutti riusciti:

- backup rifiutato, senza toccare container, con eventi da pubblicare, coda non vuota, messaggio in una DLQ o broker spento;
- backup interrotto a metà, oppure rifiutato dal secondo controllo: stack di nuovo acceso, nessuna copia incompleta;
- copia alterata nei dati o nel riepilogo, copia incompleta, segreti diversi, progetto già esistente, originale acceso e commit diverso: ripristino rifiutato senza creare nulla;
- ripristino interrotto di colpo e completato con lo stesso comando;
- dati uguali nello stack ripristinato, poi originale riacceso con gli stessi container e gli stessi dati, tabella per tabella.

Scelte d'autore:

- **Il confronto riguarda ogni tabella**, con numero di righe e impronta del contenuto, prima che i servizi si accendano e comincino a scrivere.
- **Si richiedono uguali solo i due segreti scritti dentro i database**: quello del client di Produzione e l'identificativo del service account. Le password dei database e del broker possono cambiare, perché lo stack nuovo usa quelle presenti.
- **Il riepilogo contiene impronte dei segreti, mai i valori.** Chi ha la copia può riconoscere un segreto che già possiede, non ricavarlo.
- **Un ripristino a metà lascia un segnale** nella cartella dei segreti. Solo con quel segnale il programma elimina e rifà lo stack con quel nome; finché c'è, `avvia` lo rifiuta.
- **Si ripristina con il commit della copia**; per aggiornare si usa dopo `avvia --commit`.
- **`--rete`** sposta le reti interne se il PC usa già `10.213.x`: ricrea container e reti, non i volumi. Il programma non riconosce da solo questo conflitto.
- **L'avviso sulla memoria** compare solo se lo stack è spento. Con Docker Desktop guarda la memoria assegnata a Docker, non quella libera.

#### Limiti e prove non eseguite in B5–B6

- **Windows non eseguito** in queste tappe: vedere la [revisione](#revisione-di-davide-della-pr-b--28-e-29-dicembre-2026). L'avviso sulla memoria per Docker Desktop è provato solo in simulazione.
- **Aggiornamento del commit** provato con le stesse immagini sotto un altro nome, non con una versione diversa dello schema dei dati.
- **La copia non è cifrata**: la protegge solo l'accesso alla cartella. Su Windows valgono i permessi della cartella personale.
- **Scaricamento delle immagini dal registro attraverso `avvia`** non provato: le prove usano immagini già sul PC. Lo scaricamento da solo è riuscito il 28 dicembre, quello attraverso `avvia` il [29 dicembre](#immagini-pubblicate--29-dicembre-2026).
- **GitGuardian**: restano i tre falsi positivi di B1, nessuno nuovo.

#### B7. Accessi reali, browser e quadro dei criteri

Tutte le prove sono del **28 dicembre 2026**, sul codice `ca19e16`. *Linux* è il PC della [presa in carico](#piano-dellincaricato): Ubuntu 26.04.1, immagini locali di `ca19e16`, Chrome 159 e Firefox 162. *CI* è l'[esecuzione](https://github.com/Frero0/ProtoForge/actions/runs/52307130017) di quel commit. I commit successivi cambiano solo documenti.

**Chi ha eseguito che cosa.** Le tre voci non si equivalgono:

- **Federico**: di persona. Password, accessi ai provider, scelta degli account, autorizzazioni e segreti; conferma prima di eliminare `primo-amministratore` e prima di assegnare i ruoli; controllo del certificato in Chrome e Firefox; giudizio sulle schermate.
- **Browser guidato**: un browser comandato in automatico, sotto il controllo di Federico. Ha svolto il resto della navigazione: creazione ed eliminazione degli amministratori, assegnazione dei ruoli, controlli delle pagine, US02 e US03. Non è una prova manuale e non è una prova **B**, che spetta alla revisione.
- **Autore, programmi**: comandi e prove automatizzate sul PC Linux.

AC15-23, AC15-25 e AC15-26 restano prove di tipo **R** anche se la navigazione era guidata: usano gli account reali, con accessi e autorizzazioni di Federico. Le due prove su uno stack usa e getta, più sotto, usano invece un utente di prova.

Sullo stack definitivo `protoforge-production`:

| Prova | Esito | Chi |
| --- | --- | --- |
| Certificato mkcert | `https://localhost` e `https://localhost:9443` senza avvisi in Chrome e Firefox, installato come snap; nessun avviso nemmeno nel browser guidato | Federico; browser guidato |
| Amministratore | Personale creato e provato; `primo-amministratore` eliminato e rifiutato; file della password tolto; arresto e riavvio riusciti | Browser guidato per creazione, prova ed eliminazione; Federico per le password e la conferma prima di eliminare; programmi per file e riavvio |
| Accesso con GitHub e con Google | Applicazioni nuove, email diverse. L'utente nuovo vede «In attesa di abilitazione», anche aprendo `/commesse` | Federico per accessi, scelta degli account e autorizzazioni; browser guidato per il resto della navigazione e i controlli |
| Ruoli | Assegnati `production`, `quality` e `maintenance` all'utente Google: «Controlla di nuovo» apre l'applicazione senza rifare l'accesso. L'utente GitHub resta senza ruoli | Browser guidato, dopo la conferma di Federico |
| US02 | 5 pezzi, 1 respinto; **lo stesso pezzo** rilavorato e accettato; totale rimasto 5; commessa chiudibile | Browser guidato, con l'account reale di Federico: accesso e autorizzazione sono suoi |
| US03 | Macchina `MC-CNC-02` ferma, completamento rifiutato; alternativa `MC-CNC-01` scelta e riassegnata; ripristino senza effetti automatici; lavorazione completata. Dopo «Esci», `/commesse` richiede l'accesso | Come sopra |
| Schermate | Giudicate **chiare** | Federico |
| Backup e ripristino | Copia con commesse, utenti e provider reali, ripristinata in un progetto nuovo in 25 secondi: vedere sotto | Autore, programmi |

**Ripristino dei dati reali.** Nello stack ripristinato utenti, amministratore, credenziali, ruoli, provider, collegamenti, commesse e scorte sono uguali all'originale, confrontati con conteggi e impronte senza mostrare valori. L'unica tabella diversa su cinque database è `jgroups_ping`, dove Keycloak registra il proprio processo acceso. Riacceso l'originale: stessi container e stessi dati, tranne quella tabella e `server_config`, che Keycloak riscrive a ogni avvio. La pagina di accesso mostra Google e GitHub in entrambi; l'accesso reale **non** è stato ripetuto sul ripristinato, poi eliminato con i suoi volumi dopo la conferma di Federico.

**Rinnovo con attesa vera, AC15-22.** Chrome guidato, stack usa e getta, utente di prova, certificato mkcert riconosciuto. La pagina `/manutenzione` è rimasta aperta **390 secondi** senza interventi né ricariche. Dopo 237 secondi il frontend ha rinnovato il token da solo, con una sola richiesta `refresh_token` conclusa con 200. «Aggiorna», premuto alla fine, ha funzionato senza nuovo accesso e con un token diverso da quello iniziale. Intanto la pagina rileggeva i dati ogni cinque secondi, come fa sempre: «ferma» significa senza azioni della persona. Con lo stack definitivo l'attesa era stata di circa tre minuti e non dimostrava il rinnovo.

**Sviluppo in HTTP nello stesso browser, AC15-21.** Con lo stesso profilo di Chrome, dopo `https://localhost` e `https://localhost:9443`, il frontend di sviluppo si è aperto su `http://localhost:5173` ed è rimasto in HTTP. Nessuna delle 105 risposte precedenti conteneva HSTS. Il certificato era riconosciuto: con uno non riconosciuto il browser ignorerebbe HSTS e la prova non varrebbe. Provata la pagina iniziale, senza lo stack di sviluppo acceso.

**Quadro dei criteri della PR B**, al 28 dicembre; quello finale è nella [chiusura](#esito-dei-criteri). Tipi di prova come nei [criteri](#criteri-di-accettazione). La colonna Windows riporta ciò che risulta dalla [revisione di Davide](#revisione-di-davide-della-pr-b--28-e-29-dicembre-2026), su `df3e386`: dove è scritto «non risulta», i suoi testi non ne parlano. Le prove via API erano con la codifica impostata a mano, prima della correzione.

| ID | Esito | Tipo e sistema | Chi | Windows, Davide |
| --- | --- | --- | --- | --- |
| AC15-10 | Riuscito | C; S su Linux, anche sullo stack definitivo | CI; autore, programmi | Riuscito: otto container sani in 64 s |
| AC15-11 | Riuscito | I; C; S: sullo stack definitivo nominate le tre voci mancanti | CI; autore, programmi | Riuscito, I |
| AC15-12 | Riuscito | I; S, anche sullo stack definitivo | CI; autore, programmi | Riuscito, I e S |
| AC15-13 | Riuscito | C; S | CI; autore, programmi | Riuscito |
| AC15-14 | Riuscito | C; S | CI; autore, programmi | In parte: console e `master` chiusi sull'ingresso |
| AC15-15 | Riuscito | C e S via API; S nel browser; B | CI; autore, programmi; browser guidato; revisione | Riuscito, via API e **B** |
| AC15-16 | Riuscito | C e S via API; S nel browser; B | CI; autore, programmi; browser guidato; revisione | Riuscito, via API e **B** |
| AC15-17 | Riuscito | C; S nel browser | CI; browser guidato | Non risulta |
| AC15-18 | Riuscito | C; S nel browser | CI; browser guidato | In parte: Qualità spenta, **B** |
| AC15-19 | Riuscito | C; S | CI; autore, programmi | Non risulta |
| AC15-20 | Riuscito | C; S | CI; autore, programmi | Non risulta |
| AC15-21 | Riuscito | C; S; S nel browser con certificato riconosciuto. **R non svolta**: nessuna prova di persona | CI; browser guidato | Riuscito, **B** |
| AC15-22 | Riuscito | C; S nel browser, con attesa vera; B | CI; browser guidato; revisione | Riuscito, **B** con 391 s di attesa |
| AC15-23 | Riuscito | R, con navigazione guidata | Federico; browser guidato | Non eseguito |
| AC15-24 | Riuscito | C; S | CI; autore, programmi | Riuscito |
| AC15-25 | Riuscito | C; S; R per l'uso della console, con navigazione guidata | CI; autore, programmi; Federico; browser guidato | Riuscito |
| AC15-26 | Riuscito | C e S con un amministratore di prova; R con quello reale, con navigazione guidata. Ricreazione dei container provata solo con quello di prova | CI; autore, programmi; Federico; browser guidato | Riuscito con un amministratore di prova |
| AC15-27 | Riuscito | C; S | CI; autore, programmi | Riuscito |
| AC15-28 | Riuscito | I; C | CI; autore, programmi | Riuscito, I |
| AC15-29 | Riuscito | C; S. Sullo stack definitivo un solo caricamento | CI; autore, programmi | Riuscito |
| AC15-30 | Riuscito | C; S | CI; autore, programmi | Riuscito |
| AC15-31 | Riuscito | C; S | CI; autore, programmi | Riuscito |
| AC15-32 | Riuscito | C; S con dati di prova e con dati reali | CI; autore, programmi | In parte: backup e ripristino con i comandi; parte `copies` non eseguita |
| AC15-33 | **Da fare dopo il merge** | S, con le immagini pubblicate | — | Non eseguito |
| AC15-34 | Riuscito | I; C | CI; autore, programmi | Riuscito, I |
| AC15-35 | Riuscito | C; S | CI; autore, programmi | Non risulta |
| AC15-36 | Riuscito | C; S; ricerca nel diff | CI; autore, programmi | Riuscito |
| AC15-37 | Riuscito su Linux; in parte su Windows | Comandi eseguiti; i passi non provati sono segnati nella guida | Federico; browser guidato; autore, programmi | In parte: solo i passi segnati nella guida |
| AC15-38 | Riuscito | R su Linux: Chrome e Firefox snap. Chromium snap non provato | Federico | Riuscito con Chrome |
| AC15-39 | Riuscito | R | Federico | — |
| AC15-40 | Riuscito | Questa scheda e la PR | Autore; revisione | Riuscito |

**Limiti di B7.**

- **Windows** è provato solo da Davide, nella [revisione](#revisione-di-davide-della-pr-b--28-e-29-dicembre-2026): non la parte `copies`, gli accessi reali e AC15-33.
- **Stessa email per Google e GitHub** non provata qui: le due email sono diverse. Resta la prova di [TSK-14](TSK-14-accesso-completo.md).
- **Riavvio del PC con lo stack acceso** non provato in B7; [riuscito](#riavvio-del-pc-con-lo-stack-acceso) il 29 dicembre.
- **Password persa dell'unico amministratore**: nessun recupero semplice. Conviene crearne un secondo.

#### Revisione di Davide della PR B — 28 e 29 dicembre 2026

[Review](https://github.com/Frero0/ProtoForge/pull/54#pullrequestreview-6534188052) del 28 dicembre su `df3e386be6c590101ddfd9f4d2ad074240d0d1af`, base `5575915a3dcac17a677114a774ab9eca1996247f`. Esito: **modifiche richieste**, per due problemi. [Ricontrollo](https://github.com/Frero0/ProtoForge/pull/54#issuecomment-8178843641) del 29 dicembre sullo stesso head, per chiarire il secondo.

Windows 11 Home build 26300; Docker Desktop 4.43.2, motore 28.3.2, Compose 2.38.2; Python 3.13.1; Java 25.0.5.1; Node 26.15.0; Chrome 159. Stack proprio e utente di prova.

| Prova su Windows | Esito |
| --- | --- |
| `build-images.py` | Riuscita in 126 secondi |
| `production-checks.py` | Riuscita in 351 secondi: 16 gruppi, escluso il caso dei permessi di Linux |
| `production-stack.py --part operation`, come documentato | **Fallita** al secondo caricamento delle scorte: primo problema |
| La stessa, con la codifica impostata a mano | Supera le scorte e **si ferma sulla rete**: secondo problema. Le 56 direzioni fra container sono corrette |
| La stessa, con codifica a mano e senza la fase di rete | Riuscita in 705 secondi: 17 fasi su 18 |
| Avvio e HTTPS | Otto container sani in 64 secondi; Chrome riconosce il certificato su 443 e 9443 |
| US02 e US03 nel browser | Riuscite, con navigazione automatizzata |
| Rinnovo | Dopo 391 secondi senza interventi: token rinnovato, «Aggiorna» senza nuovo accesso |
| Qualità spenta | 502 e «Qualità non è raggiungibile»; poi torna sana |
| Sviluppo nello stesso profilo di Chrome | `http://localhost:5173` resta in HTTP |
| Riavvio, backup e ripristino | Riusciti: 55 secondi il backup, 51 il ripristino, cinque database uguali alla copia |

Memoria di Docker 7,57 GiB; minimo libero su Windows 2461 MiB. Non è AC15-33. **Non eseguiti su Windows:** parte `copies`, accessi reali con Google e GitHub, AC15-33.

**Primo problema, la codifica.** Quando l'uscita di un programma Python è raccolta da un altro, su Windows Python non scrive in UTF-8. La prova legge UTF-8 e «già dei dati» arrivava rovinato. Il rifiuto di `stack.py` era giusto: sbagliava la prova. *Correzione:* tutti i programmi Python avviati da `production-stack.py` passano da un solo punto, che fissa UTF-8 per chi scrive e per chi legge; non serve impostare nulla. *Prova:* su Linux, con `PYTHONIOENCODING=cp1252`, la versione precedente si ferma nello stesso punto. Un caso di `production-checks.py` ripete la simulazione e verifica che senza la correzione fallisca.

**Secondo problema, Nginx verso Internet.** Il blocco sta nella rete su cui Nginx riceve le connessioni del PC, che non traduce gli indirizzi. Davide ha accertato che con Docker Desktop non basta: da una rete uguale una richiesta HTTPS vera riceve 200. Lì le connessioni verso l'esterno le apre un programma di Windows, fuori da quella regola. Quindi:

| Motore | Chi esce verso Internet |
| --- | --- |
| Docker Engine su Linux, e CI | Soltanto Keycloak: la prova fallisce se esce un altro |
| Docker Desktop | Keycloak; anche Nginx **può** uscire. La prova fallisce se esce un altro dei sei container e dichiara che il blocco di Nginx non è garantito |

*Perché il limite è accettabile.* Nginx inoltra soltanto verso i servizi interni indicati nella sua configurazione: nessuna richiesta del browser può fargli scegliere un'altra destinazione. Il blocco è una seconda difesa, utile se Nginx fosse compromesso. Servizi, database e broker restano su reti interne anche con Docker Desktop. La configurazione delle reti non è cambiata.

*Prova.* La regola è in `production-checks.py`, con il motore simulato nelle forme note. Con Docker Desktop vero la prova corretta è riuscita nel [ricontrollo del 29 dicembre](#ricontrollo-di-davide-e-correzione-della-prova).

### Passi di Federico per B7

**Svolti il 28 dicembre 2026** da Federico, da un browser guidato sotto il suo controllo e da programmi: chi ha fatto che cosa, con gli esiti, è in [B7](#b7-accessi-reali-browser-e-quadro-dei-criteri). I passi restano per chi deve ripeterli.

**Da dove lavorare:** dal clone principale, non da un worktree temporaneo. Segreti e copie restano nella cartella da cui si lavora: eliminandola si perderebbero.

**Chi li ripete adesso** lavora da `main` aggiornato e usa le immagini pubblicate, come nella [guida](../development.md#5-accendere-lo-stack): il blocco qui sotto non serve e il commit dei passi 6 e 7 è quello di `origin/main`. Per B7, prima del merge, nel clone principale senza modifiche in corso:

```bash
git fetch origin
git switch --detach origin/feat/tsk-15-stack
python3 tools/development/build-images.py
```

*Risultato atteso:* sei immagini con il commit del branch. Serve Node 26, come per il frontend. Fino al merge bisognava **restare su questa versione**: `main` non ignorava ancora `infra/production/secrets/` e `infra/production/backups/`, quindi da lì un `git add` li avrebbe inclusi. I comandi della tabella sono per il terminale di Linux.

Seguire l'ordine. I dettagli sono nella [guida](../development.md#guida-dal-pc-vuoto-allo-stack-acceso). **Non copiare mai in chat, nella PR o in una schermata**: contenuto di `infra/production/secrets/` e `infra/production/backups/`, password, client secret, codici nella barra degli indirizzi dopo il login, `rootCA-key.pem`, email e nomi reali. Basta scrivere «riuscito» o il messaggio d'errore.

| # | Che cosa fare | Risultato atteso | Attenzione |
| --- | --- | --- | --- |
| 1 | Nel [pannello di GitGuardian](https://dashboard.gitguardian.com) segnare come falsi positivi i tre avvisi della PR #54 | Avvisi chiusi | Sono parole nei test, non segreti |
| 2 | Fermare gli altri stack accesi; chiudere i programmi pesanti; `free -m` | Almeno 4 GiB nella colonna `available` | |
| 3 | `python3 tools/production/stack.py segreti` | Elenco dei file creati, senza valori | Non aprire i file |
| 4 | Installare mkcert, poi `mkcert -install` | Autorità locale installata | Non copiare la cartella di `mkcert -CAROOT` |
| 5 | `mkcert -cert-file infra/production/secrets/localhost.pem -key-file infra/production/secrets/localhost-key.pem localhost`, poi ripetere il passo 3 | Due file creati; «nessuno sostituito» | La chiave è privata |
| 6 | Scrivere con un editor `infra/production/secrets/primo-amministratore/KEYCLOAK_ADMIN_PASSWORD` | `python3 tools/production/stack.py controlla --commit $(git rev-parse HEAD)` risponde «Controllo riuscito» | Mai passare la password in un comando |
| 7 | `python3 tools/production/stack.py avvia --commit $(git rev-parse HEAD)` | «Stack acceso: ogni container è sano» | Sono le immagini locali del branch |
| 8 | Aprire `https://localhost` e `https://localhost:9443` in ogni browser che si userà | Nessun avviso sul certificato. Annotare browser ed esito | Non scavalcare un avviso |
| 9 | Nella console creare il proprio amministratore, provarlo, eliminare `primo-amministratore`, poi il file del passo 6 | La vecchia credenziale è rifiutata | Eliminare solo dopo aver provato la nuova |
| 10 | `python3 tools/production/stack.py ferma`, poi `avvia` | Di nuovo acceso, console funzionante | |
| 11 | Creare le [applicazioni Google e GitHub nuove](#2-applicazioni-google-e-github-nuove) e compilare `infra/production/secrets/identity-providers.env` | Quattro valori nel file | Mai i client secret altrove |
| 12 | `python3 tools/development/provision-identity-providers.py --production --admin <nome utente>` | `creato` per entrambi | La password si scrive solo quando la chiede |
| 13 | Entrare da `https://localhost` con GitHub, uscire, entrare con Google; assegnare i ruoli dalla console; «Controlla di nuovo» | Prima «In attesa di abilitazione», poi si entra senza rifare il login | Niente schermate con email |
| 14 | `python3 tools/production/stack.py scorte` | «Scorte iniziali caricate» | Una volta sola |
| 15 | Percorrere [US02](../requirements/US02.md) e [US03](../requirements/US03.md) dal browser. Lasciare la pagina aperta più di cinque minuti, poi usarla | Tutto si completa; la sessione si rinnova da sola. Annotare se le schermate sono chiare | |
| 16 | `python3 tools/production/stack.py backup` | «Copia completata» e stack acceso | La copia non si invia |
| 17 | `ferma`, poi `ripristina --copia infra/production/backups/<nome> --progetto protoforge-prova-1`; controllare i dati; tornare all'originale | Stessi dati e utenti in entrambi | Mai `down -v` su `protoforge-production` |
| 18 | `ferma`; avviare lo sviluppo come sempre e aprire `http://localhost:5173` nello stesso browser | La pagina si apre in HTTP | Verifica che HSTS non sia rimasto |

B8, cioè la memoria con le immagini pubblicate, è nella [chiusura](#chiusura-documentale--29-dicembre-2026). Le prove su Windows sono nella [revisione di Davide](#revisione-di-davide-della-pr-b--28-e-29-dicembre-2026).

#### Da dove riprendere

Nessun passo di TSK-15 è in sospeso: esiti, limiti e seguiti sono nella [chiusura](#chiusura-documentale--29-dicembre-2026). Per usare lo stack definitivo vedere [dove si trova e che cosa conservare](#stack-protoforge-production-e-copie).

### Chiusura documentale — 29 dicembre 2026

Responsabile e autore di TSK-15 **Federico**, revisore **Davide**. Il branch `docs/tsk-15-chiusura` parte da origin/main `9ff6dd3d92048b34884b609e9ff962fead120ddd`, verificato con fetch, in un worktree separato dal clone principale. Oltre ai documenti cambia **una prova**, `production-stack.py`, con la sua regola in `production-checks.py`: il motivo è [più sotto](#ricontrollo-di-davide-e-correzione-della-prova). Servizi, frontend, configurazione dello stack, contratti e criteri sono invariati.

| Integrazione verificata | Valore |
| --- | --- |
| Preparazione | [PR #51](https://github.com/Frero0/ProtoForge/pull/51), squash `47d4d7885c4b9f19a743f9c03b520b39a3b5a42c`; genitore unico `1a29db2e707135cf4bf371e735174ebe34caf4ab`; albero `d61c4ea6ffe535694dd1aa9410d313aa11b134a5`, identico a quello dell'head approvato da Davide `1b9c79df7478bf028506c3af0ac06f1204d124d8` |
| PR A, immagini | [PR #52](https://github.com/Frero0/ProtoForge/pull/52), squash `5575915a3dcac17a677114a774ab9eca1996247f`; genitore unico `47d4d78`; albero `6762e0467760809f519c05ba857c4d7cfcd75445`, identico a quello dell'head approvato da Davide `a515331ed93ddabfb70c67b27c491fb4db248483` |
| PR B, stack completo | [PR #54](https://github.com/Frero0/ProtoForge/pull/54), squash `9ff6dd3d92048b34884b609e9ff962fead120ddd`; genitore unico `5575915`; albero `a60a40f0db1d0bfe32144eaf58d07fc2a9fa6c9a`, identico a quello dell'head [approvato da Davide](https://github.com/Frero0/ProtoForge/pull/54#pullrequestreview-6542384027) `d2b6a561e20ea405bc0f32f996437a35fd927644` |
| CI su main | [run 52488243898](https://github.com/Frero0/ProtoForge/actions/runs/52488243898) da push su `9ff6dd3`, verde al primo tentativo in tutti i job, compresi `stack-run` nelle due parti e `publish` |

TSK-15 è **Conclusa nella presente registrazione**; prima dell'integrazione di questa PR la registrazione è proposta; con l'integrazione diventa corrente, senza PR di stato successive. Con TSK-15 si completa la fase 8.

#### Immagini pubblicate — 29 dicembre 2026

Etichetta `9ff6dd3d92048b34884b609e9ff962fead120ddd`, impronte dal log di `publish`:

| Immagine | Impronta nel registro |
| --- | --- |
| `protoforge-production` | `sha256:4d5516cda9c4086f176ada8a5c6f958b316dffd5cb19b3cb083c37a49913fbc1` |
| `protoforge-inventory` | `sha256:fa057b720af928a397233af83f33342720f3a5ad9f21c8a56652b0991bac8c86` |
| `protoforge-quality` | `sha256:c51af7cd87915af0b9801a4cfeb1674b1cc856e47bcd269edb2050299f45c10f` |
| `protoforge-maintenance` | `sha256:07076f4f2d14892ff228c8858510565f52b8562ae44e5b75b6671237caf46c5c` |
| `protoforge-frontend` | `sha256:f9b588b873ad091e3902019bb03d5a6d18d8b9cccb4ee5fa0a7d7017982e8680` |
| `protoforge-keycloak` | `sha256:f3ddd7baff22a17223e3ec2fe397cfb1101d270f2f22897e2bcdc27e5255f3e5` |

Sul PC Linux `protoforge-production` è passato da `ca19e16` a queste immagini con `avvia --commit`, dopo un backup. Il comando le ha scaricate **senza accesso al registro** in circa 9 secondi; le impronte sono uguali a quelle del log. Il tempo non vale per un PC vuoto: probabilmente parte degli strati era già presente. Su Windows lo scaricamento non è stato eseguito.

#### Riavvio del PC con lo stack acceso

Riuscito su Linux il 29 dicembre 2026. I container di `protoforge-production` sono ripartiti da soli pochi secondi dopo l'accensione. Al primo controllo, dopo circa due minuti e mezzo, erano **otto su otto sani**, senza alcun comando; applicazione e console rispondevano. Su Windows non è stato provato.

#### Prova definitiva della memoria, AC15-33

**Riuscita** su Linux il 29 dicembre 2026, in una sola esecuzione. **Su Windows non è stata eseguita.**

**Condizioni.**

- PC della [presa in carico](#piano-dellincaricato), con 14.629 MiB di memoria, alla corrente, acceso da 4 minuti.
- Aperti VS Code, con un programma nel suo terminale da circa 250 MiB, e Firefox. Era attivo anche un programma **in background** partito con il sistema, il servizio di MathWorks, circa 310 MiB: è rimasto acceso e il suo consumo è compreso nella misura.
- 8.429 MiB disponibili prima di accendere lo stack; swap del PC a zero.
- Immagini pubblicate di `9ff6dd3`, con le impronte verificate, e file Compose definitivo.
- **Stack usa e getta**, eliminato alla fine: quello definitivo, fermo durante la prova, ha soltanto utenti reali, che entrano con Google e GitHub, e il carico richiede un utente di prova.
- Cinque minuti di riposo, dieci di carico, una lettura ogni cinque secondi. Il programma di misura non è nella repository: accende lo stack e percorre US02 e US03 con le fasi di `production-stack.py`.

**Carico.** 49.004 letture delle API, 61.244 pagine e file del frontend, 396 accessi e 425 rinnovi, tutto attraverso Nginx, senza risposte inattese; US02 e US03 completate tramite API.

| Voce del criterio | Esito |
| --- | --- |
| Limiti applicati a tutti, swap vietato ai container | Sì |
| Otto container sani a ogni lettura | Sì |
| Nessun container chiuso per memoria o riavviato | Sì |
| Almeno 1,5 GiB disponibili sul PC sotto carico | Sì: minimo **5.759 MiB** |
| Nessun evento `oom` o `oom_kill` durante il carico | Sì: contatori a zero in tutti i container, prima e dopo |

Valori in MiB, compresa la cache dei file. *Riposo* è la media, *carico* il massimo; il *picco* parte dall'accensione.

| Container | Riposo | Carico | Picco | Limite | Margine fra picco e limite |
| --- | --- | --- | --- | --- | --- |
| postgres | 281 | 332 | 338 | 384 | 46 |
| rabbitmq | 142 | 148 | 188 | 512 | 324 |
| keycloak | 655 | 720 | 726 | 1024 | 298 |
| inventory | 257 | 285 | 288 | 512 | 224 |
| production | 283 | 364 | 366 | 512 | 146 |
| quality | 260 | 329 | 332 | 512 | 180 |
| maintenance | 261 | 332 | 335 | 512 | 177 |
| nginx | 6 | 16 | 16 | 128 | 112 |

**Il margine di PostgreSQL, 46 MiB, comprende la cache dei file**, cioè copie di dati già su disco che il sistema può liberare quando serve memoria. Senza cache il massimo sotto carico è stato 211 MiB. Nessun container ha toccato il proprio limite.

Lo **swap del PC** è rimasto a zero dall'inizio alla fine. Margine e swap si registrano ma non decidono l'esito.

#### Ricontrollo di Davide e correzione della prova

[Review APPROVATA](https://github.com/Frero0/ProtoForge/pull/54#pullrequestreview-6542384027) del 29 dicembre su `d2b6a56`, stesso PC Windows. I due problemi della review precedente sono risolti, senza impostare variabili.

| Prova su Windows | Esito |
| --- | --- |
| `build-images.py` | Riuscita in 106 secondi. Un primo tentativo si era fermato perché il terminale usava Node 22 |
| `production-checks.py` | Riuscita in 358 secondi: 18 gruppi, escluso il caso dei permessi di Linux |
| `production-stack.py --part operation`, primo tentativo | **Fallito** dopo 233 secondi, nella fase `session` |
| La stessa, ripetuta per intero | Riuscita in 701 secondi: **18 fasi su 18**. Escono verso Internet Keycloak e Nginx, con l'avviso previsto per Docker Desktop |

Minimo di memoria libera su Windows: 2.339 MiB, con 7,57 GiB assegnati a Docker. Non è AC15-33. Browser, backup e ripristino non sono stati ripetuti, perché il codice dello stack era invariato.

**Perché il primo tentativo è fallito.** Keycloak comunica due cose diverse: la **durata** scritta nel token, dall'emissione alla scadenza, e il **tempo residuo** nella risposta, calcolato un attimo dopo. Il token durava i 1.800 secondi previsti, ma ne restavano 1.799. La prova pretendeva lo stesso numero per entrambi: sbagliava la prova, non lo stack.

**Correzione, in questa PR.** La durata del token resta **esatta**: 300 secondi per l'accesso, 1.800 per il rinnovo. Il tempo residuo può essere inferiore fino a 5 secondi, mai superiore. La regola è in `production-checks.py`, provata con valori pieni, 1.799 e 1.795 accettati; 1.794, 1.801 e una durata del token sbagliata rifiutati.

*Prova dell'autore su Linux*, con le immagini costruite da `8ca61ab`: `production-checks.py` riuscito, 19 gruppi; `production-stack.py --part operation` riuscito, 18 fasi su 18 in 196 secondi. Su Windows la versione corretta non è stata eseguita.

#### Persone

- **Federico:** autore di preparazione, PR A, PR B e chiusura; accessi reali, conferme e giudizio sulle schermate.
- **Davide:** revisore delle PR #51, #52 e #54, con prove su Windows. Non ha partecipato alle decisioni dell'ADR-0011.

#### Esito dei criteri

Tipi di prova come nei [criteri](#criteri-di-accettazione). «Browser guidato» è spiegato in [B7](#b7-accessi-reali-browser-e-quadro-dei-criteri). Dove è scritto «non risulta», i testi di Davide non ne parlano. Le prove su Windows della PR A sono su `5cfa63d`, confermate su `a515331`; quelle della PR B su `df3e386` e, per le due prove automatiche ripetute, su `d2b6a56`.

| ID | Autore, Linux e CI | Davide, Windows | Esito |
| --- | --- | --- | --- |
| AC15-01 | C; locale | Costruzione e utente effettivo delle sei immagini | Riuscito |
| AC15-02 | C, dopo i merge delle PR A e B | Non eseguito | Riuscito |
| AC15-03 | C | Log della CI riletti; confronto con i file locali | Riuscito |
| AC15-04 | C; lettura del workflow | Lettura del workflow e della CI | Riuscito |
| AC15-05 | I; C; browser automatizzato | I; B | Riuscito |
| AC15-06 | C; locale, sui quattro servizi | Riuscito sui quattro servizi | Riuscito |
| AC15-07 | I; C | I; risposta da un altro container | Riuscito |
| AC15-08 | C; locale | Riuscito | Riuscito; una ricerca riconosce solo forme note |
| AC15-09 | C, con un run rosso voluto | CI e run rosso riletti | Riuscito |
| AC15-10 | C; S, anche sullo stack definitivo | S | Riuscito |
| AC15-11 | I; C; S | I | Riuscito |
| AC15-12 | I; S | I, senza i permessi di Linux; S | Riuscito |
| AC15-13 | C; S | S | Riuscito |
| AC15-14 | C; S | In parte: console e `master` chiusi sull'ingresso | Riuscito |
| AC15-15 | C e S via API; browser guidato | Via API; B | Riuscito |
| AC15-16 | C e S via API; browser guidato | Via API; B | Riuscito |
| AC15-17 | C; browser guidato | Non risulta | Riuscito |
| AC15-18 | C; browser guidato | In parte: Qualità spenta, B | Riuscito |
| AC15-19 | C; S | Non risulta | Riuscito |
| AC15-20 | C; S | Non risulta | Riuscito |
| AC15-21 | C; S; browser guidato con certificato riconosciuto | B | Riuscito; **R non svolta**, nessuna prova di persona |
| AC15-22 | C; S; browser guidato con attesa vera | S, nella ripetizione; B con 391 secondi di attesa | Riuscito, con la correzione della prova |
| AC15-23 | R, con navigazione guidata | Non eseguito | Riuscito |
| AC15-24 | C; S | S | Riuscito |
| AC15-25 | C; S; R, con navigazione guidata | S | Riuscito |
| AC15-26 | C e S con un amministratore di prova; R con quello reale, con navigazione guidata | S con un amministratore di prova | Riuscito; ricreazione dei container solo con quello di prova |
| AC15-27 | C; S | S | Riuscito |
| AC15-28 | I; C | I | Riuscito |
| AC15-29 | C; S | S | Riuscito |
| AC15-30 | C; S, compreso il riavvio del PC | S, senza riavvio del PC | Riuscito |
| AC15-31 | C; S | S | Riuscito |
| AC15-32 | C; S con dati di prova e reali | In parte: backup e ripristino con i comandi, non la parte `copies` | Riuscito |
| AC15-33 | S, con le immagini pubblicate | **Non eseguito** | [Riuscito su Linux](#prova-definitiva-della-memoria-ac15-33) |
| AC15-34 | I; C | I | Riuscito |
| AC15-35 | C; S | Non risulta | Riuscito |
| AC15-36 | C; S; ricerca nel diff | S | Riuscito; una ricerca non esclude ogni caso |
| AC15-37 | Comandi eseguiti e rilettura | In parte: i passi segnati nella guida | Riuscito su Linux, in parte su Windows |
| AC15-38 | R con Chrome e Firefox snap | Chrome | Riuscito; Chromium snap non provato |
| AC15-39 | R | — | Riuscito: schermate chiare |
| AC15-40 | Scheda e PR | Evidenze distinte e prove non eseguite dichiarate | Riuscito |

#### Limiti

- **Windows, non eseguiti:** AC15-33, accessi reali con Google e GitHub, parte `copies`, riavvio del PC con lo stack acceso, scaricamento delle immagini pubblicate.
- **Blocco di Nginx verso Internet non garantito con Docker Desktop:** [limite accettato](#revisione-di-davide-della-pr-b--28-e-29-dicembre-2026). Con Docker Engine su Linux esce soltanto Keycloak.
- **Le copie non sono cifrate:** le protegge solo l'accesso alla cartella.
- **Un solo amministratore** sullo stack definitivo: se perde la password non c'è un recupero semplice.
- **Aggiornamento a uno schema dei dati diverso** non provato: finora le versioni usate hanno lo stesso schema.
- **Google e GitHub con la stessa email:** collegamento provato solo con provider simulati, in [TSK-14](TSK-14-accesso-completo.md#limiti).
- **Memoria:** una sola misura, su un solo PC, con dieci minuti di carico.
- **Chiusura della commessa:** il comando non esiste. US02 arriva alla commessa **chiudibile**, come registrato in [US02](../requirements/US02.md).

#### Seguiti

I quattro [seguiti di TSK-14](TSK-14-accesso-completo.md#seguiti) affidati a TSK-15 sono chiusi: Keycloak in modalità `start` con database persistente, indirizzi definitivi in HTTPS, applicazioni nuove dei provider, nessun utente di prova.

**Senza un task assegnato:**

- **`tools/testing/identity-providers-config.py`** legge l'uscita di un programma Python senza fissarne la codifica: su Windows può avere lo stesso [problema delle lettere accentate](#revisione-di-davide-della-pr-b--28-e-29-dicembre-2026) già corretto in `production-stack.py`;
- creare un secondo amministratore sullo stack definitivo;
- decidere se cifrare le copie, prima di spostarle dal PC;
- provare l'aggiornamento quando una versione cambierà lo schema dei dati, dopo un backup;
- riconsiderare il blocco di Nginx se la dimostrazione usasse Docker Desktop;
- l'intestazione `WWW-Authenticate` dei servizi riporta un indirizzo in `http://`, che il frontend non usa;
- chiudere dal pannello di GitGuardian i tre falsi positivi della PR #54, se ancora aperti.

#### Stack protoforge-production e copie

È sul PC Linux di Federico, con le immagini pubblicate di `9ff6dd3`, e contiene utenti e provider **reali**.

- Si ferma con `ferma` e si riaccende con `avvia`, dal clone principale, dove sono i segreti. **Mai** `down`.
- **Conservare** la cartella dei segreti: senza, database e copie non si aprono.

Copie da conservare sullo stesso PC:

| Copia | Contenuto |
| --- | --- |
| `protoforge-production-20261228-145834` | **Punto di partenza della dimostrazione**, prima di ogni commessa |
| `protoforge-production-20261228-151431` | Dopo US02 e US03 |
| `protoforge-production-20261229-092634` | Prima del passaggio alle immagini pubblicate |

Segue TSK-16. Questa chiusura non lo prepara, non lo assegna e non lo avvia.
