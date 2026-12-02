---
stato: corrente
aggiornato: 2026-12-02
---
# Stato corrente

## Fase
[TSK-01](../docs/tasks/TSK-01-ambiente.md) Conclusa, integrata tramite PR #1/#2/#3. [TSK-02](../docs/tasks/TSK-02-bootstrap-production.md) Conclusa: bootstrap tecnico di Produzione verificato sul PC Linux di Federico e sul PC Windows di Davide; [PR #4](https://github.com/Frero0/ProtoForge/pull/4) approvata da Davide e integrata su main. Revisione approvata, commit di integrazione ed evidenze distinte sono nella scheda. Nessuna funzione di dominio ancora realizzata. Roadmap, mappa e sequenza completa integrate tramite [PR #5](https://github.com/Frero0/ProtoForge/pull/5). Preparazione di [TSK-03](../docs/tasks/TSK-03-first-persistent-work-order.md) concordata: il passaggio a Pronta diventa operativo sul main contenente la [PR #7](https://github.com/Frero0/ProtoForge/pull/7) approvata e integrata. TSK-03 presa in carico da Federico su `feat/production-work-orders`, base `16fa818601ad37dc8fe15f9bfd74e6612f8a85d2`; implementazione e verifiche in corso.

## Decisioni consolidate
[ADR-0001](../docs/adr/0001-contesto-e-collaborazione.md): contesto nel clone, main come base, branch per attività e PR su main. Ogni responsabile coordina il proprio task; revisione reciproca.
[ADR-0002](../docs/adr/0002-struttura-backend-proposta.md): monorepo con Produzione, Magazzino, Qualità e Manutenzione; strati domain/application/infrastructure/api; Maven con Wrapper; PostgreSQL con quattro database e utenti distinti; REST e RabbitMQ; Nginx e Compose; Spring Security/JWT e disegno finale Keycloak/OIDC con Google e GitHub.
PR2 di riferimento: ultima versione avanzata (SRC-03), Giovanni per manutenzione.
Obiettivo: voto pieno per incrementi, prima i requisiti imprescindibili; addizionali da dettagliare. Outbox/SAGA restano plus successivi.
[ADR-0003](../docs/adr/0003-versioni-bootstrap-proposta.md): versioni comuni applicate senza variazioni arbitrarie; Wrapper, integrità della distribuzione e plugin effettivi verificati sui due PC in TSK-02. Le patch Java effettive restano documentate nelle evidenze.
[ADR-0004](../docs/adr/0004-persistenza-prima-commessa-proposta.md): accettati persistenza PostgreSQL/JPA, migrazioni Flyway, Testcontainers e [contratto/dataset della prima commessa](../contracts/production/README.md). Accordo esplicito del team registrato nella decisione; compatibilità e funzionamento da verificare in TSK-03.
Postman accompagna le API effettive secondo le [convenzioni](../docs/testing/postman.md).

## Questioni aperte
- La dicitura “gRPC/rabbit” nel verbale va precisata: RabbitMQ è già nel nucleo, mentre A01 richiede un meccanismo ulteriore. gRPC è il candidato da definire su un'interazione motivata.
- A03: servizio terzo non visto a lezione ancora da scegliere; non risulta deliberato dal verbale e non si conta automaticamente Keycloak.
- Framework frontend ancora da scegliere nel task pertinente. La CI va delimitata e pianificata separatamente.
- TSK-03: dati e scelte progettuali concordati; immagine/digest effettivo, dipendenze risolte e prove applicative da verificare nell'esecuzione. Nessuna scadenza fissata.

## Prossima azione
Eseguire il piano TSK-03 registrato nella scheda; preparazione PR #7 integrata e base verificata. Il [registro](../docs/tasks/BOARD.md) resta autorevole; non usare il branch della preparazione come base applicativa. Aggiornare i clone locali da main conservando modifiche e worktree esistenti: l'integrazione remota non ne certifica l'allineamento. Il bootstrap si avvia con la [guida](../docs/development.md); export e login in [Postman](../tools/postman/README.md).
