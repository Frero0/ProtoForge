---
stato: corrente
aggiornato: 2026-12-01
---
# Stato corrente

## Fase
Sintesi comune [TSK-01](../docs/tasks/TSK-01-ambiente.md) In corso. Inventari individuali revisionati e integrati tramite PR #1 e #2; sottoattività Concluse nel registro. Backend iniziale, POM, wrapper e test sorgente presenti; nessuna build o prova applicativa attestata nelle attività svolte.

## Decisioni consolidate
[ADR-0001](../docs/adr/0001-contesto-e-collaborazione.md): contesto nel clone, main come base, branch per attività e PR su main. Ogni responsabile coordina il proprio task; revisione reciproca.
[ADR-0002](../docs/adr/0002-struttura-backend-proposta.md): monorepo con Produzione, Magazzino, Qualità e Manutenzione; strati domain/application/infrastructure/api; Maven con Wrapper; PostgreSQL con quattro database e utenti distinti; REST e RabbitMQ; Nginx e Compose; Spring Security/JWT e disegno finale Keycloak/OIDC con Google e GitHub.
PR2 di riferimento: ultima versione avanzata (SRC-03), Giovanni per manutenzione.
Obiettivo: voto pieno per incrementi, prima i requisiti imprescindibili; addizionali da dettagliare. Outbox/SAGA restano plus successivi.
Postman accompagna le API effettive secondo le [convenzioni](../docs/testing/postman.md).

## Questioni aperte
- Versioni comuni: nuova lettura della fonte corso e fonti ufficiali registrata in [SOURCES](SOURCES.md#verifica-delle-versioni-del-1-dicembre-2026). Il confronto è svolto; configurazione accettata, con applicazione/verifica in TSK-02, registrata in [ADR-0003](../docs/adr/0003-versioni-bootstrap-proposta.md), Accettata il 1 dicembre. Patch Java rilevate mantenute; aggiornamenti da verificare e revisionare. Nessun pin modificato.
- La dicitura “gRPC/rabbit” nel verbale va precisata: RabbitMQ è già nel nucleo, mentre A01 richiede un meccanismo ulteriore. gRPC è il candidato da definire su un'interazione motivata.
- A03: servizio terzo non visto a lezione ancora da scegliere; non risulta deliberato dal verbale e non si conta automaticamente Keycloak.
- Strategia/tool delle migrazioni, framework frontend e dettagli dei contratti da decidere nei task pertinenti. Flyway non è stato deliberato.
- Responsabile di TSK-02 e TSK-03, scadenze e data della verifica congiunta ancora da concordare.
- Prima di TSK-02: versione del framework risolta e perimetro preciso della verifica di sicurezza concordato.

## Prossima azione
Accordo registrato in ADR-0003. Completare revisione e integrazione della sintesi TSK-01; applicazione e prova del Wrapper demandate a TSK-02. Condizioni puntuali nella [scheda](../docs/tasks/TSK-01-ambiente.md#decisioni-e-passi-necessari-alla-chiusura).
TSK-02 resta Bloccata: definire incaricato, scheda, trattamento del backend esistente e prova di sicurezza prima di renderla Pronta. Nessuna nuova assegnazione o avvio di sviluppo.
