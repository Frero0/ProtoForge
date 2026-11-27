# ProtoForge

Sistema per coordinare commesse, lavorazioni e controlli qualità di un laboratorio che realizza prototipi, componenti su misura e piccole serie mediante stampa 3D, taglio laser e lavorazioni meccaniche.

Progetto del corso **Tecniche e Architetture Avanzate per lo Sviluppo del Software (TAASS)**, Università degli Studi di Torino, percorso da 9 CFU.

**Gruppo:** Federico Santorsola e Davide Vercelli.

## Stato del progetto

Repository predisposta per avviare lo sviluppo collaborativo. La base iniziale contiene documentazione e convenzioni di lavoro. I componenti applicativi, i test e l'ambiente di esecuzione sono da realizzare.

Il perimetro di riferimento è il design della Project Review 2. Le scelte descritte nei documenti sono obiettivi progettuali; lo stato di implementazione sarà aggiornato con lo sviluppo.

## Obiettivo del prototipo

Realizzare due percorsi che attraversano più servizi:

- **US02 — Una commessa conforme:** assegnare una lavorazione, riservare i materiali, registrare il completamento e il controllo qualità, gestire eventuali rilavorazioni e chiudere la commessa quando tutti i pezzi richiesti sono conformi.
- **US03 — Ripartire dopo un guasto:** registrare fermo e ripristino di una macchina, segnalare le lavorazioni coinvolte e consentire al responsabile di ripianificarle.

I quattro servizi di dominio previsti sono **Produzione**, **Qualità**, **Magazzino** e **Manutenzione**. Progettazione e Commerciale forniscono dati simulati; Lavorazioni esterne, Logistica e Amministrazione rimangono fuori dal prototipo.

## Architettura prevista

- Frontend web e ingresso alle API.
- Servizi backend con Spring e Spring Security; ogni servizio possiede i propri dati.
- REST per richieste con risposta immediata, RabbitMQ per eventi di dominio.
- Keycloak per autenticazione OAuth2/OIDC, con Google e GitHub come provider esterni.
- Docker Compose per l'avvio locale dei componenti.

Il [documento di architettura](docs/architecture.md) riassume responsabilità e vincoli della PR2. Versioni degli strumenti, framework frontend e organizzazione del codice saranno concordati prima del bootstrap applicativo.

## Iniziare a collaborare

1. Accettare l'invito alla repository con il proprio account GitHub.
2. Clonare la repository:

   ```bash
   git clone https://github.com/Frero0/ProtoForge.git
   cd ProtoForge
   ```

3. Leggere le [convenzioni di collaborazione](CONTRIBUTING.md) e il [piano di avvio](docs/roadmap.md).
4. Concordare l'attività nel [registro](docs/tasks/BOARD.md) e seguire la [procedura](docs/tasks/README.md) dal proprio clone.
5. Creare un branch dedicato e proporre una pull request verso la destinazione dichiarata nella scheda. Il contesto corrente è su `pre-config`.

Al momento non è previsto un comando di avvio: verrà documentato insieme al primo componente eseguibile.

## Documentazione

Per riprendere il lavoro leggere [indice operativo](context/INDEX.md) e [stato corrente](context/STATE.md). Le regole comuni sono in [AGENTS.md](AGENTS.md); [CLAUDE.md](CLAUDE.md) le importa per Claude Code.

Per la chiamata di avvio: [agenda decisionale del 27 novembre](docs/meetings/2026-11-27-agenda.md) e [verbale da compilare](docs/meetings/2026-11-27-verbale.md).

| Documento | Contenuto |
| --- | --- |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Branch, commit, pull request e verifica delle modifiche |
| [docs/architecture.md](docs/architecture.md) | Perimetro, responsabilità e comunicazioni previste |
| [docs/roadmap.md](docs/roadmap.md) | Incrementi e criteri di uscita |
| [docs/tasks/BOARD.md](docs/tasks/BOARD.md) | Attività, responsabili e stato |
| [docs/course-tooling.md](docs/course-tooling.md) | Riscontro con materiali e strumenti del corso |
| [docs/testing/postman.md](docs/testing/postman.md) | Verifiche e dimostrazioni delle API |
| [docs/adr/README.md](docs/adr/README.md) | Registro delle decisioni architetturali |

La struttura dei sorgenti verrà introdotta con il bootstrap, dopo aver concordato strumenti e confini dei componenti. La proposta tecnica è in [ADR-0002](docs/adr/0002-struttura-backend-proposta.md); non è ancora una decisione accettata.
