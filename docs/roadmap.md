---
stato: bootstrap-concluso
aggiornato: 2026-12-02
---
# Piano degli incrementi

Gli identificativi seguenti ordinano il piano; non sono numeri di issue già aperte. Le assegnazioni e lo stato esecutivo appartengono al [registro attività](tasks/BOARD.md); ogni scheda descrive un risultato circoscritto.

| Incremento | Obiettivo | Criterio di uscita | Stato |
| --- | --- | --- | --- |
| T00 | Contesto documentale condiviso | Istruzioni, indice, requisiti, fonti, ADR e agenda disponibili | Completato come documentazione |
| T01 | Decisioni di avvio | Esito della chiamata registrato, versioni verificate, ADR-0002 aggiornato, primo task concordato | Decisioni e sintesi TSK-01 integrate |
| T02 | Primo servizio costruibile | Produzione con build ripetibile, configurazione minima, sicurezza prevista e avvio verificato su entrambe le macchine | Completato tramite TSK-02; prove sui due PC, revisione e integrazione registrate nella scheda |
| T03 | Primo caso d'uso locale | Creazione/lettura della commessa con persistenza, migrazioni e verifiche dei permessi concordati | Bootstrap concluso; stato e prerequisiti di TSK-03 nel registro e nella preparazione dedicata |
| T04 | Riserva materiali REST | Produzione e Magazzino collaborano; conflitti e fallimenti trattati; contratto esplicito | Proposto |
| T05 | Completamento e qualità | Produzione e Qualità scambiano eventi; rilavorazione dello stesso pezzo e deduplicazione verificate | Proposto |
| T06 | Fermo e ripristino | Manutenzione e Produzione realizzano US03 con decisioni umane e gestione di eventi vecchi/duplicati | Proposto |
| T07 | Verticale completo | Frontend, ingress, provider esterni, ruoli e quattro servizi in Compose production mode; demo dei percorsi e dei fallimenti | Da pianificare nel dettaglio |
| T08 | Addizionali per obiettivo voto pieno | Ulteriore comunicazione, Kubernetes e servizio terzo utile; evidenze per ciascuno | Obiettivo confermato; gRPC/rabbit da precisare e A03 da scegliere |

La configurazione della sicurezza inizia con T02 e cresce nei task successivi; T07 chiude l'integrazione completa. Frontend e infrastruttura possono procedere in attività parallele con contratti stabili, ciascuna su un checkout separato.

## Condizioni per il prossimo incremento applicativo
TSK-01 e TSK-02 sono concluse secondo il [registro](tasks/BOARD.md). Le versioni comuni e le verifiche del bootstrap restano documentate nelle schede e negli ADR; non occorre ripeterne la scelta per iniziare la preparazione di TSK-03.

Prima della presa in carico di TSK-03 verificare stato nel registro, scheda e preparazione approvata e integrata, compresi contratto, dati simulati, migrazioni e criteri. Il piano degli incrementi non sostituisce quelle condizioni.

Ogni task realizza un risultato circoscritto; frontend, CI e altri servizi richiedono le rispettive attività concordate.

## Verifica progressiva
Per ogni incremento: criterio osservabile nella scheda, verifiche appropriate, istruzioni riproducibili e revisione dell'altro membro.
Prima della demo: percorso conforme, rilavorazione, conflitto materiali, fermo/ripristino, accesso negato, dipendenza indisponibile ed evento duplicato.
Allineare [matrice requisiti](requirements/README.md), architettura e presentazione a ciò che è realmente dimostrabile.

## Integrazione del piano — 2 dicembre 2026

La [sequenza illustrata](project-sequence.md) dettaglia il percorso con fasi 00–10. Questi numeri descrivono il disegno; T00–T08 restano gli incrementi generali della tabella e TSK identifica i task assegnati. Stato e responsabilità correnti appartengono al registro, anche mentre una PR è ancora in revisione.

Il frontend cresce durante gli incrementi: percorsi e mockup nelle fasi 00–02; struttura di pagine, layout, navigazione e client API nella 03; modulo/elenco/dettaglio commessa nella 04; esiti materiali nella 05; qualità e manutenzione nelle 06–07. La fase 08 completa login esterni, percorsi e verifiche dell'intera webapp. Ogni attività frontend deve avere una propria scheda: non amplia implicitamente un task backend già assegnato.

Dalle fasi 03–04 proponiamo build/test automatici sulle PR e su main, con GitHub Actions, e prove PostgreSQL reale per il primo caso persistente, valutando Testcontainers. Immagini e avvio integrato crescono con i componenti disponibili; l'integrazione non attende la fine di tutto il dominio. Le scelte concrete richiedono le attività pertinenti.

La [ricognizione del corso](course-updates/2026-12-02.md) documenta Kubernetes completo, CI/CD, livelli di test e osservabilità. Questa resta un possibile plus da concordare. La dipendenza di TSK-03 dal bootstrap è soddisfatta; stato e accordi sono nel registro e nella preparazione dedicata. Il piano documentale non la sblocca.

## Frontend React e task successivi

La sequenza distingue fasi 00–10, incrementi T00–T08 e task TSK. TSK-04 riguarda soltanto la riserva materiali; non comprende Qualità, Manutenzione, interfaccia completa o deploy.

La [scomposizione proposta](project-sequence.md#i-task-dopo-tsk-04) rende espliciti TSK-05–20: base React e login locale, schermate della commessa, CI, materiali, lavorazioni/Qualità, Manutenzione, provider esterni, stack integrato, addizionali e consegna. Questi identificativi futuri vanno formalizzati nel registro e nelle schede; non creano attività Pronte.

React è il riferimento richiesto per pianificare l'interfaccia. Toolchain, versioni e modalità di sessione saranno fissate nel task frontend. La prima interfaccia usa le operazioni di TSK-03 senza presupporre un endpoint di elenco non previsto dal contratto. L'accesso locale precede la prima chiamata protetta dal browser; i provider esterni completano in seguito il percorso.
