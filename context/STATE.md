---
stato: corrente
aggiornato: 2026-12-04
---
# Stato corrente

## Fase
[TSK-01](../docs/tasks/TSK-01-ambiente.md) conclusa tramite PR #1/#2/#3; [TSK-02](../docs/tasks/TSK-02-bootstrap-production.md) conclusa e verificata Linux/Windows tramite PR #4. Roadmap e sequenza integrate con PR #5; preparazione TSK-03 approvata e integrata con PR #7.
[TSK-03](../docs/tasks/TSK-03-first-persistent-work-order.md): applicativo e consolidamento approvati e integrati tramite [PR #9](https://github.com/Frero0/ProtoForge/pull/9) su main nel commit `cde258bf430dafb60efe96b0edeee51f60d67800`. Il branch `docs/tsk-03-chiusura`, nato da quel main, propone la registrazione **Conclusa** nel registro; la [PR di chiusura documentale #10](https://github.com/Frero0/ProtoForge/pull/10) è ancora In revisione e richiede il controllo di Davide. Le evidenze Linux/Windows e la verifica di albero e parent sono nella scheda.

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
- Chiusura documentale TSK-03: controllo e integrazione della PR separata ancora pendenti; la PR applicativa #9 è già integrata. PR #8 segue separatamente e non blocca TSK-03.
- Corso: ricontrollare eventuali nuove pubblicazioni Moodle con accesso autenticato rispetto alla ricognizione del 2 dicembre. Il controllo resta aperto e distinto dall’accettazione applicativa di TSK-03; nessuna scadenza fissata.

## Prossima azione
Davide verifica il nuovo head di `docs/tsk-03-chiusura` rispetto a main `cde258b`: solo registrazione documentale della chiusura, con evidenze conservate e applicativo invariato. Integrare questa PR soltanto dopo la review pertinente. Review e integrazione della PR #8 seguiranno separatamente nel piano; TSK-04 resta Bloccata e non viene avviata né dichiarata Pronta. Nessun allineamento dell’altro PC è attestato da questa sessione.
