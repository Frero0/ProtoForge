---
stato: concordato
aggiornato: 2026-12-23
---
# Riserva materiali: contratto concordato per TSK-04

Questo scambio della fase 4 permette a Produzione di chiedere a Magazzino un impegno preciso di materiali. Una lettura della disponibilità è soltanto una fotografia: la conferma della riserva deve impedire altri impegni incompatibili. Riservare non consuma il materiale e non avvia lavorazioni.

Contratto e dataset concordati il 5 dicembre 2026 sulla revisione corretta [`dea342b35e7a1e47780f6c0dc4c949bb478222d3`](https://github.com/Frero0/ProtoForge/commit/dea342b35e7a1e47780f6c0dc4c949bb478222d3) della [PR #14](https://github.com/Frero0/ProtoForge/pull/14). L’[ADR-0005 Accettato](../../docs/adr/0005-riserva-materiali-proposta.md#accordo-del-team-del-5-dicembre-2026) registra motivazioni e fonte dell’accordo del team: conferma esplicita di Federico, anche per l’accettazione di Davide, distinta dal solo rapporto tecnico. Non sono API già disponibili. La [scheda](../../docs/tasks/TSK-04-material-reservations.md) conserva criteri e piano concordati; il [registro](../../docs/tasks/BOARD.md) i nominativi confermati e lo stato Pronta dopo la revisione formale finale e l’integrazione della PR #14 il 6 dicembre. Le [evidenze](../../docs/tasks/TSK-04-material-reservations.md#integrazione-della-preparazione--6-dicembre-2026) sono nella scheda; nessuna implementazione è iniziata.

- [OpenAPI 3.1](material-reservations-v1.openapi.json): campi, vincoli e risposte concordati.
- [Dataset](material-reservations-demo-data.json): ricette e giacenze inventate, esempi e scenari di accettazione.
- [Contratto accettato della commessa](../production/README.md): create/get rimangono invariati, compreso additionalProperties=false e status CREATED. La nuova risorsa materiali espone lo snapshot separato; nessun nuovo campo viene aggiunto a WorkOrder.

**Modifica additiva concordata il 15 dicembre 2026.** L’[ADR-0007 Accettata](../../docs/adr/0007-pianificazione-lavorazioni-proposta.md#accordo-del-team-del-15-dicembre-2026) di TSK-09 aggiunge al solo rilascio di Produzione il 409 RESERVATION_IN_USE: una riserva RESERVED non si rilascia mentre il piano della commessa ha lavorazioni assegnate o completate. Nell’OpenAPI delle riserve cambiano: il codice RESERVATION_IN_USE aggiunto all’enum del Problem e a quello del 409 del rilascio; la condizione del Problem che richiede requestId e stateUrl, estesa al nuovo codice; le descrizioni dell’API, dell’operazione di rilascio e della sua risposta 409; la nuova annotazione x-proposed-change; la forma dell’esempio del 409, da example a examples, con l’esempio RESERVATION_NOT_ACTIVE conservato identico e il nuovo esempio RESERVATION_IN_USE. Magazzino, gli altri percorsi, gli altri schemi e il dataset non cambiano. «Additiva» indica che si estendono esiti e schemi: non un diff di sole aggiunte né un cambiamento trasparente per il client di allora, che non riconosceva il nuovo codice; il frontend lo gestisce da [TSK-11](../../docs/tasks/TSK-11-schermate-lavorazioni-qualita.md#10-riserva-in-uso). Regole del piano nel [contratto della pianificazione](../work-planning/README.md#rilascio-della-riserva-bloccato-dal-piano).

## Origine, quantità e stabilità del fabbisogno

Una ricetta di Progettazione simulata indica i materiali necessari per un manufatto. Le recipeBindings del dataset selezionano una recipeRevision per ciascuna coppia specificationId/specificationRevision. Non si sceglie implicitamente «la revisione più recente». Produzione risolve la coppia dallo snapshot della commessa, verifica il materiale principale e calcola quantità totale = orderQuantity × quantità per manufatto. Le righe di ricetta hanno codici unici; niente somme implicite di righe duplicate, scarti o arrotondamenti. Le descrizioni delle lavorazioni non sono formule di consumo.

Al primo tentativo durevole Produzione salva DemandSnapshot con riferimenti, revisione ricetta, quantità della commessa, perPiece, totali lines e capturedAt. Lo salva insieme all'intenzione prima della rete. Tentativi concorrenti scelgono uno snapshot solo; retry e nuovi tentativi dopo rifiuto/rilascio lo riusano anche se cambia il dataset. L'assenza di ricetta sulla coppia esatta produce 422 DEMAND_NOT_DEFINED prima dell'invio. Un prodotto fuori limite produce 422 DEMAND_OUT_OF_RANGE, senza ridurre il limite di quantità già accettato per le commesse. Il chiamante invia soltanto {}, mai quantità o flag di approvazione.

| Dato | Formato e vincolo |
| --- | --- |
| Quantità materiali | Stringa decimale esatta, scala 3, da 0.001 a 999999999999999.999; zero ammesso solo per giacenze/disponibilità, non per richieste/perPiece |
| Unità | PCE per grezzi contabili, frazione obbligatoria .000; KG per massa, precisione 0.001 |
| Forma canonica | Niente segni, esponenti, virgole, spazi, zeri iniziali o conversioni; i numeri JSON sono rifiutati |
| Righe | 1–100, materialCode unico, 1–64 caratteri ASCII maiuscoli/cifre/trattini; inizio alfanumerico |
| Revisioni e quantità manufatti | Interi JSON positivi, massimo 2147483647; nessuna conversione da stringhe |
| ID | UUID; la chiave UUID è confrontata come identità, non come differenza di maiuscole testuali |
| Tempi e versioni | UTC con Z; versioni intere positive entro int64, monotone; nessun aggiornamento dal client |

Tutti i pattern del nuovo contratto terminano con l’asserzione assoluta `(?![\s\S])`, compresi identificativi, suffisso UTC, condizioni `.000` ed esclusione dello zero. La sintassi è compatibile con le espressioni regolari ECMAScript usate da JSON Schema e con il validatore documentale Python; non dipende da ancore specifiche di un solo motore. Un LF finale, CR/LF, spazio o tab non è parte della forma canonica e viene rifiutato, senza ripulire il valore. Gli UUID hanno anche un pattern completo di 36 caratteri, oltre al format.

Non si convertono unità: stessa quantità in KG/PCE non è intercambiabile. Formato/unità fuori enum o PCE frazionari: 400. Materiale non presente o unità sintatticamente valida diversa da quella canonica: 422 MATERIAL_NOT_USABLE. Duplicate materialCode: 400. Shortage applica lo stesso vincolo PCE a requested e available: entrambe devono terminare in .000, mentre available può essere 0.000. Quantità frazionarie PCE sono invalide anche nei dettagli di una carenza. Moltiplicazioni usano decimali esatti con controllo scala e limite; niente float. Risposte ordinate per codice, confronto semantico indipendente dall'ordine delle righe.

## Dataset e proprietà separate

Le due ricette concordate sono dati nuovi, non consumi dedotti dal contratto precedente:

| Specifica/revisione, ricetta | Per manufatto | Quantità ordine | Totali |
| --- | --- | --- | --- |
| SPEC-DEMO-026/1, ricetta 1 | AL 1.000 PCE + AUX 0.125 KG | 20 | AL 20.000 PCE + AUX 2.500 KG |
| SPEC-DEMO-005/2, ricetta 1 | ST 1.000 PCE + AUX 0.250 KG | 5 | ST 5.000 PCE + AUX 1.250 KG |

Le sigle corrispondono ai codici MAT-DEMO-AL, MAT-DEMO-ST, MAT-DEMO-AUX del JSON. Stock iniziale: AL 30.000 PCE, ST 10.000 PCE, AUX 10.000 KG; reserved 0.000. Prima riserva: AL disponibile 10.000, AUX 7.500, onHand invariato. Il caso da 5, eseguito separatamente su stock iniziale, lascia ST 5.000 e AUX 8.750. Due ordini da 20 con codici diversi possono riusare i riferimenti demo accettati di TSK-03: soltanto uno ottiene la riserva su 30 AL.

Produzione possiede le ricette simulate e i propri snapshot; Magazzino possiede il catalogo con unità canoniche e lo stock. Durante l'esecuzione ciascun artefatto confezionerà solo i dati che usa dalla fonte unica, con verifica contro il JSON versionato. Nessuna copia manuale parallela. I dati iniziali non sono una migrazione di schema né un seed già eseguibile: il futuro caricamento demo sarà esplicito, solo su database demo vuoto, con rifiuto conservativo se esistono giacenze/riserve. Ripeterlo non aggiunge o azzera scorte. Le migrazioni non creano commesse o caricano stock a ogni avvio.

Ogni scenario del dataset parte da ambiente isolato e stock iniziale, salvo passi esplicitamente sequenziali; non si azzera il database di Produzione per ripetere una prova. Il caso multiriga abbassa soltanto AUX a 2.000: la richiesta AL 20.000 + AUX 2.500 deve lasciare entrambi i reserved a zero. second.expectedLines è ordinato per materialCode (AUX prima di ST); lo scenario distinto reordered-request dimostra che un replay con righe invertite equivale alla richiesta originaria, senza cambiare ID, versione o impegni.

release-twice è una sequenza: eseguire first, salvare gli ID restituiti e verificare RESERVED/versione 1, AL 20.000 PCE e AUX 2.500 KG impegnati; eseguire release con quel requestId e verificare RELEASED/versione 2, liberazione totale una volta e reservationId invariato; ripetere release con lo stesso ID e verificare stessi stato/versione/ID e nessuna quantità liberata ulteriormente. Nessun UUID illustrativo è usato come seed. I passi e le quantità attese sono espliciti nel dataset.

## Operazioni e risposte

I percorsi sono relativi al servizio indicato. Gli URL e le porte runtime non vengono dichiarati disponibili da questo contratto. Nessun prefisso /v1 viene aggiunto al contratto esistente soltanto per il nome del file.

| Servizio | Metodo e percorso | Esito principale |
| --- | --- | --- |
| Produzione | POST /api/production/work-orders/{orderId}/material-reservations, Idempotency-Key UUID, corpo {} | 201 confermato; replay 200; incerto 202; rifiuto 409/422 |
| Produzione | GET /api/production/work-orders/{orderId}/material-reservations/{requestId} | 200 con snapshot e stato locale, anche UNKNOWN/REJECTED |
| Produzione | POST /api/production/work-orders/{orderId}/material-reservations/{requestId}/reconcile, {} | 200 finale anche REJECTED, oppure 202 non risolto |
| Produzione | PUT /api/production/work-orders/{orderId}/material-reservations/{requestId}/release, {} | 200 RELEASED oppure 202 RELEASE_PENDING; 409 RESERVATION_IN_USE se il piano ha lavorazioni assegnate o completate (ADR-0007) |
| Magazzino | PUT /api/inventory/reservation-requests/{requestId}, InventoryRequest | 201 RESERVED; replay 200 RESERVED/RELEASED; rifiuto 409/422 |
| Magazzino | GET /api/inventory/reservation-requests/{requestId} | 200 decisione corrente, anche REJECTED/RELEASED |
| Magazzino | PUT /api/inventory/reservation-requests/{requestId}/release, {} | 200 RELEASED, anche duplicato |
| Magazzino | GET /api/inventory/materials/{materialCode}/stock | 200 onHand/reserved/available, senza prenotazione |

201 e 202 di Produzione includono Location verso il GET locale del tentativo. 201 di Magazzino include Location verso il proprio GET. I corpi 202 hanno lo stesso schema dello stato locale: **non** sono conferme della disponibilità. Un GET non chiama implicitamente altri servizi e non modifica una riserva. Non si introduce un elenco di commesse o tentativi.

### Identità e duplicati

Produzione tratta Idempotency-Key come chiave globale del proprio servizio per questo caso d'uso, non per singolo utente umano. Dopo autorizzazione e validazione del contenuto {}, verifica il legame della chiave all'ordine. Stessa chiave e ordine ritrovano lo stesso requestId generato da Produzione; altra commessa produce 409 IDEMPOTENCY_KEY_REUSED. In caso di timeout o errore tecnico il client conserva sempre la chiave: un 503 non autorizza a cambiarla. Chiave e mappatura sono durevoli prima dell'HTTP; correlationId dei log non le sostituisce.

Nuova chiave mentre esiste un tentativo PENDING, UNKNOWN, RESERVED o RELEASE_PENDING per la commessa: 409 ACTIVE_RESERVATION_EXISTS con blockingRequestId e riferimento allo stato. Il controllo è protetto nel database anche per due richieste concorrenti. Se il conflitto è rilevato prima della creazione dell’intenzione locale, non si registra un nuovo tentativo né si consuma la nuova chiave: requestId/stateUrl indicano quello bloccante. Un successivo uso della stessa chiave libera può iniziare un tentativo solo dopo la chiusura del precedente. Dopo REJECTED o RELEASED può nascere un nuovo tentativo con nuova chiave, conservando lo snapshot e la storia. Replay di una chiave terminale non cambia mai quel tentativo, anche se ne esiste già uno nuovo.

Magazzino deduplica per identità applicativa verificata e requestId, conservando payload e decisione. Confronta semanticamente workOrderId, specificationId/revision, recipeRevision e l'insieme ordinato di righe con quantità/unità canoniche. Non confronta il JSON grezzo: spazi e ordine delle proprietà/righe non cambiano la richiesta. Contenuto diverso sullo stesso ID: 409 REQUEST_CONTENT_CONFLICT prima di valutare stock. Payload malformati non sono registrati come decisioni. Per un nuovo ID valido, la decisione di scorte insufficienti, materiale/unità non utilizzabili o altra riserva attiva è REJECTED persistito. Il vincolo di una sola riserva attiva per workOrderId è verificato in Magazzino anche bypassando Produzione.

Stessa richiesta rifiutata: stesso 409 INSUFFICIENT_STOCK/ACTIVE_RESERVATION_EXISTS o 422 MATERIAL_NOT_USABLE con la stessa decision completa nel corpo; non rivaluta scorte dopo rifornimenti/rilasci. Il riferimento blockingRequestId resta storico. REQUEST_CONTENT_CONFLICT non sovrascrive la richiesta originaria. Replay RESERVED: 200 senza altro impegno. Replay RELEASED: 200 senza riattivazione. Nessuna pulizia automatica di chiavi/rifiuti/riserve in questo incremento.

### Decisioni, errori e precedenze

InventoryDecision include ID, righe totali, stato, versione e tempi. RESERVED/RELEASED hanno reservationId stabile; REJECTED non lo ha e riporta reasonCode. Per INSUFFICIENT_STOCK include shortages con requested/available osservati nella decisione; non sono disponibilità correnti. Per ACTIVE_RESERVATION_EXISTS include blockingRequestId. Versione 1 alla decisione iniziale, versione 2 al rilascio; replay non incrementa la versione. createdAt è l'istante della decisione durevole, updatedAt quello dell'ultima transizione.

Gli errori applicativi sono application/problem+json con type/title/status/code e, quando noti, requestId/stateUrl/blockingRequestId. Per i tre rifiuti persistiti di Magazzino — INSUFFICIENT_STOCK, MATERIAL_NOT_USABLE e ACTIVE_RESERVATION_EXISTS — lo schema PersistedRejectionProblem richiede **decision**, l’InventoryDecision autorevole completa: REJECTED, reasonCode, requestId, workOrderId, tutte le righe richieste, createdAt/updatedAt e versione 1, senza reservationId. Un replay restituisce la stessa decisione persistita, non una nuova valutazione.

La decisione è salvata nella stessa transazione che decide il rifiuto ed è restituita solo dopo il commit confermato. reasonCode coincide con code; requestId esterno coincide con decision.requestId; workOrderId e righe coincidono semanticamente con la richiesta inviata, ordinate nella risposta. Per un rifiuto senza transizioni createdAt = updatedAt, entrambi sono gli istanti salvati da Magazzino; Produzione non li genera. L’insufficienza include shortages identici nel Problem e nella decisione, coerenti con quantità/unità delle righe, con available < requested; ACTIVE_RESERVATION_EXISTS include lo stesso blockingRequestId in entrambi, distinto dal nuovo requestId rifiutato. requestId/stateUrl indicano il nuovo tentativo REJECTED, blockingRequestId quello già attivo. Gli eventuali dettagli duplicati devono coincidere integralmente.

Le condizioni su stato, codice e versione sono espresse negli schemi; uguaglianze fra campi, confronto con il payload originale, ordine delle righe e coerenza di tempi/carenze sono ulteriori vincoli semantici da verificare. JSON Schema standard non confronta valori arbitrari tra campi: non si dichiara che la sola validazione strutturale li provi.

Problem rimane uno schema chiuso senza decision per gli altri errori. REQUEST_CONTENT_CONFLICT segnala contenuto diverso sullo stesso ID: non crea una decisione REJECTED e non contiene decision. Anche un conflitto locale di Produzione rilevato prima di creare una nuova intenzione non contiene decision: indica il tentativo bloccante già noto, con requestId = blockingRequestId. La scelta dell’alternativa ACTIVE_RESERVATION_EXISTS in Produzione dipende dal punto del protocollo: dopo un rifiuto remoto persistito la decision è obbligatoria; prima di una nuova intenzione locale è assente. Questo vincolo di contesto non si può dedurre dal solo code del Problem. Non si aggiunge una decisione inventata a validazione, risorsa assente, errore tecnico o agli altri conflitti.

PersistedRejectionProblem dichiara tutte le proprietà, inclusa decision, nello stesso oggetto con additionalProperties=false. Non estende mediante allOf il Problem già chiuso: le alternative oneOf dei 409/422 distinguono i due oggetti e poi restringono codici/status. Anche decision mantiene additionalProperties=false. Le risposte 401/403 non contrattualizzano il corpo del resource server. Nessun SQL, segreto o stack trace nel corpo.

| HTTP | Codici e significato |
| --- | --- |
| 400 | VALIDATION_ERROR: JSON malformato, corpo mancante/null/sconosciuto, UUID o quantità/formati non validi, righe duplicate |
| 401 / 403 | Token non valido / chiamante non ammesso **a quel servizio** |
| 404 | ORDER_NOT_FOUND, REQUEST_NOT_FOUND (anche associazione ordine/tentativo errata o proprietà applicativa diversa), MATERIAL_NOT_FOUND sulla lettura stock |
| 409 | INSUFFICIENT_STOCK, ACTIVE_RESERVATION_EXISTS, IDEMPOTENCY_KEY_REUSED, REQUEST_CONTENT_CONFLICT, RESERVATION_NOT_ACTIVE; RESERVATION_IN_USE solo sul rilascio di Produzione (ADR-0007) |
| 415 | UNSUPPORTED_MEDIA_TYPE: comandi con Content-Type diverso da application/json |
| 422 | DEMAND_NOT_DEFINED, DEMAND_OUT_OF_RANGE in Produzione; MATERIAL_NOT_USABLE da Magazzino e propagato come rifiuto certo |
| 503 | DATABASE_UNAVAILABLE oppure, solo Magazzino, DECISION_TEMPORARILY_UNAVAILABLE per lock/deadlock con rollback. Effetto remoto non deducibile dal solo stato HTTP |

Prima firma/issuer/audience/tempi, poi client/ruolo/permesso, quindi contenuto, associazione delle risorse e regole. Un chiamante senza permesso non riceve dettagli sull'esistenza. In Produzione, una chiave valida ma legata ad altro ordine dà IDEMPOTENCY_KEY_REUSED; altrimenti si verifica esistenza ordine e tentativo attivo, poi il fabbisogno se non ancora congelato. In Magazzino, un replay viene confrontato prima di nuovi controlli sul catalogo; nuova richiesta: materiali/unità, unicità attiva e infine disponibilità. Nel rilascio di Produzione, secondo ADR-0007: dopo l’associazione commessa/tentativo (404), se il tentativo è RESERVED e il piano della commessa ha almeno una lavorazione ASSIGNED o COMPLETED, 409 RESERVATION_IN_USE con requestId e stateUrl, prima di salvare l’intenzione RELEASE e senza rete; negli altri stati valgono le transizioni sotto. Il controllo e le assegnazioni si serializzano sulla commessa. Nessuna priorità è promessa tra più campi di input errati.

Produzione valida il rifiuto remoto completo e copia decision in lastObserved nella seconda transazione locale, prima di restituire il 409/422 di dominio. Non ricostruisce ID, righe, tempi, versione o dettagli mancanti e non esegue GET aggiuntive per completarli. La risposta locale conserva la stessa decision autorevole e usa il riferimento **locale** allo stato. Non inoltra URL interni o corpi non validati. Un errore di autenticazione della dipendenza non diventa il 403 dell'utente già autorizzato: mantiene il tentativo incerto con technicalCause DEPENDENCY_AUTHORIZATION_FAILED e 202 quando registrabile. Decisione mancante, incompleta o incoerente e risposta remota malformata: DEPENDENCY_PROTOCOL_ERROR, stato UNKNOWN e nessun falso REJECTED locale; 400/415 o REQUEST_CONTENT_CONFLICT inattesi sulla richiesta generata internamente: DEPENDENCY_REJECTED_REQUEST. Sono guasti di configurazione/protocollo da correggere, senza cambiare arbitrariamente snapshot o identità. Un 5xx o trasporto non raggiungibile produce DEPENDENCY_UNAVAILABLE; timeout DEPENDENCY_TIMEOUT. Non sono insufficienza di materiale.

503 di Produzione significa che non può registrare/restituire con affidabilità lo stato locale, anche dopo un possibile commit remoto. Prima di un commit locale confermato non invia nulla. Se il commit locale è ambiguo, non invia in quella chiamata: il retry con stessa chiave ritrova l'intenzione eventualmente salvata. Se la registrazione successiva fallisce, lo stato durevole precedente resta recuperabile. LOCAL_PERSISTENCE_UNAVAILABLE può essere registrata solo in una successiva transazione disponibile; non si promette di salvare l'errore nel database guasto.

## Stati locali e recupero esplicito

ProductionAttempt espone intent, status, localVersion, demand e lastObserved quando noto. lastObserved è una copia della decisione Magazzino, non uno stato ricalcolato localmente; requestId, workOrderId e righe devono coincidere. PENDING non ha ancora un lastObserved; UNKNOWN espone technicalCause e può conservare l’ultima osservazione valida; RELEASE_PENDING conserva la precedente conferma RESERVED. Una decisione conclusiva valida elimina la causa tecnica. localVersion è un contatore locale distinto dalla version remota. Aggiornamenti concorrenti confrontano la revisione dell'intenzione: una risposta vecchia non sovrascrive una nuova intenzione o una versione remota maggiore.

| Situazione locale | Comando e risultato |
| --- | --- |
| Nuovo tentativo | Persistenza RESERVE/PENDING → un PUT remoto → RESERVED, REJECTED o UNKNOWN |
| Replay POST in PENDING/UNKNOWN | 202, nessun invio; occorre reconcile |
| Replay POST in RESERVED / RELEASED | 200 con stato attuale del tentativo, nessun nuovo effetto |
| Replay POST in REJECTED | Stesso rifiuto 409/422, senza rivalutazione |
| RESERVED + release | Salva RELEASE/RELEASE_PENDING prima della rete; poi RELEASED oppure rimane RELEASE_PENDING. Secondo ADR-0007: con lavorazioni assegnate o completate, 409 RESERVATION_IN_USE senza intenzione né rete |
| RELEASE_PENDING + release o replay POST | 202, nessuna nuova riserva; usare reconcile |
| RELEASED + release | 200, nessun effetto |
| PENDING/UNKNOWN/REJECTED + release | 409 RESERVATION_NOT_ACTIVE; creazione incerta da risolvere prima |
| REJECTED/RELEASED + reconcile | 200 con stato noto, senza rete |
| RESERVED + reconcile | GET remota per verificare la decisione; 200 coerente oppure 202 UNKNOWN su anomalia |

La risposta al primo invio rimane PENDING se un altro invio è ancora in corso; una chiamata completata con esito non utilizzabile porta UNKNOWN. Un crash può lasciare PENDING: non significa «Magazzino non ha agito». Solo REJECTED e RELEASED chiudono il tentativo e consentono una nuova chiave. RESERVED resta attivo; PENDING, UNKNOWN e RELEASE_PENDING bloccano anch’essi nuovi tentativi.

Riconciliazione RESERVE: GET Magazzino con lo stesso requestId. Se 200, verifica ID, contenuto, versione e decisione, poi registra l'esito; RELEASED osservato porta anche intent a RELEASE. Se 404 e non è mai stata osservata una decisione, può esserci un vecchio invio in viaggio: reinvia solo lo stesso PUT/snapshot. Dopo una precedente conferma, invece, 404 o REJECTED incompatibile è DEPENDENCY_PROTOCOL_ERROR: nessuna ricreazione e stato UNKNOWN finché non viene chiarita l’anomalia. Se ancora non sa decidere, mantiene UNKNOWN e restituisce 202 con causa. Se il reinvio PUT produce un rifiuto persistito 409/422, valida e salva direttamente la decision ricevuta come lastObserved e risponde 200 REJECTED, senza un’altra GET. La lettura locale immediata deve restituire quella stessa decisione completa. Lo stesso vale se il commit remoto è avvenuto ma la registrazione locale è fallita. Non crea mai un ID nuovo per aggirare l'incertezza.

Riconciliazione RELEASE: GET Magazzino; RELEASED chiude, RESERVED consente solo il PUT release. Un 404 o un REJECTED incompatibile con una riserva prima confermata è DEPENDENCY_PROTOCOL_ERROR, mantiene RELEASE_PENDING e richiede indagine: non ricrea una riserva. La risposta di un precedente RESERVE in ritardo non torna a RESERVED dopo intenzione RELEASE. Una decisione remota con versione inferiore all'ultima osservata viene ignorata; stessa versione e contenuto diverso è errore di protocollo. RELEASED resta terminale anche con vecchi PUT concorrenti o successivi a un nuovo tentativo della commessa.

Non c'è un processo automatico di recupero: una persona autorizzata richiama reconcile, eventualmente dopo aver corretto configurazione/connessione, anche dopo riavvio. GET locale ripetuta non conclude l'operazione. Nessun rilascio automatico per timeout, nessuna cancellazione della commessa, nessuna transazione distribuita.

## Sicurezza e limiti di attesa

| Chiamante | Destinazione | Permesso |
| --- | --- | --- |
| Persona production, audience protoforge-production | Nuove API Produzione | Ruolo realm production; riserva, stato, recupero, rilascio |
| Persona inventory, audience protoforge-inventory | GET Magazzino | Ruolo realm inventory; stock e richieste, non comandi |
| Service account registrato del client protoforge-production-service | Magazzino | Audience protoforge-inventory; azp e sub verificati; client roles inventory.reserve/read/release sotto resource_access.protoforge-inventory.roles per rispettivi comandi/letture |
| Viewer, altri ruoli/client o token con audience errata | Nuove API | 403 per permesso/client assente, 401 per token invalido/audience errata |

I ruoli omonimi in claim diversi non concedono permessi applicativi. Il service account accede solo alle proprie richieste; il ruolo umano inventory legge le decisioni demo senza mutarle. Ordine/tentativo devono corrispondere in Produzione; non si introduce segregazione fra singoli utenti production. Servono controlli alle rotte e ai metodi e diniego predefinito delle altre API. Non si crea ora il client, non si modifica il realm e non si esportano credenziali. Il rinnovo token applicativo deve essere limitato nel tempo, senza retry infinito e senza inoltro del JWT umano.

Budget concordati nell'ADR: chiamata HTTP connessione 1 s, pool 1 s, risposta 3 s, totale 5 s; DB lock 1 s, statement 2 s. Un solo invio mutativo per invocazione; reconcile al massimo una GET e un PUT, rete totale 10 s. Budget endpoint 10 s ordinario, 15 s reconcile, inclusa acquisizione token e transazioni. Risposte 202 non promettono una conclusione entro quel tempo. Provare i limiti reali, compreso token endpoint indisponibile; /health del processo non certifica le dipendenze.

## Verifica e consegna futura

La [scheda](../../docs/tasks/TSK-04-material-reservations.md#criteri-di-accettazione) definisce le prove automatiche e Postman Linux/Windows. Sono essenziali concorrenza PostgreSQL reale, risposta persa dopo commit effettivo, ripartenza da intenzione durevole, rilascio concorrente e risposta tardiva; una collection sequenziale non li certifica.

Il dataset contiene validationCounterexamples con LF finale, CR/LF, spazi, tab, zero e carenze PCE frazionarie; rejectionChecks collega ciascuno dei tre rifiuti alla lettura locale immediata, anche dopo reconcile. rejectionConsistencyCounterexamples distingue le incoerenze semantiche dalla sola invalidità di schema.

La preparazione controlla struttura OpenAPI, schemi/esempi positivi e negativi, compatibilità dei pattern in ECMAScript e Python, coerenza delle decisioni, riferimenti e aritmetica dei dati. Non dimostra comportamento runtime, compatibilità del nuovo client o prove su Windows. Gli export Postman saranno introdotti con le API effettive secondo le convenzioni, preservando quelli di TSK-03.

Storia della preparazione: proposta iniziale `39a94204cc53534d7600d561e7c8f807ea1f4679`, correzioni B1/B2 e M1–M3 in `dea342b35e7a1e47780f6c0dc4c949bb478222d3`, poi accordo del team senza variazioni al disegno tecnico. Le evidenze storiche sono conservate nella scheda.
