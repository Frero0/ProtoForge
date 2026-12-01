---
stato: corrente
aggiornato: 2026-12-01
---
# Stato corrente

## Fase
[TSK-01](../docs/tasks/TSK-01-ambiente.md) Conclusa: inventari revisionati e integrati tramite PR #1/#2; sintesi comune approvata e integrata tramite PR #3 in 30c3d2cedb5569dd6c840707321b66cfc0203433. [TSK-02](../docs/tasks/TSK-02-bootstrap-production.md) Pronta, esecutore Federico e revisore Davide. Backend iniziale, POM, wrapper e test sorgente presenti; nessuna build o prova applicativa attestata nelle attività svolte.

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
- Responsabile di TSK-03, scadenze e data della ripetizione congiunta delle prove ancora da concordare. TSK-02 è assegnata e il perimetro degli accessi è definito nella scheda.
- Versione dell'immagine Keycloak locale e porte da fissare/verificare nell'implementazione di TSK-02, senza cambiare servizi già in uso.

## Prossima azione
Federico avvia TSK-02 in una sessione dedicata, dal clone aggiornato e su chore/production-bootstrap. Davide revisiona e ripete build, avvio e accessi sul proprio PC.
La scheda definisce riuso del backend, Keycloak locale, endpoint pubblico/protetto e risposte attese; applicazione/verifica del Wrapper e plugin restano da eseguire.
Nessuna nuova prova applicativa viene dichiarata da questa preparazione documentale. TSK-03 resta Bloccata fino al completamento del bootstrap.
