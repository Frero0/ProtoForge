---
stato: primo-incremento-definito
aggiornato: 2026-12-02
---
# Registro delle attività

Fonte iniziale delle assegnazioni: [verbale](../meetings/2026-11-27-verbale.md). TSK-01 è assegnato a entrambi; le due sottoattività separano le evidenze locali. Accordo operativo del 2 dicembre 2026: Federico realizza le attività di sviluppo e Davide le revisiona, salvo diverso accordo registrato nella riga pertinente. L'accordo tecnico di TSK-03 è registrato nell'ADR-0004.
Questo registro è autorevole per responsabilità e stato; le schede contengono obiettivi, dipendenze e verifiche.
Gli incrementi T00–T08 della [roadmap](../roadmap.md) sono obiettivi più ampi.

| ID | Tema | Responsabile | Revisore | Stato | Dipendenze | Scheda |
| --- | --- | --- | --- | --- | --- | --- |
| TSK-01 | Confronto ambienti e versioni | Federico e Davide | Reciproca | Conclusa | Inventari e sintesi integrati; verifiche applicative trasferite a TSK-02 | [Scheda comune](TSK-01-ambiente.md) |
| TSK-01-FE | Inventario ambiente Federico | Federico | Davide | Conclusa | Accesso al proprio clone; le assenze si registrano | [Scheda](TSK-01-FE-ambiente.md) |
| TSK-01-DA | Inventario ambiente Davide | Davide | Federico | Conclusa | Accesso al proprio clone; le assenze si registrano | [Scheda](TSK-01-DA-ambiente.md) |
| TSK-02 | Bootstrap Produzione | Federico | Davide | Conclusa | Prove Linux/Windows completate; PR #4 approvata e integrata su main; evidenze nella scheda | [Scheda](TSK-02-bootstrap-production.md) |
| TSK-03 | Prima commessa persistita e Postman | Federico | Davide | In revisione | TSK-02 conclusa; ADR-0004, contratto e dataset concordati; presa in carico dal main contenente la preparazione approvata e integrata tramite PR #7 | [Scheda](TSK-03-first-persistent-work-order.md) |
| TSK-04 | Riserva materiali REST | Da assegnare | Da assegnare | Bloccata | Contratto Produzione/Magazzino e persistenza | Da creare |

Le scadenze non sono ancora fissate. Qualità, manutenzione, frontend, sicurezza e infrastruttura restano nella roadmap; assegnare attività circoscritte quando le dipendenze sono note.
Il responsabile coordina il proprio compito; la revisione è reciproca.

Il passaggio di TSK-03 a Pronta è operativo soltanto sul main contenente la preparazione revisionata e integrata. Il branch documentale della PR #7 non è una base applicativa autorizzata; finché la PR è aperta, non iniziare l'implementazione.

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
