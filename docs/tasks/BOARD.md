---
stato: avvio-ambienti
aggiornato: 2026-11-27
---
# Registro delle attività

Fonte delle assegnazioni: [verbale](../meetings/2026-11-27-verbale.md). TSK-01 è assegnato a entrambi; le due sottoattività separano le evidenze locali senza introdurre ruoli globali.
Questo registro è autorevole per responsabilità e stato; le schede contengono obiettivi, dipendenze e verifiche.
Gli incrementi T00–T08 della [roadmap](../roadmap.md) sono obiettivi più ampi.

| ID | Tema | Responsabile | Revisore | Stato | Dipendenze | Scheda |
| --- | --- | --- | --- | --- | --- | --- |
| TSK-01 | Confronto ambienti e versioni | Federico e Davide | Reciproca | Pronta per gli inventari; sintesi finale da chiudere | TSK-01-FE e TSK-01-DA per la chiusura | [Scheda comune](TSK-01-ambiente.md) |
| TSK-01-FE | Inventario ambiente Federico | Federico | Davide | Bloccata: rilievo sul PC da eseguire; vedi scheda | Accesso al proprio clone; le assenze si registrano | [Scheda](TSK-01-FE-ambiente.md) |
| TSK-01-DA | Inventario ambiente Davide | Davide | Federico | Pronta | Accesso al proprio clone; le assenze si registrano | [Scheda](TSK-01-DA-ambiente.md) |
| TSK-02 | Bootstrap Produzione | Da concordare | Altro componente, dopo assegnazione | Bloccata | Chiusura TSK-01; versione Spring risolta; smoke di sicurezza definito | Da completare prima della presa in carico |
| TSK-03 | Prima commessa persistita e Postman | Da concordare | Altro componente, dopo assegnazione | Bloccata | TSK-02; contratto e dati iniziali concordati | Da completare prima della presa in carico |
| TSK-04 | Riserva materiali REST | Da assegnare | Da assegnare | Bloccata | Contratto Produzione/Magazzino e persistenza | Da creare |

Le scadenze non sono ancora fissate. Qualità, manutenzione, frontend, sicurezza e infrastruttura restano nella roadmap; assegnare attività circoscritte quando le dipendenze sono note.
Il responsabile coordina il proprio compito; la revisione è reciproca.

## Stati
- Proposta: ambito o assegnazione incompleti.
- Bloccata: manca una decisione, dipendenza o condizione indicata.
- Pronta: incaricato, revisore, scheda, branch/base, criteri e dipendenze definiti.
- In corso: presa in carico e piano annotati.
- In revisione: modifiche ed evidenze disponibili, integrazione pendente.
- Conclusa: criteri verificati, revisione e integrazione effettuate.

Aggiornare dal remoto prima della presa in carico; il clone locale non è un lock.
Ogni sottoattività TSK-01 modifica il proprio inventario e la propria scheda. Stato del registro: aggiornare solo la propria riga; STATE e versioni comuni si consolidano nella chiusura di TSK-01, evitando due modifiche simultanee alla configurazione.
Le issue opzionali rimandano alla scheda senza duplicarne lo stato.
