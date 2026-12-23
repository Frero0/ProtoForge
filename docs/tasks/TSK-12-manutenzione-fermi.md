---
stato_documento: pronta-dopo-integrazione
aggiornato: 2026-12-23
---
# TSK-12 — Servizio Manutenzione, fermi e ripristini

## Risultato e riferimenti

Nella fase 7 «Fermi e ripristini» della [sequenza](../project-sequence.md#7--fermi-e-ripristini), TSK-12 segue le schermate di US02 e precede quelle di TSK-13. Introduce Manutenzione, il quarto servizio di dominio, e sostituisce la fermata finta di TSK-09 con fermi registrati da una persona.

Al termine si potrà seguire [US03](../requirements/US03.md) tramite API. Il personale di Manutenzione ferma una macchina e ne descrive il motivo; Produzione lo viene a sapere, rifiuta nuove assegnazioni e mostra la lavorazione coinvolta con le macchine alternative; il responsabile della produzione riassegna oppure attende. Al ripristino la macchina torna utilizzabile e nulla riparte da solo. Messaggi ripetuti o vecchi non cambiano nulla.

Termini usati qui:

- **Evento:** messaggio che racconta un fatto già salvato. RabbitMQ, il **broker**, lo conserva in una coda finché il destinatario non lo elabora.
- **Outbox:** tabella in cui il servizio salva l'evento insieme al fatto, per pubblicarlo dopo. **Inbox:** tabella degli eventi già elaborati, che riconosce i duplicati.
- **DLQ:** coda dei messaggi che non è stato possibile elaborare.
- **Proiezione:** copia locale di dati altrui, aggiornata dagli eventi. Qui è lo stato delle macchine visto da Produzione.
- **Gara:** due operazioni contemporanee sullo stesso dato, di cui va definito l'esito in entrambi gli ordini.

Riferimenti: [US03, AC03-01…07](../requirements/US03.md) e AC02-04 di [US02](../requirements/US02.md); [ADR-0009 Accettata](../adr/0009-manutenzione-fermi-proposta.md) per le decisioni di questo task; ADR accettati [0002](../adr/0002-struttura-backend-proposta.md), [0004](../adr/0004-persistenza-prima-commessa-proposta.md), [0007](../adr/0007-pianificazione-lavorazioni-proposta.md) e [0008](../adr/0008-qualita-eventi-proposta.md). Contratti: [Manutenzione](../../contracts/maintenance/README.md), [macchine ferme](../../contracts/machine-stoppages/README.md), [eventi](../../contracts/events/README.md#eventi-di-manutenzione), [pianificazione](../../contracts/work-planning/README.md#modifiche-previste-con-tsk-12).

## Evidenze e passaggio di consegne

### Preparazione documentale — 23 dicembre 2026

Base verificata con fetch: origin/main `41b8dd0c89cdb95e7d3b495accd86695023dfb74`. Worktree separato; clone principale e suoi file non tracciati non toccati.

- [x] ADR-0009 e scheda con il piano della preparazione.
- [ ] Contratti REST di Manutenzione e delle macchine ferme.
- [ ] Contratto degli eventi: AsyncAPI, README e dataset.
- [ ] Pianificazione: README con le modifiche previste.
- [ ] Criteri, piano a tappe e operazioni manuali.
- [ ] Registro, stato, indice, sequenza, roadmap, US03, architettura e glossario.
- [ ] Verifiche e PR.
