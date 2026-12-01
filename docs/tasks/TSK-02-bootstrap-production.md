---
stato_documento: incarico-concordato
aggiornato: 2026-12-01
---
# TSK-02 - Primo servizio di Produzione avviabile e protetto

## Perché affrontiamo questo lavoro
Abbiamo verificato i due computer e concordato le versioni. Ora realizziamo il primo risultato applicativo: un servizio di Produzione che entrambi possano costruire, avviare e interrogare, osservando anche accessi consentiti e negati.
È la fase 3 della [sequenza](../project-sequence.md). Il compito non introduce ancora commesse, database applicativo, Magazzino o messaggi di dominio.

Federico esegue e coordina il task; Davide revisiona e ripete le prove sul proprio PC. Assegnazione e accordo sul perimetro registrati il 1 dicembre 2026. Scadenza non fissata.
Stato autorevole nel [registro](BOARD.md). Questa scheda autorizza lo sviluppo circoscritto; l'avanzamento si registra alla presa in carico.

## Riferimenti
[TSK-01](TSK-01-ambiente.md), [ADR-0002](../adr/0002-struttura-backend-proposta.md), [ADR-0003](../adr/0003-versioni-bootstrap-proposta.md), [architettura](../architecture.md), [sviluppo](../development.md), [verifiche Postman](../testing/postman.md).
Inventari: [Federico](../environments/federico.md) e [Davide](../environments/davide.md). Non sostituiscono le prove applicative di questo task.

## Base, branch e conservazione
Partire da main aggiornato e annotare lo SHA di partenza. Destinazione PR: main.
Branch di lavoro: chore/production-bootstrap. Verificare che non esista già lavoro su quel branch prima di crearlo o riutilizzarlo.
Conservare modifiche locali, branch, worktree e cartella sorella; usare un checkout separato quando serve.
Commit circoscritti e descrittivi; consegnare una PR senza integrare autonomamente su main.

## Riusare il backend iniziale
Il backend attuale contiene lo scheletro Spring, POM, wrapper e test iniziale. Riutilizzarlo e ricollocarlo in backend/services/production/, adeguando identità del servizio, package e test.
Non lasciare una seconda applicazione obsoleta nella posizione precedente. Conservare file utili e provenienza della modifica.
Organizzare api, application, domain e infrastructure in package quando ospitano contenuti reali; non inventare logica o classi vuote per riempire la struttura.

Applicare ADR-0003: Java 25 con le patch approvate, Spring Boot 4.2.0, Maven 3.10.2 tramite Wrapper 3.3.4 only-script. Plugin gestiti dal parent, senza override iniziali.
Controllare la provenienza degli script e l'integrità della distribuzione scaricata con riferimenti ufficiali; versionare l'eseguibilità di mvnw per Linux e conservare lo script Windows.
Provare il wrapper e generare l'effective POM, cioè la configurazione Maven effettiva dopo l'applicazione del parent. Registrare le versioni risolte dei plugin.
Nessun aggiornamento arbitrario di JDK, framework o Maven: un problema reale va documentato con evidenza e proposta mirata.

## La prima prova di sicurezza
Il servizio espone due richieste tecniche GET:

| Percorso | Accesso | Risposta prevista |
| --- | --- | --- |
| /health | Pubblico | 200 con JSON minimale contenente status UP; indica soltanto il processo attivo, senza dettagli interni |
| /api/production/diagnostics | Richiede JWT valido e ruolo production | 200 con JSON minimale che identifica il servizio production; non è una funzione di business |

Proteggere le altre richieste per impostazione predefinita. Il servizio usa Spring Security come resource server JWT: verifica firma, scadenza, emittente e destinatario atteso, poi applica il ruolo. Mappare esplicitamente il ruolo dal token; non presumere che i ruoli Keycloak siano già interpretati come autorità Spring.
Le credenziali della prova restano dimostrative e locali. Non pubblicare endpoint che creano token o consentono di aggirare la verifica.

### Keycloak locale e ottenimento del token
Introdurre solo le dipendenze necessarie alla prova: Keycloak locale tramite Compose e configurazione dimostrativa riproducibile, in infra/.
Scegliere una versione ufficiale dell'immagine, verificarla e fissarla con tag preciso; non usare latest. Documentare avvio, attesa di disponibilità e arresto.
Proporre realm protoforge-local, audience protoforge-production e un client pubblico per la prova manuale con Authorization Code e PKCE. Registrare la configurazione effettivamente realizzata e gli URL; usare il normale accesso tramite browser/Postman, senza introdurre password grant come scorciatoia.
Prevedere un utente dimostrativo con ruolo production e uno senza quel ruolo. Un token valido deve provenire da Keycloak; i test automatici possono usare chiavi e token generati per il test senza disabilitare i controlli in esecuzione reale.
Usare indirizzi locali e porte configurabili; verificare i conflitti prima dell'avvio e conservare servizi già in uso. Credenziali e configurazioni amministrative sono per sviluppo locale; descrivere chiaramente i limiti.
Il login Google/GitHub, il frontend e la configurazione production dell'intero sistema restano ai task successivi.

### Risultati da verificare
| Caso sulla richiesta protetta | Esito atteso |
| --- | --- |
| Token assente | 401 |
| Token malformato, firma non valida o scaduto | 401 |
| Emittente o audience errati | 401 |
| Token valido, ruolo production assente | 403 |
| Token valido e ruolo production presente | 200 |

Il controllo pubblico /health deve funzionare senza token. Per ogni prova indicare se automatica o manuale.
Provare almeno l'intero percorso reale Keycloak-servizio per token assente, token valido con ruolo e token valido senza ruolo. I test su firma, scadenza, issuer e audience devono isolare la causa verificata, senza sostituire la sicurezza con un bypass o dichiarare prove non svolte.

## Verifiche e consegna su entrambe le macchine
Consegnare comandi realmente eseguiti per wrapper, verifica/test Maven, creazione dell'artefatto, avvio e arresto del servizio. Provare anche l'artefatto costruito, non solo l'avvio dall'IDE.
I test devono verificare comportamenti utili: risposte tecniche e confine degli accessi. Un solo contextLoads non dimostra questi risultati.

Mantenere una collection Postman minima in tools/postman/, con ambiente dimostrativo e istruzioni per ottenere localmente il token. Nessun token, cookie o segreto reale negli export.
Le richieste HTTP possono essere riprodotte anche da terminale. Prima della prova grafica sul PC di Federico verificare la disponibilità attuale di Postman e spiegare l'eventuale installazione necessaria; il rilievo storico lo indicava assente.
Nell'IDE verificare Java 25 e la JVM di Maven scelta, senza modificare configurazioni personali non necessarie.

Registrare separatamente i risultati di Federico e Davide, con data, sistema, revisione provata, comandi, esiti e limiti. Un test svolto su un solo PC non certifica l'altro.
Davide deve poter ripetere build, avvio e matrice degli accessi usando i file della PR; la revisione del codice può iniziare prima, ma il task non è Concluso finché mancano le prove richieste.

## Criteri di accettazione
- Un solo servizio di Produzione nella posizione concordata, costruibile e avviabile su entrambi i PC con il wrapper approvato.
- Provenienza/integrità del wrapper e versioni effettive dei plugin documentate; permesso Linux e percorso Windows verificati.
- Due endpoint tecnici e controlli JWT/ruolo conformi alla matrice; percorso reale con Keycloak locale provato.
- Configurazione dimostrativa riproducibile, collection Postman e istruzioni complete di arresto; nessun segreto reale versionato.
- Test pertinenti ed evidenze distinte sulle due macchine. Se una prova non è eseguita, resta pendente.
- Documenti interessati allineati, PR revisionata da Davide e integrazione su main prima dello stato Conclusa.

## Piano e operazioni manuali
Ragionamento consigliato: alto. All'avvio spiegare piano, dipendenze e passaggi manuali; poi procedere per incrementi verificabili.
Ordine suggerito: riuso e wrapper, prima build, configurazione Keycloak, endpoint e controlli, prove automatiche/manuali, documentazione e ripetizione sul secondo PC.
Download delle distribuzioni e delle immagini sono necessari a queste verifiche; motivare nuove dipendenze. Prima di eventuali installazioni globali spiegare che cosa manca e l'intervento necessario.
Le operazioni di accesso nel browser, scelta del JDK nell'IDE e ripetizione su Windows richiedono la persona sul proprio PC. Non certificare quelle attività da un ambiente remoto diverso.

## Evidenze
Presa in carico di Federico il 1 dicembre 2026. Base main aggiornata: `ec27d1b6a4169df7a4e77dac67e84e68f7092aac`. Branch `chore/production-bootstrap`, checkout separato `/tmp/protoforge-tsk02`; checkout originario pulito, worktree preesistente conservato.

Piano esecutivo: ricollocare lo scheletro e verificarne wrapper/provenienza; eseguire prima build ed effective POM; introdurre Keycloak locale e configurazione JWT con ruolo esplicito; verificare matrice degli accessi e artefatto; consegnare collection, istruzioni e prove distinte. Login grafico/Postman, scelta JDK nell'IDE e ripetizione Windows restano operazioni della persona sul proprio PC. Nessuna installazione globale prevista.
