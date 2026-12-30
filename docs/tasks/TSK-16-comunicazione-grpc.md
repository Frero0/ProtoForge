---
stato_documento: in-corso
aggiornato: 2026-12-30
---
# TSK-16 — Comunicazione ulteriore con gRPC

## Risultato e riferimenti

TSK-16 apre la fase 9 «Addizionali» della [sequenza](../project-sequence.md#9--addizionali). Porta avanti [A01](../requirements/README.md): un meccanismo di comunicazione fra servizi in più, oltre a REST e RabbitMQ.

Oggi chi verifica un pezzo può respingerlo perché «fuori tolleranza», ma la schermata non dice quali sono le tolleranze. Al termine, nella pagina del pezzo, **sopra il modulo della verifica**, compaiono tolleranze, materiale, titolo e revisione della specifica. Qualità li chiede a Produzione con gRPC. Se Produzione è spenta la pagina lo dice, offre «Riprova» e la verifica si registra lo stesso.

Termini usati qui:

- **gRPC:** modo di chiamare una funzione di un altro programma attraverso la rete, come se fosse locale. Non lo è: la rete può fallire, e il codice deve prevederlo.
- **File `.proto`:** il contratto di gRPC. Elenca le funzioni e i campi dei messaggi, ciascuno con un numero. Da qui si genera il codice.
- **Stub:** oggetto generato dal `.proto`, usato da chi chiama. Ha gli stessi metodi del servizio remoto e spedisce la richiesta.
- **Chiamata unaria:** una richiesta, una risposta. L'alternativa è lo **streaming**, con molti messaggi nella stessa chiamata.
- **Scadenza della chiamata** (*deadline*)**:** l'istante oltre il quale chi chiama smette di aspettare. Qui è 3 secondi dopo la partenza.
- **Stato gRPC:** l'equivalente del codice HTTP, per esempio `OK`, `UNAVAILABLE`, `NOT_FOUND`.
- **Canale:** il collegamento che chi chiama tiene aperto verso l'altro servizio e riusa per più chiamate.
- **Token, emittente, audience:** come nell'[ADR-0012](../adr/0012-comunicazione-grpc-proposta.md#contesto).

Riferimenti: [ADR-0012 Accettata](../adr/0012-comunicazione-grpc-proposta.md) per le decisioni; [contratto](../../contracts/work-order-specification/README.md) per campi, stati e scenari; [US02](../requirements/US02.md), AC02-01 e AC02-06; [ADR-0005](../adr/0005-riserva-materiali-proposta.md) per i permessi fra servizi; [ADR-0011](../adr/0011-stack-production-proposta.md) per lo stack e la memoria.

Responsabile e autore **Federico**, revisore **Davide**. Assegnazione e stato autorevoli nel [registro](BOARD.md). La preparazione è integrata con la [PR #58](https://github.com/Frero0/ProtoForge/pull/58) in `a1d1aae`; l'esecuzione è in corso.

## Ambito

L'esecuzione è **una sola PR applicativa** e comprende:

- **Produzione:** server gRPC sulla porta 9090, con la sola lettura della specifica, controllo del token e degli errori.
- **Qualità:** client gRPC, rotta GET `/api/quality/work-orders/{orderId}/specification`, conversione degli esiti.
- **Build:** generazione del codice dal `.proto` nei due servizi.
- **Frontend:** riquadro della specifica nella pagina del pezzo, con «Riprova».
- **Stack production:** una rete dedicata in `infra/production/compose.yaml` e l'aggiornamento della prova delle reti.
- **Verifiche:** test automatici, test di contratto, prove con processi reali, collection Postman e [guida di sviluppo](../development.md) con i comandi provati.

## Esclusioni

La preparazione modifica soltanto documenti e contratti.

L'esecuzione esclude:

- streaming, saga e 2PC (TSK-23); Resilience4j, ripetizioni e circuit breaker (TSK-21); Kubernetes, Istio e cifratura fra servizi (TSK-17);
- modifiche a eventi, riserve e verifiche esistenti, ai loro OpenAPI, AsyncAPI e dataset;
- modifiche a `infra/compose.yaml`, ai realm e ai segreti. **Se una di queste risultasse necessaria, l'esecuzione si ferma e chiede;**
- una copia della specifica in Qualità e l'annotazione, nella verifica, che la specifica era visibile;
- la specifica in altre pagine.

Magazzino e Manutenzione non cambiano.

## Dipendenze e decisioni

TSK-10, TSK-11 e TSK-15 sono Concluse: servizio Qualità, pagina del pezzo e stack production sono disponibili. Non resta nessuna decisione che blocchi l'avvio.

Le undici decisioni sono accettate da Federico il 30 dicembre 2026, con decorrenza dall'integrazione di questa preparazione. Davide non vi ha partecipato: ne è informato nella PR e può proporre modifiche anche dopo il merge, secondo la [procedura](README.md#revisione-indipendente). Motivi, alternative scartate e conseguenze sono nell'ADR.

| N. | Tema | In breve | Dettaglio |
| --- | --- | --- | --- |
| 1 | Scambio | Qualità legge in Produzione la specifica di una commessa | [ADR-0012 §1](../adr/0012-comunicazione-grpc-proposta.md#1-scambio) |
| 2 | Meccanismo | gRPC; la riserva REST resta com'è | [§2](../adr/0012-comunicazione-grpc-proposta.md#2-meccanismo) |
| 3 | Tipo di chiamata | Unaria; streaming in TSK-23 | [§3](../adr/0012-comunicazione-grpc-proposta.md#3-tipo-di-chiamata) |
| 4 | Contratto | Un solo `.proto`, codice generato nel build e non versionato | [§4](../adr/0012-comunicazione-grpc-proposta.md#4-contratto) |
| 5 | Librerie e porta | Starter di Spring Boot 4.2.0; Netty sulla 9090, interna | [§5](../adr/0012-comunicazione-grpc-proposta.md#5-librerie-e-porta) |
| 6 | Identità | Token della persona inoltrato; ruolo `quality` per questa sola lettura | [§6](../adr/0012-comunicazione-grpc-proposta.md#6-identità) |
| 7 | Canale | In chiaro su una rete dedicata, senza porte pubblicate | [§7](../adr/0012-comunicazione-grpc-proposta.md#7-canale) |
| 8 | Tempi e guasti | 3 secondi, nessuna ripetizione, verifica sempre registrabile | [§8](../adr/0012-comunicazione-grpc-proposta.md#8-tempi-e-guasti) |
| 9 | Test di contratto | Pact con il plugin per gRPC, candidato da provare per primo | [§9](../adr/0012-comunicazione-grpc-proposta.md#9-test-di-contratto) |
| 10 | Schermata | Pagina del pezzo, sopra il modulo | [§10](../adr/0012-comunicazione-grpc-proposta.md#10-schermata) |
| 11 | Persone e PR | Federico autore, Davide revisore; tre PR | [§11](../adr/0012-comunicazione-grpc-proposta.md#11-persone-e-pr) |

### Scelte d'autore

Non sono decisioni di Federico: sono proposte della preparazione, da guardare nella revisione. L'esecuzione può cambiarle annotando il motivo.

- **Campi:** ID e revisione della specifica, titolo, materiale, tolleranze, più l'ID della commessa come controllo. Niente preventivo, lavorazioni, codice o quantità. [Motivi](../../contracts/work-order-specification/README.md#campi).
- **Prima il lotto:** senza lotto in Qualità, 404 LOT_NOT_FOUND e nessuna chiamata a Produzione. [Ordine dei controlli](../../contracts/work-order-specification/README.md#che-cosa-fa-qualità-in-ordine).
- **Un solo codice per ogni guasto della chiamata:** 503 SPECIFICATION_UNAVAILABLE, distinto da 503 DATABASE_UNAVAILABLE. La causa va nel log. [Conversione degli stati](../../contracts/work-order-specification/README.md#dagli-stati-grpc-alle-risposte-rest).
- **503 e non 502 o 504:** il 502 è quello che Nginx usa quando Qualità stessa non risponde. [Motivo](../../contracts/work-order-specification/README.md#perché-503-e-non-502-o-504).
- **Chi ha soltanto `production` è rifiutato in gRPC:** ha già la propria lettura in REST.
- **Nessuna copia in Qualità** e lettura del lotto conclusa prima della chiamata.
- **Ripresa entro 10 secondi** da quando Produzione è di nuovo sana.
- **Quando parte la lettura:** appena la pagina ha letto il pezzo per la prima volta. Se il lotto non è ancora aperto, non parte.
- **Il riquadro mostra anche l'ID della specifica,** accanto alla revisione.
- **Nomi:** cartella `contracts/work-order-specification/`, package `protoforge.production.specification.v1`, rete `work-order-specification`.

## Punti tecnici

Due livelli di certezza, da non confondere:

- **Letto:** visto nel codice di `9ac9334` o nella documentazione ufficiale.
- **Da provare:** l'esecuzione lo dimostra o si ferma.

### Produzione

- **Il ruolo è scritto sulla classe.** *Letto.* `WorkOrders` ha `@PreAuthorize("hasRole('production')")`: con il ruolo `quality` la lettura esistente è vietata. Serve un caso d'uso proprio, con il proprio controllo. Non si allarga quello esistente, che restituisce anche il preventivo.
- **Rotte REST chiuse.** *Letto.* `SecurityConfiguration` elenca le rotte aperte, tutte per `production`, e nega le altre. Non va modificata.
- **Stessi controlli sul token.** *Da provare.* Il server gRPC non passa dai filtri HTTP. Firma, emittente, audience, scadenza e ruoli vanno verificati con lo stesso decodificatore e la stessa lettura dei ruoli di REST.
- **Solo ciò che serve.** *Letto nel codice di grpc-java 1.84.1:* il server risponde `UNIMPLEMENTED` a un metodo che non conosce prima di eseguire i controlli sul token, quindi con o senza token. *Letto in Spring Boot 4.2.0:* appena esiste un servizio gRPC, lo starter ne aggiunge da solo altri due, la *reflection*, cioè la possibilità di chiedere al server che cosa offre, e lo stato di salute. Vanno spenti entrambi, altrimenti sarebbero metodi conosciuti in più; chi prova a mano usa il file `.proto`. *Da provare nella tappa 2.*
- **Ascolto in sviluppo.** *Da provare.* I servizi oggi ascoltano su `127.0.0.1`. Anche la 9090 deve farlo, senza aprirsi alla rete di casa o dell'università.

### Identità

- **Il token contiene già le audience.** *Letto.* Nel realm production il client del frontend aggiunge `protoforge-production`, `protoforge-quality` e `protoforge-maintenance` allo stesso token. Nel realm locale le aggiungono il file importato e gli script di provisioning.
- **Scadenza fra i due controlli.** Un token può scadere fra Qualità e Produzione. L'esito è «Specifica non disponibile»; «Riprova» usa il token rinnovato.

### Collegamento e tempi

- **Nessuna ripetizione, nemmeno nascosta.** *Letto nel codice di grpc-java 1.84.1.* La libreria ha una funzione di ripetizione, che senza configurazione si limita ai casi in cui la richiesta non è stata elaborata, e un comando per spegnerla. *Da provare:* spegnerla e contare le chiamate arrivate.
- **Attesa crescente dopo un guasto.** *Letto nella documentazione di gRPC.* Dopo collegamenti falliti il canale aspetta prima di ritentare: 1 secondo, poi sempre di più, fino a circa 2 minuti. In quel tempo le chiamate falliscono subito. Senza una correzione, «Riprova» continuerebbe a fallire con Produzione già accesa. La libreria offre un comando che azzera l'attesa, ma lo segna come sperimentale: *da provare* questo o un altro modo.
- **Container ricreato.** *Da provare.* Produzione può tornare con un altro indirizzo interno: il canale deve chiederlo di nuovo, senza riavviare Qualità.
- **Memoria degli indirizzi.** *Letto* nel codice di grpc-java 1.84.1 e nel file `java.security` dell'immagine Java 25 usata dallo stack. Ci sono **due** memorie distinte. Java conserva per 30 secondi un indirizzo trovato e per 10 secondi l'esito «nome non trovato», che capita mentre il container non esiste. Il canale gRPC conserva per conto proprio, altri 30 secondi, un indirizzo trovato, e in quel tempo ignora ogni richiesta di cercarlo di nuovo, anche quella che accompagna l'azzeramento dell'attesa. Con un container ricreato i 10 secondi di AC16-11 possono quindi essere superati **anche azzerando l'attesa fra i collegamenti**. Le due memorie si regolano in modi diversi: per Java è una proprietà di sicurezza, per gRPC una proprietà di sistema, e il nome `networkaddress.cache.ttl` è lo stesso. *Da provare:* come ridurle, e la ripresa con un indirizzo **davvero cambiato**.
- **Connessioni al database.** *Letto.* Qualità non imposta un numero di connessioni: vale quello predefinito di HikariCP 7.1.0, **10**, condiviso con la ricezione e l'invio degli eventi. *Da provare.* Durante l'attesa di Produzione, Qualità non tiene una transazione aperta. Altrimenti poche pagine aperte occuperebbero tutte le connessioni e bloccherebbero le verifiche.

### Rete

- **Sottorete.** *Letto.* In `infra/production/compose.yaml` le reti occupano gli intervalli da `.0/28` a `.160/28`: la prima libera è **`.176/28`**. La rete è `internal`, cioè senza uscita, con solo Qualità e Produzione.
- **Nessun `depends_on` da Qualità a Produzione.** Qualità si avvia e resta sana anche con Produzione spenta.
- **Prova delle reti.** *Letto.* `TALK`, in `tools/testing/production-stack.py`, elenca le coppie che possono parlarsi. Si aggiunge **solo** Qualità–Produzione. La prova usa una porta per servizio e guarda le due direzioni: con la rete in comune diventano raggiungibili anche le porte REST dei due servizi, che restano protette dal token. Va aggiunto un controllo sulla 9090.
- **Chi altro raggiunge la 9090.** *Da provare.* Produzione condivide già reti con Nginx, Keycloak, Magazzino, PostgreSQL e RabbitMQ. Se il server ascolta su tutte le interfacce del container, quei vicini possono aprire un collegamento, anche se senza token non ottengono nulla. Si prova a farlo ascoltare solo sulla rete dedicata. Se non si può fare in modo semplice, resta un limite scritto. In ogni caso Nginx non la inoltra.
- **Container in sola lettura.** *Da provare.* Nello stack i container non possono scrivere, salvo in `/tmp`, da cui di norma non si eseguono file. Netty può volervi estrarre una libreria: il server e il client devono funzionare lo stesso.

### Schermata

- **Lettura unica.** *Letto.* `Reader`, usato dalle pagine, ha una modalità non periodica. Ma se la prima lettura **fallisce**, rilegge da solo quando la persona torna sulla scheda del browser. La decisione dice «all'apertura e con Riprova»: il comportamento va corretto per questo riquadro, senza cambiarlo per le altre pagine.
- **Indipendente dal resto.** Il riquadro ha un proprio stato: un suo errore non tocca pezzo, lotto, bozza del modulo o comando in corso.
- **401 e 403.** *Letto.* `client.ts` tratta ogni 401 come sessione finita. Per questo Qualità non ripete mai un rifiuto di Produzione con quei codici. Un 401 vero, di Qualità, si comporta come oggi.
- **Codici nuovi.** *Letto.* Il frontend confronta i codici con gli OpenAPI in un test: il nuovo contratto va aggiunto all'elenco.

### Test di contratto

- **Il plugin di Pact è un programma a parte.** *Letto.* Dichiara Linux e Windows x86_64; lo streaming non è supportato. Si installa in una cartella dell'utente. La versione si sceglie nella prima tappa; la sua pagina non parla di impronte pubblicate, quindi se mancano la si calcola sul file scaricato e la si fissa.
- **Statistiche.** *Letto.* I build attuali impostano già `pact_do_not_track`. *Da provare* che valga anche per il plugin.
- **File Pact.** Stanno accanto al contratto, uguali a quelli rigenerati dai test, come per gli [eventi](../../contracts/events/README.md).

### Memoria

Nella [prova definitiva di TSK-15](TSK-15-stack-production.md#prova-definitiva-della-memoria-ac15-33) Produzione aveva un picco di **366 MiB su 512** e Qualità di 332. Server e client gRPC ne aggiungono, in parte fuori dallo heap di Java. Si rimisura con il [criterio dell'ADR-0011](../adr/0011-stack-production-proposta.md#8-memoria), su uno stack usa e getta. **Un limite diverso richiede una decisione di Federico.**

## Branch

| Uso | Branch e base | Destinazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-16-preparazione`, da origin/main `9ac933475e5f7fdf66ddd898b22696f08480fa5a`, verificato con fetch il 30 dicembre 2026 | PR verso main; Pronta decorre dall'integrazione |
| Esecuzione applicativa | `feat/tsk-16-grpc`, da origin/main `a1d1aae73c6758415b891530b19701ad5d886e22`, verificato con fetch il 30 dicembre 2026 | PR verso main con `ci` verde e branch aggiornato |
| Chiusura documentale | Da main dopo il merge applicativo verificato | PR verso main; Conclusa decorre dall'integrazione della chiusura |

Worktree separati dal clone principale. Il revisore segue la [procedura](README.md#ruolo-del-revisore) e non modifica il branch dell'autore.

## Criteri di accettazione

Gli scenari sono nel [dataset](../../contracts/work-order-specification/work-order-specification-demo-data.json). Il tipo di prova è indicato così:

| Sigla | Tipo di prova |
| --- | --- |
| **I** | Regole e conversioni isolate, senza rete |
| **G** | gRPC con sicurezza reale, token firmati e PostgreSQL reale con Testcontainers |
| **C** | Test di contratto |
| **P** | Processi reali: Produzione spenta, lenta, token non valido |
| **S** | Stack production completo in CI |
| **M** | Misura sul PC, su uno stack usa e getta |
| **B** | Browser automatizzato, registrato come tale |
| **W** | Windows, a cura di Davide |

| ID | Risultato osservabile | Prova |
| --- | --- | --- |
| AC16-01 | Un solo `.proto`; i due servizi generano il proprio codice con un build da zero, su Linux e Windows; dopo il build Git non vede file nuovi; nessuna libreria condivisa | Build in CI; W |
| AC16-02 | La specifica letta è quella salvata nella commessa, uguale carattere per carattere a quella che vede `production`; nessun dato del preventivo | G, `specification-beside-inspection` |
| AC16-03 | Produzione rifiuta token assente, scaduto, con firma, emittente o audience errati (`UNAUTHENTICATED`) e persone senza il ruolo `quality` (`PERMISSION_DENIED`), prima di ogni altro controllo | G, `permissions.grpc` |
| AC16-04 | Con il ruolo `quality` le rotte REST di Produzione rispondono ancora 403; ogni altro metodo gRPC riceve `UNIMPLEMENTED`, con o senza token; reflection e stato di salute gRPC spenti | G; S |
| AC16-05 | ID non valido, commessa assente, database spento ed errore inatteso danno gli stati previsti, con descrizioni fisse | G, `production-database-down` |
| AC16-06 | La rotta di Qualità restituisce la specifica nel formato dell'OpenAPI; tutti i `validationCounterexamples` sono rifiutati dallo schema. Il controesempio in `semanticCounterexamples` è valido per lo schema e lo rifiuta il controllo di Qualità, AC16-09 | I; P |
| AC16-07 | Precedenza rispettata: 401, 403, 400, 503 del database, 404 senza lotto. In questi casi a Produzione arrivano **zero** chiamate | I; G per Qualità, `lot-checked-first` e `quality-database-down` |
| AC16-08 | Ogni esito negativo di Produzione diventa 503 SPECIFICATION_UNAVAILABLE, mai 401, 403 o 404. Il log riporta la categoria | I, `statusMapping`; P, `token-refused-by-production` |
| AC16-09 | Una risposta incompleta o di un'altra commessa non viene mostrata; un campo sconosciuto è ignorato e non arriva al browser | I, `grpcResponses` |
| AC16-10 | Con Produzione che non risponde, Qualità risponde entro 3 secondi più un margine dichiarato, dopo **una sola** chiamata | P, `production-slow` |
| AC16-11 | Qualità si avvia e resta sana con Produzione spenta e registra verifiche. Al ritorno di Produzione, anche in un container ricreato, la lettura riesce entro 10 secondi senza riavviare Qualità | P, `production-stopped`; S |
| AC16-12 | Con **almeno 20 letture** in attesa di Produzione, più delle 10 connessioni al database di Qualità, una verifica si registra **entro 2 secondi** | P, `production-slow` |
| AC16-13 | Nessun token, nemmeno in parte, in log, risposte d'errore, file di contratto ed evidenze, anche nei casi di rifiuto | P e S: ricerca automatica dei token usati |
| AC16-14 | Test di contratto riusciti dai due lati; togliere un campo usato o cambiarne il numero li fa fallire. Versione e impronta fissate, nessuna statistica inviata. Oppure evidenza del motivo per cui Pact non regge ed esempi condivisi al suo posto | C su Linux e in CI; W |
| AC16-15 | La pagina del pezzo mostra tolleranze, materiale, titolo, ID e revisione sopra il modulo. In due periodi di lettura automatica, e tornando sulla scheda del browser, la specifica non viene richiesta di nuovo, nemmeno se la prima lettura è fallita | Test del frontend; B |
| AC16-16 | Se la specifica non arriva: «Specifica non disponibile» con «Riprova», annunciato anche a chi usa un lettore di schermo. La bozza del modulo resta, la sessione non finisce, la verifica si registra. «Riprova» recupera la specifica | Test del frontend; B con Produzione spenta e riaccesa |
| AC16-17 | La nuova rete contiene solo Qualità e Produzione, è interna e non pubblica porte; Nginx non inoltra la 9090. La prova delle reti cambia del solo collegamento Qualità–Produzione, più il controllo della 9090. È scritto quali container la raggiungono | S |
| AC16-18 | Lo stack completo si accende da zero con le immagini della CI e mostra la specifica attraverso Nginx; `config` di Compose non contiene `depends_on` da Qualità a Produzione | S |
| AC16-19 | Memoria entro il criterio dell'ADR-0011, con i limiti attuali; picchi di Produzione e Qualità registrati accanto a quelli di TSK-15 | M |
| AC16-20 | Invariati: `infra/compose.yaml`, realm, segreti, eventi, riserve, verifiche, OpenAPI e dataset che esistevano prima di TSK-16. Il contratto della specifica nasce con questo task e si può precisare | Confronto con la base; CI |
| AC16-21 | US02 e US03 funzionano come prima; tutti i job di CI verdi; la rotta nuova è nella collection Postman, con successo ed errori | CI; Postman |
| AC16-22 | Su Windows riescono build, test dei due servizi, test di contratto e stack completo, oppure è scritto che cosa non è stato eseguito | W |
| AC16-23 | La [dimostrazione](#dimostrazione-allesame) è stata provata per intero e i suoi comandi sono nella guida | B e prova di Federico |

**Regole per tutte le prove**

- Il **progetto Compose è nuovo**, mai `protoforge-production`.
- Valgono anche su Windows: file aperti in **UTF-8** esplicito, anche per il simbolo «±» delle tolleranze; **nessun confronto esatto su tempi residui**, solo massimi con margine; comportamento dichiarato con **Docker Desktop**, che gestisce reti e indirizzi in modo diverso.
- Un test saltato non soddisfa un criterio.
- Il browser automatizzato non vale come giudizio di una persona sulla schermata.

## Piano dell'incaricato

Tappe proposte. L'incaricato può adattarle, salvo la prima, che viene prima di tutto. Ogni tappa si chiude con test verdi, commit, push e aggiornamento di questa tabella.

| Tappa | Contenuto | Criteri | Stato |
| --- | --- | --- | --- |
| 1. Prova degli strumenti | Codice generato dal `.proto` nei due build; una chiamata minima con Boot 4.2.0 e Java 25; un test Pact minimo su Linux e in CI; poi la breve prova di Davide su Windows | AC16-01, 14 | In corso |
| 2. Produzione | Caso d'uso di lettura, server, token, permessi, errori | AC16-02…05 | Da fare |
| 3. Qualità | Client, rotta, precedenza, conversioni, tempi, ripresa | AC16-06…10 | Da fare |
| 4. Contratto e guasti | Test di contratto completi; runner con processi reali; Postman | AC16-08, 10…14, 21 | Da fare |
| 5. Schermata | Riquadro, «Riprova», messaggi | AC16-15, 16 | Da fare |
| 6. Stack production | Rete, prova delle reti, specifica attraverso Nginx, spegnimento e ricreazione di Produzione | AC16-04, 11, 13, 17, 18, 20 | Da fare |
| 7. Misure e consegna | Memoria, browser, Windows, guida, dimostrazione, evidenze | AC16-19, 21…23 | Da fare |

**La prima tappa può fermare il lavoro.**

- La CI parte solo con una PR: quella applicativa si apre subito, come **bozza**.
- Se il plugin di Pact non regge su un sistema, si scrive l'evidenza e si passa agli esempi condivisi, già previsti dalla [decisione 9](../adr/0012-comunicazione-grpc-proposta.md#9-test-di-contratto).
- Se gli starter gRPC non funzionano con le versioni di ProtoForge, ci si ferma e si chiede: le versioni sono una decisione dell'[ADR-0003](../adr/0003-versioni-bootstrap-proposta.md).
- Se Davide non può fare la prova su Windows, lo si scrive e **Federico decide** se proseguire con il plugin o con gli esempi condivisi.

## Operazioni manuali previste

**Davide, Windows, prima tappa.** Una prova breve: scaricare il branch, eseguire il build dei due servizi e il test Pact minimo, riportare nella PR esito, versioni e avvisi. I comandi li scrive l'autore, dopo averli provati su Linux.

**Federico, Linux.**

1. Prova della memoria su uno stack usa e getta, con le condizioni di TSK-15.
2. Prova della schermata: leggibilità del riquadro, testo dell'avviso, uso di «Riprova».
3. Dimostrazione completa, nell'ordine indicato sotto.
4. **Solo dopo il merge applicativo:** backup dello stack definitivo, poi aggiornamento alla nuova versione. È un'operazione di Federico, non una prova.

**Revisione.** Davide, sulla PR applicativa, compresa la parte Windows. Se manca, Federico in una sessione separata, registrata come tale; ciò che riguarda Windows si dichiara non eseguito.

### Dimostrazione all'esame

1. **Pagina del pezzo:** la specifica sopra il modulo; un pezzo respinto per le dimensioni.
2. **Produzione spenta:** l'avviso, la verifica registrata lo stesso, poi «Riprova» con Produzione riaccesa.
3. **Contratto:** il file `.proto` e il codice generato, che non è nella repository.
4. **Rete dedicata:** i due soli container collegati, visti da Docker.
5. **Una chiamata gRPC diretta** sullo stack di **sviluppo**, riuscita con `quality` e rifiutata con `production`. Lo strumento si sceglie e si prova nell'esecuzione. Il token non si mostra.

Le linee guida considerano completato un requisito solo se tutti sanno spiegarlo. Le domande da saper affrontare: perché gRPC qui e REST altrove; che cosa succede se si riusa un numero di campo; perché la specifica non è nell'evento; che cosa dimostra il token e che cosa no.

## Evidenze e passaggio di consegne

### Preparazione documentale — 30 dicembre 2026

Il branch `docs/tsk-16-preparazione` parte da origin/main `9ac933475e5f7fdf66ddd898b22696f08480fa5a`, in un worktree separato. Cambiano soltanto `docs/`, `context/` e `contracts/`.

**Fatti controllati nel codice:** le schermate di Qualità non mostrano le tolleranze; la commessa in Produzione è leggibile solo con `production`; il token del frontend contiene le audience di entrambi i servizi; il frontend tratta 502, 503 e 504 allo stesso modo; la prima sottorete libera è `.176/28`.

**Provato in questa preparazione:** il `.proto` si compila con `protoc` 36.2 e il generatore di grpc-java 1.84.1, le versioni gestite da Spring Boot 4.2.0, e il codice Java ottenuto si compila con Java 25. Strumenti e codice sono rimasti fuori dalla repository. È una prova della **forma** del file, non degli starter o del build di ProtoForge.

**Non provato:** ogni comportamento dei servizi, gli starter gRPC, il plugin di Pact, la rete, la memoria, Windows. Gli esempi del corso sono stati letti, non eseguiti.

Fonti e limiti di lettura in [SOURCES](../../context/SOURCES.md#preparazione-di-tsk-16-del-30-dicembre-2026).

### Presa in carico e precisazioni — 30 dicembre 2026

Branch `feat/tsk-16-grpc` da origin/main `a1d1aae73c6758415b891530b19701ad5d886e22`, in un worktree separato. Il piano è quello delle tappe qui sopra; la PR applicativa si apre subito, come bozza.

La [review di Davide sulla PR #58](https://github.com/Frero0/ProtoForge/pull/58#pullrequestreview-6558673603) ha approvato la preparazione e indicato sette punti non bloccanti, tutti recepiti. Le decisioni dell'ADR-0012 non cambiano.

| N. | Precisazione | Dove |
| --- | --- | --- |
| 1 | Soglia misurabile: almeno 20 letture in attesa, verifica entro 2 secondi. Le connessioni di Qualità sono 10 | AC16-12, [Collegamento e tempi](#collegamento-e-tempi), scenario `production-slow` |
| 2 | Memoria degli indirizzi di Java e di grpc-java fra i punti da provare; tempi ricontrollati sulle fonti | [Collegamento e tempi](#collegamento-e-tempi) |
| 3 | `production-slow`: Produzione **riceve la chiamata gRPC** e non risponde. Se accettasse solo il collegamento, la richiesta non partirebbe | Dataset |
| 4 | Un metodo gRPC che il server non conosce riceve `UNIMPLEMENTED`, prima del controllo del token | AC16-04, contratto, dataset |
| 5 | Permessi gRPC: chi ha `production` e `quality` è ammesso | Dataset |
| 6 | Spring Cloud Contract senza un task: decide Federico entro la chiusura di TSK-16 | [STATE](../../context/STATE.md#questioni-aperte) |
| 7 | «Tutti i controesempi» sono i `validationCounterexamples`; nel glossario la lettura di Qualità è da realizzare | AC16-06, [glossario](../domain/glossary.md) |
