---
stato: primo-incremento-definito
aggiornato: 2026-12-20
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
| TSK-03 | Prima commessa persistita e Postman | Federico | Davide | Conclusa | Criteri verificati Linux/Windows; PR #9 e chiusura documentale PR #10 approvate e integrate | [Scheda](TSK-03-first-persistent-work-order.md) |
| TSK-04 | Magazzino e riserva materiali REST | Federico | Davide | Conclusa | Criteri verificati Linux/Windows; PR #16 approvata e integrata; chiusura documentale PR #17 integrata in `376ef70` (unico parent `ce75434`) | [Scheda](TSK-04-material-reservations.md) |
| TSK-05 | Base React con navigazione, client API e login locale | Davide | Federico | Conclusa | Evidenze Windows/Linux e ricontrollo conclusivo di Federico su 4c0fe70; PR #19 integrata in 5cdd4c1, unico parent e albero verificati. Decorrenza della registrazione sotto | [Scheda](TSK-05-react-base-local-login.md) |
| TSK-06 | Modulo e dettaglio della commessa nel browser | Davide | Federico | Conclusa | Evidenze Windows/Linux e review finale su b9af9f1; PR #22 integrata in c61cc9a, unico parent e0aa453 e albero identico verificati. Decorrenza della registrazione sotto | [Scheda](TSK-06-work-order-form-detail.md) |
| TSK-07 | Build e test automatici su pull request e main | Federico | Davide | Conclusa | Evidenze CI, Linux e Windows; PR #26 approvata da Davide su 9172cb6 e integrata in 49d1e41, unico parent eb7a7c3 e albero identico verificati; run su main verde e ruleset di main attivo. Decorrenza della registrazione nella scheda | [Scheda](TSK-07-ci-pipeline.md) |
| TSK-08 | Richiesta, esito e rilascio della riserva nel browser | Davide | Federico | Conclusa | PR #28 approvata su a2a6777 e integrata in 8c43688; unico parent e albero verificati, evidenze Windows e Linux nella scheda. Conclusa decorre dall’integrazione di questa registrazione documentale | [Scheda](TSK-08-material-reservation-ui.md) |
| TSK-09 | Pianificazione e completamento delle lavorazioni | Federico | Davide | Conclusa | PR #33 approvata su 0d58d26 e integrata in 2004646; unico parent e0e10e6 e albero identico verificati, ci su main verde, evidenze Linux e Windows nella scheda. Conclusa decorre dall’integrazione di questa registrazione documentale | [Scheda](TSK-09-pianificazione-lavorazioni.md) |
| TSK-10 | Servizio Qualità ed eventi di completamento ed esito | Federico | Davide | In revisione | TSK-03, TSK-04 e TSK-09 Concluse; ADR-0008 Accettata il 19 dicembre, preparazione integrata con PR #35 in 9dfc0cf. Implementazione su `feat/tsk-10-qualita-eventi` da 9dfc0cf nella [PR #36](https://github.com/Frero0/ProtoForge/pull/36): prova grafica Linux e prova Windows di Davide registrate nella scheda; correzioni della review del 20 dicembre in attesa di nuova revisione | [Scheda](TSK-10-qualita-eventi.md) |

Per TSK-08, responsabile e autore Davide, revisore Federico: eccezione specifica all’accordo operativo del 2 dicembre concordata il 13 dicembre 2026. La [chiusura documentale](TSK-08-material-reservation-ui.md#chiusura-documentale--15-dicembre-2026) registra l’applicativo approvato e integrato con PR #28. Prima dell’integrazione della relativa PR documentale Conclusa è proposta; con l’integrazione diventa corrente senza PR di stato successive. Evidenze Windows, automatiche Linux e conferme personali di Federico restano distinte nella scheda. Nessun task successivo è assegnato o avviato da questa registrazione.

Per TSK-09, responsabile e autore Federico, revisore Davide, secondo l’accordo operativo del 2 dicembre. La [chiusura documentale](TSK-09-pianificazione-lavorazioni.md#chiusura-documentale--19-dicembre-2026) registra l’applicativo approvato e integrato con PR #33. Prima dell’integrazione della relativa PR documentale Conclusa è proposta; con l’integrazione diventa corrente senza PR di stato successive. Le responsabilità previste per TSK-10 e TSK-11 sono nella [sequenza](../project-sequence.md#6--lavorazioni-e-qualità) finché quei task non hanno una riga; nessun task successivo è assegnato o avviato da questa registrazione.

Per TSK-10, responsabile e autore Federico, revisore Davide, secondo l’accordo operativo del 2 dicembre. La [preparazione](TSK-10-qualita-eventi.md) introduce riga e scheda: prima della sua integrazione la registrazione è proposta; con l’integrazione TSK-10 diventa Pronta, senza PR di stato successive. L’accordo del team del 19 dicembre è registrato nell’[ADR-0008](../adr/0008-qualita-eventi-proposta.md#accordo-del-team-del-19-dicembre-2026).

Per TSK-05, i nominativi sopra costituiscono l’eccezione specifica all’accordo operativo del 2 dicembre; decisioni tecniche e ambito sono accettati nell’[accordo del 9 dicembre](../adr/0006-base-frontend-proposta.md#accordo-del-team-del-9-dicembre-2026). Storico della preparazione: la conferma di Federico è avvenuta nella review della PR #18, approvata e integrata in d5eb9ae; da quell’integrazione decorreva Pronta, senza PR di stato successive. L’installazione Node/npm è il primo passo della presa in carico su ciascun PC, non una condizione di Pronta. TSK-07, responsabile Federico e revisore Davide, ha scheda e riga introdotte dalla propria preparazione, separata dalla PR #18; decorrenza di Pronta nella riga e nella scheda.

La chiusura di TSK-05 è registrata nella [sezione di chiusura](TSK-05-react-base-local-login.md#chiusura-documentale--10-dicembre-2026), conseguentemente alla PR #19 approvata e integrata. Prima dell’integrazione della relativa PR documentale, la registrazione Conclusa è proposta; con l’integrazione diventa corrente, senza ulteriori PR di stato.

La chiusura di TSK-06, responsabile Davide e revisore Federico, è registrata nella [sezione di chiusura](TSK-06-work-order-form-detail.md#chiusura-documentale--13-dicembre-2026), conseguentemente alla [PR #22](https://github.com/Frero0/ProtoForge/pull/22) approvata da Federico su b9af9f1 e integrata in c61cc9a. Unico parent e0aa453 e identità dell’albero rispetto all’head approvato verificati; storia, evidenze Windows/Linux e limiti restano nella scheda. Prima dell’integrazione della relativa PR documentale, la registrazione Conclusa è proposta; con l’integrazione diventa corrente, senza PR di stato successive. La fase 5 prosegue con le attività previste dalla sequenza.

Le scadenze non sono ancora fissate. Qualità, manutenzione, frontend successivo a TSK-05, sicurezza e infrastruttura restano nella roadmap; assegnare attività circoscritte quando le dipendenze sono note.
Il responsabile coordina il proprio compito; la revisione è reciproca.

Il prerequisito di avvio di TSK-03 è stato soddisfatto con la PR #7. Le PR #9 e [#10](https://github.com/Frero0/ProtoForge/pull/10) sono approvate e integrate: la registrazione Conclusa di TSK-03 è effettiva su main. Commit, parent, contenuti ed evidenze sono nella scheda. Il piano delle fasi successive è nella [sequenza](../project-sequence.md) (PR #12, che sostituisce la PR #8 chiusa): TSK-06–TSK-23 vi compaiono come scomposizione pianificata e diventano righe del registro solo quando vengono definite; TSK-05 è formalizzata nella riga sopra, con Pronta decorrente dall’integrazione della preparazione PR #18 in d5eb9ae; prima di quel merge la registrazione era proposta. La preparazione di TSK-04 è approvata e integrata tramite [PR #14](https://github.com/Frero0/ProtoForge/pull/14); le evidenze di sblocco sono nella scheda. La consegna applicativa è approvata e integrata con la [PR #16](https://github.com/Frero0/ProtoForge/pull/16) nel commit `ce75434ccd5a79eb568dc2f0b2fbbafc03ad5504`. La registrazione Conclusa del branch `docs/tsk-04-chiusura` è integrata tramite [PR #17](https://github.com/Frero0/ProtoForge/pull/17) in `376ef7018d79bdaa5687cb3580517c739435d298`, con unico parent `ce75434ccd5a79eb568dc2f0b2fbbafc03ad5504`. Evidenze, verifica del merge e limiti sono nella scheda. I nominativi di TSK-04 sono confermati dall’accordo del 5 dicembre registrato nell’[ADR-0005](../adr/0005-riserva-materiali-proposta.md#accordo-del-team-del-5-dicembre-2026): Federico approva la preparazione corretta e conferma anche l’accettazione di Davide. Questa registrazione deriva dalla conferma esplicita, non dal solo rapporto tecnico.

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
