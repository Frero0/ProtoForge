---
stato: corrente
aggiornato: 2026-12-06
---
# Stato corrente

## Fase
[TSK-01](../docs/tasks/TSK-01-ambiente.md) conclusa tramite PR #1/#2/#3; [TSK-02](../docs/tasks/TSK-02-bootstrap-production.md) conclusa e verificata Linux/Windows tramite PR #4. Roadmap e sequenza integrate con PR #5; preparazione TSK-03 approvata e integrata con PR #7.
[TSK-03](../docs/tasks/TSK-03-first-persistent-work-order.md) **Conclusa**: applicativo e consolidamento integrati con PR #9 nel commit `cde258bf430dafb60efe96b0edeee51f60d67800`; registrazione della chiusura approvata e integrata con [PR #10](https://github.com/Frero0/ProtoForge/pull/10) nel commit `f21074ea8f27b6070abb5d9107e4a3abeeda47a0`. Parent e contenuti di entrambi gli squash verificati rispetto agli head approvati. Evidenze Linux/Windows e review restano nella scheda.
Schema delle fasi ridisegnato e integrato con [PR #12](https://github.com/Frero0/ProtoForge/pull/12): dieci fasi e TSK-01–TSK-20 nella [sequenza](../docs/project-sequence.md); TSK-05–TSK-20 restano scomposizione pianificata da formalizzare nel registro. PR #8 chiusa e sostituita dalla #12.

## Decisioni consolidate
[ADR-0001](../docs/adr/0001-contesto-e-collaborazione.md): contesto nel clone, main come base, branch per attività e PR su main. Ogni responsabile coordina il proprio task; revisione reciproca.
[ADR-0002](../docs/adr/0002-struttura-backend-proposta.md): monorepo con Produzione, Magazzino, Qualità e Manutenzione; strati domain/application/infrastructure/api; Maven con Wrapper; PostgreSQL con quattro database e utenti distinti; REST e RabbitMQ; Nginx e Compose; Spring Security/JWT e disegno finale Keycloak/OIDC con Google e GitHub.
PR2 di riferimento: ultima versione avanzata (SRC-03), Giovanni per manutenzione.
Obiettivo: voto pieno per incrementi, prima i requisiti imprescindibili; addizionali da dettagliare. Outbox/SAGA restano plus successivi.
[ADR-0003](../docs/adr/0003-versioni-bootstrap-proposta.md): versioni comuni applicate senza variazioni arbitrarie; Wrapper, integrità della distribuzione e plugin effettivi verificati sui due PC in TSK-02. Le patch Java effettive restano documentate nelle evidenze.
[ADR-0004](../docs/adr/0004-persistenza-prima-commessa-proposta.md): accettati persistenza PostgreSQL/JPA, migrazioni Flyway, Testcontainers e [contratto/dataset della prima commessa](../contracts/production/README.md). Accordo esplicito del team registrato nella decisione; compatibilità e funzionamento verificati in TSK-03 con evidenze Linux e Windows nella scheda.
[ADR-0005](../docs/adr/0005-riserva-materiali-proposta.md#accordo-del-team-del-5-dicembre-2026): decisioni della riserva, contratto/dataset e criteri accettati il 5 dicembre sulla conferma esplicita di Federico anche per Davide; nominativi confermati nel registro. Preparazione approvata e integrata tramite [PR #14](https://github.com/Frero0/ProtoForge/pull/14); evidenze di revisione e merge nella scheda.
Postman accompagna le API effettive secondo le [convenzioni](../docs/testing/postman.md).

## Questioni aperte
- La dicitura “gRPC/rabbit” nel verbale va precisata: RabbitMQ è già nel nucleo, mentre A01 richiede un meccanismo ulteriore. gRPC è il candidato da definire su un'interazione motivata.
- A03: servizio terzo non visto a lezione ancora da scegliere; non risulta deliberato dal verbale e non si conta automaticamente Keycloak. La milestone della PR2 cita lo spike dei servizi esterni: candidato da individuare prima del 18 dicembre.
- **PR2 prenotata venerdì 18 dicembre 2026, 11–13, slot 8** (10 minuti, template della sezione Moodle PR2); fonte nella [ricognizione del 4 dicembre](../docs/course-updates/2026-12-04.md). Lezioni previste fino all'11 gennaio.
- Framework frontend ancora da scegliere nel task pertinente. La CI va delimitata e pianificata separatamente.
- Corso: ultimo controllo Moodle autenticato il [4 dicembre](../docs/course-updates/2026-12-04.md). Da ricontrollare la sintesi CI/CD promessa e i nuovi materiali dopo le prossime lezioni.

## Prossima azione
[TSK-04](../docs/tasks/TSK-04-material-reservations.md), fase 4 · Magazzino e riserva, è **Pronta** nel [registro](../docs/tasks/BOARD.md): accordi e nominativi confermati, revisione finale approvata e preparazione integrata su main. La futura presa in carico partirà da main aggiornato con piano e base applicativa registrati nella scheda. Nessuna implementazione o avvio svolto in questo aggiornamento.
In parallelo preparare la PR2 del 18 dicembre nei rispettivi ambiti. La ricognizione completa Moodle resta il 4 dicembre; l'acquisizione Legacy del 5 dicembre riferita nel dossier non è un nuovo controllo completo. Main locale di Federico aggiornato con fast-forward allo squash della PR #14 (`74739496934627c81a42afbd5b0c70fc3ff57896`); file Postman, branch e worktree preesistenti conservati. L'allineamento del PC di Davide non è attestato qui.
