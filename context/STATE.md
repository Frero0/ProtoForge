---
stato: corrente
aggiornato: 2026-12-10
---
# Stato corrente

## Fase
[TSK-01](../docs/tasks/TSK-01-ambiente.md) conclusa tramite PR #1/#2/#3; [TSK-02](../docs/tasks/TSK-02-bootstrap-production.md) conclusa e verificata Linux/Windows tramite PR #4. Roadmap e sequenza integrate con PR #5; preparazione TSK-03 approvata e integrata con PR #7.
[TSK-03](../docs/tasks/TSK-03-first-persistent-work-order.md) **Conclusa**: applicativo e consolidamento integrati con PR #9 nel commit `cde258bf430dafb60efe96b0edeee51f60d67800`; registrazione della chiusura approvata e integrata con [PR #10](https://github.com/Frero0/ProtoForge/pull/10) nel commit `f21074ea8f27b6070abb5d9107e4a3abeeda47a0`. Parent e contenuti di entrambi gli squash verificati rispetto agli head approvati. Evidenze Linux/Windows e review restano nella scheda.
[TSK-04](../docs/tasks/TSK-04-material-reservations.md), fase 4 · Magazzino e riserva: applicativo approvato da Davide e integrato con [PR #16](https://github.com/Frero0/ProtoForge/pull/16) su main nel commit `ce75434ccd5a79eb568dc2f0b2fbbafc03ad5504`, con unico parent e tree verificati rispetto all’head approvato. TSK-04 è **Conclusa**: registrazione di chiusura integrata con la [PR #17](https://github.com/Frero0/ProtoForge/pull/17) nel commit `376ef7018d79bdaa5687cb3580517c739435d298`, con unico parent `ce75434ccd5a79eb568dc2f0b2fbbafc03ad5504`. Evidenze Linux/Windows nella scheda.
Schema delle fasi ridisegnato e integrato con [PR #12](https://github.com/Frero0/ProtoForge/pull/12): dieci fasi e TSK-01–TSK-20 nella [sequenza](../docs/project-sequence.md); TSK-06–TSK-20 restano scomposizione pianificata da formalizzare nel registro. La fase 5 prosegue con [TSK-05](../docs/tasks/TSK-05-react-base-local-login.md) **Conclusa** nella presente registrazione: PR #19 approvata da Federico su `4c0fe70` e integrata con squash in `5cdd4c1a03334890ec356adb46b6411974eecd92`, unico parent `d5eb9ae583ee76e50f5e5ce9c37d250c79ba20a3` e albero identico all’head approvato. Evidenze Windows/Linux, ricontrollo e decorrenza documentale nella [chiusura della scheda](../docs/tasks/TSK-05-react-base-local-login.md#chiusura-documentale--10-dicembre-2026). Prima dell’integrazione della relativa PR documentale la registrazione è proposta; con l’integrazione diventa corrente, senza ulteriori PR di stato. La fase 5 non è conclusa: il prossimo risultato da preparare è TSK-06. PR #8 chiusa e sostituita dalla #12.

## Decisioni consolidate
[ADR-0001](../docs/adr/0001-contesto-e-collaborazione.md): contesto nel clone, main come base, branch per attività e PR su main. Ogni responsabile coordina il proprio task; revisione reciproca.
[ADR-0002](../docs/adr/0002-struttura-backend-proposta.md): monorepo con Produzione, Magazzino, Qualità e Manutenzione; strati domain/application/infrastructure/api; Maven con Wrapper; PostgreSQL con quattro database e utenti distinti; REST e RabbitMQ; Nginx e Compose; Spring Security/JWT e disegno finale Keycloak/OIDC con Google e GitHub.
PR2 di riferimento: ultima versione avanzata (SRC-03), Giovanni per manutenzione.
Obiettivo: voto pieno per incrementi, prima i requisiti imprescindibili; addizionali da dettagliare. Outbox/SAGA restano plus successivi.
[ADR-0003](../docs/adr/0003-versioni-bootstrap-proposta.md): versioni comuni applicate senza variazioni arbitrarie; Wrapper, integrità della distribuzione e plugin effettivi verificati sui due PC in TSK-02. Le patch Java effettive restano documentate nelle evidenze.
[ADR-0004](../docs/adr/0004-persistenza-prima-commessa-proposta.md): accettati persistenza PostgreSQL/JPA, migrazioni Flyway, Testcontainers e [contratto/dataset della prima commessa](../contracts/production/README.md). Accordo esplicito del team registrato nella decisione; compatibilità e funzionamento verificati in TSK-03 con evidenze Linux e Windows nella scheda.
[ADR-0005](../docs/adr/0005-riserva-materiali-proposta.md#accordo-del-team-del-5-dicembre-2026): decisioni della riserva, contratto/dataset e criteri accettati il 5 dicembre sulla conferma esplicita di Federico anche per Davide; nominativi confermati nel registro. Preparazione approvata e integrata tramite [PR #14](https://github.com/Frero0/ProtoForge/pull/14); evidenze di revisione e merge nella scheda.
[ADR-0006](../docs/adr/0006-base-frontend-proposta.md#accordo-del-team-del-9-dicembre-2026): accettata il 9 dicembre da Davide e Federico per base React e login/uscita Keycloak locali. Preparazione integrata con PR #18 in `d5eb9ae`, da cui decorreva Pronta. La registrazione della decisione non certificava il funzionamento; le prove applicative successive sono nella scheda TSK-05.
Postman accompagna le API effettive secondo le [convenzioni](../docs/testing/postman.md).

## Questioni aperte
- La dicitura “gRPC/rabbit” nel verbale va precisata: RabbitMQ è già nel nucleo, mentre A01 richiede un meccanismo ulteriore. gRPC è il candidato da definire su un'interazione motivata.
- A03: servizio terzo non visto a lezione ancora da scegliere; non risulta deliberato dal verbale e non si conta automaticamente Keycloak. La milestone della PR2 cita lo spike dei servizi esterni: candidato da individuare prima del 18 dicembre.
- **PR2 prenotata venerdì 18 dicembre 2026, 11–13, slot 8** (10 minuti, template della sezione Moodle PR2); fonte nella [ricognizione del 4 dicembre](../docs/course-updates/2026-12-04.md). Lezioni previste fino all'11 gennaio.
- Preparare TSK-06 nei limiti del contratto/API TSK-03: modulo e dettaglio della commessa nel browser. Seguiti già registrati: returnPath e status HTTP effettivo in TSK-06; engines/engine-strict e valutazione react-hooks in TSK-07. TSK-07 resta soltanto menzionata, con responsabile Federico e revisore Davide; scheda e riga del registro da formalizzare separatamente.
- Corso: ultimo controllo Moodle autenticato il [4 dicembre](../docs/course-updates/2026-12-04.md). Da ricontrollare la sintesi CI/CD promessa e i nuovi materiali dopo le prossime lezioni.

## Prossima azione
Preparare la scheda TSK-06 secondo la fase 5 della [sequenza](../docs/project-sequence.md#5--interfaccia-e-ci), con obiettivo, ambito, assegnazioni, base/branch, criteri e verifiche. TSK-05 e contratto/API di TSK-03 sono disponibili; TSK-06 non viene dichiarata Pronta né avviata da questa chiusura. La registrazione documentale di TSK-05 segue la decorrenza indicata sopra; il merge della relativa PR resta un passaggio distinto da questa preparazione.
Ricognizione Moodle successiva al 4 dicembre pendente: browser non avviabile nel contesto disponibile; nessun nuovo controllo autenticato attestato.
