---
stato: preparazione
aggiornato: 2026-11-27
---
# Piano degli incrementi

Gli identificativi seguenti ordinano il piano; non sono numeri di issue già aperte. Le assegnazioni e lo stato esecutivo appartengono al [registro attività](tasks/BOARD.md); ogni scheda descrive un risultato circoscritto.

| Incremento | Obiettivo | Criterio di uscita | Stato |
| --- | --- | --- | --- |
| T00 | Contesto documentale condiviso | Istruzioni, indice, requisiti, fonti, ADR e agenda disponibili | Completato come documentazione |
| T01 | Decisioni di avvio | Esito della chiamata registrato, versioni verificate, ADR-0002 aggiornato, primo task concordato | Da svolgere |
| T02 | Primo servizio costruibile | Produzione con build ripetibile, configurazione minima, sicurezza prevista e avvio verificato su entrambe le macchine | Proposto |
| T03 | Primo caso d'uso locale | Creazione/lettura della commessa con persistenza, migrazioni e verifiche dei permessi concordati | Proposto |
| T04 | Riserva materiali REST | Produzione e Magazzino collaborano; conflitti e fallimenti trattati; contratto esplicito | Proposto |
| T05 | Completamento e qualità | Produzione e Qualità scambiano eventi; rilavorazione dello stesso pezzo e deduplicazione verificate | Proposto |
| T06 | Fermo e ripristino | Manutenzione e Produzione realizzano US03 con decisioni umane e gestione di eventi vecchi/duplicati | Proposto |
| T07 | Verticale completo | Frontend, ingress, provider esterni, ruoli e quattro servizi in Compose production mode; demo dei percorsi e dei fallimenti | Da pianificare nel dettaglio |
| T08 | Addizionali concordati | Ulteriore comunicazione, Kubernetes e servizio terzo utile, se scelti come obiettivo; evidenze per ciascuno | Da decidere |

La configurazione della sicurezza inizia con T02 e cresce nei task successivi; T07 chiude l'integrazione completa. Frontend e infrastruttura possono procedere in attività parallele con contratti stabili, ciascuna su un checkout separato.

## Condizioni prima del primo prompt applicativo
Confermare ambito, strumenti, proprietà dei dati iniziali, dati simulati e comportamento di autenticazione/autorizzazione atteso.
Un prompt non deve costruire in un unico passaggio tutti i servizi e il frontend.
T02 può includere le dipendenze minime concordate per avviare e verificare il primo servizio; non deve presentare il verticale come già realizzato.

## Verifica progressiva
Per ogni incremento: criterio osservabile nella scheda, verifiche appropriate, istruzioni riproducibili e revisione dell'altro membro.
Prima della demo: percorso conforme, rilavorazione, conflitto materiali, fermo/ripristino, accesso negato, dipendenza indisponibile ed evento duplicato.
Allineare [matrice requisiti](requirements/README.md), architettura e presentazione a ciò che è realmente dimostrabile.
