# ProtoForge

Sistema per coordinare commesse, lavorazioni e controlli qualità di un laboratorio che realizza prototipi, componenti su misura e piccole serie mediante stampa 3D, taglio laser e lavorazioni meccaniche.

Progetto del corso **Tecniche e Architetture Avanzate per lo Sviluppo del Software (TAASS)**, Università degli Studi di Torino, percorso da 9 CFU.

**Gruppo:** Federico Santorsola e Davide Vercelli.

## Stato del progetto

I quattro servizi sono realizzati, ciascuno con il proprio database PostgreSQL e l'accesso tramite Keycloak locale:

- **Produzione**, in `backend/services/production/`: commessa, richiesta della riserva, piano delle lavorazioni, esiti dei pezzi e rilavorazione.
- **Magazzino**, in `backend/services/inventory/`: giacenze e riserva dei materiali, richiesta da Produzione via REST.
- **Qualità**, in `backend/services/quality/`: lotti e verifiche dei pezzi, collegati a Produzione con eventi RabbitMQ.
- **Manutenzione**, in `backend/services/maintenance/`: fermi e ripristini delle macchine, comunicati a Produzione con eventi RabbitMQ.

Il **frontend**, in `frontend/`, copre accesso, commessa, riserva, lavorazioni, verifiche, rilavorazione, fermi, ripristini e ripianificazione. Si entra con gli utenti di prova oppure, se configurati, con Google e GitHub, con le prove nella [scheda TSK-14](docs/tasks/TSK-14-accesso-completo.md#chiusura-documentale--26-dicembre-2026). Una commessa si segue dal browser fino a quando risulta chiudibile, con le prove nella [scheda TSK-11](docs/tasks/TSK-11-schermate-lavorazioni-qualita.md#chiusura-documentale--23-dicembre-2026); un guasto si segue dal fermo alla ripresa, con le prove nella [scheda TSK-13](docs/tasks/TSK-13-schermate-fermi-ripianificazione.md#chiusura-documentale--26-dicembre-2026). Lo **stack completo** si accende con un solo comando e si apre su `https://localhost`: Nginx, frontend, quattro servizi, Keycloak, PostgreSQL e RabbitMQ in Compose production, con le prove nella [scheda TSK-15](docs/tasks/TSK-15-stack-production.md#chiusura-documentale--29-dicembre-2026) e la [guida passo per passo](docs/development.md#guida-dal-pc-vuoto-allo-stack-acceso).

Per avviare i singoli servizi seguire [sviluppo](docs/development.md); per il punto operativo leggere [STATE](context/STATE.md) e, per l'ordine dei lavori, la [sequenza delle fasi](docs/project-sequence.md).

Il riferimento è l'ultima Project Review 2 avanzata; struttura e direzione tecnica sono registrate negli ADR.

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
- Docker Compose per i componenti dello sviluppo locale e, con un file separato, per lo stack completo in modalità production; Nginx è l'ingresso.

Il [documento di architettura](docs/architecture.md) riassume responsabilità e vincoli della PR2. L'organizzazione del codice è confermata in ADR-0002. Le versioni del bootstrap sono accettate in [ADR-0003](docs/adr/0003-versioni-bootstrap-proposta.md); la base del frontend, React con Vite, in [ADR-0006](docs/adr/0006-base-frontend-proposta.md).

## Iniziare a collaborare

1. Accettare l'invito alla repository con il proprio account GitHub.
2. Clonare la repository:

   ```bash
   git clone https://github.com/Frero0/ProtoForge.git
   cd ProtoForge
   ```

3. Leggere le [convenzioni di collaborazione](CONTRIBUTING.md) e il [piano di avvio](docs/roadmap.md).
4. Concordare l'attività nel [registro](docs/tasks/BOARD.md) e seguire la [procedura](docs/tasks/README.md) dal proprio clone.
5. Aggiornare `main`, creare da lì un branch dedicato e proporre una pull request verso `main`.

Build, avvio, arresto e prove riproducibili sono in [docs/development.md](docs/development.md).

## Documentazione

Per riprendere il lavoro leggere [indice operativo](context/INDEX.md) e [stato corrente](context/STATE.md). Le regole comuni sono in [AGENTS.md](AGENTS.md); [CLAUDE.md](CLAUDE.md) le importa per Claude Code.

Esiti della chiamata di avvio: [agenda decisionale del 27 novembre](docs/meetings/2026-11-27-agenda.md) e [verbale registrato](docs/meetings/2026-11-27-verbale.md).

| Documento | Contenuto |
| --- | --- |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Branch, commit, pull request e verifica delle modifiche |
| [docs/architecture.md](docs/architecture.md) | Perimetro, responsabilità e comunicazioni previste |
| [docs/roadmap.md](docs/roadmap.md) | Incrementi e criteri di uscita |
| [docs/tasks/BOARD.md](docs/tasks/BOARD.md) | Attività, responsabili e stato |
| [docs/course-tooling.md](docs/course-tooling.md) | Riscontro con materiali e strumenti del corso |
| [docs/testing/postman.md](docs/testing/postman.md) | Verifiche e dimostrazioni delle API |
| [docs/adr/README.md](docs/adr/README.md) | Registro delle decisioni architetturali |

Le scelte accettate e i parametri ancora aperti sono distinti in [ADR-0002](docs/adr/0002-struttura-backend-proposta.md). Il bootstrap tecnico non equivale ai quattro servizi di dominio completati.
