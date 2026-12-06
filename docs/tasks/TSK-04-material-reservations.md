---
stato_documento: preparazione-concordata
aggiornato: 2026-12-06
---
# TSK-04 — Magazzino e riserva persistente dei materiali via REST

## Risultato e riferimenti

Nella fase 4 «Magazzino e riserva» della [sequenza delle dieci fasi](../project-sequence.md), Produzione chiederà al nuovo servizio Magazzino di impegnare l'intero fabbisogno di una commessa. Una conferma impedirà altre riserve sulla stessa quantità; un rifiuto certo non lascerà impegni parziali. Riservare non consuma il materiale e non avvia lavorazioni.

Riferimenti: [US02 AC02-02/03](../requirements/US02.md), [architettura](../architecture.md), ADR accettati [0002](../adr/0002-struttura-backend-proposta.md), [0003](../adr/0003-versioni-bootstrap-proposta.md), [0004](../adr/0004-persistenza-prima-commessa-proposta.md) e [contratto della commessa](../../contracts/production/README.md). Il nuovo [ADR-0005 Accettato](../adr/0005-riserva-materiali-proposta.md) spiega le scelte; [contratto OpenAPI e dataset](../../contracts/material-reservations/README.md) definiscono gli scambi concordati. Fonte preparatoria nelle [fonti](../../context/SOURCES.md#preparazione-di-tsk-04-del-5-dicembre-2026).

Responsabilità e stato autorevoli nel [registro](BOARD.md). Presa in carico applicativa di Federico il 6 dicembre 2026: TSK-04 **In corso**. Preparazione accettata e integrata; revisione applicativa affidata a Davide.

## Ambito

Nella futura esecuzione: nuovo inventory, database/utente/migrazioni propri; snapshot del fabbisogno e client REST in Produzione; identità applicativa e permessi; dati demo espliciti; verifiche automatiche e Postman; primo avvio integrato dei componenti disponibili con dati persistenti.

Esclusi consumi fisici, rifornimenti, lotti/scadenze, riserve parziali, modifica dello snapshot, pianificazione e avanzamento TSK-09, eventi e broker. Frontend della riserva TSK-08, CI TSK-07 e A03 TSK-18 restano nei propri ambiti; non sono dipendenze inventate di TSK-04. Non si modifica lo schema delle fasi integrato con PR #12 (PR #8 chiusa e sostituita). Il contratto create/get della commessa e gli snapshot esistenti sono preservati; la commessa resta CREATED. TSK-03 resta Conclusa.

## Dipendenze e decisioni

TSK-03 è soddisfatta. L'[accordo del team del 5 dicembre](../adr/0005-riserva-materiali-proposta.md#accordo-del-team-del-5-dicembre-2026) accetta ADR-0005, contratto/dataset, criteri AC04-01–14 e piano delle verifiche sulla preparazione corretta `dea342b35e7a1e47780f6c0dc4c949bb478222d3`. La fonte è la conferma esplicita di Federico, che approva e riferisce anche l'accettazione di Davide, senza dedurla dal solo commento tecnico. I nominativi confermati sono nel [registro](BOARD.md).

**Condizioni di preparazione soddisfatte il 6 dicembre:** revisione formale finale [APPROVED di Davide](https://github.com/Frero0/ProtoForge/pull/14#pullrequestreview-6211561993) esattamente sullo SHA `c5a405f69238ae9000832d9fea14d654aa8e3691` e integrazione con squash della [PR #14](https://github.com/Frero0/ProtoForge/pull/14). Con accordi, nominativi, contratto/dataset e criteri già confermati, non restano dipendenze documentali bloccanti: TSK-04 è Pronta. La futura presa in carico richiederà main aggiornato, piano e registrazione della base/branch applicativi; questo incarico non avvia l’implementazione.

La ricognizione completa Moodle resta il [4 dicembre](../course-updates/2026-12-04.md). L'acquisizione del PDF Legacy del 5 dicembre riferita nel dossier non è un nuovo controllo completo; non è stata verificata qui. Non si riapre una vecchia pendenza di login. Prima del futuro avvio confrontare soltanto eventuali novità successive realmente osservate. La PR2 del 18 dicembre non fissa una scadenza per questo task.

## Branch

| Uso | Branch e base | Destinazione |
| --- | --- | --- |
| Preparazione documentale | docs/tsk-04-preparation da main `ba5290ed081b8a6e55bda2f5c8c47fef954efcb4` | PR #14 approvata e integrata su main con squash |
| Registrazione post-merge | docs/tsk-04-pronta da main `74739496934627c81a42afbd5b0c70fc3ff57896` | PR separata verso main; da revisionare, senza integrazione automatica |
| Esecuzione applicativa | feat/material-reservations da main remoto `2f2a6ea911893a0a2aceab1e88786d18d18bf8b2`, verificato con fetch il 6 dicembre; worktree `/tmp/protoforge-tsk04` | PR verso main; nessun merge autorizzato |

Base effettiva della preparazione verificata con fetch e confronto con main remoto il 5 dicembre. Worktree separato `/tmp/protoforge-tsk04-preparation`; checkout originale su main con file Postman non tracciati conservati. Branch/worktree preesistenti non rimossi. Non si certifica l'allineamento del PC di Davide. Base applicativa da annotare nel futuro incarico, senza usare il branch documentale come scorciatoia.

## Criteri di accettazione

Sono criteri **concordati per la futura implementazione** nell’accordo del 5 dicembre, non test già svolti.

| ID | Scenario e risultato osservabile | Verifica prevista |
| --- | --- | --- |
| AC04-01 | Due ricette, quantità 20 e 5; totali esatti e snapshot immutabile, anche su commesse precedenti | Regole isolate; integrazione prima intenzione/fixture cambiata; GET WorkOrder invariato |
| AC04-02 | Quantità, unità e riferimenti errati; overflow, PCE frazionari anche nelle carenze, 0, scala, terminatori LF/CRLF/spazi/tab, 101 righe e codici duplicati | Contratto 400/422 e database senza impegni |
| AC04-03 | Riserva confermata con stessi ID/righe fra servizi; reserved aumenta, onHand invariato | HTTP reale, PostgreSQL e Postman |
| AC04-04 | Rifiuto durevole con decision autorevole completa e lastObserved locale immediatamente uguale: insufficienza multiriga, materiale non utilizzabile e conflitto attivo persistito, anche durante reconcile | PostgreSQL con carenza AUX e AL sufficiente: nessun impegno parziale; confronto integrale decision remota/GET locale dopo comando, replay e reconcile (409/422 dal PUT → 200 REJECTED locale), senza GET remota aggiuntiva; ID/righe/codice/tempi/versione e dettagli coerenti. REQUEST_CONTENT_CONFLICT e conflitto locale prima del tentativo non creano decision |
| AC04-05 | Due ordini da 20 su 30 AL: esattamente un RESERVED e un rifiuto di scorte, reserved 20 e available 10 | Due connessioni/transazioni realmente concorrenti, barriera prima della decisione; nessun vincitore prefissato |
| AC04-06 | Stessa chiave/ID concorrente: un effetto e stesso ID; righe riordinate equivalenti; dati cambiati 409 | Integrazione concorrente, anche dopo riavvio; nessun 500 da race |
| AC04-07 | Due chiavi sullo stesso ordine e chiave su altro ordine: nessun doppio impegno | Race in Produzione e direttamente in Magazzino con due requestId; vincoli durevoli e codici distinti |
| AC04-08 | Risposta persa dopo commit remoto reale: 202 o errore tecnico locale, poi recupero stesso ID senza altro impegno | Due servizi e PostgreSQL, interruzione controllata dopo commit verificato; non solo stub lento |
| AC04-09 | Crash prima invio, dopo commit remoto, prima/dopo registrazione locale e durante rilascio | Intenzione e chiavi recuperabili dopo riavvio; nessuna nuova chiave finché incerto |
| AC04-10 | Rilascio ripetuto e concorrente libera una volta; vecchi PUT/risposte non riattivano | PostgreSQL, versioni remote e intenzione locale; nuovo tentativo dopo RELEASED conserva storia |
| AC04-11 | Dipendenza/DB/token endpoint assenti, lock timeout, risposta malformata, 401/403 remoti | Tempi misurati entro budget, 202/503 distinti da conflitto scorte e diniego umano |
| AC04-12 | Dati e snapshot restano dopo riavvio; seed non incrementa o azzera scorte | Database vuoto e volume preesistente; fixture mutata; JAR con dataset dalla fonte unica |
| AC04-13 | Database isolati; JWT/client/ruoli/audience e ordine/tentativo verificati | Accessi DB negati in entrambi i sensi; decoder reale e autorizzazioni di metodo, matrice contratto |
| AC04-14 | Consegna riproducibile Linux e Windows, con evidenze separate | Build/test/JAR e primo avvio integrato; Postman grafico distinto da runner; export puliti |

## Piano dell'incaricato

La preparazione iniziale ha formalizzato ADR, OpenAPI, dataset e piano e consegnato una PR draft; l’accordo successivo consente il passaggio della PR alla revisione formale. Il piano esecutivo applicativo sarà sviluppato dall'incaricato alla futura presa in carico. Sequenza suggerita da precisare allora:

1. Verificare accordi e base main; fissare i parametri runtime e le dipendenze gestite dal BOM senza aggiornamenti arbitrari.
2. Preparare provisioning conservativo database/realm, migrazioni private e caricamento demo esplicito; provarli anche sul volume esistente.
3. Realizzare snapshot e intenzione durevole in Produzione; transazioni multiriga, deduplicazione e rilascio in Magazzino.
4. Collegare REST con budget finiti, autorizzazioni, stati e recupero manuale; testare prima le finestre di guasto.
5. Eseguire i livelli di verifica sotto, consegnare collection e guida con comandi effettivamente provati sui due sistemi.

Non si prescrivono ora comandi di build o avvio del servizio inventory, che ancora non esiste. Nessuna nuova dipendenza di runtime viene aggiunta da questo incarico.

## Piano delle verifiche e operazioni manuali

**Automatiche future.** Regole numeriche e transizioni isolate; test HTTP di entrambi i lati contro OpenAPI (richieste e risposte, inclusi errori), senza imporre una libreria nuova. PostgreSQL reale con migrazioni per vincoli, lock, isolamento, concorrenza e rollback. Test integrati fra due servizi per crash/risposte perse, con punti di guasto controllati dopo commit. Confrontare anche le giacenze, non solo il codice HTTP. I test saltati per Docker assente non soddisfano i criteri. Eseguire regressioni pertinenti di TSK-03 nel futuro incremento, senza riaprire la sua chiusura.

**Manuali future Linux/Windows.** Chi esegue lavora sul proprio PC: verifica Docker/Java/porte e credenziali locali, aggiorna realm e database secondo la futura guida senza eliminare volumi. Importa gli export da tools/postman conservando copie delle collection locali. Usa codice commessa nuovo, ID restituiti e chiave UUID salvata localmente; non riesegue la creazione per una prova di rilettura. Ottiene token umani con PKCE e token applicativo con client credentials locale, senza salvare segreti negli export.

Percorso su ciascun sistema: stock iniziale noto → creazione commessa → riserva → stato/stock → replay stessa chiave → secondo ordine con chiave diversa e conflitto → lettura del rifiuto → rilascio due volte → nuova riserva dopo rilascio. Separatamente: carenza di una sola riga, guasto controllato/recupero, riavvio con stessi ID e volumi, errori 400/404/409/415/422, matrice 401/403 e audience/client errati. Per la perdita di risposta usare il punto di guasto della prova integrata; un arresto prima dell'invio non prova il commit incerto. La concorrenza richiede i test dedicati, non una collection sequenziale.

Export da consegnare con le API effettive secondo le [convenzioni Postman](../testing/postman.md): collection inventory e percorso Produzione ampliato, ambiente con URL/configurazione demo e variabili vuote per token, chiavi/ID/snapshot creati. Ispezionare header, body, script, esempi e cookie. Non modificare ora gli export esistenti. Separare nel rapporto esiti GUI, eventuale runner, Maven e prove integrate; nessuna prova Linux certifica Windows. Reset consentiti solo su ambiente demo isolato con procedura esplicita, mai per ripetere normalmente la prova su dati altrui.

## Evidenze e passaggio di consegne

Le registrazioni seguenti conservano gli esiti e i blocchi storici delle rispettive revisioni. L’accordo del 5 dicembre e l’integrazione del 6 dicembre sono registrati nelle sezioni successive, senza riscrivere i rapporti precedenti.

5 dicembre: dossier Drive letto integralmente tramite account universitario; metadata e cartella verificati, contenuto trattato come proposta. Repository e remoto controllati, base sopra confermata, PR #12 MERGED e #8 CLOSED. Nessun servizio avviato, nessuna build o prova applicativa eseguita.

Verifiche della preparazione iniziale sulla revisione `39a94204cc53534d7600d561e7c8f807ea1f4679`: parsing JSON; OpenAPI 3.1 valida con openapi-spec-validator 0.9.0 installato temporaneamente fuori dal progetto; risoluzione dei riferimenti interni e 82 occorrenze di esempi validate contro gli schemi JSON Schema 2020-12; controlli positivi/negativi sui limiti decimali e sulle unità, calcoli e coerenza delle due ricette con il dataset accettato della commessa; link relativi/ancore dei 10 file e diff senza errori. Confermati invariati contenuto e modo dei 47 file Postman locali; nessuna modifica a backend, runtime, contratto TSK-03, schema delle fasi o worktree preesistenti. I risultati finali e SHA della consegna sono riportati nella PR, senza confonderli con AC04-01–14 ancora da eseguire.

Restano bloccanti accordo tecnico di Davide e sugli altri dettagli nuovi, conferma nominativi, revisione e integrazione della preparazione. Nessuna approvazione, merge o implementazione è inclusa nella consegna documentale.

### Correzioni documentali B1/B2 e M1–M3

Head remoto e locale iniziali verificati su `39a94204cc53534d7600d561e7c8f807ea1f4679`; PR #14 aperta e draft, base main invariata. Correzioni: decision completa obbligatoria solo nei rifiuti persistiti, schemi chiusi distinti per gli altri errori, AC04-04 esteso alla lettura locale immediata; terminazione assoluta dei pattern e controesempi canonici; PCE applicato a entrambe le quantità Shortage; ordinamento di second distinto dalla prova con righe riordinate; sequenza esplicita reserve/release/replay con gli ID restituiti.

Verifiche documentali ripetute sulla revisione corretta: OpenAPI 3.1 valida con openapi-spec-validator 0.9.0, riferimenti risolti e 106 occorrenze di esempi positive validate; 37 controesempi di schema e 5 incoerenze semantiche rifiutati; 6 pattern compilati con 32 confronti ciascuno in ECMAScript e Python, inclusi LF finale, CR/LF, spazi, tab e zero. Verificati decision/lastObserved per tutti e tre i rifiuti, alternative senza decision, calcoli decimali, ordinamento di second, equivalenza delle righe riordinate e passi di release-twice. Link/ancore e diff dei quattro file corretti senza errori; 47 file Postman invariati per contenuto e modo, worktree preesistenti conservati. Validatori temporanei fuori dal progetto; nessuna verifica applicativa o di rete dei servizi è stata eseguita. Il rapporto tecnico non costituisce accordo personale di Davide o approvazione finale: TSK-04 resta Bloccata e ADR-0005 Proposto, con gli stessi accordi e condizioni ancora pendenti. Nessuna implementazione, servizio, test applicativo o nuova dipendenza applicativa.


### Accordo e revisione formale del 5 dicembre 2026

Confermati head iniziale `dea342b35e7a1e47780f6c0dc4c949bb478222d3`, main `ba5290ed081b8a6e55bda2f5c8c47fef954efcb4` e checkout pulito nello stesso worktree. L’accordo tecnico e la conferma dei nominativi sono registrati nell’[ADR-0005 Accettato](../adr/0005-riserva-materiali-proposta.md#accordo-del-team-del-5-dicembre-2026) e nel BOARD. Disegno tecnico, dataset di prova, criteri e rapporti storici restano invariati nei contenuti.

La [PR #14](https://github.com/Frero0/ProtoForge/pull/14) viene portata alla revisione formale finale; revisione e integrazione restano pendenti e TSK-04 resta Bloccata. Nessuna approvazione viene pubblicata per conto di Davide. Nessuna build applicativa, implementazione o servizio avviato.

Controlli della registrazione: OpenAPI valida, esempi positivi/negativi e riferimenti ricontrollati; confronto strutturale con `dea342b35e7a1e47780f6c0dc4c949bb478222d3` per confermare invariati schemi, dati tecnici e criteri; verifica della conservazione integrale dei rapporti storici, coerenza di stati/nominativi/passaggi residui, link e diff. Confermati invariati i 47 file Postman e i worktree preesistenti. SHA finale e riepilogo sono riportati nella PR; le verifiche applicative previste restano da eseguire nel futuro incarico.


### Integrazione della preparazione — 6 dicembre 2026

La [review finale di Davide](https://github.com/Frero0/ProtoForge/pull/14#pullrequestreview-6211561993) è APPROVED sullo SHA `c5a405f69238ae9000832d9fea14d654aa8e3691`. Prima del merge: head e main attesi confermati, nessuna richiesta di modifica o discussione irrisolta, GitGuardian Security Checks SUCCESS sullo stesso head, PR MERGEABLE/CLEAN. Nessuna protezione classica o regola attiva su main imponeva controlli aggiuntivi; squash abilitato e cancellazione automatica del branch disattivata.

[PR #14](https://github.com/Frero0/ProtoForge/pull/14) integrata con squash vincolato a quello SHA, senza modificare il branch approvato. Verifica successiva:

| Riscontro | Valore |
| --- | --- |
| Commit squash e main risultante | `74739496934627c81a42afbd5b0c70fc3ff57896` |
| Unico parent | `ba5290ed081b8a6e55bda2f5c8c47fef954efcb4` |
| Tree dello squash e dell’head approvato | `a00dcac3dfb3f0ca1edbbbe091f2b3e02b7e36df` |
| Confronto integrale dei contenuti | Diff vuoto |

Main locale aggiornato con fast-forward, conservando i 47 file Postman per contenuto e modo e tutte le registrazioni di branch/worktree preesistenti. Il vecchio worktree della preparazione risultava già assente e registrato come prunable: non è stato rimosso o ripristinato. Aggiornamento di stato nel nuovo worktree `/tmp/protoforge-tsk04-pronta`, da main integrato.

Gli unici passaggi residui erano revisione finale e integrazione: entrambi soddisfatti. Questo aggiornamento registra TSK-04 Pronta ed è consegnato con una PR di stato separata, non integrata automaticamente. Contratto tecnico, dataset, criteri e rapporti storici conservati. Verifiche limitate a riferimenti, diff, coerenza di stato e confronto dei contenuti; nessuna build applicativa, implementazione o avvio di servizi. TSK-03 resta Conclusa; gli altri ambiti restano separati.

### Presa in carico applicativa — 6 dicembre 2026

Base effettiva `2f2a6ea911893a0a2aceab1e88786d18d18bf8b2`, coincidente con origin/main dopo fetch. Branch `feat/material-reservations`, worktree separato `/tmp/protoforge-tsk04`; checkout originale su main e directory Postman non tracciate conservati, nessuna rimozione di branch/worktree.

Piano esecutivo: (1) riusare i pin accettati e verificare BOM/documentazione ufficiale; (2) introdurre inventory autonomo, schema privato e provisioning conservativo database/realm; (3) implementare transazioni con lock PostgreSQL, vincoli e deduplicazione, snapshot/intenzioni durevoli in Produzione; (4) collegare REST fuori transazione, validazione completa delle decisioni, budget e recupero manuale; (5) eseguire test PostgreSQL e due processi reali, concorrenza e finestre di guasto, sicurezza, regressione TSK-03, JAR e primo avvio; (6) consegnare export Postman puliti, guida e matrice delle evidenze nella stessa PR applicativa.

Ricognizione Moodle: tentativo di accesso tramite browser disponibile fallito prima dell’apertura delle pagine per assenza del server grafico. Nessuna nuova ricognizione autenticata eseguita; resta pendente il confronto delle novità successive al 4 dicembre. L’acquisizione Legacy del 5 dicembre non sostituisce quel controllo. Prove GUI e Windows saranno distinte da quelle eseguibili automaticamente sul PC Linux.

### Passaggio applicativo intermedio — 6 dicembre 2026

Il branch applicativo contiene un lavoro **in corso**, da completare e revisionare; nessun merge. Base e responsabilità sono quelle della presa in carico sopra.

**Realizzato e verificato sul PC Linux:** servizio `backend/services/inventory` con JPA/Flyway/validate, stock privato e caricamento demo esplicito; Produzione con migrazione V2, snapshot/intenzioni durevoli, REST fuori transazione, recupero/rilascio e validazione delle decisioni; lock PostgreSQL e vincoli di unicità; permessi JWT del client applicativo e delle persone. Provisioning in `infra/postgres/20-inventory.sh` e `tools/development/provision-inventory.py`, avvio JAR in `tools/development/run-service.py`. Il primo avvio Compose con Keycloak/PostgreSQL e due JAR ha ottenuto 201 RESERVED usando client credentials reale; regressione HTTP TSK-03 con PKCE riuscita. Ultime build `verify` riuscite: Produzione 26 test, Magazzino 4, nessuno saltato. Pin risolti: Boot 4.2.0, Hibernate 7.4.15.Final, Flyway 12.11.0, JDBC 42.7.14, Testcontainers 2.0.5. AntRun 3.2.0 gestito dal parent confeziona soltanto ricette o stock dalla fonte unica tramite `tools/dataset/MaterialDataset.java`; nessuna nuova dipendenza runtime.

**Prima esecuzione distribuita riuscita** di `tools/testing/material-reservations-distributed.py`: due JVM e PostgreSQL reale isolato, provisioning su Produzione popolata e isolamento DB, seed ripetuto rifiutato, ricette 20/5, validazione, tre rifiuti completi, concorrenza con due sessioni realmente bloccate prima della decisione, duplicati/chiavi concorrenti, perdita della risposta dopo commit remoto verificato, SIGKILL e recupero prima/dopo commit e nel rilascio, risposta tardiva, JWT reale e guasti di dipendenza. Non è una collection sequenziale. Log locali della prima esecuzione: `/tmp/tsk04-distributed.log` e directory `/tmp/pf-reservations-x3e3___g`; il successivo rilancio può sostituire il primo file.

**A metà e prossimi passi, in ordine:**
1. Rieseguire `verify` dopo l'ultimo spostamento del generatore in `tools/dataset/` e il runner distribuito esteso. Nel runner sono stati aggiunti, ma non ancora eseguiti: controesempi di decisione adattati agli ID runtime, tre rifiuti durante reconcile GET 404 → PUT senza GET aggiuntiva, guasto della seconda transazione locale dopo commit remoto, PostgreSQL/token endpoint assenti, timeout reale e fixture JAR mutata/overflow/assenza ricetta. AC04-01/02/04/09/11/12 richiedono quindi ancora questi approfondimenti sull'ultima revisione; AC04-03/05/06/07/08/10/13 hanno le prime evidenze ma vanno confermati sul contenuto finale.
2. Completare il runner con Keycloak reale per l'intero percorso di riserva/rilascio e la rilettura dopo riavvio; estendere e verificare gli export in `tools/postman/`. Nessun export TSK-04 è ancora consegnato e nessuna GUI Postman TSK-04 è attestata.
3. Scrivere la guida operativa definitiva con soli comandi provati, budget, provisioning conservativo e distinzione runner/GUI/Windows. I comandi qui sotto consentono già di riprendere.
4. Eseguire revisione del diff, scansione dei file da pubblicare per segreti e invarianti di TSK-03, aggiornare la matrice AC04 e le evidenze. Consegnare PR verso main e lasciare revisione a Davide; non segnare Conclusa.

**Comandi Linux esatti dalla radice del worktree** (Docker attivo; Java 25; porte 5433/8180/8080/8081 libere). Per riprendere il progetto demo già creato usare lo stesso nome, preservandone il volume:

```bash
docker compose -p protoforge-tsk04 -f infra/compose.yaml up -d --wait
python3 tools/development/provision-inventory.py --project protoforge-tsk04
```

Il provisioning aggiunge inventory anche a volume esistente e aggiorna il realm senza reimportarlo; il file privato `infra/.env.inventory` è ignorato e non va pubblicato. Per le build, in ciascun servizio:

```bash
cd backend/services/inventory
./mvnw -B verify help:effective-pom -Doutput=target/effective-pom.xml
cd ../production
./mvnw -B verify help:effective-pom -Doutput=target/effective-pom.xml
cd ../../..
python3 tools/testing/material-reservations-distributed.py
```

Il runner distribuito richiede anche Python con `cryptography` e `jsonschema` (sul PC: 46.0.5 e 4.19.2), crea un proprio container PostgreSQL temporaneo e arresta solo i processi/container che crea. Non usa né azzera il volume Compose. I log restano nel percorso temporaneo stampato. Non lanciare la build mentre gli stessi JAR sono in esecuzione. Per avviare i JAR, due terminali alla radice:

```bash
python3 tools/development/run-service.py inventory
python3 tools/development/run-service.py production
```

Solo per un database inventory **vuoto**, il primo avvio esplicito è `python3 tools/development/run-service.py inventory --seed`; sul database già popolato il comando deve fallire, senza cambiare scorte. Il demo Compose di questa lavorazione è già popolato e conserva la prima riserva; non ripetere il seed. I due JAR del primo avvio sono stati arrestati ordinatamente prima della ricostruzione. Lo stack Compose resta disponibile, nessun volume è stato cancellato.

**Pendenze:** AC04-14 incompleto: Windows, IDE e GUI Postman non verificati per TSK-04; gli esiti automatici Linux non li certificano. Moodle successivo al 4 dicembre non verificato per mancanza di accesso browser utilizzabile; Legacy del 5 dicembre non è una ricognizione completa. Revisione di Davide e integrazione restano pendenti. Nessuna estensione a frontend, CI, A03, eventi o consumi.
