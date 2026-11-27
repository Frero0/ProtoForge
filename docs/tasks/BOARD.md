---
stato: preparazione
aggiornato: 2026-11-27
---
# Registro delle attività

Questo file è autorevole per assegnazione e stato delle attività; le schede collegate definiscono il lavoro.
Gli incrementi T00–T08 della [roadmap](../roadmap.md) sono obiettivi più ampi; gli ID TSK identificano attività esecutive.
Non risultano ancora assegnazioni concordate. Le righe seguenti sono proposte da discutere, non incarichi già avviati.

| ID | Tema | Responsabile | Revisore | Stato | Dipendenze | Scheda |
| --- | --- | --- | --- | --- | --- | --- |
| TSK-01 | Ambienti locali e versioni del corso | Da assegnare | Da assegnare | Proposta | Disponibilità dei due ambienti | [Scheda](TSK-01-ambiente.md) |
| TSK-02 | Bootstrap Produzione | Da assegnare | Da assegnare | Bloccata | TSK-01; ADR tecnico accettato; perimetro/sicurezza fissati | Da creare dal modello |
| TSK-03 | Creazione/lettura commessa e collection Postman | Da assegnare | Da assegnare | Bloccata | TSK-02; contratto e dati iniziali accettati | Da creare dal modello |
| TSK-04 | Riserva materiali REST | Da assegnare | Da assegnare | Bloccata | Contratto concordato Produzione/Magazzino; persistenza | Da creare dal modello |

Qualità, manutenzione, frontend, sicurezza e infrastruttura restano nella roadmap; le loro attività verranno definite con confini verificabili.
Un tema può essere pianificato prima che sia sviluppabile, senza anticipare decisioni o dipendenze.

## Stati
- Proposta: ambito o assegnazione da completare.
- Bloccata: manca una decisione, una dipendenza o una condizione indicata.
- Pronta: responsabile, revisore, scheda, base/destinazione del branch, criteri e dipendenze definiti.
- In corso: presa in carico dal responsabile; piano annotato nella scheda.
- In revisione: modifiche e verifiche disponibili, revisione/integrazione pendenti.
- Conclusa: criteri verificati, revisione effettuata e modifiche integrate.

Prima di avviare il lavoro, aggiornare dal remoto e concordare la presa in carico; un clone locale non è un sistema di lock.
Nessun agente assegna attività al posto del team. Le issue opzionali collegano ID e scheda; non duplicano obiettivi o stato.
