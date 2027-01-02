---
stato: fase-8-completata
aggiornato: 2027-01-01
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
| T05 | Completamento e qualità | Produzione e Qualità scambiano eventi; rilavorazione dello stesso pezzo e deduplicazione verificate | Completato tramite TSK-09/PR #33 in 2004646, TSK-10/PR #36 in 6f96e8f e schermate di TSK-11/PR #39 in 7d1beb5; evidenze Linux/Windows nelle schede |
| T06 | Fermo e ripristino | Manutenzione e Produzione realizzano US03 con decisioni umane e gestione di eventi vecchi/duplicati | Completato tramite TSK-12/PR #42 in c2fa7af e schermate di TSK-13/PR #45 in 5ffebbf; evidenze Linux nelle schede, Windows non provato |
| T07 | Verticale completo | Frontend, ingress, provider esterni, ruoli e quattro servizi in Compose production mode; demo dei percorsi e dei fallimenti | Completato: base React e accesso locale integrati tramite TSK-05/PR #19; commessa nel browser integrata tramite TSK-06/PR #22 in c61cc9a; riserva nel browser integrata con TSK-08/PR #28 in 8c43688; lavorazioni, verifiche e rilavorazione nel browser integrate con TSK-11/PR #39 in 7d1beb5; fermi, ripristini e ripianificazione nel browser integrati con TSK-13/PR #45 in 5ffebbf; provider esterni, rinnovo e uscita integrati con TSK-14/PR #49 in bf62257; ingresso e stack production integrati con TSK-15/PR #52 in 5575915 e PR #54 in 9ff6dd3, con percorsi e guasti eseguiti sullo stack completo; evidenze Linux/Windows e limiti nelle schede. La dimostrazione finale è TSK-20 |
| T08 | Addizionali per obiettivo voto pieno e tecnologie del corso | Ulteriore comunicazione, Kubernetes e servizio terzo utile; osservabilità, resilienza, Kafka/Redis e transazioni distribuite (TSK-19, TSK-21–TSK-23); evidenze per ciascuno | Obiettivo confermato; ulteriore comunicazione definita con gRPC nell'[ADR-0012](adr/0012-comunicazione-grpc-proposta.md), in realizzazione con [TSK-16](tasks/TSK-16-comunicazione-grpc.md); A03 da scegliere; TSK-19 e TSK-21–TSK-23 pianificati dalla regola del 15 dicembre; ordine e plus decisi il [26 dicembre](#ordine-dei-task-restanti--26-dicembre-2026) |

La configurazione della sicurezza inizia con T02 e cresce nei task successivi; T07 chiude l'integrazione completa. Frontend e infrastruttura possono procedere in attività parallele con contratti stabili, ciascuna su un checkout separato.

## Condizioni per il prossimo incremento applicativo
TSK-01–TSK-15 sono concluse nella registrazione corrente secondo il [registro](tasks/BOARD.md). TSK-05–TSK-08 completano i rispettivi risultati di base React/login, commessa nel browser, CI e riserva nel browser; da soli non chiudono il verticale T07. La [chiusura TSK-08](tasks/TSK-08-material-reservation-ui.md#chiusura-documentale--15-dicembre-2026) consegue alla PR #28 approvata e integrata in 8c43688: evidenze attribuite, parent e albero verificati nella scheda. La [chiusura TSK-09](tasks/TSK-09-pianificazione-lavorazioni.md#chiusura-documentale--19-dicembre-2026) consegue alla PR #33 approvata e integrata in 2004646: completa in Produzione la prima parte di T05. La [chiusura TSK-10](tasks/TSK-10-qualita-eventi.md#chiusura-documentale--22-dicembre-2026) consegue alla PR #36 approvata e integrata in 6f96e8f: aggiunge servizio Qualità, eventi e rilavorazione tramite API. La [chiusura TSK-11](tasks/TSK-11-schermate-lavorazioni-qualita.md#chiusura-documentale--23-dicembre-2026) consegue alla PR #39 approvata e integrata in 7d1beb5: porta lavorazioni, verifiche e rilavorazione nel browser e completa T05 e la fase 6. La [chiusura TSK-12](tasks/TSK-12-manutenzione-fermi.md#chiusura-documentale--26-dicembre-2026) consegue alla PR #42 verificata e integrata in c2fa7af: aggiunge servizio Manutenzione, fermi reali e ripianificazione tramite API. La [chiusura TSK-13](tasks/TSK-13-schermate-fermi-ripianificazione.md#chiusura-documentale--26-dicembre-2026) consegue alla PR #45 verificata e integrata in 5ffebbf: porta fermi, ripristini e ripianificazione nel browser e completa T06 e la fase 7. La [chiusura TSK-14](tasks/TSK-14-accesso-completo.md#chiusura-documentale--26-dicembre-2026) consegue alla PR #49 approvata e integrata in bf62257: aggiunge accesso con Google e GitHub, rinnovo e uscita. La [chiusura TSK-15](tasks/TSK-15-stack-production.md#chiusura-documentale--29-dicembre-2026) consegue alle PR #52 e #54 approvate e integrate in 5575915 e 9ff6dd3: aggiunge ingresso Nginx, immagini versionate e stack completo in Compose production, e completa T07 e la fase 8. Conclusa è proposta prima dell’integrazione della relativa PR documentale e corrente con essa, senza PR di stato successive. Le evidenze pregresse e le decisioni restano nelle rispettive schede e negli ADR.

Storico: prima della presa in carico di TSK-04 servivano incaricato e revisore concordati, scheda, contratto REST fra Produzione e Magazzino, persistenza e dati simulati del Magazzino, criteri per conflitti, fallimenti e permessi. Queste condizioni sono state soddisfatte con la preparazione integrata tramite le PR #14 e #15.

La [sequenza](project-sequence.md) orienta i risultati successivi. Segue [TSK-16](tasks/TSK-16-comunicazione-grpc.md), specifica della commessa letta con gRPC, che apre la fase 9 e gli addizionali di T08: stato e assegnazione nel [registro](tasks/BOARD.md). Restano i seguiti non bloccanti documentati nelle schede TSK-08, TSK-09, TSK-10, TSK-11, TSK-12, TSK-13, TSK-14 e TSK-15 e nella chiusura TSK-07; ogni nuovo incremento richiede una preparazione separata nel registro.

## Verifica progressiva
Per ogni incremento: criterio osservabile nella scheda, verifiche appropriate, istruzioni riproducibili e [revisione indipendente](tasks/README.md#revisione-indipendente).
Prima della demo: percorso conforme, rilavorazione, conflitto materiali, fermo/ripristino, accesso negato, dipendenza indisponibile ed evento duplicato.
Allineare [matrice requisiti](requirements/README.md), architettura e presentazione a ciò che è realmente dimostrabile.

## Tecnologie del corso — 15 dicembre 2026

Regola del team: ogni tecnologia o strumento che la docente mostra o usa a lezione sarà impiegato nel progetto, programmato in una fase successiva e non anticipato nel task in corso. Restano studio per l'orale i soli concetti senza strumento. La [sequenza](project-sequence.md#gli-altri-argomenti-del-corso) assegna a ogni tecnologia fase, task ed evidenza attesa; la [ricognizione del 15 dicembre](course-updates/2026-12-15.md) riporta l'esito del confronto con il piano. I nuovi TSK-21–TSK-23 confluiscono in T08 e, come gli altri task pianificati, diventano attività solo con la preparazione nel registro.

## Ordine dei task restanti — 26 dicembre 2026

L'obiettivo è la discussione nella sessione di gennaio/febbraio 2027; la data non è fissata. T07 è completo con TSK-14 e TSK-15; seguono i tre addizionali di T08, quindi le altre tecnologie del corso e la dimostrazione TSK-20. La successione esatta, con i motivi, è nell'[ordine di esecuzione](project-sequence.md#ordine-di-esecuzione); le decisioni di Federico sono nella [ricognizione del 26 dicembre](course-updates/2026-12-26.md#decisioni-di-federico-del-26-dicembre-2026).

## Integrazione del piano — 2 dicembre 2026

La [sequenza illustrata](project-sequence.md) dettaglia il percorso in dieci fasi, numerate da 1 a 10, con i task TSK-01–TSK-23; TSK-21–TSK-23 si svolgono nella fase 9, prima di TSK-20, e i numeri non indicano l'[ordine di esecuzione](project-sequence.md#ordine-di-esecuzione). I numeri delle fasi descrivono lo schema; T00–T08 restano gli incrementi generali della tabella e TSK identifica i task. Stato e responsabilità correnti appartengono al registro, anche mentre una PR è ancora in revisione.

Il frontend cresce durante gli incrementi: percorsi e mockup nella fase 1; base React, commessa e riserva nel browser nella fase 5, dopo le rispettive API; lavorazioni, qualità e macchine nelle fasi 6–7. La fase 8 completa login esterni, percorsi e verifiche dell'intera webapp. Ogni attività frontend deve avere una propria scheda: non amplia implicitamente un task backend già assegnato.

Dalle fasi 03–04 proponiamo build/test automatici sulle PR e su main, con GitHub Actions, e prove PostgreSQL reale per il primo caso persistente, valutando Testcontainers. Immagini e avvio integrato crescono con i componenti disponibili; l'integrazione non attende la fine di tutto il dominio. Le scelte concrete richiedono le attività pertinenti.

La [ricognizione del corso](course-updates/2026-12-02.md) documenta Kubernetes completo, CI/CD, livelli di test e osservabilità. L'osservabilità, allora possibile plus, è pianificata in TSK-19 secondo la regola del 15 dicembre. La dipendenza di TSK-03 dal bootstrap è soddisfatta; restano scheda, incaricato, revisore, dati, contratto, migrazioni e permessi da concordare. Il piano documentale non la sblocca.
