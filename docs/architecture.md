# Architettura di riferimento

## Perimetro

Riferimento confermato nel verbale: ultima PR2 avanzata (SRC-03), Giovanni per la manutenzione. PR2 Semplice e PR1 restano fonti storiche; versioni e link sono in [SOURCES](../context/SOURCES.md). Questo documento descrive il design da realizzare; è presente il bootstrap tecnico di Produzione; le funzioni del verticale restano da realizzare.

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

RabbitMQ distribuisce fatti di dominio attraverso l'exchange topic previsto `protoforge.events`.

| Evento previsto | Produttore | Consumatore nel prototipo |
| --- | --- | --- |
| `production.operation-completed` | Produzione | Qualità |
| `quality.inspection-recorded` | Qualità | Produzione |
| `maintenance.machine-stopped` | Manutenzione | Produzione |
| `maintenance.machine-restored` | Manutenzione | Produzione |

I contratti degli eventi devono esplicitare identificativo evento, identificativo e versione dell'aggregato, istante, correlazione e dati necessari al consumatore. Il design prevede deduplicazione mediante `eventId`, gestione delle versioni, ACK dopo il commit locale, retry limitati e gestione dei messaggi non elaborabili mediante DLQ e `protoforge.dlx`. La coerenza fra commit locale e pubblicazione degli eventi deve essere definita prima dell'implementazione.

## Regole da preservare

- La commessa si chiude quando tutti i pezzi richiesti risultano conformi.
- Qualità registra l'esito; il responsabile di Produzione decide la rilavorazione.
- Un fermo impedisce nuove assegnazioni alla macchina e segnala il lavoro da ripianificare.
- Il ripristino rende disponibili nuove scelte di pianificazione; non avvia automaticamente i lavori.
- Un evento duplicato non deve ripetere gli effetti sul dominio.

## Accesso

Il design prevede frontend web, ingresso alle API e servizi Spring con Spring Security. Keycloak gestisce il login OAuth2/OIDC mediante Authorization Code con PKCE, con Google e GitHub come provider esterni.

Ogni servizio deve verificare firma, issuer, audience e scadenza del JWT, oltre ai ruoli e ai permessi sulla risorsa. I ruoli previsti riguardano produzione, operatore, qualità, manutenzione e magazzino.

## Bootstrap tecnico realizzato

Produzione è in `backend/services/production/`. Espone soltanto GET `/health` pubblico e GET `/api/production/diagnostics` con ruolo realm `production`; le altre richieste vengono negate. Spring Security verifica il JWT con chiavi dell'emittente, tempi e audience configurata, poi converte esplicitamente `realm_access.roles` in autorità. Non sono introdotti dati o API di dominio.

`infra/compose.yaml` avvia solo il Keycloak dimostrativo locale, con realm e client pubblico PKCE importati dal JSON versionato. La [guida di sviluppo](development.md) contiene comandi e limiti; la [scheda TSK-02](tasks/TSK-02-bootstrap-production.md#evidenze) conserva le prove completate su Linux e Windows. Il deploy completo descritto sotto rimane da realizzare.

## Avvio e decisioni da dettagliare

Docker Compose dovrà avviare frontend, Nginx come ingresso alle API, quattro servizi di dominio, PostgreSQL con quattro database/utenti distinti, RabbitMQ e Keycloak. I quattro servizi di dominio sono distinti dai componenti infrastrutturali.

Le versioni sono accettate in [ADR-0003](adr/0003-versioni-bootstrap-proposta.md). Il [bootstrap TSK-02](tasks/TSK-02-bootstrap-production.md) riusa lo scheletro iniziale come Produzione, verifica wrapper/plugin e introduce Keycloak locale con una prova concreta degli accessi. Per la prima commessa sono disponibili [ADR-0004 proposto](adr/0004-persistenza-prima-commessa-proposta.md) e [contratto proposto](../contracts/production/README.md), ancora da concordare. Framework frontend e contratti successivi verranno decisi nei task pertinenti. Gli addizionali gRPC/Kubernetes e i plus outbox/SAGA restano successivi al nucleo; A03 è ancora da selezionare.

## Struttura futura e confini aperti

La struttura accettata usa backend/services/production, inventory, quality e maintenance, con applicazioni autonome. Frontend, infrastruttura, contratti e verifiche complete hanno aree dedicate. È presente Produzione; le altre directory applicative verranno introdotte nei task pertinenti.
Gli strati api, application, domain e infrastructure e la proprietà distinta dei dati PostgreSQL sono confermati in ADR-0002; i parametri aperti sono indicati separatamente.

Le questioni di riserva/rilascio, proprietà dei dati delle macchine, verifica dei singoli pezzi e ritardi delle proiezioni sono esplicitate in [US02](requirements/US02.md) e [US03](requirements/US03.md).
I nomi degli eventi riportati sopra sono quelli della PR2; schema, versione e contratto definitivo vanno fissati nel task che introduce lo scambio.
