---
stato: corrente
aggiornato: 2026-12-09
---
# Stato corrente

## Fase
[TSK-01](../docs/tasks/TSK-01-ambiente.md) conclusa tramite PR #1/#2/#3; [TSK-02](../docs/tasks/TSK-02-bootstrap-production.md) conclusa e verificata Linux/Windows tramite PR #4. Roadmap e sequenza integrate con PR #5; preparazione TSK-03 approvata e integrata con PR #7.
[TSK-03](../docs/tasks/TSK-03-first-persistent-work-order.md) **Conclusa**: applicativo e consolidamento integrati con PR #9 nel commit `cde258bf430dafb60efe96b0edeee51f60d67800`; registrazione della chiusura approvata e integrata con [PR #10](https://github.com/Frero0/ProtoForge/pull/10) nel commit `f21074ea8f27b6070abb5d9107e4a3abeeda47a0`. Parent e contenuti di entrambi gli squash verificati rispetto agli head approvati. Evidenze Linux/Windows e review restano nella scheda.
[TSK-04](../docs/tasks/TSK-04-material-reservations.md), fase 4 · Magazzino e riserva: applicativo approvato da Davide e integrato con [PR #16](https://github.com/Frero0/ProtoForge/pull/16) su main nel commit `ce75434ccd5a79eb568dc2f0b2fbbafc03ad5504`, con unico parent e tree verificati rispetto all’head approvato. TSK-04 è **Conclusa**: registrazione di chiusura integrata con la [PR #17](https://github.com/Frero0/ProtoForge/pull/17) nel commit `376ef7018d79bdaa5687cb3580517c739435d298`, con unico parent `ce75434ccd5a79eb568dc2f0b2fbbafc03ad5504`. Evidenze Linux/Windows nella scheda.
Schema delle fasi ridisegnato e integrato con [PR #12](https://github.com/Frero0/ProtoForge/pull/12): dieci fasi e TSK-01–TSK-20 nella [sequenza](../docs/project-sequence.md); TSK-06–TSK-20 restano scomposizione pianificata da formalizzare nel registro. La fase 5 è avviata con la preparazione documentale di [TSK-05](../docs/tasks/TSK-05-react-base-local-login.md), **Pronta dall’integrazione di questa preparazione**; prima del merge resta una registrazione proposta e lo sviluppo non è iniziato. PR #8 chiusa e sostituita dalla #12.

## Decisioni consolidate
[ADR-0001](../docs/adr/0001-contesto-e-collaborazione.md): contesto nel clone, main come base, branch per attività e PR su main. Ogni responsabile coordina il proprio task; revisione reciproca.
[ADR-0002](../docs/adr/0002-struttura-backend-proposta.md): monorepo con Produzione, Magazzino, Qualità e Manutenzione; strati domain/application/infrastructure/api; Maven con Wrapper; PostgreSQL con quattro database e utenti distinti; REST e RabbitMQ; Nginx e Compose; Spring Security/JWT e disegno finale Keycloak/OIDC con Google e GitHub.
PR2 di riferimento: ultima versione avanzata (SRC-03), Giovanni per manutenzione.
Obiettivo: voto pieno per incrementi, prima i requisiti imprescindibili; addizionali da dettagliare. Outbox/SAGA restano plus successivi.
[ADR-0003](../docs/adr/0003-versioni-bootstrap-proposta.md): versioni comuni applicate senza variazioni arbitrarie; Wrapper, integrità della distribuzione e plugin effettivi verificati sui due PC in TSK-02. Le patch Java effettive restano documentate nelle evidenze.
[ADR-0004](../docs/adr/0004-persistenza-prima-commessa-proposta.md): accettati persistenza PostgreSQL/JPA, migrazioni Flyway, Testcontainers e [contratto/dataset della prima commessa](../contracts/production/README.md). Accordo esplicito del team registrato nella decisione; compatibilità e funzionamento verificati in TSK-03 con evidenze Linux e Windows nella scheda.
[ADR-0005](../docs/adr/0005-riserva-materiali-proposta.md#accordo-del-team-del-5-dicembre-2026): decisioni della riserva, contratto/dataset e criteri accettati il 5 dicembre sulla conferma esplicita di Federico anche per Davide; nominativi confermati nel registro. Preparazione approvata e integrata tramite [PR #14](https://github.com/Frero0/ProtoForge/pull/14); evidenze di revisione e merge nella scheda.
[ADR-0006](../docs/adr/0006-base-frontend-proposta.md#accordo-del-team-del-9-dicembre-2026): accettata il 9 dicembre da Davide e Federico per base React e login/uscita Keycloak locali. La conferma di Federico è affidata alla review della PR #18; la registrazione resta proposta fino al merge della preparazione, dal quale decorre Pronta. Nessuna prova applicativa frontend attestata.
Postman accompagna le API effettive secondo le [convenzioni](../docs/testing/postman.md).

## Questioni aperte
- La dicitura “gRPC/rabbit” nel verbale va precisata: RabbitMQ è già nel nucleo, mentre A01 richiede un meccanismo ulteriore. gRPC è il candidato da definire su un'interazione motivata.
- A03: servizio terzo non visto a lezione ancora da scegliere; non risulta deliberato dal verbale e non si conta automaticamente Keycloak. La milestone della PR2 cita lo spike dei servizi esterni: candidato da individuare prima del 18 dicembre.
- **PR2 prenotata venerdì 18 dicembre 2026, 11–13, slot 8** (10 minuti, template della sezione Moodle PR2); fonte nella [ricognizione del 4 dicembre](../docs/course-updates/2026-12-04.md). Lezioni previste fino all'11 gennaio.
- Prima dell’integrazione della preparazione TSK-05 occorrono review di Federico e merge della PR #18, con [decisioni concordate](../docs/tasks/TSK-05-react-base-local-login.md#decisioni-concordate-il-9-dicembre-2026). TSK-07 avrà responsabile Federico e revisore Davide; scheda e riga del registro in una PR successiva al merge di questa, qui solo la menzione.
- Corso: ultimo controllo Moodle autenticato il [4 dicembre](../docs/course-updates/2026-12-04.md). Da ricontrollare la sintesi CI/CD promessa e i nuovi materiali dopo le prossime lezioni.

## Prossima azione
Prima del merge della [PR #18](https://github.com/Frero0/ProtoForge/pull/18), Federico conferma con la review l’accordo registrato su TSK-05 e ADR-0006. Pronta decorre dall’integrazione di questa preparazione, senza PR di stato successive; prima del merge la registrazione resta proposta. Dopo l’integrazione, alla presa in carico Davide annota main aggiornato e branch applicativo; ciascuno installa Node 26 LTS/npm 12 tramite version manager, preservando il Node esistente e registrando le proprie evidenze. Questa consegna documentale non esegue installazioni né avvia lo sviluppo.
Ricognizione Moodle successiva al 4 dicembre pendente: browser non avviabile nel contesto disponibile; nessun nuovo controllo autenticato attestato.
