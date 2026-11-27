---
stato: corrente
aggiornato: 2026-11-27
---
# Stato corrente

## Fase
Verbale del 27 novembre [registrato](../docs/meetings/2026-11-27-verbale.md) da SRC-12. Avvio di TSK-01: inventario degli ambienti di entrambi.
Non risultano ancora applicazioni, wrapper, Compose o test applicativi eseguiti.

## Decisioni consolidate
[ADR-0001](../docs/adr/0001-contesto-e-collaborazione.md): contesto nel clone, main come base, branch per attività e PR su main. Ogni responsabile coordina il proprio task; revisione reciproca.
[ADR-0002](../docs/adr/0002-struttura-backend-proposta.md): monorepo con Produzione, Magazzino, Qualità e Manutenzione; strati domain/application/infrastructure/api; Maven con Wrapper; PostgreSQL con quattro database e utenti distinti; REST e RabbitMQ; Nginx e Compose; Spring Security/JWT e disegno finale Keycloak/OIDC con Google e GitHub.
PR2 di riferimento: ultima versione avanzata (SRC-03), Giovanni per manutenzione.
Obiettivo: voto pieno per incrementi, prima i requisiti imprescindibili; addizionali da dettagliare. Outbox/SAGA restano plus successivi.
Postman accompagna le API effettive secondo le [convenzioni](../docs/testing/postman.md).

## Questioni aperte
- Versione Spring Boot: SRC-12 riporta 4.2; il POM verificato in SRC-09 riporta 4.1.1. TSK-01 deve confrontare la fonte della versione scelta e le installazioni locali; nessun pin automatico. Java 25 è la versione indicata nel verbale. Maven Wrapper e plugin vanno fissati dopo verifica.
- La dicitura “gRPC/rabbit” nel verbale va precisata: RabbitMQ è già nel nucleo, mentre A01 richiede un meccanismo ulteriore. gRPC è il candidato da definire su un'interazione motivata.
- A03: servizio terzo non visto a lezione ancora da scegliere; non risulta deliberato dal verbale e non si conta automaticamente Keycloak.
- Strategia/tool delle migrazioni, framework frontend e dettagli dei contratti da decidere nei task pertinenti. Flyway non è stato deliberato.
- Responsabile di TSK-02 e TSK-03, scadenze e data della verifica congiunta ancora da concordare.
- Prima di TSK-02: versione del framework risolta e perimetro preciso della verifica di sicurezza concordato.

## Prossima azione
Entrambi svolgono la propria parte di TSK-01: [Federico](../docs/tasks/TSK-01-FE-ambiente.md), [Davide](../docs/tasks/TSK-01-DA-ambiente.md).
Le evidenze locali sono separate per evitare sovrapposizioni; ciascuno revisiona quelle dell'altro. L'attività non richiede di installare o aggiornare subito gli strumenti.
Confrontare poi i risultati, risolvere la versione Spring Boot e fissare il wrapper; assegnare e rendere pronto TSK-02.
Il bootstrap autorizzato come prossimo traguardo dal verbale non equivale a un'attività già avviabile con parametri irrisolti.
