---
stato: corrente
aggiornato: 2026-12-22
---
# Indice operativo

Leggere questo indice e [STATE](STATE.md) all'inizio di una sessione. Aprire poi solo le fonti necessarie al compito.

| Attività | Documenti da leggere | Risultato da aggiornare |
| --- | --- | --- |
| Orientamento | [README](../README.md), [STATE](STATE.md) | STATE solo se cambia la situazione |
| Requisiti e perimetro | [Requisiti](../docs/requirements/README.md), [US02](../docs/requirements/US02.md), [US03](../docs/requirements/US03.md) | Requisito interessato e matrice |
| Lessico e regole di dominio | [Glossario](../docs/domain/glossary.md), user story pertinente | Glossario o requisito |
| Confini e struttura backend | [Architettura](../docs/architecture.md), [ADR](../docs/adr/README.md) | ADR e sintesi architetturale |
| Primo servizio di Produzione | [TSK-02](../docs/tasks/TSK-02-bootstrap-production.md), [ADR-0003](../docs/adr/0003-versioni-bootstrap-proposta.md), [avvio](../docs/development.md), [prove Postman](../tools/postman/README.md) | Servizio, prove sui due PC e documentazione |
| Prima commessa persistente | [TSK-03](../docs/tasks/TSK-03-first-persistent-work-order.md), [ADR-0004](../docs/adr/0004-persistenza-prima-commessa-proposta.md), [contratto e dati dimostrativi](../contracts/production/README.md), [US02](../docs/requirements/US02.md) | TSK-03 Conclusa: prima API e chiusura integrate; evidenze Linux/Windows |
| Magazzino e riserva, fase 4 | [TSK-04](../docs/tasks/TSK-04-material-reservations.md), [ADR-0005 Accettato](../docs/adr/0005-riserva-materiali-proposta.md), [contratto e dataset concordati](../contracts/material-reservations/README.md), [US02](../docs/requirements/US02.md) | TSK-04: applicativo integrato con [PR #16](https://github.com/Frero0/ProtoForge/pull/16), evidenze Linux/Windows nella scheda; TSK-04 Conclusa, chiusura integrata con [PR #17](https://github.com/Frero0/ProtoForge/pull/17) in `376ef70` |
| Base React e login locale, fase 5 | [TSK-05](../docs/tasks/TSK-05-react-base-local-login.md), [ADR-0006 Accettata](../docs/adr/0006-base-frontend-proposta.md), [fonti preparatorie](SOURCES.md#preparazione-di-tsk-05-del-9-dicembre-2026) | TSK-05 Conclusa nella registrazione di [chiusura](../docs/tasks/TSK-05-react-base-local-login.md#chiusura-documentale--10-dicembre-2026), conseguente alla PR #19 integrata in 5cdd4c1; evidenze Windows/Linux e decorrenza nella scheda. Prossima preparazione: TSK-06 |
| Modulo e dettaglio commessa, fase 5 | [TSK-06](../docs/tasks/TSK-06-work-order-form-detail.md), [contratto e dataset TSK-03](../contracts/production/README.md), [ADR-0006 Accettata](../docs/adr/0006-base-frontend-proposta.md) | TSK-06 Conclusa nella registrazione di [chiusura](../docs/tasks/TSK-06-work-order-form-detail.md#chiusura-documentale--13-dicembre-2026), conseguente alla PR #22 approvata su b9af9f1 e integrata in c61cc9a; parent/albero verificati, evidenze Windows/Linux e decorrenza nella scheda |
| Integrazione continua, fase 5 | [TSK-07](../docs/tasks/TSK-07-ci-pipeline.md), [ADR-0003](../docs/adr/0003-versioni-bootstrap-proposta.md), [ADR-0004](../docs/adr/0004-persistenza-prima-commessa-proposta.md), [Sviluppo](../docs/development.md) | TSK-07 Conclusa nella registrazione di [chiusura](../docs/tasks/TSK-07-ci-pipeline.md#chiusura-documentale--14-dicembre-2026), conseguente alla PR #26 integrata in 49d1e41; run su main, ruleset di main ed evidenze CI/Linux/Windows nella scheda |
| Build, avvio e uso degli strumenti | [Sviluppo](../docs/development.md), [Collaborazione](../CONTRIBUTING.md) | Comandi riproducibili e convenzioni |
| Riserva materiali nel browser, fase 5 | [TSK-08](../docs/tasks/TSK-08-material-reservation-ui.md), [contratto e dataset TSK-04](../contracts/material-reservations/README.md), [ADR-0005](../docs/adr/0005-riserva-materiali-proposta.md), [ADR-0006](../docs/adr/0006-base-frontend-proposta.md) | TSK-08 Conclusa nella [registrazione di chiusura](../docs/tasks/TSK-08-material-reservation-ui.md#chiusura-documentale--15-dicembre-2026), corrente dall’integrazione della PR documentale e proposta prima; applicativo PR #28 integrato in 8c43688, evidenze Windows/Linux e limiti nella scheda. Segue TSK-09 |
| Pianificazione delle lavorazioni, fase 6 | [TSK-09](../docs/tasks/TSK-09-pianificazione-lavorazioni.md), [ADR-0007 Accettata](../docs/adr/0007-pianificazione-lavorazioni-proposta.md), [contratto e dataset](../contracts/work-planning/README.md), [contratto delle riserve](../contracts/material-reservations/README.md), [US02](../docs/requirements/US02.md) | TSK-09 Conclusa nella [registrazione di chiusura](../docs/tasks/TSK-09-pianificazione-lavorazioni.md#chiusura-documentale--19-dicembre-2026), corrente dall’integrazione della PR documentale e proposta prima; applicativo PR #33 integrato in 2004646, evidenze Linux/Windows e limiti nella scheda. Segue TSK-10 |
| Qualità ed eventi, fase 6 | [TSK-10](../docs/tasks/TSK-10-qualita-eventi.md), [ADR-0008 Accettata](../docs/adr/0008-qualita-eventi-proposta.md), contratti di [eventi](../contracts/events/README.md), [Qualità](../contracts/quality/README.md) ed [esiti e rilavorazione](../contracts/rework/README.md), [US02](../docs/requirements/US02.md) | TSK-10 Conclusa nella [registrazione di chiusura](../docs/tasks/TSK-10-qualita-eventi.md#chiusura-documentale--22-dicembre-2026), corrente dall’integrazione della PR documentale e proposta prima; applicativo PR #36 integrato in 6f96e8f, evidenze Linux/Windows e limiti nella scheda. Segue TSK-11, da preparare separatamente |
| Comprendere l'ordine del progetto | [Sequenza operativa](../docs/project-sequence.md), [Roadmap](../docs/roadmap.md) | Dipendenze e prossimo risultato |
| Pianificare un incremento | [Roadmap](../docs/roadmap.md), [Registro attività](../docs/tasks/BOARD.md), [Procedura](../docs/tasks/README.md) | Registro e scheda dell'attività |
| Svolgere un'attività assegnata | [Procedura](../docs/tasks/README.md), scheda dal [registro](../docs/tasks/BOARD.md), requisito e ADR collegati | Piano, evidenze e stato |
| Aggiornamenti Moodle e impatto sui task | [Ultima ricognizione: 15 dicembre](../docs/course-updates/2026-12-15.md), precedenti del [4 dicembre](../docs/course-updates/2026-12-04.md) e del [2 dicembre](../docs/course-updates/2026-12-02.md) | Nuove fonti, collocazione delle tecnologie in fase e task, limiti del controllo |
| Strumenti del corso e demo | [Ricognizione](../docs/course-tooling.md), [Postman](../docs/testing/postman.md) | Evidenze effettive, collection quando esistono API |
| Cercare una fonte originale | [SOURCES](SOURCES.md) | Riferimento/versione consultata |
| Esiti della chiamata di avvio | [Agenda](../docs/meetings/2026-11-27-agenda.md), [Verbale registrato](../docs/meetings/2026-11-27-verbale.md) | Verbale, ADR e attività pertinenti |

## Regole di navigazione
README orienta; STATE conserva il presente; gli ADR conservano le ragioni delle decisioni.
I requisiti descrivono risultati osservabili; i contratti, quando introdotti, descriveranno gli scambi tecnici.
La roadmap ordina gli incrementi; il registro attività conserva stato e assegnazioni, le schede contengono dettagli e criteri. Le eventuali issue sono collegamenti e discussioni, non un secondo registro.
Il verbale documenta ciò che viene effettivamente concordato e rimanda agli ADR, senza sostituirli.
Gli esempi ufficiali del corso sono riferimenti didattici e non costituiscono requisiti automatici di ProtoForge.
