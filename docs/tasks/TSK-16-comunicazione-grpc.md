---
stato_documento: conclusa
aggiornato: 2027-01-02
---
# TSK-16 — Comunicazione ulteriore con gRPC

## Risultato e riferimenti

TSK-16 apre la fase 9 «Addizionali» della [sequenza](../project-sequence.md#9--addizionali). Porta avanti [A01](../requirements/README.md): un meccanismo di comunicazione fra servizi in più, oltre a REST e RabbitMQ.

Prima di TSK-16 chi verificava un pezzo poteva respingerlo perché «fuori tolleranza», ma la schermata non diceva quali fossero le tolleranze. Ora, nella pagina del pezzo, **sopra il modulo della verifica**, compaiono tolleranze, materiale, titolo e revisione della specifica. Qualità li chiede a Produzione con gRPC. Se Produzione è spenta la pagina lo dice, offre «Riprova» e la verifica si registra lo stesso.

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

Responsabile e autore **Federico**, revisore **Davide**. Assegnazione e stato autorevoli nel [registro](BOARD.md). La preparazione è integrata con la [PR #58](https://github.com/Frero0/ProtoForge/pull/58) in `a1d1aae`, l'applicativo con la [PR #59](https://github.com/Frero0/ProtoForge/pull/59) in `9c166cb`; esito e limiti nella [chiusura](#chiusura-documentale--2-gennaio-2027).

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
- **Stessi controlli sul token.** *Provato nella tappa 2.* Il server gRPC non passa dai filtri HTTP. Firma, emittente, audience, scadenza e ruoli vanno verificati con lo stesso decodificatore e la stessa lettura dei ruoli di REST.
- **Solo ciò che serve.** *Letto nel codice di grpc-java 1.84.1:* il server risponde `UNIMPLEMENTED` a un metodo che non conosce prima di eseguire i controlli sul token, quindi con o senza token. *Letto in Spring Boot 4.2.0:* appena esiste un servizio gRPC, lo starter ne aggiunge da solo altri due, la *reflection*, cioè la possibilità di chiedere al server che cosa offre, e lo stato di salute. Vanno spenti entrambi, altrimenti sarebbero metodi conosciuti in più; chi prova a mano usa il file `.proto`. *Provato nella tappa 2.*
- **Ascolto in sviluppo.** *Letto in Spring Boot 4.2.0:* senza un indirizzo, lo starter ascolta su tutte le interfacce. I servizi oggi ascoltano su `127.0.0.1`: anche la 9090 deve farlo, senza aprirsi alla rete di casa o dell'università. *Provato nella tappa 2.*

### Identità

- **Il token contiene già le audience.** *Letto.* Nel realm production il client del frontend aggiunge `protoforge-production`, `protoforge-quality` e `protoforge-maintenance` allo stesso token. Nel realm locale le aggiungono il file importato e gli script di provisioning.
- **Scadenza fra i due controlli.** Un token può scadere fra Qualità e Produzione. L'esito è «Specifica non disponibile»; «Riprova» usa il token rinnovato.

### Collegamento e tempi

- **Nessuna ripetizione, nemmeno nascosta.** *Letto nel codice di grpc-java 1.84.1.* La libreria ha una funzione di ripetizione, che senza configurazione si limita ai casi in cui la richiesta non è stata elaborata, e un comando per spegnerla. *Provato nella tappa 3:* spenta, arriva una sola chiamata.
- **Attesa crescente dopo un guasto.** *Letto nella documentazione di gRPC.* Dopo collegamenti falliti il canale aspetta prima di ritentare: 1 secondo, poi sempre di più, fino a circa 2 minuti. In quel tempo le chiamate falliscono subito. Senza una correzione, «Riprova» continuerebbe a fallire con Produzione già accesa. La libreria offre un comando che azzera l'attesa, ma lo segna come sperimentale. *Provato nella tappa 3,* con un [comando diverso](#terza-tappa--qualità--31-dicembre-2026).
- **Container ricreato.** *Provato nella tappa 6.* Produzione può tornare con un altro indirizzo interno: il canale deve chiederlo di nuovo, senza riavviare Qualità.
- **Memoria degli indirizzi.** *Letto* nel codice di grpc-java 1.84.1 e nel file `java.security` dell'immagine Java 25 usata dallo stack. Ci sono **due** memorie distinte. Java conserva per 30 secondi un indirizzo trovato e per 10 secondi l'esito «nome non trovato», che capita mentre il container non esiste. Il canale gRPC conserva per conto proprio, altri 30 secondi, un indirizzo trovato, e in quel tempo ignora ogni richiesta di cercarlo di nuovo, anche quella che accompagna l'azzeramento dell'attesa. Con un container ricreato i 10 secondi di AC16-11 possono quindi essere superati **anche azzerando l'attesa fra i collegamenti**. Le due memorie si regolano in modi diversi: per Java è una proprietà di sicurezza, per gRPC una proprietà di sistema, e il nome `networkaddress.cache.ttl` è lo stesso. *Provato nella tappa 3:* come ridurle, con un indirizzo cambiato sullo stesso PC. *Provato nella tappa 6:* un container davvero ricreato.
- **Connessioni al database.** *Letto.* Qualità non imposta un numero di connessioni: vale quello predefinito di HikariCP 7.1.0, **10**, condiviso con la ricezione e l'invio degli eventi. *Provato nella tappa 3.* Durante l'attesa di Produzione, Qualità non tiene una transazione aperta. Altrimenti poche pagine aperte occuperebbero tutte le connessioni e bloccherebbero le verifiche.

### Rete

- **Sottorete.** *Provato nella tappa 6.* In `infra/production/compose.yaml` le reti occupano gli intervalli da `.0/28` a `.160/28`: la prima libera è **`.176/28`**. La rete è `internal`, cioè senza uscita, con solo Qualità e Produzione.
- **Nessun `depends_on` da Qualità a Produzione.** Qualità si avvia e resta sana anche con Produzione spenta.
- **Prova delle reti.** *Provato nella tappa 6.* `TALK`, in `tools/testing/production-stack.py`, elenca le coppie che possono parlarsi. Si aggiunge **solo** Qualità–Produzione. La prova usa una porta per servizio e guarda le due direzioni: con la rete in comune diventano raggiungibili anche le porte REST dei due servizi, che restano protette dal token. Va aggiunto un controllo sulla 9090.
- **Chi altro raggiunge la 9090.** *Provato nella tappa 6:* nessuno, Produzione ascolta solo sulla rete dedicata. Produzione condivide già reti con Nginx, Keycloak, Magazzino, PostgreSQL e RabbitMQ. Se il server ascolta su tutte le interfacce del container, quei vicini possono aprire un collegamento, anche se senza token non ottengono nulla. Si prova a farlo ascoltare solo sulla rete dedicata. Se non si può fare in modo semplice, resta un limite scritto. In ogni caso Nginx non la inoltra.
- **Container in sola lettura.** *Provato nella tappa 6.* Nello stack i container non possono scrivere, salvo in `/tmp`, da cui di norma non si eseguono file. Netty può volervi estrarre una libreria: il server e il client devono funzionare lo stesso.

### Schermata

- **Lettura unica.** *Letto.* `Reader`, usato dalle pagine, ha una modalità non periodica. Ma se la prima lettura **fallisce**, rilegge da solo quando la persona torna sulla scheda del browser. La decisione dice «all'apertura e con Riprova»: il comportamento va corretto per questo riquadro, senza cambiarlo per le altre pagine. *Provato nella tappa 5.*
- **Indipendente dal resto.** Il riquadro ha un proprio stato: un suo errore non tocca pezzo, lotto, bozza del modulo o comando in corso.
- **401 e 403.** *Letto.* `client.ts` tratta ogni 401 come sessione finita. Per questo Qualità non ripete mai un rifiuto di Produzione con quei codici. Un 401 vero, di Qualità, si comporta come oggi.
- **Codici nuovi.** *Letto.* Il frontend confronta i codici con gli OpenAPI in un test: il nuovo contratto va aggiunto all'elenco.

### Test di contratto

- **Il plugin di Pact è un programma a parte.** *Provato su Linux.* Dichiara Linux e Windows x86_64; lo streaming non è supportato. Versione, impronte e installazione sono nelle [evidenze della prima tappa](#prima-tappa--prova-degli-strumenti-su-linux--30-dicembre-2026).
- **Statistiche.** *Provato su Linux.* `pact_do_not_track`, già impostato dai build, vale per le librerie e per il plugin.
- **Token.** *Provato nella tappa 4.* Il contratto riguarda anche i metadati della chiamata, con un segnaposto. Nel file Pact e nel log del plugin non deve finire nessun token, nemmeno di prova: con il livello `debug` il plugin scrive nel log ciò che riceve.
- **File Pact.** Stanno accanto al contratto, uguali a quelli rigenerati dai test, come per gli [eventi](../../contracts/events/README.md).

### Memoria

Nella [prova definitiva di TSK-15](TSK-15-stack-production.md#prova-definitiva-della-memoria-ac15-33) Produzione aveva un picco di **366 MiB su 512** e Qualità di 332. Server e client gRPC ne aggiungono, in parte fuori dallo heap di Java. Si rimisura con il [criterio dell'ADR-0011](../adr/0011-stack-production-proposta.md#8-memoria), su uno stack usa e getta. **Un limite diverso richiede una decisione di Federico.**

## Branch

| Uso | Branch e base | Destinazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-16-preparazione`, da origin/main `9ac933475e5f7fdf66ddd898b22696f08480fa5a`, verificato con fetch il 30 dicembre 2026 | PR verso main; Pronta decorre dall'integrazione |
| Esecuzione applicativa | `feat/tsk-16-grpc`, da origin/main `a1d1aae73c6758415b891530b19701ad5d886e22`, verificato con fetch il 30 dicembre 2026 | PR verso main con `ci` verde e branch aggiornato |
| Chiusura documentale | `docs/tsk-16-chiusura`, da main `9c166cbbd95759ca3a6b3f7db1beb105948710a8`, dopo il merge applicativo verificato | PR verso main; Conclusa decorre dall'integrazione della chiusura |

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
| 1. Prova degli strumenti | Codice generato dal `.proto` nei due build; una chiamata minima con Boot 4.2.0 e Java 25; un test Pact minimo su Linux e in CI; poi la breve prova di Davide su Windows | AC16-01, 14 | Riuscita: [Linux e CI](#prima-tappa--prova-degli-strumenti-su-linux--30-dicembre-2026), [Windows](#esito-su-windows--30-dicembre-2026) |
| 2. Produzione | Caso d'uso di lettura, server, token, permessi, errori | AC16-02…05 | [Riuscita](#seconda-tappa--produzione--31-dicembre-2026) nei test del servizio; AC16-04 si completa nello stack, tappa 6 |
| 3. Qualità | Client, rotta, precedenza, conversioni, tempi, ripresa | AC16-06…10 | [Riuscita](#terza-tappa--qualità--31-dicembre-2026) nei test del servizio; le prove di tipo P sono della tappa 4 |
| 4. Contratto e guasti | Test di contratto completi; runner con processi reali; Postman | AC16-08, 10…14, 21 | [Riuscita](#quarta-tappa--contratto-e-guasti--31-dicembre-2026) su Linux; AC16-11 e AC16-13 si completano nello stack, tappa 6 |
| 5. Schermata | Riquadro, «Riprova», messaggi | AC16-15, 16 | [Riuscita](#quinta-tappa--schermata--1-gennaio-2027) nei test e nel browser automatizzato; giudizio positivo di Federico |
| 6. Stack production | Rete, prova delle reti, specifica attraverso Nginx, spegnimento e ricreazione di Produzione | AC16-04, 11, 13, 17, 18, 19, 20 | [Riuscita](#sesta-tappa--stack-production--1-gennaio-2027) su Linux, memoria compresa |
| 7. Consegna | Windows, guida, dimostrazione, evidenze | AC16-21…23 | [Riuscita](#settima-tappa--consegna--2-gennaio-2027); Windows, rete dedicata sullo stack definitivo e merge nella [chiusura](#chiusura-documentale--2-gennaio-2027) |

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
5. **Una chiamata gRPC diretta** sullo stack di **sviluppo**, riuscita con `quality` e rifiutata con `production`. Lo strumento è [grpcurl](../development.md#dimostrazione-della-specifica). Il token non si mostra.

Comandi e risposte brevi sono nella [guida](../development.md#dimostrazione-della-specifica).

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
| 6 | Spring Cloud Contract senza un task: decide Federico entro la chiusura di TSK-16. Deciso il 2 gennaio 2027: non si usa | [Strumenti del corso](../course-tooling.md#eccezione-del-2-gennaio-2027-spring-cloud-contract) |
| 7 | «Tutti i controesempi» sono i `validationCounterexamples`; nel glossario la lettura di Qualità è da realizzare | AC16-06, [glossario](../domain/glossary.md) |

### Prima tappa — prova degli strumenti su Linux — 30 dicembre 2026

**Esito: gli strumenti funzionano su Linux e in CI.** Gli starter gRPC e Pact reggono con le versioni attuali, senza cambiarne nessuna. La prova su Windows, riuscita, è [più sotto](#esito-su-windows--30-dicembre-2026).

| Strumento | Versione | Da dove viene |
| --- | --- | --- |
| Spring Boot, Java | 4.2.0; Temurin 25.0.4.1 sul PC, 25.0.5.1 in CI | Invariate |
| grpc-java, spring-grpc | 1.84.1, 1.1.2 | Gestite da Spring Boot |
| protobuf-java e `protoc` | 4.36.2 | Gestite da Spring Boot |
| protobuf-maven-plugin | 5.1.12 | Gestita da Spring Boot |
| Pact JVM, JUnit | 4.7.7, 6.1.3 | Invariate |
| Plugin protobuf/gRPC di Pact | **0.8.1** | [Rilascio ufficiale](https://github.com/pact-foundation/pact-protobuf-plugin/releases/tag/v-0.8.1) del 5 ottobre 2026 |

**Codice generato.** I due build leggono lo stesso `.proto` in `contracts/` e scrivono le classi in `target/generated-sources/protobuf`. Nel POM c'è solo la cartella del contratto: generatore e versioni arrivano dal parent di Spring Boot. Dopo un build da zero `git status` è pulito. In `.gitattributes` non serve una regola nuova: `* text=auto eol=lf` vale già per i `.proto`. Provato anche con un clone configurato come su Windows (`core.autocrlf=true`): il file è identico al byte.

**Chiamata minima.** `GrpcServerStarterTest` in Produzione apre il server con lo starter; `GrpcClientStarterTest` in Qualità usa il client dello starter. Entrambe le chiamate passano dalla rete su `127.0.0.1`, con una porta libera. Il servizio di prova sta soltanto nei test.

**I servizi non offrono ancora nulla in gRPC.** Lo starter apre la 9090 solo se trova un servizio gRPC, che ancora non c'è: non è servita nessuna configurazione per tenerla spenta. Provato con i due JAR avviati normalmente: Produzione e Qualità ascoltano soltanto sulla propria porta REST.

**Perché la 0.8.1.** È l'ultima stabile e usa la stessa linea 1.2 del componente con cui Pact JVM 4.7.7 parla ai plugin.

**Installazione.** `tools/development/install-pact-plugin.py` scarica il rilascio, controlla le impronte prima di aprire il file e lo mette in `.protoforge/pact-plugins`, nella cartella dell'utente. Una cartella propria è necessaria: Pact sceglie da solo una versione **più recente** se la trova in quella comune. Le impronte SHA-256 pubblicate dal progetto coincidono con quelle calcolate sui file scaricati:

| File | SHA-256 |
| --- | --- |
| `pact-protobuf-plugin-linux-x86_64.gz` | `d0fc6b3d99b17995ed5bf024f03f51790f332741c7acf745b97619dd4ee43fe0` |
| `pact-protobuf-plugin-windows-x86_64.exe.gz` | `9fb1b3ada938a88b932491df00015dd6f0ec1bd2ff9d6519e640020032da5cc2` |
| `pact-plugin.json` | `ef99f043a98942018046800e7a3f1d344365bcddd406200b26130a3fb4ad91c4` |

Per `pact-plugin.json` il progetto non pubblica un file di impronta: vale quella indicata da GitHub nel rilascio, uguale a quella calcolata. Lo script fissa anche l'impronta dei due programmi estratti, calcolata qui. Provati: impronta sbagliata, sistema non previsto, file installato alterato. Il ramo Windows è stato provato solo simulando il sistema su Linux, senza avviare il programma.

**Senza plugin i test falliscono** con un messaggio che indica lo script. Il controllo serve davvero: lasciato solo, Pact scaricherebbe il plugin da Internet.

**Test di contratto.** `SpecificationConsumerPactTest` in Qualità dichiara i sei campi usati e genera il file; `SpecificationProviderPactTest` in Produzione lo verifica chiamando il server di prova. Il file versionato è [`pacts/quality-production.json`](../../contracts/work-order-specification/pacts/quality-production.json), accanto al contratto.

**Il test si accorge degli errori.** `SpecificationPactSensitivityTest`, per ciascuno dei sei campi, toglie il campo e poi gli cambia numero: la verifica fallisce in tutti i dodici casi. Un campo aggiunto è tollerato. Cambiando a mano nel `.proto` il numero di `tolerances` falliscono i test dei due servizi; togliendolo, Qualità non si compila.

*Trovato con questa prova:* la regola «è un intero» accettava una revisione mancante, perché in `proto3` arriva come zero, che è un intero. La regola ora chiede un numero da 1 in su.

**Il file Pact.** Non contiene percorsi, utenti o date. Rigenerato 12 volte, è sempre identico al byte. Contiene il **nome e il testo intero** del `.proto`, commenti compresi:

- cambiare anche solo un commento del `.proto` richiede di rigenerarlo;
- fine riga diversi lo cambierebbero: per questo conta la regola di `.gitattributes`;
- su Windows Pact chiude il file con un fine riga diverso. Il test confronta perciò il contenuto, non i byte.

**Statistiche.** Le librerie di Pact ne mandano di due tipi, sull'uso di Pact e sul caricamento del plugin, a meno che `pact_do_not_track` valga `true`; il plugin legge la stessa variabile, che riceve dal build. Prova, registrando ogni collegamento di Maven, dei test e del plugin: con il divieto, soltanto `127.0.0.1` e `::1`. Controprova in una rete isolata, senza uscita, con il divieto tolto: gli avvisi compaiono e le librerie cercano `google-analytics.com`. Nessun dato è uscito. La stessa controprova mostra che i test riescono senza Internet.

**Stabilità.** 12 esecuzioni su 12 riuscite, in ciascun servizio.

**Un errore dei test, corretto.** Il primo run di CI è fallito in Produzione: due classi di test condividono il server di prova e una lasciava l'ultima risposta alterata. In CI le classi girano in un altro ordine, perciò sul PC non si vedeva. Ora la risposta viene ripristinata; provati i due ordini opposti. Il plugin non c'entrava.

**Build completi da zero, sul PC:** `./mvnw -B clean verify` riuscito in Produzione, 152 test, e in Qualità, 52 test, nessuno saltato. I test esistenti non sono stati modificati.

**CI:** [run](https://github.com/Frero0/ProtoForge/actions/runs/52737654096) su `0ed64fb`, l'ultimo commit con codice della tappa: tutti i job verdi, stack completo compreso; `publish` è saltato, come in ogni PR. L'installazione del plugin è nei soli job `production` e `quality`.

**Limiti noti**

- Durante i test la libreria di Pact apre per pochi secondi una porta su **tutte** le interfacce del PC, per ricevere i messaggi del plugin. Non si può disattivare senza modificare la libreria. Riguarda soltanto i test, non i servizi.
- Il plugin scrive un proprio log accanto a sé. Il livello è limitato: pochi KB a esecuzione. Si può cancellare.
- Il plugin per Windows non ha una firma digitale e usa la libreria `VCRUNTIME140.dll` di Microsoft.

### Prova su Windows della prima tappa

Comandi per ripetere la prova; l'esito di Davide è [sotto](#esito-su-windows--30-dicembre-2026). Tutti partono dalla radice della repository, in PowerShell, sul branch `feat/tsk-16-grpc` in un worktree separato. Docker Desktop deve essere acceso per il passo 2.

**1. Installare il plugin**

```powershell
python tools/development/install-pact-plugin.py
```

*Atteso:* tre righe `SHA-256`, con le impronte della tabella sopra per `pact-plugin.json` e per il file `windows-x86_64`, e `a0cfa364d9db8405433fabf0369be0bf46b91dd4134a6ca54f524e9e260ead6e` per `pact-protobuf-plugin.exe`; poi «Installato in …». Ripetuto, dice «già installato e integro».

**2. Build da zero dei due servizi**

```powershell
cd backend\services\production
.\mvnw.cmd -B clean verify
cd ..\quality
.\mvnw.cmd -B clean verify
cd ..\..\..
```

*Atteso:* `BUILD SUCCESS` due volte; `Tests run: 152` in Produzione e `Tests run: 52` in Qualità, senza `Failures`, `Errors` o `Skipped`.

**3. Soli test gRPC e Pact**

```powershell
cd backend\services\production
.\mvnw.cmd -B clean test '-Dtest=Grpc*Test,Specification*Test'
cd ..\quality
.\mvnw.cmd -B clean test '-Dtest=Grpc*Test,Specification*Test'
cd ..\..\..
```

*Atteso:* `BUILD SUCCESS` due volte, con 3 test in Produzione e 2 in Qualità.

**4. File generati e file Pact**

```powershell
git status --short
git diff --no-index --ignore-cr-at-eol --stat contracts/work-order-specification/pacts/quality-production.json backend/services/quality/target/grpc-pacts/quality-production.json
```

*Atteso:* il primo comando non mostra nulla. Il secondo non mostra differenze; può comparire un avviso sui fine riga `CRLF`, che non è un errore.

**Osservato su Linux**

| Misura | Valore |
| --- | --- |
| Spazio | Plugin 9 MB; librerie e generatori nuovi in `.m2` circa 35 MB; `target` circa 95 MB per servizio |
| Installazione del plugin | 1 secondo, 4 MB scaricati |
| Passo 2 | 76 secondi Produzione, 47 Qualità, eseguiti insieme e con le dipendenze già scaricate |
| Passo 3 | 8 secondi Produzione, 5 Qualità |

**Se qualcosa non va.** Può comparire la richiesta del firewall di Windows per Java: si può rifiutare, i test usano solo collegamenti interni al PC. Se l'antivirus blocca `pact-protobuf-plugin.exe`, o se manca `VCRUNTIME140.dll`, non aggirare il blocco: è un esito della prova, da riportare con il messaggio esatto.

**Da riportare nella PR:** SHA provato, versioni di Windows, Java e Python, esito dei quattro passi, tempi, avvisi.

### Esito su Windows — 30 dicembre 2026

**Riuscita.** Prova di Davide, riportata nella [PR #59](https://github.com/Frero0/ProtoForge/pull/59#issuecomment-8220067657), sul commit `24d65030a3c4e8043285b3e6761bc50ce5bdf888`, in un worktree separato. È la sola prova degli strumenti, non la revisione della PR.

Windows 11 Home build 26300, 16 GB di RAM; Temurin 25.0.5.1+2; Python 3.13.1; Docker Desktop con motore 28.3.2 e 7,57 GiB assegnati.

| Passo | Esito | Tempo |
| --- | --- | --- |
| 1. Plugin di Pact | Riuscito, impronte uguali a quelle della scheda; ripetuto, «già installato e integro» | 2 s |
| 2. Build da zero | Riuscito: 152 test in Produzione, 52 in Qualità, nessun errore, nessuno saltato | 201 s e 91 s, uno dopo l'altro, con lo scaricamento delle librerie mancanti |
| 3. Soli test gRPC e Pact | Riuscito 3 volte su 3, con 3 e 2 test | 24–25 s e 20–21 s |
| 4. File generati e file Pact | `git status` vuoto, nessuna differenza. Il file rigenerato differisce solo per il fine riga in chiusura, come previsto | — |

- **Firewall:** nessuna richiesta, ma su quel PC esisteva già una regola per quella installazione di Java. Non si sa che cosa succede dove la regola manca.
- **Antivirus:** Microsoft Defender non ha bloccato il plugin. `VCRUNTIME140.dll` era già presente.
- **Memoria libera minima:** 1387 MiB nel passo 2, con altri programmi aperti; 4403 MiB nel passo 3.
- **Non eseguiti:** PC senza la regola del firewall o senza `VCRUNTIME140.dll`; test senza plugin o con un plugin alterato; controllo dei collegamenti di rete e delle statistiche; avvio dei due JAR e stack completo.

### Seconda tappa — Produzione — 31 dicembre 2026

**Esito: riuscita.** Produzione offre la lettura della specifica in gRPC, su `127.0.0.1:9090` in sviluppo. `./mvnw -B clean verify` riuscito: 169 test, nessuno saltato. Rotte REST, permessi e `WorkOrders` non sono cambiati.

**Come è fatta.** `OrderSpecifications` è un caso d'uso a parte, con il proprio controllo del ruolo `quality`, e restituisce soltanto i sei campi del contratto: preventivo e altri dati della commessa non arrivano allo strato gRPC. Il token passa dallo stesso decodificatore e dalla stessa lettura dei ruoli di REST. Il controllo che lo starter crea da solo chiede soltanto un token valido: è sostituito da uno che ammette `quality` a questo solo metodo.

| Criterio | Prova in `SpecificationGrpcTests`: server vero, token firmati, PostgreSQL reale |
| --- | --- |
| AC16-02 | Due commesse: la risposta è uguale, carattere per carattere, alla lettura REST di `production` e al dataset; nessun preventivo o codice |
| AC16-03 | Tutta la tabella `permissions.grpc`, compresa la persona con `production` e `quality`. Ogni riga è provata con una commessa esistente, una assente e un ID non valido, per l'ordine dei controlli |
| AC16-04 | Tutte le rotte REST di Produzione rispondono 403 a `quality`; metodi sconosciuti, reflection e stato di salute ricevono `UNIMPLEMENTED`, senza token, con un token errato e con uno valido. Manca la prova nello stack |
| AC16-05 | ID non valido, commessa assente, database in pausa e poi tornato, errore inatteso. Descrizioni fisse |

- **Identità non residua.** I test eseguono tutte le chiamate sullo stesso thread: una senza token, subito dopo una valida, riceve `UNAUTHENTICATED` e sul thread non resta nessuno.
- **Chiavi di Keycloak non raggiungibili:** `UNAVAILABLE`, sia con l'indirizzo delle chiavi, come nei container, sia con il solo emittente, come in sviluppo.
- **Ascolto:** solo su `127.0.0.1`; il collegamento agli altri indirizzi del PC è rifiutato.
- **Controprove.** Se il controllo sul ruolo resta solo nel caso d'uso, o reflection e stato di salute restano accesi, i test falliscono.

**Test di contratto.** `SpecificationProviderPactTest` chiama ora il server reale, con una commessa salvata dalla prova. Il token viene aggiunto alla sola chiamata; un controllo finale lo cerca nel file Pact, nella cartella di uscita e nel log del plugin. Senza token la verifica fallisce. Che il token serva **non è ancora scritto nel contratto** fra i due lati: è della tappa 4. Il server di prova resta per il test di sensibilità.

**Limiti noti**

- Un messaggio protobuf illeggibile, inviato da chi ha un token valido, riceve `UNKNOWN` con un testo fisso della libreria e non `INTERNAL`: la libreria lo rifiuta prima che arrivi al servizio. Senza token resta `UNAUTHENTICATED`.
- Nel log Produzione scrive stato e tipi delle eccezioni, mai il loro testo. Con il database non disponibile, però, le librerie di persistenza registrano anche l'istruzione SQL, senza valori, come già accade per le rotte REST. Non finisce nella risposta.
- Solo i guasti di collegamento o di tempo del database danno `UNAVAILABLE`; ogni altro errore di persistenza è `INTERNAL`. Le rotte REST restano più larghe, com'erano.

### Terza tappa — Qualità — 31 dicembre 2026

**Esito: riuscita** per la parte senza processi separati. Qualità risponde a `GET /api/quality/work-orders/{orderId}/specification`. `./mvnw -B clean verify` riuscito: 65 test, nessuno saltato.

| Criterio | Prova | Che cosa manca |
| --- | --- | --- |
| AC16-06 | `SpecificationApiTests`: due commesse, risposte e problemi confrontati con schema e dataset; i sei controesempi rifiutati dallo schema | Processi reali |
| AC16-07 | 401, 403, 400, 503 con il database in pausa, 404 senza lotto: a Produzione arrivano **zero** chiamate | — |
| AC16-08 | Tutti i casi di `statusMapping` e ogni altro stato di gRPC; una sola riga di log, con categoria e ID della commessa | Processi reali |
| AC16-09 | Tutti i casi di `grpcResponses`, più ogni campo mancante; il campo sconosciuto non arriva al browser | — |
| AC16-10 | Produzione riceve e non risponde: 12 letture insieme, tutte concluse entro 6 secondi compreso il margine, una chiamata ciascuna | Processi reali |
| AC16-11, in parte | `ProductionOffTests`: Qualità si avvia, resta sana e registra verifiche con Produzione spenta; appena arriva, la prima lettura riesce | Processi reali e container ricreato |
| AC16-12, in parte | Durante quelle 12 letture nessuna connessione al database è occupata e una verifica si registra | Le 20 letture e il limite di 2 secondi |

**Lotto prima, poi la chiamata.** La lettura del lotto ha una propria transazione, che finisce e restituisce la connessione prima di chiamare Produzione. Tenendola aperta il test fallisce.

**Token.** È quello già verificato della richiesta in corso, aggiunto alla singola chiamata: il canale è condiviso e non ne conserva nessuno.

**Nessuna ripetizione.** Un server di prova rifiuta la chiamata dichiarando di non averla elaborata, l'unico caso che la libreria ripete da sola. Con la ripetizione spenta arriva una chiamata; con il canale normale ne arriva più di una.

**Ripresa.** Dopo una chiamata non riuscita per collegamento o per tempo, Qualità rimette il canale a riposo con `enterIdle()`: la chiamata successiva riparte da capo, senza l'attesa accumulata e senza l'indirizzo ricordato da gRPC. Le letture ancora in corso continuano. Il comando `resetConnectBackoff()`, citato nei punti tecnici, azzera soltanto l'attesa: per questo è stato scelto l'altro. Anche `enterIdle()` è segnato come **sperimentale** in grpc-java: un aggiornamento va accompagnato da questi test.

- *Nel test del build:* quando Produzione torna, la prima lettura riesce; nello stesso momento un canale senza correzione fallisce ancora. Togliendo la correzione il test fallisce.
- *Misure a parte, su Linux, un tentativo ogni 200 ms:*

| Guasto | Inattività del canale | Con la correzione | Senza |
| --- | --- | --- | --- |
| 10 s | 20 s, predefinita di Spring | 42 ms | 0,4 s e 5,7 s |
| 28 s | 20 s, predefinita di Spring | 49 ms | 0,2 s, 1,2 s e 1,6 s |
| 28 s | 1 ora | 43 ms | 1,4 s; **oltre 10 s** |

Senza correzione il tempo dipende dal momento in cui Produzione torna. Nelle prove ha superato i 10 secondi solo con un'inattività lunga: è probabile che i 20 secondi predefiniti azzerino il canale anche durante il guasto. La correzione serve a non dipendere da quel valore e a far riuscire **subito** «Riprova».

**Indirizzo cambiato.** Le due memorie si riducono così:

- quella di **gRPC** sparisce con lo stesso `enterIdle()`;
- quella di **Java** scende a 5 secondi, per gli indirizzi trovati e per i nomi non trovati, prima dell'avvio di Spring in `QualityApplication`.

La memoria di Java è una sola per tutto il processo, quindi il valore vale **anche per database, RabbitMQ e Keycloak**. L'effetto è limitato: i collegamenti già aperti non cambiano, i nuovi cercano il nome più spesso. *Alternative scartate:* un risolutore di nomi soltanto per gRPC sarebbe codice in più che ignora il file `hosts`; un indirizzo fisso in Compose legherebbe la ripresa alla rete e riguarda la tappa 6.

*Prova:* in un processo Java separato Produzione passa da `127.0.0.2` a `127.0.0.3` con lo stesso nome. Con la memoria ridotta la lettura riprende entro 10 secondi; senza, dopo 10 secondi fallisce ancora. Il container davvero ricreato resta alla tappa 6.

**Test di contratto.** `SpecificationConsumerPactTest` usa il client reale di Qualità. Il file Pact non è cambiato e il token di prova non compare nei file.

**Runner esistenti.** Produzione apre ora anche la 9090: i runner con processi reali le assegnano una porta libera. Rieseguiti con esito positivo quelli degli eventi di Qualità e di Manutenzione; quelli di riserve e pianificazione non sono stati rieseguiti.

**Limiti noti**

- Con il livello di log `debug`, Netty può scrivere le intestazioni delle chiamate, token compreso. I servizi usano il livello `info`: non alzarlo per `io.grpc.netty` dove passano token veri.
- Le tappe 2 e 3 sono state provate su Linux. Windows resta alla prova di Davide.

**Per la tappa 4:** token nel contratto fra i due lati; runner con Produzione e Qualità come processi reali, indicando a Qualità la porta con `PRODUCTION_GRPC_TARGET`; 20 letture e verifica entro 2 secondi; ricerca dei token usati; Postman.

**Per la tappa 6:**

- `PRODUCTION_GRPC_TARGET` diventa obbligatoria nel profilo production di Qualità, insieme a Compose. Prima, lo stack in CI non partirebbe;
- `PRODUCTION_GRPC_ADDRESS` va impostata per i container: oggi anche lì Produzione ascolta soltanto su sé stessa. *Letto nel codice:* lo starter cerca il nome dell'indirizzo indicato e poi di nuovo l'indirizzo. In un container collegato a più reti va provato che non ne risulti un altro;
- container davvero ricreato, con un indirizzo diverso, e file system in sola lettura.

### Quarta tappa — contratto e guasti — 31 dicembre 2026

**Esito: riuscita su Linux.** Il contratto fra i due lati dice che serve un token. Un runner nuovo prova tutti gli scenari del dataset con i JAR reali. Nessun codice dei servizi è cambiato: cambiano test, runner, file Pact e collection. Il branch è stato aggiornato con main `49396b08d165009f1ef8c275680c4332e6a37b8d`.

**Due scelte registrate**

- **Memoria degli indirizzi di Java a 5 secondi in tutta Qualità,** database, RabbitMQ e Keycloak compresi. Federico ha lasciato la scelta a chi coordina il task. Motivo: con i 30 secondi predefiniti si possono superare i 10 di AC16-11; valori più bassi non portano vantaggi utili; i collegamenti già aperti non cambiano.
- **Istruzione SQL nel log con il database spento.** Le librerie la scrivono, senza valori. Federico accetta che resti, come per le rotte REST.

**Esito per criterio**

| Criterio | Prova con processi reali | Che cosa manca |
| --- | --- | --- |
| AC16-02, 06 | Due commesse: risposta uguale, carattere per carattere, al dataset e alla lettura REST di `production`; conforme all'OpenAPI | — |
| AC16-05, 07 | Database di Produzione spento: 503 `SPECIFICATION_UNAVAILABLE`. Database di Qualità spento, ID non valido o lotto assente: zero chiamate a Produzione | — |
| AC16-08 | Token senza l'audience di Produzione: 503, mai 401 o 403. Nel log di Qualità una riga per ogni lettura fallita, con la categoria di `statusMapping` | — |
| AC16-10 | Produzione riceve e non risponde: 503 al massimo dopo **3,03 s** su 5 ammessi, una chiamata per lettura | — |
| AC16-11 | Qualità avviata e sana con Produzione spenta, verifica registrata. Lettura riuscita **0,18 s** dopo che Produzione è sana, su 10 ammessi, con lo stesso processo di Qualità | Container ricreato, tappa 6 |
| AC16-12 | **25 letture** in attesa: verifica registrata in **14 ms**, su 2 s ammessi | — |
| AC16-13 | Nessuno dei 15 token usati in 42 file e 37 risposte | Stack, tappa 6 |
| AC16-14 | Contratto verificato dai due lati, con il token | Windows, da ripetere: il file Pact è cambiato dopo la prova di Davide |
| AC16-21 | Collection da terminale e quattro runner esistenti riusciti | Interfaccia grafica di Postman; controllo finale nella tappa 7 |

I tempi sono di una sola esecuzione, su un PC potente e senza altro carico: valgono come confronto con i massimi, non come misura delle prestazioni.

#### Token nel contratto

Il plugin 0.8.1 regge i metadati: non è servita nessuna alternativa. Il file Pact chiede `authorization` nella forma `Bearer …` e contiene solo la scritta `TOKEN-DELLA-PERSONA`, che non somiglia a un token.

- **Qualità** genera il file con il proprio client reale. Pact, al posto di Produzione, rifiuta la chiamata senza token, con un altro schema o con `Bearer` senza valore.
- **Produzione** mette il proprio token al posto del segnaposto nella sola chiamata di verifica. Il suo server reale rifiuta sia la chiamata senza token sia il segnaposto.
- Restano valide le prove sui sei campi, tolti o con il numero cambiato. Il file versionato è uguale a quello rigenerato.
- Il token di prova è cercato nei file Pact, nelle cartelle di uscita e nel log del plugin, anche dopo le verifiche fallite.

*Trovato con questa prova:* se un valore dei metadati non corrisponde, la libreria di Pact lo scrive nel proprio log. Per questo la prova con un altro schema non usa il token.

#### Runner con processi reali

`tools/testing/work-order-specification-distributed.py` avvia i JAR di Produzione, Qualità e Magazzino, RabbitMQ e PostgreSQL usa e getta, su porte libere. Passi, valori e massimi vengono dal dataset. Dura circa 50 secondi; i comandi sono nella [guida](../development.md#prova-con-processi-reali-della-specifica).

**Come si contano le chiamate.** Qualità chiama un intermediario del runner, che passa ogni byte alla vera porta gRPC e legge le unità di HTTP/2, il protocollo su cui viaggia gRPC. Ogni richiesta consegnata a Produzione conta uno; resta «in attesa» finché uno dei due lati la chiude. In `production-stopped` l'intermediario non c'è: Qualità usa la porta di Produzione, e i collegamenti rifiutati sono veri.

**Come Produzione «riceve e non risponde».** Un blocco nel suo database tiene ferma la tabella delle commesse. Solo in questo scenario Produzione parte senza i propri limiti di attesa sul database e con più connessioni; altrimenti risponderebbe da sola con un errore dopo un secondo.

**Come si sa che le 25 erano in attesa.** Subito dopo la risposta alla verifica, le 25 chiamate sono ancora aperte sul collegamento, nessuna lettura è conclusa e almeno 25 sessioni di Produzione sono ferme sul blocco.

**Ricerca dei token.** Cerca ogni token intero e ogni tratto di 24 caratteri delle sue parti: trova anche un token tagliato, da 47 caratteri in su. Guarda log dei servizi, di PostgreSQL e di RabbitMQ, contratti e file Pact, risposte di Qualità con le intestazioni. Se trova qualcosa indica il file, non il valore.

**Controprove.** Tre JAR di Qualità con un difetto messo apposta, costruiti fuori dalla repository e poi eliminati. Il runner è fallito tutte e tre le volte:

| Difetto | Dove si ferma |
| --- | --- |
| Connessione al database tenuta durante la chiamata | `production-slow`: le 25 letture non arrivano a Produzione, perché le connessioni finiscono |
| Una seconda chiamata dopo un errore | `token-refused-by-production`: 2 chiamate invece di 1 |
| Gli ultimi 60 caratteri dell'intestazione nel log | Ricerca dei token: indica i due log di Qualità, senza mostrare il valore |

#### Runner esistenti, Postman e build

- **Runner:** riusciti riserve materiali, pianificazione, eventi di Qualità e di Manutenzione. Gli ultimi due sono stati ripetuti perché il runner degli eventi è cambiato di una riga: accetta un JAR indicato, come gli altri.
- **Postman:** dieci richieste nuove nella collection di Qualità. Eseguita da terminale con Newman 6.2.3, installato fuori dalla repository, su uno stack di sviluppo nuovo con Keycloak reale: 70 richieste e 122 asserzioni, poi 2 e 4 con Produzione spenta, 1 e 2 con Produzione riaccesa, 3 e 6 dopo il riavvio di Produzione, Qualità, PostgreSQL e RabbitMQ. Nessun errore. **L'interfaccia grafica non è stata usata.**
- **Build da zero:** `./mvnw -B clean verify` riuscito in Produzione, 170 test, e in Qualità, 66 test, nessuno saltato.
- **Un errore di un test nuovo, corretto.** I run di CI sui commit intermedi `7c79878` e `21794e0` sono falliti in Qualità: `SpecificationPactSensitivityTest` contava sul plugin già caricato da un'altra classe, e in CI le classi girano in un altro ordine. Ora lo carica da sé; provato da solo e nei due ordini opposti. Contratto e servizi non c'entravano.
- **Un errore di un test della tappa 3, corretto.** Il run di CI su `4af8aec` è fallito in `SpecificationGatewayTest`, nella prova delle letture ancora in corso: il server di prova segna la chiamata come arrivata un istante prima di scegliere la risposta, e il test cambiava la risposta proprio in quell'istante. Riprodotto con un ritardo temporaneo: prima falliva, ora riesce. Il codice di Qualità non è cambiato.
- **Invariati rispetto a main:** `infra/`, `frontend/`, Magazzino, Manutenzione, eventi, realm e contratti precedenti a TSK-16.

**Limiti noti**

- Nel runner Produzione resta spenta pochi secondi. La ripresa dopo un guasto lungo è provata nei [test di Qualità](#terza-tappa--qualità--31-dicembre-2026); non si è provato se il runner si accorgerebbe della sua mancanza.
- Il runner non è stato eseguito su Windows. Usa solo porte pubblicate su `127.0.0.1`, mai l'indirizzo di un container, quindi con Docker Desktop ci si aspetta lo stesso comportamento.
- Un token tagliato a meno di 47 caratteri può sfuggire alla ricerca.

**Per le tappe successive**

- *Tappa 6:* i punti indicati alla fine della [terza tappa](#terza-tappa--qualità--31-dicembre-2026), più la ricerca dei token nello stack.
- *Tappa 7:* memoria, browser, Windows compreso il nuovo file Pact, interfaccia grafica di Postman, dimostrazione.

### Quinta tappa — schermata — 1 gennaio 2027

**Esito: riuscita** nei test del frontend e nel browser automatizzato, con i servizi reali, su Linux. Chi verifica vede ora le tolleranze sopra il modulo. Il [giudizio di Federico](#giudizio-di-federico--1-gennaio-2027) è positivo. Cambia soltanto `frontend/`: servizi, contratti e dataset sono quelli della tappa 4.

| Criterio | Esito | Prova |
| --- | --- | --- |
| AC16-15 | Riuscito | Test del frontend; browser: una sola richiesta dopo due letture automatiche e un ritorno sulla scheda, sia dopo il successo sia dopo l'errore |
| AC16-16 | Riuscito | Test del frontend; browser con Produzione spenta e riaccesa: avviso, verifica registrata, «Riprova» riuscita, bozza conservata |

#### Come si comporta

- **Dove.** Sopra il modulo, anche su telefono. Resta anche quando il modulo non c'è, per un pezzo accettato o respinto. In una riverifica su telefono l'ordine è storico, specifica, modulo.
- **Quando si legge.** Una volta, appena la pagina ha letto il pezzo; poi solo con «Riprova». Senza lotto non parte nulla. Se in quel momento il token sta scadendo, parte dopo il rinnovo. Aprire un altro pezzo è una nuova apertura, quindi una nuova lettura.
- **Come.** `Reader` ha un'opzione in più, `once`, usata solo da questo riquadro. Senza, resta com'era: un test nuovo fissa che una lettura non periodica fallita, come nel piano, riparte ancora al ritorno sulla scheda.
- **Risposta controllata** come le altre letture: solo i sei campi, valori ammessi, stessa commessa. Altrimenti non si mostra nulla.
- **Avviso.** «Specifica non disponibile», il motivo e «La verifica si può registrare anche senza la specifica». Il motivo cambia se a mancare è Qualità o il suo database. Con un 403 la frase sulla registrazione non c'è, perché non sarebbe vera.
- **«Riprova»** resta al suo posto durante l'attesa, così il modulo non si sposta e il focus non si perde. Quando la specifica arriva il focus passa al riquadro, ma solo se era sul pulsante, e la pagina non scorre.
- **Un 401 di Qualità** chiude la sessione come nelle altre letture: si vede il solo avviso «Sessione scaduta».

**Due cambiamenti nella pagina del pezzo.** Quando un pezzo torna da riverificare si sposta lo storico e non più il blocco con il modulo: spostarlo avrebbe ripetuto l'avviso e tolto il focus. Per un pezzo senza nulla da fare lo storico sta ora a destra della specifica e non più a tutta larghezza.

#### Test

`npm ci`, lint, tipi e build riusciti; **1366 test in 43 file**, nessuno fallito o saltato. Prima erano 1300 in 41. Il lint segnala il solo avviso che c'era già.

**Attese cambiate nei test esistenti.** Nessun conteggio di richieste: quei test contano da dopo l'apertura della pagina, quando la specifica è già stata chiesta. Cambia soltanto `problems.test.ts`, perché il contratto è in più: i codici distinti passano da 32 a 33.

Il trasporto simulato riproduce gli scenari del dataset, tranne `production-slow`, provato con processi reali nella tappa 4.

**Controprove.** Ogni difetto è stato messo apposta e poi tolto:

| Difetto | Test falliti |
| --- | --- |
| Rilettura automatica come nelle altre pagine non periodiche | 1, il ritorno sulla scheda dopo un errore |
| Rilettura ogni 5 secondi | 9 |
| Lettura senza attendere il lotto | 22 |
| «Riprova» senza la guardia sul doppio clic | 1 |
| Avviso che non si rinnova a ogni tentativo | 1 |
| Focus non recuperato | 1 |
| Blocco con il modulo spostato quando il pezzo cambia | 1 |

#### Browser automatizzato, servizi reali

Chromium senza finestra, stack di sviluppo con Keycloak, Produzione e Qualità accese, commessa da 5 pezzi creata per la prova. Le richieste sono contate nella rete del browser.

| Passo | Osservato |
| --- | --- |
| Lotto chiuso, poi aperto a pagina aperta | 0 richieste, poi 1 |
| Specifica letta, 11 secondi e ritorno sulla scheda | Pezzo riletto 3 volte, specifica 1 |
| Pezzo respinto per le dimensioni | Registrato, difetto nello storico |
| Produzione spenta, 11 secondi e ritorno sulla scheda | Pezzo riletto 3 volte, specifica 1; un solo avviso |
| Verifica con Produzione spenta | Registrata; l'avviso resta |
| «Riprova» con Produzione spenta, da tastiera | Una richiesta, di nuovo l'avviso, focus sul pulsante |
| «Riprova» con Produzione riaccesa, premuto tre volte | Una richiesta, specifica visibile, bozza conservata |
| Dopo «Registra», a 1440, 390 e 320 px | Esito interamente visibile e con il focus, in sei prove su sei |
| Riverifica a 390 px | Ordine corretto |

A 1440, 390 e 320 px: nessuno scorrimento orizzontale, comandi alti almeno 44 px, «±» leggibile. Lo stesso con i testi lunghi quanto ammette il contratto.

**Console.** Nessun errore dell'applicazione. Il browser scrive da sé una riga per ogni risposta 404, a lotto chiuso, e 503, a Produzione spenta.

**Che cosa era simulato:** il ritorno sulla scheda, con l'evento del browser; i testi lunghissimi; un secondo di ritardo in più sulla risposta vera, per vedere l'attesa.

#### Giudizio di Federico — 1 gennaio 2027

> Ho guardato la pagina con il profilo dell'addetto alla qualità e mi piace. La tappa 5 va bene così.

Il giudizio riguarda la schermata. Le altre prove di questa tappa sono automatizzate.

#### Limiti noti

- Nessun lettore di schermo è stato usato: è provato che l'avviso è un elemento nuovo a ogni tentativo e che fra un tentativo e l'altro non cambia.
- Solo Chromium su Linux. Windows e altri browser non provati.
- Token in scadenza, 401 e 403 sono provati nei test, non con Keycloak reale.
- Resta il difetto del focus dopo un doppio clic su «Registra», [registrato in TSK-24](TSK-24-redesign-interfaccia.md).

**Per la tappa 6:** la specifica attraverso Nginx, oltre ai punti indicati alla fine della [terza tappa](#terza-tappa--qualità--31-dicembre-2026) e alla ricerca dei token nello stack. **Per la tappa 7:** memoria, Windows compreso il nuovo file Pact, interfaccia grafica di Postman, dimostrazione.

### Sesta tappa — stack production — 1 gennaio 2027

**Esito: riuscita** su Linux e in CI, con prove automatizzate su stack usa e getta. La specifica arriva attraverso Nginx e Produzione apre la 9090 soltanto verso Qualità. La memoria, prevista nella tappa 7, è stata misurata qui.

| Criterio | Esito |
| --- | --- |
| AC16-04 | Riuscito: le 14 rotte REST di Produzione danno 403 al ruolo `quality`; metodo sconosciuto, reflection e stato di salute danno `UNIMPLEMENTED`, con e senza token |
| AC16-11 | Riuscito: lettura di nuovo riuscita **0,2 s** dopo che Produzione è sana se interrotta di colpo, **0,1 s** con un container nuovo e un altro indirizzo, su 10 ammessi; stesso processo di Qualità |
| AC16-13 | Riuscito: nessuno dei token usati nei log degli otto container, anche di quelli eliminati, e nelle risposte d'errore |
| AC16-17 | Riuscito: rete interna con due soli container; la 9090 non è pubblicata, Nginx non la inoltra |
| AC16-18 | Riuscito: specifica di due commesse uguale al database di Produzione, con il solo ruolo `quality`; nessun `depends_on` verso Produzione |
| AC16-19 | Riuscito: [memoria](#memoria-ac16-19) entro il criterio, con i limiti attuali |
| AC16-20 | Riuscito: nessuna differenza con main in `infra/compose.yaml`, realm, segreti, script dei provider, `stack.py`, eventi, e in OpenAPI e dataset precedenti |

#### La 9090 si apre da una parte sola

Un container ascolta di norma su tutte le reti a cui è collegato. Produzione ne ha quattro e i vicini sono cinque, Nginx compreso. In Compose ha ora un secondo nome, `production-grpc`, che esiste **soltanto** nella rete `work-order-specification`: il servizio ascolta sull'indirizzo di quel nome, cercato di nuovo a ogni avvio. Non serve un indirizzo fisso e il codice non cambia.

Provato al primo avvio e dopo riavvio, ricreazione e interruzione di tutto lo stack. Da sette container, su ognuno dei quattro indirizzi di Produzione, risponde soltanto Qualità, e soltanto sulla rete dedicata.

**Resta raggiungibile dal PC:** con Docker Engine su Linux chi usa il PC arriva agli indirizzi interni dei container, 9090 compresa, come già alla 8080. Senza token valido non ottiene nulla.

**La rete dedicata apre anche le porte REST** fra Qualità e Produzione, nelle due direzioni. Restano protette dal token.

#### Che cosa cambia

- `PRODUCTION_GRPC_TARGET` è obbligatoria nel profilo production di Qualità, nello stesso commit di Compose. `images.py` la fornisce.
- `production-stack.py` ha tre fasi nuove nella parte `operation`. Nella parte `copies` la specifica si rilegge anche dopo backup e ripristino.
- Le chiamate gRPC dirette partono dal container di Qualità. L'immagine non contiene un client: la prova compone da sé i byte di HTTP/2. Una lettura riuscita con lo stesso mezzo dimostra che i rifiuti sono veri.
- Per avere un indirizzo diverso, un segnaposto occupa quello vecchio mentre Docker crea il container nuovo: da `.178` a `.180`.

#### Controprove

| Difetto messo apposta | Esito |
| --- | --- |
| Terzo container nella rete dedicata | Riconosciuto. È una fase della prova: si ripete a ogni esecuzione |
| Produzione in ascolto su tutte le interfacce | Riconosciuto: la raggiungono anche Nginx, Keycloak, Magazzino, PostgreSQL e RabbitMQ |
| Pezzo di un token scritto nel log di Nginx | Riconosciuto |

#### Numeri

| Prova | Esito |
| --- | --- |
| `./mvnw -B clean verify`, Produzione | 170 test, nessuno fallito o saltato |
| `./mvnw -B clean verify`, Qualità | 67 test, nessuno fallito o saltato |
| `production-checks.py` | 19 gruppi, invariato |
| `production-stack.py --part operation` | 21 fasi su 21; 56 direzioni fra i container, 36 aperte, prima 34 |
| `production-stack.py --part copies` | 13 fasi su 13 |

**Una prova della tappa 3 corretta.** In CI è fallita una volta `afterALongOutageTheFirstReadSucceeds`, di Qualità, al commit `78eb0a2`. Non era un difetto del servizio. La prova contava i collegamenti di due canali sulla stessa porta, supponendo che quello di Qualità non si ricollegasse mai da solo. Misurato: dopo una lettura fallita la libreria apre ancora qualche connessione, per pochi secondi e **senza chiamate**. Ora ogni canale ha la propria porta. Riuscita 24 volte su 24 con i processori sovraccarichi; senza la correzione della ripresa in Qualità, fallisce ancora.

#### Memoria, AC16-19

**Criterio rispettato**, in una sola misura su Linux, con quello di [TSK-15](TSK-15-stack-production.md#prova-definitiva-della-memoria-ac15-33): otto container sempre sani, nessuno chiuso o riavviato, contatori `oom` e `oom_kill` a zero prima e dopo, almeno 1,5 GiB disponibili sul PC. I limiti non cambiano.

Cinque minuti di riposo e dieci di carico, una lettura ogni cinque secondi, su uno stack usa e getta. Carico: 50.400 letture delle API, 62.400 pagine e file, 400 accessi e 400 rinnovi, come in TSK-15, **più 12.000 letture della specifica**; US02 e US03 completate. Nessuna risposta inattesa. Valori in MiB, compresa la cache dei file.

| Container | Riposo | Carico | Picco | Picco in TSK-15 | Limite | Margine |
| --- | --- | --- | --- | --- | --- | --- |
| production | 319 | 399 | **400** | 366 | 512 | 112 |
| quality | 264 | 394 | **395** | 332 | 512 | 117 |
| maintenance | 278 | 348 | 348 | 335 | 512 | 164 |
| inventory | 264 | 269 | 271 | 288 | 512 | 241 |
| keycloak | 669 | 727 | 727 | 726 | 1024 | 297 |
| postgres | 273 | 318 | 322 | 338 | 384 | 62 |
| rabbitmq | 149 | 155 | 195 | 188 | 512 | 317 |
| nginx | 10 | 15 | 16 | 16 | 128 | 112 |

Produzione cresce di 34 MiB e Qualità di 63; la misura non distingue quanto venga da gRPC e quanto dal carico in più.

**Differenze dalle condizioni di TSK-15:** PC non riavviato prima della misura e con 30.733 MiB di memoria invece di 14.629; immagini locali del commit `5ce2224`, perché quelle pubblicate esistono solo dopo il merge. Minimo disponibile sul PC 20.865 MiB, swap sempre a zero. Per un PC con meno memoria c'è una [stima](#stima-della-memoria-per-il-pc-da-16-gb).

#### Aggiornamento di uno stack già esistente

Provato prima del merge, su un progetto usa e getta: acceso con `stack.py` e immagini pubblicate di main `49396b0`, poi, **senza fermarlo**, `avvia --commit` dalla versione nuova con immagini locali.

- Riuscito in 52 secondi. Undici reti conservate, una nuova; volumi invariati.
- Quattro database uguali tabella per tabella; uguali anche persone, ruoli, provider e ciò che si vede nelle pagine.
- Specifica letta per una commessa creata **prima** dell'aggiornamento. Avvio ripetuto senza `--commit` riuscito.

**Da controllare nell'aggiornamento vero**, dopo il merge, oltre alla [guida](../development.md#12-passare-a-una-versione-più-recente): copia fatta prima; «Stack acceso» alla fine; specifica visibile nella pagina di un pezzo. Lo stack definitivo usa le immagini di `9ff6dd3`, precedenti a quelle provate qui. Le immagini pubblicate della versione nuova non esistono ancora.

#### Limiti noti

- Windows e Docker Desktop non provati: reti e indirizzi lì sono gestiti in modo diverso. La prova usa solo comandi di Docker e dichiara da sé il motore.
- La pagina del pezzo non è stata aperta in un browser su questo stack: la rotta è provata con richieste attraverso Nginx, la schermata nella tappa 5.
- I token cercati sono quelli ottenuti dalla prova. Quello con cui Produzione si presenta a Magazzino non è visibile dall'esterno e non è cercato.

**Per la tappa 7:** Windows, compresi il nuovo file Pact e lo stack completo; interfaccia grafica di Postman; dimostrazione.

### Settima tappa — consegna — 2 gennaio 2027

**Esito: riuscita.** Guida e dimostrazione sono scritte e provate su Linux, anche da Federico. La prova di Davide su Windows e il passo 4, successivi a questa tappa, sono nella [chiusura](#chiusura-documentale--2-gennaio-2027). Cambiano soltanto documenti: nessun codice, contratto o test.

#### Due decisioni di Federico

- **Spring Cloud Contract non si usa.** Eccezione motivata alla regola del 15 dicembre, con la differenza da spiegare all'orale, in [strumenti del corso](../course-tooling.md#eccezione-del-2-gennaio-2027-spring-cloud-contract).
- **La misura della memoria non si ripete dopo il merge.** Il criterio è rispettato con i limiti attuali. Al suo posto c'è la stima seguente.

#### Stima della memoria per il PC da 16 GB

**È una stima, non una misura.** La prova di TSK-16 è stata fatta con 30.733 MiB di memoria; quella di [TSK-15](TSK-15-stack-production.md#prova-definitiva-della-memoria-ac15-33) con 14.629, cioè un PC da 16 GB. Somma degli otto container, in MiB, dalle tabelle delle due schede:

| Somma | TSK-15 | TSK-16 | Differenza |
| --- | --- | --- | --- |
| Riposo | 2145 | 2226 | +81 |
| Carico | 2526 | 2625 | +99 |
| Picco | 2589 | 2674 | +85 |

- **Previsto:** in TSK-15 il minimo disponibile sul PC era 5.759 MiB. Togliendo i 99 in più sotto carico restano **circa 5.650 MiB**, contro i 1.536 richiesti.
- **Caso peggiore:** se ogni container arrivasse al proprio limite, 4.096 MiB in tutto, ne resterebbero circa 4.190.
- **Limiti della stima:** confronta una sola misura per parte, con carichi un po' diversi; i massimi dei container non cadono nello stesso istante e comprendono la cache dei file; vale con gli stessi programmi aperti di allora. Non vale per Windows, dove Docker Desktop ha una memoria assegnata a parte: lì si guarda il minimo osservato nella prova di Davide.

#### Dimostrazione, AC16-23

Procedura, comandi e risposte alle quattro domande sono nella [guida](../development.md#dimostrazione-della-specifica).

Provati dall'inizio alla fine su Linux, sullo stack di sviluppo `protoforge-tsk16-prova` con Keycloak reale, servizi avviati dai JAR e Chromium automatizzato:

| Passo | Osservato |
| --- | --- |
| 1. Specifica e pezzo respinto | Specifica sopra il modulo; pezzo 18 registrato «Respinto · Dimensione fuori tolleranza» |
| 2. Produzione spenta | Avviso, anche dopo un «Riprova» a vuoto; pezzo 19 accettato e registrato; log di Qualità `UNREACHABLE`; con Produzione riaccesa «Riprova» mostra la specifica |
| 3. Contratto e codice generato | Un solo `.proto`, sei classi generate, nessuna nella repository |
| 4. Rete dedicata | Non eseguito in questa tappa; riuscito dopo il merge, nella [chiusura](#chiusura-documentale--2-gennaio-2027) |
| 5. Chiamata gRPC diretta | Con `quality-demo` i sei campi; con `production-demo` `PermissionDenied`. Comandi presi dal testo della guida |

La commessa era già pronta dalla tappa 5: crearla non è stato ripetuto. Il browser automatizzato non vale come giudizio di una persona.

**Perché grpcurl.** È un solo programma, uguale su Linux e Windows, e prende il token da una variabile. Provato con un segreto finto: non compare negli argomenti del processo né a schermo. Versione 1.9.4 e impronte fissate; resta nella cartella dell'utente, fuori dalla repository.

**Prova di Federico, 2 gennaio 2027.** Su Linux, nel proprio browser e nel proprio terminale, ha provato i passi 1, 2, 3 e 5 e ha dichiarato: «li ho provati tutti ed è tutto ok». Il passo 4 non ne fa parte.

#### Istruzioni per la prova su Windows, AC16-22

Per Davide. PowerShell, dalla radice di un worktree pulito sull'ultimo commit della PR #59. Gli esiti attesi sono quelli di Linux. Davide li ha eseguiti il 2 gennaio 2027: risultati nella [chiusura](#chiusura-documentale--2-gennaio-2027).

**Node 26.15.0 serve nei punti 4 e 5**, perché anche `build-images.py` costruisce il frontend. Va attivato in ogni terminale nuovo, come nella [guida](../development.md#installazione-affiancata-della-toolchain): con un altro Node predefinito `npm ci` si ferma.

```powershell
git fetch origin
git switch --detach origin/feat/tsk-16-grpc
git log -1 --format=%H
```

**Prima di ogni punto**, memoria libera in MiB, container accesi e porte occupate:

```powershell
[int]((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory / 1024)
docker ps --format '{{.Names}}'
Get-NetTCPConnection -State Listen -LocalPort 443,9443 -ErrorAction SilentlyContinue
```

Servono almeno **4 GiB liberi** e nessun altro stack acceso. Le porte 443 e 9443 devono essere libere solo per il punto 5; i punti 1–4 usano porte scelte sul momento. Con meno memoria chiudere gli altri programmi prima di cominciare: nelle prove passate il minimo libero è sceso a 1387 MiB nei build e a 842 costruendo le immagini.

**1. Plugin e build da zero.** Docker Desktop acceso.

```powershell
python tools/development/install-pact-plugin.py
cd backend\services\production
.\mvnw.cmd -B clean verify
cd ..\quality
.\mvnw.cmd -B clean verify
cd ..\..\..
git status --short
```

*Atteso:* plugin «già installato e integro»; due `BUILD SUCCESS` con `Tests run: 170` in Produzione e `Tests run: 67` in Qualità, senza `Failures`, `Errors` o `Skipped`; `git status` vuoto.

**2. Test di contratto, tre volte.** Senza `clean`, per conservare i JAR del punto 3.

```powershell
foreach ($giro in 1..3) {
  foreach ($servizio in 'production', 'quality') {
    Push-Location "backend\services\$servizio"
    .\mvnw.cmd -B test '-Dtest=Grpc*Test,Specification*Test*,ProductionOff*'
    Pop-Location
  }
}
git diff --no-index --ignore-cr-at-eol --stat contracts/work-order-specification/pacts/quality-production.json backend/services/quality/target/grpc-pacts/quality-production.json
```

*Atteso:* sei `BUILD SUCCESS`, ogni volta 21 test in Produzione e 16 in Qualità; nessuna differenza nel file Pact. L'avviso su `CRLF` non è un errore.

**3. Processi reali della specifica.** Docker Desktop acceso. **Attenzione:** `pip install` agisce sul Python comune del PC e può aggiornare altri pacchetti; nella prova di Davide `cffi` è passato da 1.17.1 a 2.1.1. Per evitarlo, usare prima un ambiente Python separato (`venv`).

```powershell
python -m pip install cryptography jsonschema
cd backend\services\inventory
.\mvnw.cmd -B -DskipTests package
cd ..\..\..
python tools/testing/work-order-specification-distributed.py
```

*Atteso:* ultima riga `ALL WORK-ORDER-SPECIFICATION CHECKS PASSED su Windows …`. Su Linux dura circa 50 secondi.

**4. Frontend.** Node 26.15.0 attivo, come indicato sopra.

```powershell
cd frontend
npm ci --no-audit --no-fund
npm run lint
npm run typecheck
npm test
npm run build
cd ..
git status --short
```

*Atteso:* 1366 test in 43 file, nessuno fallito; un solo avviso del lint, che c'era già; `git status` vuoto.

**5. Stack production.** Node 26.15.0 attivo, come indicato sopra. Circa 23 minuti in tutto. Il primo comando costruisce le immagini di questo commit, perché quelle pubblicate esistono solo dopo il merge.

```powershell
python tools/development/build-images.py
python tools/testing/production-checks.py
python tools/testing/production-stack.py --part operation
```

*Atteso:* `Costruite sei immagini dal commit …`; `Gruppi di casi riusciti: 19.`, con la riga che dichiara non eseguiti i permessi dei file; `Fasi riuscite: 21 su 21.` L'avviso sull'uscita di Nginx verso Internet è previsto con Docker Desktop. **La parte `copies` non si esegue su Windows:** usa segnali e permessi di Linux.

**Da riportare nella PR:** commit provato; versioni di Windows, Docker Desktop, Java, Python e Node; esito e durata di ogni punto; minimo di memoria libera; avvisi; che cosa non è stato eseguito. Un errore si riporta con il messaggio esatto, senza aggirarlo.

#### Esito di ogni criterio

Prove su Linux e in CI, salvo dove è scritto altro. Aggiornato alla [chiusura](#chiusura-documentale--2-gennaio-2027), dove sono i numeri di Windows.

| ID | Esito | Prova | Limiti |
| --- | --- | --- | --- |
| AC16-01 | Riuscito | Build da zero in CI e sul PC; un solo `.proto`, `git status` pulito. Riuscito anche su Windows, sul codice finale | — |
| AC16-02 | Riuscito | `SpecificationGrpcTests`; runner; stack: uguale al database e alla lettura REST | — |
| AC16-03 | Riuscito | Tutta la tabella `permissions.grpc`, con token firmati | — |
| AC16-04 | Riuscito | Test del servizio e stack: 14 rotte REST con 403, altri metodi `UNIMPLEMENTED` | — |
| AC16-05 | Riuscito | Test con database in pausa; runner con database spento | Un messaggio illeggibile da chi ha un token valido riceve `UNKNOWN` |
| AC16-06 | Riuscito | `SpecificationApiTests`; runner con schema e dataset | — |
| AC16-07 | Riuscito | Zero chiamate in ogni caso, nei test e nel runner | — |
| AC16-08 | Riuscito | Tutti i casi di `statusMapping`; runner con il token rifiutato | — |
| AC16-09 | Riuscito | Tutti i casi di `grpcResponses`, più ogni campo mancante | — |
| AC16-10 | Riuscito | Runner: 503 al massimo dopo 3,03 s su 5, una sola chiamata; su Windows 3,06 s | Una sola esecuzione misurata per sistema |
| AC16-11 | Riuscito | Runner 0,18 s; stack 0,2 s, e 0,1 s con container ricreato, su 10 | Guasto lungo provato solo nei test di Qualità |
| AC16-12 | Riuscito | Runner: verifica in 14 ms con 25 letture in attesa; su Windows 30 ms | Una sola esecuzione misurata per sistema |
| AC16-13 | Riuscito | Ricerca dei token usati in log, risposte, contratti ed evidenze: nessuno | Può sfuggire un token tagliato sotto 47 caratteri; non cercato quello fra Produzione e Magazzino |
| AC16-14 | Riuscito | Pact dai due lati; campi tolti o rinumerati fanno fallire. Ripetuto tre volte in un clone nuovo il 2 gennaio: 21 e 16 test, file senza differenze. Ripetuto tre volte anche su Windows, con il file Pact finale e gli stessi numeri | — |
| AC16-15 | Riuscito | Test del frontend; browser automatizzato | Solo Chromium |
| AC16-16 | Riuscito | Test del frontend; browser automatizzato, ripetuto il 2 gennaio; giudizio positivo di Federico sulla schermata | Nessun lettore di schermo usato |
| AC16-17 | Riuscito | `production-stack.py`, sul PC, in CI e su Windows con Docker Desktop; rete controllata anche sullo stack definitivo | Su Linux la 9090 resta raggiungibile dal PC, come la 8080. Con Docker Desktop Nginx può uscire verso Internet |
| AC16-18 | Riuscito | `production-stack.py`, sul PC e in CI; pagina del pezzo aperta da Federico sullo stack definitivo | — |
| AC16-19 | Riuscito | [Misura](#memoria-ac16-19) entro il criterio, con i limiti attuali | Una sola misura, con 30.733 MiB; per 16 GB c'è una [stima](#stima-della-memoria-per-il-pc-da-16-gb) |
| AC16-20 | Riuscito | Confronto con main ripetuto il 2 gennaio: nessuna differenza | — |
| AC16-21 | Riuscito | [Run di CI](https://github.com/Frero0/ProtoForge/actions/runs/53144168128) su `72b528c`, tutti i job verdi, US02 e US03 comprese; collection eseguita con Newman | Interfaccia grafica di Postman non usata |
| AC16-22 | Riuscito | Cinque punti su cinque, da Davide su `5ad60be`: [numeri, durate e memoria](#chiusura-documentale--2-gennaio-2027) | Parte `copies` non eseguita su Windows |
| AC16-23 | Riuscito | Passi 1, 2, 3 e 5 provati con il browser automatizzato e poi da Federico; passo 4 provato da Federico sullo stack definitivo; comandi nella guida | Comandi PowerShell della dimostrazione non eseguiti |

**Nessun codice dopo le prove complete.** L'ultimo commit che cambia codice o test è `292d159`; `git diff --stat 292d159 HEAD` elenca soltanto file `.md`. Il run di CI indicato è partito dopo quel commit.

**Prove non eseguite:** l'elenco finale è nella [chiusura](#prove-non-eseguite-e-limiti).

### Chiusura documentale — 2 gennaio 2027

Responsabile e autore **Federico**, revisore **Davide**. Il branch `docs/tsk-16-chiusura` parte da origin/main `9c166cbbd95759ca3a6b3f7db1beb105948710a8`, verificato con fetch, in un worktree separato. Cambiano soltanto documenti.

| Integrazione verificata | Valore |
| --- | --- |
| Preparazione | [PR #58](https://github.com/Frero0/ProtoForge/pull/58), in `a1d1aae` |
| Applicativo | [PR #59](https://github.com/Frero0/ProtoForge/pull/59), squash `9c166cbbd95759ca3a6b3f7db1beb105948710a8`; genitore unico `49396b08d165009f1ef8c275680c4332e6a37b8d`; albero `62a35508a3cd8173b523cb1f66530220cb8d3408`, identico a quello dell'head approvato `5ad60be213c6737474c399bbc3331cc985f4e163` |
| Revisione | [Review 6589195701 di Davide](https://github.com/Frero0/ProtoForge/pull/59#pullrequestreview-6589195701), APPROVATA su quell'head il 2 gennaio 2027; nessun rilievo bloccante |
| CI su main | [run 53278226974](https://github.com/Frero0/ProtoForge/actions/runs/53278226974), da push su `9c166cb`, verde al primo tentativo in tutti i job, compreso `publish` |
| Immagini | Sei, pubblicate con l'etichetta di quel commit; impronte nel registro uguali a quelle delle immagini provate dalla CI |

TSK-16 è **Conclusa**, con decorrenza dall'integrazione di questa registrazione e senza PR di stato successive. [A01](../requirements/README.md) è realizzato e provato.

#### Windows, AC16-22

**Riuscito.** Prove automatizzate di Davide su `5ad60be`, con le [istruzioni](#istruzioni-per-la-prova-su-windows-ac16-22) qui sopra; i cinque punti sono riusciti al primo tentativo. Windows 11 Home build 26300, 16 GB di memoria; Docker Desktop 4.43.2 con 7,57 GiB assegnati; Java Temurin 25.0.5.1+2, Python 3.13.1, Node 26.15.0 con npm 12.2.3.

| Punto | Esito | Durata | Memoria libera minima |
| --- | --- | --- | --- |
| 1. Plugin e build da zero | 170 test in Produzione e 67 in Qualità, nessun errore o test saltato | 154 s e 123 s | 3423 MiB |
| 2. Test di contratto, tre volte | 6 volte su 6, con 21 test in Produzione e 16 in Qualità; file Pact senza differenze | 342 s in tutto | 3852 MiB |
| 3. Processi reali | Con Produzione lenta 503 entro 3,06 s; verifica registrata in 30 ms con 25 letture in attesa; ripresa in 0,37 s; nessuno dei 20 token trovato | 129 s | 4095 MiB |
| 4. Frontend | 1366 test in 43 file; un solo avviso del lint, già noto | 91 s in tutto | 4674 MiB |
| 5. Stack production | Sei immagini; 19 gruppi di casi; 21 fasi su 21 | 119 s, 359 s e 909 s | 2532 MiB |

**Con Docker Desktop**, dal punto 5:

- la 9090 si apre solo nella rete della specifica e soltanto Qualità la raggiunge, anche dopo arresto, ricreazione e interruzione di tutto lo stack;
- con Produzione in un container ricreato, a un altro indirizzo, la lettura riprende in 2,5 s;
- nessuno dei 78 token cercati compare nei log o nelle risposte d'errore;
- nessun container esaurisce la memoria; picchi di 430 MiB in Produzione e 418 in Qualità, su 512. La misura sotto carico dura 10 secondi: non è quella di AC16-19.

La **parte `copies` non è stata eseguita su Windows**: usa segnali e permessi di Linux. È riuscita in CI.

#### Aggiornamento dello stack definitivo

Riuscito il 2 gennaio 2027 sul PC Linux di Federico, da `9ff6dd3` a `9c166cb`, con la procedura della [guida](../development.md#12-passare-a-una-versione-più-recente) e le immagini pubblicate.

- **Copia** fatta prima e completata, senza eventi in attesa.
- **Aggiornamento** terminato con «Stack acceso»: otto container sani, nessun riavvio inatteso, nessun esaurimento di memoria.
- **Dati conservati:** stessi due volumi e stesse undici reti. Il contenuto dei database non è stato confrontato tabella per tabella, come invece nella [prova prima del merge](#aggiornamento-di-uno-stack-già-esistente).
- **Una rete in più**, interna, con soli Produzione e Qualità. La 9090 non è pubblicata sul PC.
- La pagina di accesso offre ancora Google e GitHub.

#### Prova di Federico sullo stack definitivo, AC16-23

Dopo l'aggiornamento, nel proprio browser e con il proprio utente, Federico ha percorso la nuova interfaccia da una commessa creata per la prova fino al lotto e alla pagina di un pezzo, con il riquadro della specifica. Ha dichiarato: «si tutto ok». Ha poi eseguito il comando del **passo 4** e confermato di aver visto solo Produzione e Qualità. Con i passi 1, 2, 3 e 5 già provati, la dimostrazione è stata provata per intero. La commessa resta nello stack.

#### Rilievi non bloccanti di Davide

| Rilievo | Esito |
| --- | --- |
| Node 26.15.0: le istruzioni non dicono come attivarlo | Aggiunto il rimando alla guida, valido per i punti 4 e 5 |
| `pip install` agisce sul Python comune del PC | Aggiunto l'avviso, con l'ambiente separato come alternativa |
| Tempi e fasi su Windows nella guida | Aggiornati: 909 secondi, 21 fasi riuscite, parte `operation` |
| Memoria di PostgreSQL | Registrata qui sotto |

**Memoria di PostgreSQL.** Il picco è stato 381 MiB su 384 su Windows e 322 su Linux. Comprende la cache dei file, che il sistema può liberare; nessun esaurimento di memoria. **Decisione di Federico del 2 gennaio 2027: il limite non cambia.** Va ricontrollato in TSK-17, o prima se compare un esaurimento di memoria.

#### Prove non eseguite e limiti

- **Windows:** parte `copies`; permessi dei file in `production-checks.py`; dimostrazione della guida, compresi i comandi PowerShell per grpcurl, controllati solo nella sintassi e nel passaggio degli argomenti; prova manuale nel browser; misura lunga della memoria sotto carico.
- **Firewall di Windows:** sul PC di Davide esisteva già una regola per Java; che cosa succede dove manca non è provato.
- **Ovunque:** interfaccia grafica di Postman; lettore di schermo; prove automatizzate con browser diversi da Chromium.
- **Memoria su un PC da 16 GB con Linux:** c'è solo la [stima](#stima-della-memoria-per-il-pc-da-16-gb).
- **Nginx può uscire verso Internet con Docker Desktop**, come già in [TSK-15](TSK-15-stack-production.md#limiti).
- Restano i limiti scritti per ogni criterio nella [tabella](#esito-di-ogni-criterio).

Il prossimo task nell'[ordine di esecuzione](../project-sequence.md#ordine-di-esecuzione) è TSK-18. Questa chiusura non lo prepara, non lo assegna e non lo avvia.
