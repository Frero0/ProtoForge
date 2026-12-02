---
stato: piano-incrementi
aggiornato: 2026-12-02
---
# Piano degli incrementi

Gli identificativi T00–T08 ordinano gli obiettivi generali. Non sono numeri di issue o task. La [sequenza illustrata](project-sequence.md) li spiega con le fasi 00–10 della mappa; il [registro](tasks/BOARD.md) conserva assegnazioni e stato effettivo, e le schede definiscono l'ambito autorizzato.

| Incremento | Obiettivo | Criterio di uscita | Riferimenti |
| --- | --- | --- | --- |
| T00 | Contesto documentale condiviso | Istruzioni, indice, requisiti, fonti e ADR accessibili al team | Fase 00; context/INDEX.md |
| T01 | Ambiente e decisioni comuni | Inventari e versioni accettate; differenze e limiti registrati | Fasi 01–02; TSK-01, ADR-0003 |
| T02 | Primo servizio costruibile | Produzione, sicurezza tecnica e build riproducibili sui due PC | Fase 03; TSK-02 |
| T03 | Primo caso d'uso locale | Commessa persistente, migrazioni e permessi verificati; primo percorso frontend collegato tramite attività coordinata | Fase 04; TSK-03 per backend e Postman; task frontend da definire |
| T04 | Riserva materiali REST | Riserva consistente fra Produzione e Magazzino; esito visibile e fallimenti trattati | Fase 05; TSK-04 |
| T05 | Completamento e qualità | Eventi, verifiche e rilavorazione dello stesso pezzo; stati osservabili nell'interfaccia | Fase 06; attività da assegnare |
| T06 | Fermo e ripristino | US03 con decisioni umane, lavori coinvolti ed eventi vecchi/duplicati trattati | Fase 07; attività da assegnare |
| T07 | Verticale completo | Frontend, ingress, provider esterni, ruoli e quattro servizi in Compose production mode; percorsi completi verificati | Fase 08; chiude lavori introdotti progressivamente |
| T08 | Addizionali per l'obiettivo di voto pieno | Comunicazione ulteriore, Kubernetes/Minikube e servizio terzo utile, con evidenze separate | Fase 09; gRPC candidato, A03 da scegliere |

La fase 10 della sequenza prepara la dimostrazione di tutti gli incrementi. Non introduce un nuovo incremento di dominio.

## Lavori coordinati durante gli incrementi

Il frontend parte dai percorsi e dai mockup, poi da scelta degli strumenti e struttura delle pagine. Cresce con commessa, materiali, qualità e manutenzione; T07 ne conclude l'integrazione. Queste attività richiedono task circoscritti: non ampliano implicitamente le schede backend già assegnate.

La CI viene proposta dalle fasi 03–04: build e test automatici sulle pull request e su main, poi immagini versionate quando introdotte. GitHub Actions e Testcontainers per le prove PostgreSQL sono proposte da dettagliare nelle attività pertinenti, senza dichiararle già implementate.

Il primo avvio integrato dei componenti disponibili va verificato durante la crescita del verticale, senza aspettare la fine di tutti i servizi. Configurazioni e istruzioni devono distinguere comodità locali e deploy finale.

## Condizioni per procedere

TSK-02 deve soddisfare prove richieste, revisione e integrazione prima di sbloccare TSK-03. La scheda TSK-03 dovrà definire incaricato, revisore, contratto iniziale, dati, migrazioni e verifiche su PostgreSQL e permessi. Le versioni accettate restano quelle degli ADR.

Per ogni incremento servono criteri osservabili, evidenze appropriate e revisione dell'altro componente. Prima della demo: percorso conforme, rilavorazione, conflitto materiali, fermo/ripristino, accesso negato, dipendenza indisponibile ed evento duplicato.

## Corso, addizionali e plus

La [ricognizione del 2 dicembre](course-updates/2026-12-02.md) documenta aggiornamenti e limiti. Le linee guida distinguono i tre addizionali dai plus: outbox/SAGA, streaming, Redis, osservabilità e altre estensioni richiedono decisioni motivate. Kafka, 2PC e gli strumenti che non hanno un ruolo utile nel verticale possono essere preparati attraverso esercitazioni sugli esempi ufficiali.

Aggiornare [matrice requisiti](requirements/README.md), architettura e presentazione secondo ciò che è realmente dimostrabile. Prima del task successivo verificare eventuali nuovi materiali Moodle; il piano non certifica ogni spiegazione orale né anticipa contenuti futuri.

