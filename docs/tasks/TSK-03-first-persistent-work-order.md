---
stato_documento: preparazione-concordata
aggiornato: 2026-12-02
---
# TSK-03 — Prima commessa persistita e Postman

## Risultato e riferimenti

Dopo il bootstrap tecnico realizziamo il primo comportamento utile: il responsabile della produzione crea una commessa e la rilegge tramite ID. Il salvataggio sopravvive al riavvio del servizio e del database locale con volume conservato. Le specifiche, la loro revisione, le quantità e le lavorazioni descrittive sono identificabili.

Il task corrisponde alla fase **04 · Gestire la commessa** della [sequenza](../project-sequence.md) e all'incremento T03 della [roadmap](../roadmap.md). Copre il primo passo di [US02, AC02-01](../requirements/US02.md), non l'intera storia. Assegnazione e stato esecutivo sono nel [registro](BOARD.md).

Riferimenti:
- [ADR-0002](../adr/0002-struttura-backend-proposta.md) e [ADR-0003](../adr/0003-versioni-bootstrap-proposta.md), accettati.
- [ADR-0004](../adr/0004-persistenza-prima-commessa-proposta.md), accettato il 2 dicembre 2026.
- [Contratto, semantica e dataset](../../contracts/production/README.md), concordati il 2 dicembre 2026.
- [Convenzioni Postman](../testing/postman.md) e [avvio corrente](../development.md).
- [Ricognizione del corso del 2 dicembre](../course-updates/2026-12-02.md): permessi delle nuove API, PostgreSQL reale e coordinamento con una futura CI.

## Stato della preparazione e dipendenze

TSK-02 è conclusa e integrata; roadmap e sequenza sono su main tramite PR #5. L'assegnazione di TSK-03 è confermata nel registro il 2 dicembre.

Scheda, contratto, dataset e ADR-0004 sono concordati. L'accordo esplicito è registrato nell'ADR; la review della PR #7 ha richiesto due correzioni di navigazione, affrontate nella revisione successiva senza cambiare la sostanza tecnica.

**TSK-03 è Pronta per la presa in carico dal main contenente la preparazione approvata e integrata.** Finché la PR #7 rimane aperta, non avviare l'implementazione dal suo branch documentale. Nessuna API, migrazione, configurazione PostgreSQL o test applicativo viene realizzato dalla sola preparazione.

Prima di iniziare:
1. Verificare che la revisione finale della preparazione abbia ottenuto esito positivo e sia integrata su main.
2. Aggiornare in sicurezza il clone locale, conservando modifiche e worktree esistenti.
3. Creare il branch applicativo da quel main e annotarne la base effettiva.
4. Registrare il piano e portare l'attività In corso alla presa in carico.

Una nuova pubblicazione del corso richiede un confronto mirato; non cambia automaticamente le versioni accettate. Se emerge un problema di compatibilità durante l'esecuzione, registrarlo e risolverlo nel perimetro del task prima di dichiarare la consegna verificata.

## Ambito

Componenti interessati:
- Produzione in `backend/services/production/`: strati domain/application/infrastructure/api, contratto HTTP, mapping JPA, migrazioni e dati dimostrativi.
- Infrastruttura locale in `infra/`: aggiunta del solo PostgreSQL necessario, volume e configurazione del database di Produzione; Keycloak esistente conservato.
- `contracts/production/`, `tools/postman/` e documenti pertinenti, allineati al comportamento effettivamente verificato.

La prima commessa ha creazione e lettura per ID. Le lavorazioni sono descrizioni ordinate della specifica salvata, non attività già pianificate o avviate. Non si creano i singoli manufatti e non si dichiarano conformità o chiusure.

Riserve materiali, Magazzino, Qualità, Manutenzione, broker/eventi, frontend, Nginx, provider esterni e deploy completo appartengono agli incrementi successivi. La CI è da pianificare in un'attività distinta: non è una dipendenza tecnica della prima API e non va aggiunta implicitamente a questa scheda.

## Branch e allineamento

| Uso | Branch/base | Operazione |
| --- | --- | --- |
| Preparazione documentale | `docs/tsk-03-preparazione`, da main `75335489a7c2e0358a81750d499d2e8e30986492` | PR verso main; niente codice applicativo |
| Esecuzione di TSK-03 | Nome previsto `feat/production-work-orders`, da main aggiornato dopo l'integrazione della preparazione | Da creare soltanto alla presa in carico; PR verso main |
| Base applicativa effettiva | `16fa818601ad37dc8fe15f9bfd74e6612f8a85d2` | origin/main aggiornato il 2 dicembre; worktree isolato `/tmp/protoforge-tsk03`, branch `feat/production-work-orders`; PR #8 esclusa |

L'incaricato può scegliere un altro nome coerente registrandolo qui. Prima di ogni cambio di branch controllare stato, branch, remote e worktree. Aggiornare i riferimenti e un main locale pulito con avanzamento lineare; se diverge o contiene lavoro, conservarlo e risolvere la situazione senza reset distruttivi o push forzati. Non certificare il clone di un'altra persona.

Il lavoro remoto di preparazione non aggiorna i clone dei due PC. La nuova sessione applicativa deve eseguire questo controllo prima di creare il branch. Non continuare a sviluppare sui branch già integrati di TSK-02 o della roadmap.

## Criteri di accettazione

| ID | Risultato osservabile | Verifica prevista |
| --- | --- | --- |
| AC03-01 | Creazione autorizzata restituisce 201, Location e ID; GET legge quantità, specifica/revisione, preventivo e lavorazioni salvati | Test HTTP con PostgreSQL e percorso Postman |
| AC03-02 | Dati conservati dopo riavvio del JAR e di PostgreSQL con volume mantenuto | Prova reale locale; ID e commit annotati, nessun token registrato |
| AC03-03 | Schema ricostruibile da database vuoto e riavvio senza riesecuzioni distruttive; JPA valida il risultato delle migrazioni | Integrazione con le migrazioni effettive e due avvii sullo stesso schema |
| AC03-04 | Dati incoerenti, quantità/formati non validi, riferimenti sconosciuti o non utilizzabili sono rifiutati senza scritture parziali | Casi 400/422 e verifica dello stato del database |
| AC03-05 | Codice già usato restituisce 409; due creazioni concorrenti non salvano due commesse con lo stesso codice | Vincolo database e prova concorrente su PostgreSQL |
| AC03-06 | UUID malformato restituisce 400; UUID valido ma assente restituisce 404; contenuto POST non supportato restituisce 415 | Test delle API e richieste Postman pertinenti |
| AC03-07 | Le nuove rotte distinguono 401, 403 e consentito, con autorizzazione di metodo attiva; controlli JWT e diniego predefinito preservati | Test JWT con decoder reale sulle nuove rotte e regressioni dei test tecnici; login reale con production-demo e viewer-demo |
| AC03-08 | GET restituisce gli snapshot persistiti, senza ricostruirli da una fixture modificata | Prova mirata del confine fra lettura persistita e adattatore simulato |
| AC03-09 | Database indisponibile a servizio avviato produce errore 503 comprensibile; dati e segreti non compaiono nel corpo | Prova controllata di indisponibilità/ripristino con attesa limitata; /health resta controllo del processo |
| AC03-10 | Il secondo dataset con quantità 5 è utilizzabile; PF-026/20 non sono vincoli universali | Creazione/rilettura del secondo esempio e fixture non approvata/rifiutata |
| AC03-11 | Produzione usa il proprio database e un ruolo non superutente; volume e connessione sono configurabili | Controllo configurazione, privilegi e prova su database isolato |
| AC03-12 | JAR e verifica completa funzionano su Linux e Windows, con comandi e limiti riproducibili | Wrapper/build/test/effective POM e avvio sui due PC; esiti separati |
| AC03-13 | Collection aggiornata ed export puliti consentono di ripetere i casi assegnati sull'altro PC | Importazione e prove grafiche pertinenti sui due ambienti, distinte da runner automatici |

Il numero di test non è fissato in anticipo. Devono dimostrare i comportamenti richiesti, non rispecchiare le classi. Le prove PostgreSQL saltate per Docker assente non soddisfano i criteri. I 15 test tecnici di TSK-02 sono una base di regressione, non il totale atteso dopo l'incremento.

## Piano dell'incaricato

Presa in carico Federico, 2 dicembre 2026. Piano esecutivo: verificare BOM e immagine; aggiungere database/ruolo e migrazioni; implementare dominio, adattatore, transazione e API protette; testare contratto e guasti su PostgreSQL; provare JAR e persistenza Linux; aggiornare Postman e istruzioni Windows; commit e PR draft verso main per le verifiche manuali residue. Sequenza:
1. Verificare istruzioni, accordi accettati, clone e base; spiegare il percorso e registrare il piano.
2. Controllare dipendenze gestite dal BOM e immagine PostgreSQL, poi preparare database isolato e migrazioni.
3. Realizzare regole, adattatore dei prerequisiti simulati e salvataggio atomico; proteggere il codice con vincolo univoco.
4. Esporre le due API, mappare errori e applicare permessi di metodo oltre ai controlli HTTP.
5. Verificare il comportamento con PostgreSQL reale e regressioni JWT; confezionare un JAR autonomo con le fixture.
6. Aggiornare guida e collection, eseguire prove locali riproducibili e passare a Davide per Windows e review.
7. Portare l'attività In revisione e integrare soltanto dopo esito positivo; registrare la chiusura senza inventare prove non svolte.

Sono scelte esecutive dell'incaricato classi, package coerenti con gli strati, organizzazione delle tabelle, nomi delle migrazioni, tecnica di inclusione delle fixture nell'artefatto e struttura dei test. Non richiedono un'approvazione per ogni file. Le modifiche al contratto o alle decisioni condivise richiedono invece coordinamento.

## Operazioni manuali

- Entrambi: verificare Docker attivo, porte disponibili e Java 25 nell'IDE e nella JVM Maven; non interferire con servizi o database già in uso.
- Federico: guida la prima esecuzione Linux, gli eventuali login interattivi in Postman e la verifica dei dati dopo il riavvio.
- Davide: riproduce build/avvio e casi Postman pertinenti sul proprio Windows e revisiona la consegna.
- L'incaricato prepara export e istruzioni; chi prova registra ciò che ha effettivamente eseguito. Una prova automatica o Linux non certifica un'azione grafica o Windows.
- Arrestare il JAR prima di ricostruirlo; per verificare la persistenza mantenere il volume. Non eseguire cancellazioni di volumi come normale arresto.

Nessun nuovo comando di avvio è dichiarato eseguibile da questa scheda: i comandi correnti sono quelli della guida già verificata. TSK-03 deve aggiornare la guida con i nuovi comandi solo dopo averli provati, comprese quotature PowerShell.

## Evidenze e passaggio di consegne

Preparazione basata su main `75335489a7c2e0358a81750d499d2e8e30986492`. Accordo tecnico registrato nell'ADR-0004; correzioni documentali e stato Pronta richiedono la revisione finale e l'integrazione della PR #7 prima dell'avvio. Nessuna implementazione, migrazione o prova applicativa TSK-03 eseguita.

Alla consegna annotare:
- branch, SHA di partenza e revisioni provate;
- dipendenze risolte, immagine/digest effettivo e provenienza del pin;
- tabella dei criteri con evidenze Linux/Windows e automatiche/manuali distinte;
- PR, revisione finale approvata, commit integrato ed eventuali limiti residui.

Il passo immediato è verificare revisione finale e integrazione della preparazione. Il branch applicativo e la nuova sessione TSK-03 si aprono soltanto dopo questo passaggio.
