---
stato: corrente
aggiornato: 2026-12-02
---
# Stato corrente

## Fase
[TSK-01](../docs/tasks/TSK-01-ambiente.md) Conclusa, integrata tramite PR #1/#2/#3. [TSK-02](../docs/tasks/TSK-02-bootstrap-production.md) Conclusa: bootstrap tecnico di Produzione verificato sul PC Linux di Federico e sul PC Windows di Davide; [PR #4](https://github.com/Frero0/ProtoForge/pull/4) approvata da Davide e integrata su main. Revisione approvata, commit di integrazione ed evidenze distinte sono nella scheda. Nessuna funzione di dominio ancora realizzata. Roadmap, mappa e sequenza completa integrate tramite [PR #5](https://github.com/Frero0/ProtoForge/pull/5). Preparazione documentale di [TSK-03](../docs/tasks/TSK-03-first-persistent-work-order.md) disponibile per accordo e revisione.

## Decisioni consolidate
[ADR-0001](../docs/adr/0001-contesto-e-collaborazione.md): contesto nel clone, main come base, branch per attività e PR su main. Ogni responsabile coordina il proprio task; revisione reciproca.
[ADR-0002](../docs/adr/0002-struttura-backend-proposta.md): monorepo con Produzione, Magazzino, Qualità e Manutenzione; strati domain/application/infrastructure/api; Maven con Wrapper; PostgreSQL con quattro database e utenti distinti; REST e RabbitMQ; Nginx e Compose; Spring Security/JWT e disegno finale Keycloak/OIDC con Google e GitHub.
PR2 di riferimento: ultima versione avanzata (SRC-03), Giovanni per manutenzione.
Obiettivo: voto pieno per incrementi, prima i requisiti imprescindibili; addizionali da dettagliare. Outbox/SAGA restano plus successivi.
[ADR-0003](../docs/adr/0003-versioni-bootstrap-proposta.md): versioni comuni applicate senza variazioni arbitrarie; Wrapper, integrità della distribuzione e plugin effettivi verificati sui due PC in TSK-02. Le patch Java effettive restano documentate nelle evidenze.
Postman accompagna le API effettive secondo le [convenzioni](../docs/testing/postman.md).

## Questioni aperte
- La dicitura “gRPC/rabbit” nel verbale va precisata: RabbitMQ è già nel nucleo, mentre A01 richiede un meccanismo ulteriore. gRPC è il candidato da definire su un'interazione motivata.
- A03: servizio terzo non visto a lezione ancora da scegliere; non risulta deliberato dal verbale e non si conta automaticamente Keycloak.
- [ADR-0004](../docs/adr/0004-persistenza-prima-commessa-proposta.md) e [contratto della commessa](../contracts/production/README.md) sono proposte da concordare: PostgreSQL/JPA, Flyway e Testcontainers; nessuna compatibilità applicativa nuova certificata. Framework frontend ancora da scegliere nel task pertinente.
- TSK-03: assegnazione confermata nel registro; scheda, contratto e dataset di accettazione preparati. Resta Bloccata fino all'accordo esplicito sulle proposte tecniche e alla revisione/integrazione della preparazione. Scadenze non fissate.

## Prossima azione
Concordare ADR-0004, contratto e dati iniziali, revisionare e integrare la preparazione di TSK-03; quindi aggiornare stato e scheda prima della presa in carico. Il [registro](../docs/tasks/BOARD.md) resta autorevole. Non iniziare il codice sulla sola base della proposta. Aggiornare i clone locali da main conservando modifiche e worktree esistenti: l'integrazione remota non ne certifica l'allineamento. Il bootstrap si avvia con la [guida](../docs/development.md); export e login in [Postman](../tools/postman/README.md).
