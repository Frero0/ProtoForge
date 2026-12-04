---
stato: corrente
aggiornato: 2026-12-04
---
# Stato corrente

## Fase
[TSK-01](../docs/tasks/TSK-01-ambiente.md) conclusa tramite PR #1/#2/#3; [TSK-02](../docs/tasks/TSK-02-bootstrap-production.md) conclusa e verificata Linux/Windows tramite PR #4. Roadmap e sequenza integrate con PR #5; preparazione TSK-03 approvata e integrata con PR #7.
[TSK-03](../docs/tasks/TSK-03-first-persistent-work-order.md) In revisione: prima commessa persistente realizzata su `feat/production-work-orders`, da main `16fa818601ad37dc8fe15f9bfd74e6612f8a85d2`. Prove Linux conservate ed evidenze Windows recepite dalle due review di Davide: la finale approva `60043621e3c5732ec2daa961ae8ce97f6b1607a0` e risolve le pendenze della prima. La [scheda](../docs/tasks/TSK-03-first-persistent-work-order.md#evidenze-windows-e-review-di-davide) distingue test, runner e conferme grafiche. La [PR #9](https://github.com/Frero0/ProtoForge/pull/9) resta draft: il nuovo head di solo consolidamento documentale richiede controllo finale prima dell’integrazione; nessun merge.

## Decisioni consolidate
[ADR-0001](../docs/adr/0001-contesto-e-collaborazione.md): contesto nel clone, main come base, branch per attività e PR su main. Ogni responsabile coordina il proprio task; revisione reciproca.
[ADR-0002](../docs/adr/0002-struttura-backend-proposta.md): monorepo con Produzione, Magazzino, Qualità e Manutenzione; strati domain/application/infrastructure/api; Maven con Wrapper; PostgreSQL con quattro database e utenti distinti; REST e RabbitMQ; Nginx e Compose; Spring Security/JWT e disegno finale Keycloak/OIDC con Google e GitHub.
PR2 di riferimento: ultima versione avanzata (SRC-03), Giovanni per manutenzione.
Obiettivo: voto pieno per incrementi, prima i requisiti imprescindibili; addizionali da dettagliare. Outbox/SAGA restano plus successivi.
[ADR-0003](../docs/adr/0003-versioni-bootstrap-proposta.md): versioni comuni applicate senza variazioni arbitrarie; Wrapper, integrità della distribuzione e plugin effettivi verificati sui due PC in TSK-02. Le patch Java effettive restano documentate nelle evidenze.
[ADR-0004](../docs/adr/0004-persistenza-prima-commessa-proposta.md): accettati persistenza PostgreSQL/JPA, migrazioni Flyway, Testcontainers e [contratto/dataset della prima commessa](../contracts/production/README.md). Accordo esplicito del team registrato nella decisione; compatibilità e funzionamento verificati in TSK-03 con evidenze Linux e Windows nella scheda.
Postman accompagna le API effettive secondo le [convenzioni](../docs/testing/postman.md).

## Questioni aperte
- La dicitura “gRPC/rabbit” nel verbale va precisata: RabbitMQ è già nel nucleo, mentre A01 richiede un meccanismo ulteriore. gRPC è il candidato da definire su un'interazione motivata.
- A03: servizio terzo non visto a lezione ancora da scegliere; non risulta deliberato dal verbale e non si conta automaticamente Keycloak.
- Framework frontend ancora da scegliere nel task pertinente. La CI va delimitata e pianificata separatamente.
- TSK-03: controllo del nuovo head documentale e integrazione PR #9 ancora pendenti; mantenere In revisione fino al merge e alla successiva chiusura documentale.
- Corso: ricontrollare eventuali nuove pubblicazioni Moodle con accesso autenticato rispetto alla ricognizione del 2 dicembre. Il controllo resta aperto e distinto dall’accettazione applicativa di TSK-03; nessuna scadenza fissata.

## Prossima azione
Davide controlla il nuovo head di consolidamento della PR #9 rispetto all’applicativo approvato. Dopo esito positivo sullo SHA finale, procedere ai ricontrolli remoti e allo squash vincolato a quello SHA secondo il [passaggio di consegne](../docs/tasks/TSK-03-first-persistent-work-order.md#consolidamento-documentale-del-4-dicembre-e-prossimo-controllo). Chiusura documentale, riallineamento separato PR #8 e preparazione solo documentale di TSK-04 seguono nell’ordine autorizzato; TSK-03 resta In revisione e PR #8 non è una sua dipendenza.
