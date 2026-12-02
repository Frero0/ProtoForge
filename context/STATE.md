---
stato: corrente
aggiornato: 2026-12-02
---
# Stato corrente

## Fase
[TSK-01](../docs/tasks/TSK-01-ambiente.md) Conclusa, integrata tramite PR #1/#2/#3. [TSK-02](../docs/tasks/TSK-02-bootstrap-production.md) bootstrap tecnico di Produzione nella [PR #4](https://github.com/Frero0/ProtoForge/pull/4), in revisione: Federico esegue, Davide revisiona. Prove reali Linux e verifiche ancora pendenti sono nella scheda. Nessuna funzione di dominio ancora realizzata.

## Decisioni consolidate
[ADR-0001](../docs/adr/0001-contesto-e-collaborazione.md): contesto nel clone, main come base, branch per attività e PR su main. Ogni responsabile coordina il proprio task; revisione reciproca.
[ADR-0002](../docs/adr/0002-struttura-backend-proposta.md): monorepo con Produzione, Magazzino, Qualità e Manutenzione; strati domain/application/infrastructure/api; Maven con Wrapper; PostgreSQL con quattro database e utenti distinti; REST e RabbitMQ; Nginx e Compose; Spring Security/JWT e disegno finale Keycloak/OIDC con Google e GitHub.
PR2 di riferimento: ultima versione avanzata (SRC-03), Giovanni per manutenzione.
Obiettivo: voto pieno per incrementi, prima i requisiti imprescindibili; addizionali da dettagliare. Outbox/SAGA restano plus successivi.
Postman accompagna le API effettive secondo le [convenzioni](../docs/testing/postman.md).

## Questioni aperte
- Versioni comuni: nuova lettura della fonte corso e fonti ufficiali registrata in [SOURCES](SOURCES.md#verifica-delle-versioni-del-1-dicembre-2026). Il confronto è svolto; configurazione accettata, con applicazione/verifica in TSK-02, registrata in [ADR-0003](../docs/adr/0003-versioni-bootstrap-proposta.md), Accettata il 1 dicembre. Patch Java rilevate mantenute; aggiornamenti da verificare e revisionare. Pin del backend mantenuti; Wrapper/checksum e plugin verificati su Linux in TSK-02.
- La dicitura “gRPC/rabbit” nel verbale va precisata: RabbitMQ è già nel nucleo, mentre A01 richiede un meccanismo ulteriore. gRPC è il candidato da definire su un'interazione motivata.
- A03: servizio terzo non visto a lezione ancora da scegliere; non risulta deliberato dal verbale e non si conta automaticamente Keycloak.
- Strategia/tool delle migrazioni, framework frontend e dettagli dei contratti da decidere nei task pertinenti. Flyway non è stato deliberato.
- Responsabile di TSK-03, scadenze e data della ripetizione congiunta delle prove ancora da concordare. TSK-02 è assegnata e il perimetro degli accessi è definito nella scheda.
- Prove sul PC Linux di Federico completate, incluse VS Code e accessi Postman (01–05 manuali, 06 automatica). Restano build, avvio e accessi sul PC Windows di Davide, oltre alla sua revisione. Evidenze e limiti nella scheda TSK-02.

## Prossima azione
Davide ripete le prove Windows di TSK-02 e revisiona la PR #4 prima dell’integrazione su main. Il bootstrap si avvia con la [guida](../docs/development.md); export e login in [Postman](../tools/postman/README.md). TSK-03 resta Bloccata fino al completamento del bootstrap. Nessun merge eseguito in questo incarico.
