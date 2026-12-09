---
stato_documento: chiusura-documentale-integrata
aggiornato: 2026-12-09
---
# TSK-04 — Magazzino e riserva persistente dei materiali via REST

## Risultato e riferimenti

Nella fase 4 «Magazzino e riserva» della [sequenza delle dieci fasi](../project-sequence.md), Produzione chiederà al nuovo servizio Magazzino di impegnare l'intero fabbisogno di una commessa. Una conferma impedirà altre riserve sulla stessa quantità; un rifiuto certo non lascerà impegni parziali. Riservare non consuma il materiale e non avvia lavorazioni.

Riferimenti: [US02 AC02-02/03](../requirements/US02.md), [architettura](../architecture.md), ADR accettati [0002](../adr/0002-struttura-backend-proposta.md), [0003](../adr/0003-versioni-bootstrap-proposta.md), [0004](../adr/0004-persistenza-prima-commessa-proposta.md) e [contratto della commessa](../../contracts/production/README.md). Il nuovo [ADR-0005 Accettato](../adr/0005-riserva-materiali-proposta.md) spiega le scelte; [contratto OpenAPI e dataset](../../contracts/material-reservations/README.md) definiscono gli scambi concordati. Fonte preparatoria nelle [fonti](../../context/SOURCES.md#preparazione-di-tsk-04-del-5-dicembre-2026).

Responsabilità e stato autorevoli nel [registro](BOARD.md): TSK-04 **Conclusa**, con applicativo integrato tramite PR #16 e chiusura documentale tramite PR #17 in `376ef7018d79bdaa5687cb3580517c739435d298`. Storico: presa in carico applicativa di Federico il 6 dicembre 2026; passaggio In revisione dall’8 dicembre dopo la sua conferma personale della prova grafica Postman. Le verifiche Windows/IDE, la review di Davide e le integrazioni successive sono documentate nelle evidenze sotto, conservando attribuzioni e cronologia.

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
| Registrazione post-merge | docs/tsk-04-pronta da main `74739496934627c81a42afbd5b0c70fc3ff57896` | PR #15 approvata e integrata su main in `2f2a6ea911893a0a2aceab1e88786d18d18bf8b2` |
| Esecuzione applicativa | feat/material-reservations da main remoto `2f2a6ea911893a0a2aceab1e88786d18d18bf8b2`, verificato con fetch il 6 dicembre; worktree `/tmp/protoforge-tsk04` | [PR #16](https://github.com/Frero0/ProtoForge/pull/16) approvata e integrata su main con squash in `ce75434ccd5a79eb568dc2f0b2fbbafc03ad5504` il 9 dicembre |
| Chiusura documentale | docs/tsk-04-chiusura da main `ce75434ccd5a79eb568dc2f0b2fbbafc03ad5504`; worktree `~/worktrees/protoforge-tsk04-chiusura` | [PR #17](https://github.com/Frero0/ProtoForge/pull/17) integrata su main in `376ef7018d79bdaa5687cb3580517c739435d298`, unico parent `ce75434ccd5a79eb568dc2f0b2fbbafc03ad5504` |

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

### Matrice delle evidenze — 6 dicembre 2026

Matrice aggiornata l’8 dicembre 2026 per le categorie (c) e (d). Revisione applicativa delle prove automatiche del 6 dicembre: `28e0f5ae82ebc0466bb0a584a41e3a966c0ebeb6` sul PC Linux di Federico (Java 25.0.4.1 Temurin, Docker, PostgreSQL 18.7, Keycloak 26.8.2). Le quattro categorie restano separate: **(a)** test Maven; **(b)** runner distribuito `tools/testing/material-reservations-distributed.py`, isolato e con `--keycloak`; **(c)** GUI Postman, eseguita da Federico l’8 dicembre sulla revisione `22160fceab8faf2156e3b486ce5036dd2de5fdd3`, con esito da lui confermato personalmente nella registrazione sotto; **(d)** Windows/IDE di Davide, verificati l’8 dicembre nelle sezioni della revisione e del completamento sotto. Gli export Postman sono stati eseguiti anche da terminale con Newman 6.2.3 installato temporaneamente fuori dal repository: è un runner, non la prova grafica. Nessuna prova Linux certifica Windows.

| ID | Esito | Evidenze e limiti |
| --- | --- | --- |
| AC04-01 | Verificato (Linux) | (b) ricette 20 e 5 con totali esatti (AL 20.000 PCE + AUX 2.500 KG; ST 5.000 PCE + AUX 1.250 KG), commessa creata prima del provisioning ancora riservabile, snapshot congelato dopo un rifiuto e invariato con fixture JAR cambiata, GET WorkOrder identico prima e dopo. Le regole numeriche sono provate in integrazione, senza test unitari dedicati |
| AC04-02 | Verificato (Linux) | (a) input canonico, frazioni PCE, terminatori e duplicati; (b) 37 varianti 400 su Magazzino (quantità, tipi, LF/CRLF/spazio/tab, 101 righe, duplicati, campi sconosciuti), 415 e 404, nessuna decisione creata; DEMAND_OUT_OF_RANGE e DEMAND_NOT_DEFINED con JAR mutato, nessun tentativo creato; controesempi del dataset (anche PCE frazionari nelle carenze) mai salvati come REJECTED |
| AC04-03 | Verificato (Linux, GUI compresa) | (a) commit unico su richieste concorrenti; (b) 201 RESERVED fra due JVM con PostgreSQL reale, reserved +20 AL/+2.5 AUX e onHand invariato, anche con Keycloak reale; stessi ID e righe fra servizi confrontati anche da Newman (I02). (c) Federico conferma l’8 dicembre percorso principale e letture Magazzino riusciti, codici attesi e Test Results controllati uno per uno; invii manuali con Send, I03 facoltativa non eseguita |
| AC04-04 | Verificato (Linux) | (b) INSUFFICIENT_STOCK con AUX scarso e AL sufficiente, MATERIAL_NOT_USABLE e ACTIVE_RESERVATION_EXISTS: decision completa, una sola PUT, lettura locale immediata uguale, replay e reconcile identici, nessun impegno parziale; reconcile GET 404 → PUT per tutti e tre senza GET aggiuntiva; conflitto locale e REQUEST_CONTENT_CONFLICT senza decision |
| AC04-05 | Verificato (Linux) | (b) due PUT con ID diversi e 20 AL ciascuna, entrambe bloccate in PostgreSQL (≥2 attese di lock osservate in `pg_stat_activity`) prima della decisione, poi sblocco: esattamente un 201 e un 409, reserved 20.000 e available 10.000. Nessun vincitore prefissato |
| AC04-06 | Verificato (Linux) | (b) stessa requestId concorrente: 201+200 con corpo identico; righe invertite equivalenti; quantità cambiata 409 REQUEST_CONTENT_CONFLICT; stessa chiave concorrente in Produzione: un solo requestId; replay dopo riavvio con lo stesso ID. Nessun 500 |
| AC04-07 | Verificato (Linux) | (b) due chiavi sulla stessa commessa in Produzione: 201+409 e un solo tentativo; due requestId sullo stesso ordine direttamente in Magazzino: 201+409 ACTIVE_RESERVATION_EXISTS; chiave su altra commessa 409 IDEMPOTENCY_KEY_REUSED |
| AC04-08 | Verificato (Linux) | (b) proxy che chiude la connessione dopo il commit remoto verificato (Magazzino RESERVED, reserved 20): 202 UNKNOWN, replay con la stessa chiave stesso ID, nuova chiave 409, reconcile RESERVED senza secondo impegno |
| AC04-09 | Verificato (Linux) | (b) SIGKILL durante l'acquisizione del token prima dell'invio, dopo il commit remoto prima della registrazione locale, dopo la registrazione e durante il rilascio; seconda transazione locale fallita dopo commit remoto (503) e recupero; intenzioni e chiavi ritrovate dopo riavvio, nessuna nuova chiave finché incerto |
| AC04-10 | Verificato (Linux) | (b) rilascio ripetuto e concorrente: una sola liberazione, versione 2; GET tardiva con intenzione RELEASE non riporta a RESERVED; vecchia PUT dopo RELEASED resta RELEASED; nuovo tentativo con nuova chiave conserva snapshot e storia; anche con Keycloak reale e con Newman |
| AC04-11 | Verificato (Linux) | (b) tempi misurati entro budget, distinti da conflitto di scorte e diniego umano: token endpoint lento 2,0 s e assente 0,2 s; Magazzino arrestato 0,01 s; lock tenuto in Magazzino 503 DECISION_TEMPORARILY_UNAVAILABLE in 1,0 s; risposta trattenuta dopo commit remoto 202 in 3,0 s; reconcile con GET in timeout 202 in 3,0 s su 15 s; database di Magazzino non raggiungibile 0,2 s; PostgreSQL di Produzione sospeso 503 in 3,0 s; riserva con token reale 0,3 s. 401/403 remoti, risposta malformata, 400 inattesi e 503 remoto restano tentativi incerti recuperabili. Corretto `cancelSignalTimeout=1`: prima un database sospeso portava il 503 a 12 s |
| AC04-12 | Verificato (Linux) | (b) seed ripetuto rifiutato con messaggio e scorte invariate (anche con `run-service.py inventory --seed` su database vuoto usa e getta); JAR con soli dati propri uguali alla fonte unica; fixture mutata; riavvio di PostgreSQL e JVM con rilettura di commesse, snapshot e giacenze, anche con Keycloak reale. Demo Compose: provisioning ripetuto senza modifiche; la prima riserva resta RESERVED con AL 30/20/10 e AUX 10/2.5/7.5 dopo il riavvio dei JAR. Nessun seed eseguito sul demo |
| AC04-13 | Verificato (Linux) | (a) autorizzazioni di metodo su client, subject e claim; (b) accessi DB negati in entrambi i sensi; decoder JWT reale con firma, issuer, audience, nbf/exp, azp, sub e ruoli nel claim corretto; proprietario applicativo diverso nascosto (404) e leggibile dal ruolo umano; con Keycloak reale matrice 401/403 per production-demo, viewer-demo, inventory-demo e token applicativo |
| AC04-14 | Verificato (Linux e Windows) | Linux: build/test/JAR, primo avvio integrato con `run-service.py`, runner, Newman ed export ispezionati; (c) GUI confermata personalmente da Federico l’8 dicembre, tramite Send manuale, con I03 non eseguita e limiti registrati sotto. (d) Windows: build/test/JAR, demo, runner e regressione TSK-03 verificati da Davide ([revisione di Davide](#revisione-di-davide-e-verifiche-windows--8-dicembre-2026)); R1–R3 riverificati su `bca1d193`, IDE (VS Code, JDK 25) e GUI Postman, inclusi I03 e G01–G05, confermati personalmente da Davide ([completamento delle verifiche Windows](#completamento-delle-verifiche-windows--8-dicembre-2026)). Newman Windows non eseguito e non attribuito alla GUI |

**Test Maven sull'ultima revisione:** Magazzino 4 test, Produzione 26 (25 di TSK-03 invariati e uno nuovo), 0 fallimenti, 0 errori, 0 saltati; effective POM con Hibernate 7.4.15.Final, Flyway 12.11.0, JDBC 42.7.14, Testcontainers 2.0.5 e AntRun 3.2.0 dal parent Boot 4.2.0. **Runner:** isolato exit 0 con 15 controlli PASS, log `/tmp/pf-reservations-f1v9lj0f`; `--keycloak` exit 0 con 3 controlli PASS, log `/tmp/pf-reservations-p33i_p_z`. **Newman:** 77 richieste e 168 asserzioni, 0 fallite, su database usa e getta con Keycloak reale: due giri completi del percorso (il secondo con errori e permessi), collection Magazzino, guasto controllato in tre fasi con Magazzino realmente arrestato e utilità di rilascio; giacenze finali uguali alle iniziali; nessun token nei log. **Regressione TSK-03:** test Maven, GET della commessa invariato nel runner, `production-smoke.py` e `work-orders-smoke.py` (creazione e `--read`) con PKCE reale sulla demo; contratto, V1, export e script di TSK-03 identici a main.

### Passaggio applicativo — 6 dicembre 2026, 18:32

**Decisione di Federico:** la PR #16 resta draft e TSK-04 resta In corso finché Federico non esegue la prova grafica Postman e ne riporta l'esito; solo dopo la PR passa in revisione.

**Realizzato e verificato sul PC Linux:** tutti i criteri eseguibili su Linux, come da matrice sopra. Il codice è stato provato sulla revisione `28e0f5ae82ebc0466bb0a584a41e3a966c0ebeb6`; il commit successivo `57b80aae4f25a8babe69a6423e833441e5b56acd` e questo aggiornamento contengono solo documenti. Correzioni di questa sessione: timeout di cancellazione JDBC, provisioning ripetibile con i mapper di Keycloak 26.8.2, inoltro dei segnali in `run-service.py`, runner più robusto (porta dopo riavvio, pulizia con database sospeso, messaggio del seed). Aggiunti percorso `--keycloak` del runner, export Postman TSK-04 con README e [guida operativa](../development.md#magazzino-e-riserva-materiali--tsk-04) con soli comandi provati. Newman 6.2.3 è stato usato solo fuori dal repository, installato temporaneamente per eseguire gli export da terminale: non è un comando del progetto e non sostituisce la prova grafica.

**A metà e prossimi passi, in ordine:**
1. Federico: importare i tre export TSK-04 ed eseguire la GUI secondo il [README Postman](../../tools/postman/README.md#riserva-materiali--tsk-04). Sulla demo del PC di Federico (progetto Compose `protoforge-tsk04`) è ancora attiva la prima riserva, AL 20: prima del percorso principale rilasciarla con la cartella Utilità, impostando localmente `existingOrderId` = `570873cf-f1b1-4899-8f2e-d8efbde47625` (commessa) ed `existingRequestId` = `5a3b2c8f-a22b-4805-a364-2b2ecad2322d` (tentativo). Sono dati della demo locale, non fixture né valori da versionare negli export.
2. Riportare l'esito della prova grafica; solo dopo, su conferma di Federico, PR #16 pronta per la revisione e TSK-04 In revisione.
3. Davide: revisione, build/runner/IDE/Postman su Windows con i comandi della guida adattati a PowerShell, esito registrato qui.
4. Ricognizione Moodle successiva al 4 dicembre, ancora pendente.

**Per chi riprende:**
- (a) Verificare che HEAD coincida con `origin/feat/material-reservations` e che il worktree sia pulito.
- (b) Non modificare codice né stato finché Federico non riporta l'esito della prova grafica.
- (c) All'esito: registrarlo come categoria (c) nella matrice e aggiornare AC04-14, che resta parziale per Windows/IDE. Se emergono difetti, correggere solo quelli e rieseguire le verifiche pertinenti. Se è tutto corretto e Federico lo conferma, togliere la PR dalla bozza e portare TSK-04 In revisione in scheda, BOARD, STATE, INDEX e PR.
- (d) Nessun merge, nessuna approvazione per conto di Davide, nessun riferimento agli strumenti in codice, documenti, commit o PR.

**Comandi Linux esatti:** quelli della [guida](../development.md#magazzino-e-riserva-materiali--tsk-04), tutti eseguiti in questa sessione dalla radice del worktree; il progetto Compose della demo è `protoforge-tsk04`.

**Stato locale a fine sessione:** stack Compose `protoforge-tsk04` attivo e healthy (Keycloak 127.0.0.1:8180, PostgreSQL 127.0.0.1:5433), volume `protoforge-tsk04_production-data` conservato con la prima riserva attiva e le commesse create dagli smoke. Nessun JAR in esecuzione: quelli avviati con `run-service.py` sono stati arrestati con SIGTERM prima delle build finali. Nessun container o processo temporaneo del runner residuo. Log nelle directory `/tmp/pf-reservations-*` stampate dal runner (ultime: `/tmp/pf-reservations-f1v9lj0f` e `/tmp/pf-reservations-p33i_p_z`); i log della sessione restano fuori dal repository. Nessuna modifica non committata.

**Pendenze:** GUI Postman TSK-04 (Federico); Windows e IDE (Davide); revisione e integrazione; ricognizione Moodle. Nessuna estensione a frontend, CI, A03, eventi o consumi.


### Prova grafica Postman e passaggio in revisione — 8 dicembre 2026

**Fonte e revisione.** Esito confermato personalmente da Federico, che ha eseguito la prova nell’app grafica Postman sul proprio PC Linux l’8 dicembre 2026, sulla revisione `22160fceab8faf2156e3b486ce5036dd2de5fdd3`. Questa registrazione deriva dalla sua conferma, non da osservazione diretta delle richieste e dei Test Results da parte di chi la redige. Base main verificata: `2f2a6ea911893a0a2aceab1e88786d18d18bf8b2`. La categoria (c) completa le evidenze Linux della matrice; Maven (a), runner distribuito (b), Newman e Windows/IDE (d) mantengono attribuzioni e limiti separati. Non si introduce un conteggio complessivo di asserzioni della GUI.

**Esiti confermati da Federico:**

- Importati i tre export TSK-04 e selezionato l’ambiente dedicato. Ottenuti con PKCE i token di `production-demo`, `viewer-demo` e `inventory-demo`, conservati soltanto localmente.
- Utilità U01/U02: lettura e rilascio della riserva preesistente riusciti.
- «Riserva - percorso principale»: tutte le 21 richieste inviate manualmente con **Send**, in ordine; codici HTTP attesi e tutti i Test Results controllati uno per uno e superati.
- «Riserva - errori e permessi»: completata, tutti i test superati.
- Collection «ProtoForge - Magazzino»: completata con tutti i test superati, **esclusa I03, facoltativa e non eseguita**. Non si attribuisce alla GUI la lettura con token applicativo prevista da I03.
- Guasto controllato G01–G05: completato con test superati. Magazzino realmente arrestato tramite SIGTERM al wrapper `run-service.py inventory` verificato e poi riavviato senza seed; Produzione, PostgreSQL e Keycloak conservati attivi. G02: 202 UNKNOWN con DEPENDENCY_UNAVAILABLE entro il limite; G03: stesso tentativo; G04: recupero RESERVED sullo stesso ID; G05: RELEASED.

Giacenze finali confermate da Federico, nell’ordine onHand/reserved/available:

| Materiale | onHand | reserved | available | Unità |
| --- | --- | --- | --- | --- |
| AL | 30.000 | 0.000 | 30.000 | PCE |
| AUX | 10.000 | 0.000 | 10.000 | KG |
| ST | 10.000 | 0.000 | 10.000 | PCE |

**Modalità e inconvenienti.** Il Runner grafico rimaneva vuoto: la prova è stata svolta mediante invii manuali nell’app, senza attribuirle un’esecuzione nel Runner. Durante la preparazione si sono verificati 401/403, superati rifacendo i login e aggiornando le variabili locali. La Console mostrava anche tre messaggi «No data, empty input»: la richiesta di origine non è stata identificata con certezza e non viene formulata una diagnosi. Questi inconvenienti restano distinti dai risultati confermati delle prove completate. Non è stato riferito alcun difetto applicativo.

**Decisione e stato corrente.** Federico conferma l’esito positivo e autorizza il passaggio della PR #16 dalla bozza alla revisione: TSK-04 **In revisione** dall’8 dicembre 2026. Questa registrazione aggiorna le azioni e le pendenze del passaggio storico del 6 dicembre alle 18:32, che resta conservato. AC04-03 comprende ora la GUI Linux riuscita; AC04-14 resta **Parziale** per la categoria (d), Windows/IDE di Davide. Nessuna approvazione per conto di Davide e nessun merge; TSK-04 non è Conclusa, TSK-03 resta Conclusa.

**Consegna documentale.** Solo scheda, BOARD, STATE e riga pertinente di INDEX aggiornati. Nessuna modifica a codice, contratti o export; la revisione applicativa provata nella GUI resta identificabile con lo SHA sopra. Controlli di questa consegna: confronto con remoto e PR, diff solo documentale, riferimenti, coerenza degli stati e assenza di segreti. Nessuna nuova build, esecuzione dei runner o prova applicativa per questo aggiornamento. Servizi, volumi, file Postman locali, branch e altri worktree preservati.

**Prossimi passi.** Verifiche Windows/IDE e revisione di Davide, quindi integrazione soltanto dopo le condizioni richieste. Moodle successivo alla ricognizione autenticata del 4 dicembre resta pendente; l’acquisizione Legacy del 5 dicembre non è una nuova ricognizione completa. Nessuna estensione a frontend, CI, A03, eventi o consumi.

### Revisione di Davide e verifiche Windows — 8 dicembre 2026

**Revisione esaminata e esito.** Davide ha esaminato `85d518e3106cf598ce55ee64ee30405a5b07a34b`, base main `2f2a6ea911893a0a2aceab1e88786d18d18bf8b2`, e ha pubblicato una [review COMMENT](https://github.com/Frero0/ProtoForge/pull/16#pullrequestreview-6245056317) l’8 dicembre 2026, con le [evidenze Windows](https://github.com/Frero0/ProtoForge/pull/16#issuecomment-7523856811) in un commento separato. Esito: nessun difetto applicativo bloccante individuato nell’ispezione e nelle prove; nessuna approvazione, perché AC04-14 resta parziale. Davide precisa che la valutazione tecnica non attesta un accordo personale sull’accettazione. Ha letto documenti, ADR-0005 e diff completo (55 file) e ha confermato perimetro, contratto e dataset invariati, insieme alle scelte su lock, vincoli, recupero e sicurezza.

**Evidenze Windows (d), attribuite a Davide.** Windows 11 Home 64 bit (build 26300), Docker Desktop 4.43.2 (Engine 28.3.2, Compose 2.38.2), Temurin Java 25.0.5.1, Maven Wrapper 3.3.4/Maven 3.10.2, Python 3.13.1; progetto Compose dedicato `protoforge-tsk04`, volume TSK-03 conservato.

- Maven: `.\mvnw.cmd -B verify help:effective-pom '-Doutput=target/effective-pom.xml'` in ciascun modulo. Magazzino 4 test, Produzione 26; 0 fallimenti, 0 errori, 0 saltati, exit 0. Effective POM coerenti con i pin; ogni JAR contiene solo la propria parte del dataset.
- Demo e servizi: Compose riuscito. Provisioning predefinito **fallito con HTTP 401** (rilievo R1); riuscito due volte con `--issuer http://127.0.0.1:8180/realms/protoforge-local`, senza reimportare il realm. `run-service.py inventory --seed` su database vuoto: AL 30/0/30 PCE, AUX 10/0/10 KG, ST 10/0/10 PCE; seed ripetuto rifiutato con exit 1 e giacenze invariate. Ctrl+C sui due wrapper: JVM terminate e porte liberate; i wrapper interrotti escono con exit 1, senza attribuire uno shutdown ordinato non dimostrato. Riavvio senza seed.
- Runner distribuito, con venv esterno e `-X utf8`: isolato 15 gruppi PASS, exit 0; `--keycloak` 3 gruppi PASS, exit 0; tempi entro i budget. Tre traceback `ConnectionAbortedError [WinError 10053]` negli handler durante disconnessioni intenzionali (R2) e messaggio finale fisso «Windows non eseguiti» (R3), senza effetti sull’esito.
- Regressione TSK-03: `production-smoke.py` exit 0; `work-orders-smoke.py` in creazione, `--read` dopo riavvio e `--unavailable` con database fermo, tutti exit 0 con stessi ID e snapshot.
- IDE e GUI Postman: **non verificati**. Davide ha importato e osservato i tre export, ma importazione Maven/JDK/JVM nell’IDE e invii grafici con PKCE, percorso principale, errori/permessi, Magazzino e G01–G05 restano da svolgere personalmente. Newman su Windows non eseguito.

**Rilievi e decisioni.** Triage approvato da Federico l’8 dicembre; nessun rilievo tocca contratto, perimetro o ADR-0005.

| Rilievo | Classificazione | Esito |
| --- | --- | --- |
| R1 — provisioning predefinito in 401 su Windows: token amministrativo di 60 s acquisito una sola volta, chiamate a `localhost` di circa 2 s | Da correggere, non bloccante | Corretto in `846ff8c`: token rinnovato prima della scadenza e una sola ripetizione di una chiamata rifiutata con 401; [guida](../development.md#avvio-su-un-volume-esistente-senza-cancellare-dati) con il comando PowerShell provato da Davide. Issuer `localhost` dei servizi invariato. **Non verificato su Windows** |
| R2 — `ConnectionAbortedError` non gestita negli handler di emittente e proxy del runner | Suggerimento | Corretto in `5703104`: gestita insieme a BrokenPipe/ConnectionReset, senza catturare altri errori. **Non verificato su Windows** |
| R3 — messaggi finali del runner con «Windows non eseguiti» fisso | Suggerimento | Corretto in `5703104`: il messaggio riporta il sistema effettivo e il solo limite sulla GUI Postman |

**Verifiche rieseguite su Linux dopo le correzioni** (PC di Federico, Java 25.0.4.1, worktree ricreato dopo il riavvio del PC; stack `protoforge-tsk04` riavviato con lo stesso progetto e volume, senza seed, reset o rimozione di volumi):

- R1 riprodotto con un ritardo artificiale di 4 s su ogni chiamata HTTP, introdotto da un involucro esterno al repository: script precedente exit 1 con HTTP 401; script corretto exit 0 dopo 19 chiamate in 76 s, con rinnovo del token. Su Linux il ritardo naturale non basta a superare i 60 s, quindi serve l’involucro. Provisioning reale ripetuto due volte con il comando predefinito e una volta con `--issuer http://127.0.0.1:8180/realms/protoforge-local`: exit 0, file privato rigenerato con permessi 600.
- Maven `./mvnw -B verify`: Magazzino Tests run 4, Produzione 26; Failures 0, Errors 0, Skipped 0; exit 0 per entrambi.
- Runner isolato: 15 controlli PASS, exit 0, messaggio «ALL DISTRIBUTED CHECKS PASSED su Linux …», log `/tmp/pf-reservations-ud5g1ldd`. `--keycloak`: 3 controlli PASS, exit 0, log `/tmp/pf-reservations-sp_h6m71`. Nessun container temporaneo residuo.
- Regressione TSK-03 con `run-service.py production`: `production-smoke.py` exit 0; `work-orders-smoke.py` (creazione) exit 0; dopo SIGTERM al wrapper e riavvio senza seed, `--read` exit 0 con stessi ID e snapshot. Ricevuta fuori dal repository, senza token.
- Non rieseguiti: Newman e GUI Postman, perché export e servizi sono invariati; `--unavailable`. API, contratti, export e snapshot TSK-03 invariati.

**GitGuardian 42786066.** L’avviso riguarda il commit `b91036c`, file `tools/testing/material-reservations-distributed.py`, riga in cui `PGPASSWORD` è costruito dal parametro di `sql()` per il PostgreSQL usa e getta del runner. I valori sono soltanto segnaposto per il container di test locale, nessuna credenziale reale; Davide lo ha verificato anche confrontando, senza mostrarlo, il segreto locale con i file tracciati e i blob della PR. Il check remoto resta **FAILURE** e l’incidente risulta ancora aperto: nessuna chiusura risulta dal check.

**Stato di AC04-14.** Resta **Parziale**: build, runner, demo e regressione TSK-03 su Windows sono verificati da Davide sulla revisione esaminata; IDE e GUI Postman su Windows sono pendenti. Le correzioni R1–R3 non sono ancora state provate su Windows.

**Prossimi passi.** Davide: nuova verifica sullo SHA finale della PR, in particolare il provisioning con il comando predefinito, il runner su Windows, IDE e GUI Postman; poi eventuale approvazione. Chiusura dell’incidente GitGuardian da valutare separatamente. TSK-04 resta In revisione e non Conclusa; nessun merge. Ricognizione Moodle successiva al 4 dicembre ancora pendente.

### Completamento delle verifiche Windows — 8 dicembre 2026

**Revisione e ambito.** Ricontrollato l’head `bca1d19319927da83ff8b6083df74ac4c6b6f48f` rispetto alla precedente review su `85d518e3106cf598ce55ee64ee30405a5b07a34b`: cambiano solo provisioning, runner distribuito, guida e quattro documenti di stato. Backend (POM inclusi), contratti ed export Postman hanno tree Git identici. Le evidenze Maven/effective POM/JAR della precedente revisione restano applicabili; nessuna ripetizione automatica di Maven. Questo aggiornamento registra soltanto evidenze e stato, senza modifiche all’implementazione.

**R1–R3, prove automatiche Windows effettive sulla nuova revisione.** Stesso progetto Compose `protoforge-tsk04` e stesso venv esterno (Python 3.13.1, cryptography 46.0.5, jsonschema 4.19.2); nessun seed, reset o rimozione del volume Compose. I caricamenti interni al runner riguardano solo il suo PostgreSQL usa e getta.

| Rilievo | Prova ed esito Windows |
| --- | --- |
| R1 | `python tools/development/provision-inventory.py --project protoforge-tsk04`, senza `--issuer`: exit 0 in 39,1 s, nessun HTTP 401. Il rinnovo anticipato e il singolo retry 401 sono stati anche esaminati nel diff; in questa esecuzione non è stata forzata artificialmente la scadenza |
| R2 | Python del venv con `-X utf8 tools/testing/material-reservations-distributed.py`: 15 gruppi PASS, exit 0. Stesso comando con `--keycloak`: 3 gruppi PASS, exit 0. Nessun traceback e nessuna `ConnectionAbortedError` in entrambi i log |
| R3 | Entrambi i messaggi finali riportano correttamente `su Windows 11`, conservando il limite sulla GUI non eseguita dai runner |

Log fuori dal repository: `provision-default.log`, `distributed-isolated.log`, `distributed-keycloak.log`, con i rispettivi risultati nella directory delle evidenze `bca1d193`. Directory di dettaglio dei runner: `pf-reservations-rx_lj9jr` e `pf-reservations-40yi09j3`. Nessun token o segreto pubblicato.

**Conferme personali di Davide: IDE e GUI.** Davide ha confermato l’importazione Maven senza errori, il runtime del progetto JDK 25 e Java 25 del Wrapper dal terminale integrato di VS Code per entrambi i moduli. Dopo la richiesta di eseguire Lifecycle → test dalla vista Maven dell’IDE, ha confermato il completamento positivo: Inventory 4/4, Production 26/26, nessun errore o test saltato. La versione di VS Code non è stata comunicata. Queste sono conferme personali, distinte dalle precedenti esecuzioni automatiche.

Davide ha inoltre confermato il completamento nell’app grafica Postman su Windows 11, secondo il percorso TSK-04 del README:

| Percorso GUI | Esito confermato |
| --- | --- |
| Percorso principale | 21/21 |
| Errori e permessi | 13/13 |
| Magazzino | 15/15, compresa I03 con identità applicativa |
| Guasto controllato G01–G05, separatamente | 5/5 |

Confermato anche il recupero manuale di una riserva `RELEASE_PENDING` tramite reconcile, concluso in `RELEASED`. Durante la preparazione del guasto sono state fornite le istruzioni per arrestare solo Inventory e riavviarlo senza seed, conservando Production, PostgreSQL e Keycloak. I risultati GUI includono i controlli sulle giacenze previsti dagli export; non viene aggiunto un conteggio di asserzioni o una misura temporale non riferita. Non è attribuita una nuova esecuzione Newman Windows.

**Pulizia confermata personalmente:** richiesta temporanea eliminata, cookie e token rimossi, variabili temporanee svuotate e configurazione Postman originale ripristinata. Nessun export valorizzato pubblicato.

**Stato.** AC04-14 è ora verificato sulla base delle prove automatiche e delle conferme personali sopra; R1–R3 risolti, nessun nuovo difetto applicativo bloccante individuato. Al controllo remoto prima di questa registrazione la PR #16 è OPEN/non draft, MERGEABLE, ma GitGuardian resta FAILURE; la gestione dell’incidente è di Federico e non costituisce un nuovo rilievo applicativo. Review conclusiva sullo SHA finale e stato aggiornato dei check consultabili nella PR. TSK-04 resta In revisione fino all’integrazione, senza dichiararla Conclusa; TSK-03 resta Conclusa. Moodle successivo al 4 dicembre resta un punto aperto separato.

**Review conclusiva.** Davide ha pubblicato l’8 dicembre una [review APPROVED](https://github.com/Frero0/ProtoForge/pull/16#pullrequestreview-6248857133) sullo SHA `5b97290cf3f22bc7320015bf3668d7fcdc622e59`, senza difetti bloccanti residui né richieste di modifica. Il commit `5b97290` è stato scritto dal revisore sul branch dell’autore e modifica solo documenti (scheda, STATE, BOARD, INDEX e guida); Federico ne ha verificato il contenuto rispetto alle evidenze pubblicate nella PR. Unica correzione successiva: la riga AC04-14 dei criteri di accettazione, ripristinata com’era in `bca1d19`, con l’esito riportato nella matrice delle evidenze.

**GitGuardian 42786066.** Incidente chiuso da Federico come falso positivo: il valore rilevato era `cmd+`, nessuna credenziale. Check GitGuardian SUCCESS su `5b97290`.

### Integrazione applicativa verificata — 9 dicembre 2026

Prima del merge Federico ha autorizzato l’integrazione a condizioni precise, tutte ricontrollate sul remoto:

- head di `origin/feat/material-reservations` uguale all’head della PR, `02db05a01eafd76b3d8bd5ce79a667dc2addd0c8`;
- [review APPROVED di Davide](https://github.com/Frero0/ProtoForge/pull/16#pullrequestreview-6256063949) su quello SHA esatto, nessuna review successiva con richiesta di modifiche;
- unico check, GitGuardian Security Checks, SUCCESS;
- PR aperta, non draft, MERGEABLE/CLEAN, base main `2f2a6ea911893a0a2aceab1e88786d18d18bf8b2`.

Main non ha protezioni né regole attive: nessun blocco aggirato. La review conferma la correzione documentale di AC04-14 rispetto all’approvazione precedente su `5b97290cf3f22bc7320015bf3668d7fcdc622e59`. Squash eseguito il 9 dicembre con controllo dell’head (`--match-head-commit`) sullo SHA approvato; branch `feat/material-reservations` conservato.

| Riscontro | Valore verificato |
| --- | --- |
| PR applicativa | [#16 integrata con squash](https://github.com/Frero0/ProtoForge/pull/16), stato MERGED |
| Head finale approvato e integrato | `02db05a01eafd76b3d8bd5ce79a667dc2addd0c8` |
| Commit effettivo su main | `ce75434ccd5a79eb568dc2f0b2fbbafc03ad5504` |
| Unico parent del commit di main | `2f2a6ea911893a0a2aceab1e88786d18d18bf8b2` |
| Tree dell’head approvato e del commit integrato | `dae46d6b59b12679f27f957d93099eed7ef76881` |

Dopo il merge: fetch di main, verifica dell’unico parent e degli alberi identici. Lo stato MERGED della PR non è usato da solo come prova. Codice, migrazioni, dataset, contratti, script, runner ed export integrati sono quelli verificati e approvati. Nessuna build ripetuta e nessun intervento su JAR, servizi o volumi per l’integrazione.

### Chiusura documentale integrata — 9 dicembre 2026

Il branch `docs/tsk-04-chiusura` parte dal main aggiornato `ce75434ccd5a79eb568dc2f0b2fbbafc03ad5504`, dopo la verifica del merge, in un worktree separato fuori da `/tmp`. Clone principale, file Postman locali, branch e altri worktree sono conservati.

La [PR di chiusura documentale #17](https://github.com/Frero0/ProtoForge/pull/17) ha registrato TSK-04 **Conclusa** nel registro e in STATE, conseguentemente al merge della PR #16: tutti i criteri AC04-01–14 sono verificati come nella matrice, la review di Davide è positiva e l’integrazione è verificata. Anche la registrazione documentale è integrata su main in `376ef7018d79bdaa5687cb3580517c739435d298`, con unico parent `ce75434ccd5a79eb568dc2f0b2fbbafc03ad5504`, verificati con fetch e lettura del commit il 9 dicembre. Storico: sul branch prima del merge della PR #17 questa registrazione era proposta e in revisione. Matrice, evidenze e attribuzioni restano distinte: Linux e Windows, test Maven, runner, Newman (solo Linux) e conferme personali della GUI.

Con la chiusura si aggiunge in [procedura](README.md#ruolo-del-revisore) la regola sul ruolo del revisore, nata dal commit documentale `5b97290` scritto dal revisore sul branch dell’autore, che aveva sostituito un criterio di accettazione con il suo esito.

Storico al momento della chiusura: restavano aperti, distinti dalla chiusura, ricognizione Moodle successiva al 4 dicembre, servizio terzo A03 da scegliere e preparazione di TSK-05 non ancora definita nel registro. Per lo stato successivo consultare il [registro](BOARD.md).
