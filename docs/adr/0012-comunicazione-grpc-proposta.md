---
stato: accettata
aggiornato: 2026-12-30
---
# ADR-0012 — Specifica della commessa letta da Qualità con gRPC

Stato: **Accettata** da Federico il 30 dicembre 2026, secondo la [procedura](../tasks/README.md#revisione-indipendente) che consente a uno dei due componenti di accettare una decisione. Davide non ha partecipato: è informato nella PR della preparazione e questo documento non gli attribuisce accordi o verifiche.
Attività: [TSK-16](../tasks/TSK-16-comunicazione-grpc.md), fase 9 «Addizionali».
Base documentale: main `9ac933475e5f7fdf66ddd898b22696f08480fa5a`.

## Contesto

Chi verifica un pezzo può respingerlo con il difetto `DIMENSION_OUT_OF_TOLERANCE`, cioè «misura fuori tolleranza». Le schermate di Qualità però **non mostrano le tolleranze**. Specifica, materiale e tolleranze sono salvati nella commessa, in Produzione, e il ruolo `quality` non può leggerla: riceve 403. Oggi chi verifica deve conoscere quei dati per altra via.

L'addizionale [A01](../requirements/README.md) chiede un meccanismo di comunicazione fra servizi **in più** rispetto a quelli obbligatori. Le linee guida ne ammettono tre: gRPC, RabbitMQ e Kafka. REST e RabbitMQ sono già usati per i requisiti obbligatori R03 e R04. Il verbale di avvio diceva «gRPC/rabbit»: restava da precisare.

Termini usati qui:

- **Chiamata sincrona:** chi chiede aspetta la risposta. Se l'altro servizio è spento, la risposta non arriva.
- **gRPC:** modo di chiamare una funzione di un altro programma attraverso la rete. I dati viaggiano in forma binaria, su HTTP/2.
- **File `.proto`:** il contratto di gRPC. Elenca le funzioni disponibili e i campi dei messaggi, ciascuno con un numero.
- **Codice generato:** classi Java che uno strumento ricava dal `.proto`. Chi chiama usa uno **stub**, un oggetto locale che spedisce la richiesta.
- **Chiamata unaria:** una richiesta e una risposta. In **streaming**, invece, i messaggi sono molti nella stessa chiamata.
- **Token, emittente, audience:** il token dice chi è la persona; l'emittente è chi l'ha firmato; l'audience è il servizio a cui è destinato.

Campi, stati e controlli sono nel [contratto](../../contracts/work-order-specification/README.md). Questo documento conserva motivi, alternative e conseguenze.

## Decisione accettata

### 1. Scambio

Qualità chiede a Produzione la **specifica di una commessa**, in sola lettura.

*Motivo.* Serve a una persona, nel momento in cui decide. Chi verifica ha bisogno della risposta per proseguire bene, quindi una chiamata sincrona è adatta. Fra gli scambi esaminati è l'unico in cui manca un dato necessario a un'azione già prevista da [US02](../requirements/US02.md).

*Perché non nell'evento.* Il completamento della lavorazione arriva già a Qualità con un evento, e si potrebbe aggiungervi la specifica. Non lo facciamo per tre ragioni:

- l'evento **annuncia un fatto**, «la lavorazione è finita»; la specifica è un **documento di Produzione**, che serve solo a chi verifica;
- la lettura funziona anche per i **lotti già aperti**, mentre un evento già arrivato non si arricchisce;
- il contratto degli eventi non cambia.

*Scartate.* **Produzione chiede a Manutenzione i dettagli di un fermo**: utile, ma meno necessario, perché Produzione conosce già macchina, motivo e inizio, che bastano per ripianificare. **Produzione chiede a Magazzino le disponibilità**: si sovrappone alla riserva REST, e un rifiuto mostra già le quantità mancanti.

*Conseguenze.* Per questa lettura Qualità dipende da Produzione. L'ADR-0009 ha scartato due chiamate sincrone: verso [Produzione](0009-manutenzione-fermi-proposta.md#3-macchine-riferite-per-id), perché un suo guasto avrebbe impedito di **registrare** un fermo, e verso [Manutenzione](0009-manutenzione-fermi-proposta.md#9-gara-fra-evento-e-comandi), perché Produzione ne sarebbe dipesa per assegnare e completare, senza nemmeno evitare la gara. Qui il guasto toglie solo un'informazione a schermo: la verifica si registra lo stesso ([decisione 8](#8-tempi-e-guasti)).

### 2. Meccanismo

Si usa **gRPC**. Questo precisa la dicitura «gRPC/rabbit»; il verbale storico non si modifica.

La riserva REST fra Produzione e Magazzino resta com'è e continua a soddisfare R03. RabbitMQ continua a soddisfare R04.

*Motivo.* RabbitMQ copre già R04, quindi non può contare una seconda volta. gRPC è adatto a uno scambio interno di domanda e risposta con un contratto obbligatorio, che si controlla già compilando.

*Scartate.* **Kafka**: è asincrono, mentre qui serve una risposta subito, e aggiungerebbe un secondo broker; resta il laboratorio di TSK-22. **Un'altra chiamata REST**: più semplice, ma non sarebbe un meccanismo in più.

*Conseguenza.* Il progetto ha due modi di fare chiamate sincrone. All'esame va saputo dire perché: REST verso il browser e per la riserva, gRPC per questa lettura interna.

### 3. Tipo di chiamata

La chiamata è **unaria**. Lo streaming resta in TSK-23.

*Motivo.* La specifica è un solo documento breve e non cambia: non c'è un flusso da seguire.

*Scartata.* **Streaming già qui**: sarebbe usato per mostrarlo, non perché serva.

*Conseguenza.* TSK-23 deve trovare il proprio scambio per lo streaming.

### 4. Contratto

C'è **un solo file `.proto`** in `contracts/`, scritto in `proto3`, con la versione `v1` nel package. Ogni servizio genera il **proprio codice durante il build**. Il codice generato non si versiona e non nasce una libreria condivisa.

Regole di evoluzione: si aggiungono campi con **numeri nuovi**; numeri e nomi tolti si **riservano**; tipi e numeri non cambiano; una modifica incompatibile diventa **`v2`**.

*Motivo.* In gRPC un campo è riconosciuto dal numero, non dal nome: riusare un numero farebbe leggere un dato per un altro, senza errori. Un file solo impedisce che i due servizi partano da copie diverse. Generare nel build evita codice versionato che non corrisponde più al contratto.

*Scartate.* **Una copia del file per servizio**: le copie si allontanano. **Codice generato nella repository**: molte righe che nessuno legge e che possono restare vecchie. **Libreria Java condivisa**: legherebbe i rilasci dei due servizi, contro l'[ADR-0002](0002-struttura-backend-proposta.md).

*Conseguenze.* Il build dei due servizi legge un file fuori dalla propria cartella, come fa già Produzione con il dataset delle commesse. Le classi generate restano nello strato `infrastructure`: dominio e applicazione non le conoscono.

### 5. Librerie e porta

Si usano gli starter gRPC di Spring Boot: **server** in Produzione, **client** in Qualità. Le versioni sono quelle gestite da Spring Boot 4.2.0, compreso il plugin Maven che genera il codice.

Il server è **Netty, su una porta separata, la 9090**. È interna e Nginx non la inoltra mai.

*Motivo.* Versioni scelte e provate insieme da Spring riducono le combinazioni da verificare. Una porta separata tiene distinti ciò che è per il browser e ciò che è per i servizi, e lascia invariata la configurazione di REST.

*Scartate.* **Stessa porta di REST**: richiede di sostituire il server gRPC e attivare HTTP/2 nel contenitore web, e mette lo scambio interno sulla porta a cui Nginx inoltra. **Librerie gRPC scelte a mano**: versioni in più da mantenere.

*Conseguenze.* Produzione apre una seconda porta e contiene un secondo server: la memoria va rimisurata. La compatibilità con ProtoForge **non è provata**: la prova è la prima tappa dell'esecuzione.

### 6. Identità

Qualità **inoltra a Produzione il token della persona**. Produzione verifica firma, emittente, audience `protoforge-production`, scadenza e ruolo `quality`, e concede **soltanto questa lettura**. Le sue rotte REST restano vietate a `quality`.

*Motivo.* Decide Produzione, proprietaria del dato, su una persona verificata. Il token di chi usa Qualità contiene già l'audience di Produzione, perché il frontend riceve un solo token per tutti i servizi: non servono segreti o modifiche a Keycloak.

*Rapporto con l'[ADR-0005](0005-riserva-materiali-proposta.md).* Quell'ADR dice che Produzione non inoltra **implicitamente** il token umano a Magazzino, e usa un'identità propria. Continua a valere per le riserve, che sono comandi. Qui l'inoltro è **esplicito** e limitato a una lettura.

*Scartata.* **Identità propria di Qualità**: direbbe quale servizio chiama, ma richiede un segreto nuovo e una modifica di Keycloak, anche sullo stack definitivo già acceso e sulle sue copie. In più Produzione dovrebbe fidarsi che Qualità abbia controllato la persona.

*Conseguenze.* **Limite accettato:** il token identifica la persona, non il servizio chiamante. Un altro programma con lo stesso token otterrebbe la stessa lettura. Il token passa per un servizio in più: non deve comparire nei log, negli errori o nelle evidenze.

### 7. Canale

Il traffico è **in chiaro**, cioè non cifrato, su una **rete interna dedicata** con solo Qualità e Produzione. Nessuna porta è pubblicata sul PC.

*Motivo.* È lo stesso livello di protezione che hanno già le chiamate interne in REST, al database e al broker. I container sono sullo stesso PC e la rete non ha uscita.

*Scartata.* **TLS interno in questo task**: richiede certificati per i servizi, con rinnovo e distribuzione, per un solo collegamento fra i molti interni. La cifratura fra servizi si valuta con Istio in TSK-17, dove riguarda tutti.

*Conseguenze.* Chi controlla il PC può leggere il traffico, token compreso. La rete è dedicata, ma un container apre la porta su **tutte** le reti a cui è collegato, se non gli si dice altro: i vicini che Produzione ha già, fra cui Nginx, possono raggiungere la 9090. A proteggerla restano il controllo del token e il fatto che nessuno la inoltra. L'esecuzione prova a limitare l'ascolto e riporta l'esito: vedere la [scheda](../tasks/TSK-16-comunicazione-grpc.md#rete).

### 8. Tempi e guasti

La chiamata ha un limite totale di **3 secondi** e **nessuna ripetizione automatica**. Ripetizioni e circuit breaker, l'interruttore che smette di chiamare un servizio guasto, restano in TSK-21.

Se la specifica non arriva, la pagina mostra **«Specifica non disponibile»** con **«Riprova»**, e **la verifica si può registrare lo stesso**.

*Motivo.* Tre secondi bastano per una lettura e sono pochi per una persona che aspetta. Senza ripetizioni il comportamento è prevedibile, e TSK-21 potrà mostrare che cosa cambia aggiungendole. Chi verifica può avere la specifica su carta: decide la persona.

*Scartata.* **Bloccare la verifica senza specifica**: un guasto di Produzione fermerebbe Qualità, che oggi lavora anche da sola.

*Conseguenze.* Una verifica può essere registrata senza che la specifica sia stata mostrata, e il sistema non lo annota. Qualità si avvia e resta sana anche con Produzione spenta.

### 9. Test di contratto

Si usa **Pact**, già in uso per gli eventi, con il suo plugin per protobuf e gRPC. Chi legge scrive ciò che gli serve; chi risponde dimostra di fornirlo.

È un **candidato**. La prima tappa dell'esecuzione lo prova su Linux e in CI, poi con una breve prova di Davide su Windows, **prima di costruirci sopra**. Versione e impronta del plugin sono fissate, mai «latest»; nessun invio di statistiche.

Se non regge, si registra l'evidenza e si passa a **esempi condivisi provati dai due lati**: gli stessi messaggi del dataset, letti da Qualità e prodotti da Produzione.

*Motivo.* Lo stesso strumento per eventi e chiamate si spiega una volta sola. Il plugin è però un programma a parte, scaricato e avviato dai test: va provato su ogni sistema.

*Scartata.* **Spring Cloud Contract**: parte da chi risponde, mentre qui conta ciò di cui ha bisogno chi legge; il suo supporto a gRPC non è stato verificato.

*Conseguenze.* Il plugin non prova lo streaming: TSK-23 dovrà scegliere altro. Spring Cloud Contract, citato nelle slide del corso accanto a Pact, non ha più un task previsto: se la [regola del 15 dicembre](../course-tooling.md#regola-del-team-del-15-dicembre-2026) ne richieda un uso altrove è una questione aperta, che questo ADR non decide.

*2 gennaio 2027.* Questione chiusa da Federico: Spring Cloud Contract non si usa, con l'[eccezione](../course-tooling.md#eccezione-del-2-gennaio-2027-spring-cloud-contract) alla regola del 15 dicembre.

### 10. Schermata

La specifica compare nella **pagina del pezzo, sopra il modulo della verifica**: tolleranze, materiale, titolo e revisione.

Il browser chiama Qualità in REST; Qualità chiama Produzione in gRPC. Si legge **all'apertura della pagina e con «Riprova»**, non a ogni lettura periodica.

*Motivo.* I dati servono mentre si compila il modulo. La specifica di una commessa non cambia: rileggerla ogni 5 secondi sarebbe traffico inutile.

*Scartate.* **Il browser chiama Produzione**: aprirebbe a `quality` una rotta REST di Produzione, e i browser non parlano gRPC senza un componente in più. **Una pagina a parte**: chi verifica dovrebbe andare avanti e indietro.

*Conseguenza.* Qualità ottiene una rotta REST nuova; quelle esistenti non cambiano.

### 11. Persone e PR

Federico è autore, Davide revisore. Se Davide manca, rivede Federico in una sessione separata, registrata come tale. Le PR sono **tre**: preparazione, applicativo completo, chiusura.

*Motivo.* Contratto, due servizi, schermata e rete hanno senso insieme: a metà non si vedrebbe nulla.

*Scartata.* **Più PR applicative**: la prima lascerebbe su `main` un server che nessuno chiama.

*Conseguenza.* La PR applicativa è ampia: la revisione segue le tappe della scheda.

## Conseguenze generali

- A01 ha un uso concreto, ma resta **non verificato** finché l'esecuzione non lo dimostra.
- Eventi, riserve e verifiche esistenti non cambiano. Non cambiano nemmeno `infra/compose.yaml`, i realm e i segreti.
- Lo stack production riceve una rete in più. Quello definitivo si aggiorna solo dopo il merge applicativo, con un backup.
- La [frase del contratto di Qualità](../../contracts/quality/README.md#esiti-e-precedenza-dei-controlli) secondo cui Qualità non interroga Produzione resta vera per lotti e verifiche, non per la specifica.
- La decisione non certifica l'implementazione, che è l'esecuzione di TSK-16.

## Perimetro escluso

- Streaming, saga e 2PC, cioè transazioni su più servizi: TSK-23.
- Resilience4j, ripetizioni e circuit breaker: TSK-21.
- Kubernetes, Istio e cifratura fra servizi: TSK-17.
- Modifiche a eventi, riserve e verifiche esistenti.

Le fonti lette sono in [SOURCES](../../context/SOURCES.md#preparazione-di-tsk-16-del-30-dicembre-2026).
