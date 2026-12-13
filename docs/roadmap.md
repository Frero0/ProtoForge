---
stato: fase-5-avviata
aggiornato: 2026-12-10
---
# Piano degli incrementi

Gli identificativi seguenti ordinano il piano; non sono numeri di issue già aperte. Le assegnazioni e lo stato esecutivo appartengono al [registro attività](tasks/BOARD.md); ogni scheda descrive un risultato circoscritto.

| Incremento | Obiettivo | Criterio di uscita | Stato |
| --- | --- | --- | --- |
| T00 | Contesto documentale condiviso | Istruzioni, indice, requisiti, fonti, ADR e agenda disponibili | Completato come documentazione |
| T01 | Decisioni di avvio | Esito della chiamata registrato, versioni verificate, ADR-0002 aggiornato, primo task concordato | Decisioni e sintesi TSK-01 integrate |
| T02 | Primo servizio costruibile | Produzione con build ripetibile, configurazione minima, sicurezza prevista e avvio verificato su entrambe le macchine | Completato tramite TSK-02; prove sui due PC, revisione e integrazione registrate nella scheda |
| T03 | Primo caso d'uso locale | Creazione/lettura della commessa con persistenza, migrazioni e verifiche dei permessi concordati | Completato tramite TSK-03; PR #9 e #10 integrate, evidenze Linux/Windows nella scheda |
| T04 | Riserva materiali REST | Produzione e Magazzino collaborano; conflitti e fallimenti trattati; contratto esplicito | Completato tramite TSK-04; PR #16 integrata in `ce75434`, chiusura documentale PR #17 integrata in `376ef70`; evidenze Linux/Windows nella scheda |
| T05 | Completamento e qualità | Produzione e Qualità scambiano eventi; rilavorazione dello stesso pezzo e deduplicazione verificate | Proposto |
| T06 | Fermo e ripristino | Manutenzione e Produzione realizzano US03 con decisioni umane e gestione di eventi vecchi/duplicati | Proposto |
| T07 | Verticale completo | Frontend, ingress, provider esterni, ruoli e quattro servizi in Compose production mode; demo dei percorsi e dei fallimenti | Base React e accesso locale integrati tramite TSK-05/PR #19; commessa nel browser integrata tramite TSK-06/PR #22 in c61cc9a; resto del verticale da pianificare nel dettaglio |
| T08 | Addizionali per obiettivo voto pieno | Ulteriore comunicazione, Kubernetes e servizio terzo utile; evidenze per ciascuno | Obiettivo confermato; gRPC/rabbit da precisare e A03 da scegliere |

La configurazione della sicurezza inizia con T02 e cresce nei task successivi; T07 chiude l'integrazione completa. Frontend e infrastruttura possono procedere in attività parallele con contratti stabili, ciascuna su un checkout separato.

## Condizioni per il prossimo incremento applicativo
TSK-01, TSK-02, TSK-03, TSK-04 e TSK-05 sono concluse nella registrazione corrente secondo il [registro](tasks/BOARD.md); per TSK-04 la registrazione Conclusa è integrata con PR #17 in `376ef7018d79bdaa5687cb3580517c739435d298`, con unico parent `ce75434ccd5a79eb568dc2f0b2fbbafc03ad5504` (merge della PR #16). Versioni, persistenza, permessi e riserva restano documentati nelle schede e negli ADR; non occorre ripeterne la scelta per le attività successive. La chiusura di TSK-05 consegue alla PR #19 approvata e integrata in `5cdd4c1`; review conclusiva, parent, identità dell’albero ed evidenze Windows/Linux sono nella [scheda](tasks/TSK-05-react-base-local-login.md#chiusura-documentale--10-dicembre-2026). Prima dell’integrazione della relativa PR documentale la registrazione di chiusura è proposta; con l’integrazione diventa corrente, senza ulteriori PR di stato.

Storico: prima della presa in carico di TSK-04 servivano incaricato e revisore concordati, scheda, contratto REST fra Produzione e Magazzino, persistenza e dati simulati del Magazzino, criteri per conflitti, fallimenti e permessi. Queste condizioni sono state soddisfatte con la preparazione integrata tramite le PR #14 e #15.

Nella fase 5 della [sequenza](project-sequence.md#5--interfaccia-e-ci), il prossimo risultato da preparare è TSK-06: modulo e dettaglio della commessa nel browser, nei limiti del contratto/API di TSK-03 e sulla base React di TSK-05. Occorrono scheda, assegnazioni e criteri prima di dichiararla Pronta. ReturnPath e status HTTP effettivo restano seguiti TSK-06; engines/engine-strict e valutazione react-hooks restano TSK-07, soltanto menzionata. TSK-05 non coincide con l’incremento T05 della tabella, dedicato a Qualità: non chiude l’intera fase 5 né il verticale T07. Ogni task realizza un risultato circoscritto; frontend, CI e altri servizi richiedono le rispettive attività concordate.

## Verifica progressiva
Per ogni incremento: criterio osservabile nella scheda, verifiche appropriate, istruzioni riproducibili e revisione dell'altro membro.
Prima della demo: percorso conforme, rilavorazione, conflitto materiali, fermo/ripristino, accesso negato, dipendenza indisponibile ed evento duplicato.
Allineare [matrice requisiti](requirements/README.md), architettura e presentazione a ciò che è realmente dimostrabile.

## Integrazione del piano — 2 dicembre 2026

La [sequenza illustrata](project-sequence.md) dettaglia il percorso in dieci fasi, numerate da 1 a 10, con i task TSK-01–TSK-20 nell'ordine di lavoro. I numeri delle fasi descrivono lo schema; T00–T08 restano gli incrementi generali della tabella e TSK identifica i task. Stato e responsabilità correnti appartengono al registro, anche mentre una PR è ancora in revisione.

Il frontend cresce durante gli incrementi: percorsi e mockup nella fase 1; base React, commessa e riserva nel browser nella fase 5, dopo le rispettive API; lavorazioni, qualità e macchine nelle fasi 6–7. La fase 8 completa login esterni, percorsi e verifiche dell'intera webapp. Ogni attività frontend deve avere una propria scheda: non amplia implicitamente un task backend già assegnato.

Dalle fasi 03–04 proponiamo build/test automatici sulle PR e su main, con GitHub Actions, e prove PostgreSQL reale per il primo caso persistente, valutando Testcontainers. Immagini e avvio integrato crescono con i componenti disponibili; l'integrazione non attende la fine di tutto il dominio. Le scelte concrete richiedono le attività pertinenti.

La [ricognizione del corso](course-updates/2026-12-02.md) documenta Kubernetes completo, CI/CD, livelli di test e osservabilità. Questa resta un possibile plus da concordare. La dipendenza di TSK-03 dal bootstrap è soddisfatta; restano scheda, incaricato, revisore, dati, contratto, migrazioni e permessi da concordare. Il piano documentale non la sblocca.
