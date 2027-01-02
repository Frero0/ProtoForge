# Architettura di riferimento

## Perimetro

Riferimento confermato nel verbale: ultima PR2 avanzata (SRC-03), Giovanni per la manutenzione. PR2 Semplice e PR1 restano fonti storiche; versioni e link sono in [SOURCES](../context/SOURCES.md). Questo documento descrive il design del verticale. Sono realizzati i quattro servizi, i loro eventi, il frontend di US02 e US03, l'accesso con provider esterni, l'ingresso Nginx e il deploy completo in Compose.

L'organizzazione tecnica accettata del backend è in [ADR-0002](adr/0002-struttura-backend-proposta.md). La preparazione documentale accettata è in [ADR-0001](adr/0001-contesto-e-collaborazione.md).

## Servizi del prototipo

| Servizio | Responsabilità | Dati di dominio principali |
| --- | --- | --- |
| Produzione | Commessa, lavorazioni, assegnazioni, avanzamento e decisione di rilavorare | Commessa, Lavorazione, Assegnazione |
| Qualità | Verifiche dei manufatti rispetto alle specifiche, accettazione e non conformità | Manufatto, VerificaQualità |
| Magazzino | Giacenze e riserve dei materiali | Giacenza, Prenotazione |
| Manutenzione | Interventi, fermi e ritorno in servizio delle macchine | Intervento, Fermo |

Ogni servizio governa i propri dati e le proprie transazioni. Le collaborazioni avvengono tramite API ed eventi; non sono previste scritture dirette nei database degli altri servizi. Produzione può mantenere riferimenti e proiezioni degli esiti qualità e dei fermi.

Progettazione e Commerciale sono rappresentati da dati simulati per specifiche approvate e preventivi accettati. Lavorazioni esterne, Logistica e Amministrazione restano fuori dal verticale.

## Comunicazione

REST viene usato per richieste che richiedono una risposta immediata. Nel flusso US02, Produzione richiede a Magazzino una riserva dei materiali: la sola lettura della disponibilità non impedisce prenotazioni concorrenti. Un conflitto nella riserva è rappresentato da una risposta HTTP `409`.

RabbitMQ distribuisce fatti di dominio attraverso l'exchange topic `protoforge.events`. I primi tre eventi della tabella sono realizzati con [TSK-10](tasks/TSK-10-qualita-eventi.md); quelli di Manutenzione, decisi nell'[ADR-0009](adr/0009-manutenzione-fermi-proposta.md), con [TSK-12](tasks/TSK-12-manutenzione-fermi.md).

| Evento | Produttore | Consumatore nel prototipo |
| --- | --- | --- |
| `production.operation-completed` | Produzione | Qualità |
| `quality.inspection-recorded` | Qualità | Produzione |
| `production.rework-completed` (introdotto con [ADR-0008](adr/0008-qualita-eventi-proposta.md)) | Produzione | Qualità |
| `maintenance.machine-stopped` | Manutenzione | Produzione |
| `maintenance.machine-restored` | Manutenzione | Produzione |

**gRPC**, deciso nell'[ADR-0012](adr/0012-comunicazione-grpc-proposta.md) e realizzato con [TSK-16](tasks/TSK-16-comunicazione-grpc.md), serve a una sola lettura: Qualità chiede a Produzione la specifica di una commessa, per mostrarla a chi verifica. È una chiamata sincrona con un contratto in un file `.proto`, su una porta interna, la 9090, che nello stack production si apre solo in una rete con Qualità e Produzione. Qualità inoltra il token della persona e Produzione concede al ruolo `quality` soltanto questa lettura. Se Produzione non risponde, le verifiche si registrano lo stesso. Lo scambio è nel [contratto](../contracts/work-order-specification/README.md).

**Gotenberg**, deciso nell'[ADR-0013](adr/0013-rapporto-collaudo-gotenberg-proposta.md) e da realizzare con [TSK-18](tasks/TSK-18-rapporto-collaudo.md), è un servizio di terze parti acceso da noi in un container. Riceve da Qualità una pagina HTML e restituisce il rapporto di collaudo in PDF di un lotto finito. Sta dietro un'interfaccia di Qualità, in una rete con lei sola, senza dati, segreti o uscita verso Internet. È un componente di infrastruttura: i servizi di dominio restano quattro. Se è spento manca solo il rapporto. Rotte e guasti sono nel [contratto](../contracts/inspection-report/README.md).

I contratti degli eventi devono esplicitare identificativo evento, identificativo e versione dell'aggregato, istante, correlazione e dati necessari al consumatore. Il design prevede deduplicazione mediante `eventId`, gestione delle versioni, ACK dopo il commit locale, retry limitati e gestione dei messaggi non elaborabili mediante DLQ e `protoforge.dlx`. La coerenza fra commit locale e pubblicazione è affidata all'outbox descritta nell'[ADR-0008](adr/0008-qualita-eventi-proposta.md); gli scambi sono nel [contratto degli eventi](../contracts/events/README.md).

## Regole da preservare

- La commessa si chiude quando tutti i pezzi richiesti risultano conformi.
- Qualità registra l'esito; il responsabile di Produzione decide la rilavorazione.
- Un fermo impedisce nuove assegnazioni e completamenti sulla macchina e segnala il lavoro da ripianificare.
- Il ripristino rende disponibili nuove scelte di pianificazione; non avvia automaticamente i lavori.
- Un evento duplicato non deve ripetere gli effetti sul dominio.

## Accesso

Il design prevede frontend web, ingresso alle API e servizi Spring con Spring Security. Keycloak gestisce il login OAuth2/OIDC mediante Authorization Code con PKCE, con Google e GitHub come provider esterni.

Ogni servizio deve verificare firma, issuer, audience e scadenza del JWT, oltre ai ruoli e ai permessi sulla risorsa. I ruoli sono quattro: `production`, `quality`, `maintenance` e `inventory`. L'operatore non è un ruolo di accesso: è una persona dell'anagrafica di Produzione, assegnata a una lavorazione ([ADR-0011](adr/0011-stack-production-proposta.md#11-ruolo-operatore)).

## Bootstrap tecnico realizzato

Produzione è in `backend/services/production/`. Il bootstrap espone GET `/health` pubblico e GET `/api/production/diagnostics` con ruolo realm `production`; le altre richieste vengono negate. Spring Security verifica il JWT con chiavi dell'emittente, tempi e audience configurata, poi converte esplicitamente `realm_access.roles` in autorità. TSK-02 non introduce dati o API di dominio; l’incremento seguente è descritto sotto.

`infra/compose.yaml` avvia Keycloak dimostrativo, PostgreSQL con i database distinti di Produzione, Magazzino, Qualità e Manutenzione, e RabbitMQ, con realm e client pubblico PKCE importati dal JSON versionato. La [guida di sviluppo](development.md) contiene comandi e limiti; la [scheda TSK-02](tasks/TSK-02-bootstrap-production.md#evidenze) conserva le prove completate su Linux e Windows. Il deploy completo, con un file Compose proprio, è descritto [sotto](#avvio-e-decisioni-da-dettagliare).

## Prima commessa persistente

TSK-03 aggiunge POST `/api/production/work-orders` e GET `/api/production/work-orders/{orderId}`, entrambi con ruolo `production` alle rotte e ai metodi applicativi. I controlli JWT del bootstrap restano attivi. Il contratto e gli errori sono in `contracts/production/`; nessun elenco, modifica o cancellazione viene introdotto.

L’API valida tipi e campi senza conversioni implicite; l’applicazione risolve i prerequisiti attraverso una porta implementata dall’adattatore locale. Il dominio conserva valori immutabili; DTO HTTP ed entità JPA sono distinti. Un collaboratore transazionale persiste commessa, specifica, preventivo e lavorazioni descrittive in un’unica transazione, dopo la risoluzione dei prerequisiti. GET ricostruisce il risultato dai dati salvati, senza consultare l’adattatore. Il vincolo univoco database risolve anche i conflitti concorrenti sul codice.

PostgreSQL 18.7 conserva il database di Produzione su volume. Il ruolo applicativo può migrare il proprio schema ma non è amministratore del server. Flyway è l’autorità dello schema e Hibernate lo valida; le migrazioni non creano commesse. Il dataset viene confezionato nel JAR dalla fonte di contratto. Comandi, limiti e verifica dei timeout sono nella guida di sviluppo; evidenze Linux e Windows, con test e runner distinti dalle conferme grafiche, sono nella scheda TSK-03. L’applicativo e il consolidamento sono approvati e integrati tramite PR #9; la scheda conserva la verifica del merge. La chiusura documentale è approvata e integrata con PR #10; TSK-03 è Conclusa.

## Avvio e decisioni da dettagliare

Per lo sviluppo Compose avvia solo l'infrastruttura locale; servizi e frontend si avviano dai comandi della [guida](development.md). Il deploy completo, deciso nell'[ADR-0011](adr/0011-stack-production-proposta.md) e realizzato con [TSK-15](tasks/TSK-15-stack-production.md), si accende con un [solo comando](development.md#stack-production-completo). Il suo file, `infra/production/compose.yaml`, contiene Nginx, che serve il frontend ed è l'unico ingresso degli utenti, i quattro servizi di dominio, PostgreSQL, RabbitMQ e Keycloak. PostgreSQL ha cinque database con utenti distinti: uno per servizio e uno per Keycloak. Magazzino, database e broker restano interni; la console di Keycloak sta su una porta locale separata. I quattro servizi di dominio sono distinti dai componenti infrastrutturali.

Le versioni sono accettate in [ADR-0003](adr/0003-versioni-bootstrap-proposta.md). Il [bootstrap TSK-02](tasks/TSK-02-bootstrap-production.md) riusa lo scheletro iniziale come Produzione, verifica wrapper/plugin e introduce Keycloak locale con una prova concreta degli accessi. Per la prima commessa sono accettati [ADR-0004](adr/0004-persistenza-prima-commessa-proposta.md) e [contratto](../contracts/production/README.md), applicati e verificati in TSK-03. La base del frontend è decisa in [ADR-0006](adr/0006-base-frontend-proposta.md); i contratti di riserva, pianificazione, eventi, Qualità, rilavorazione, Manutenzione, macchine ferme, specifica della commessa e rapporto di collaudo sono in `contracts/`. L'outbox è realizzata con TSK-10. Gli addizionali e la SAGA sono successivi al nucleo: gRPC è deciso nell'[ADR-0012](adr/0012-comunicazione-grpc-proposta.md) e realizzato con [TSK-16](tasks/TSK-16-comunicazione-grpc.md#chiusura-documentale--2-gennaio-2027), il servizio di terze parti è deciso nell'[ADR-0013](adr/0013-rapporto-collaudo-gotenberg-proposta.md) e da realizzare con [TSK-18](tasks/TSK-18-rapporto-collaudo.md), Kubernetes è da preparare.

## Struttura futura e confini aperti

La struttura accettata usa backend/services/production, inventory, quality e maintenance, con applicazioni autonome. Frontend, infrastruttura, contratti e verifiche complete hanno aree dedicate. Sono presenti i quattro servizi e `frontend/`.
Gli strati api, application, domain e infrastructure e la proprietà distinta dei dati PostgreSQL sono confermati in ADR-0002; i parametri aperti sono indicati separatamente.

Le questioni di riserva/rilascio, proprietà dei dati delle macchine, verifica dei singoli pezzi e ritardi delle proiezioni sono decise per US02 negli ADR richiamati in [US02](requirements/US02.md#questioni-tecniche-aperte); quelle dei fermi negli ADR richiamati in [US03](requirements/US03.md#questioni-tecniche-decise).
