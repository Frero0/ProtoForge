---
stato: accettata
aggiornato: 2026-12-23
---
# ADR-0007 — Pianificazione e completamento delle lavorazioni

Stato: **Accettata** il 15 dicembre 2026 da Federico e Davide; proposta iniziale della stessa data.
Attività: [TSK-09](../tasks/TSK-09-pianificazione-lavorazioni.md), fase 6 «Lavorazioni e Qualità».
Base documentale: main `68230b52884fc6cb49b1e21f716205b35167db69`.

## Contesto

[US02](../requirements/US02.md) chiede che Marco scelga operatore e macchina compatibili e disponibili e che il completamento di una lavorazione venga registrato prima della verifica di Qualità. AC02-04 richiede che un'assegnazione con risorsa incompatibile o macchina ferma sia rifiutata con un motivo. US02 e [US03](../requirements/US03.md) lasciano aperte la proprietà dei dati di macchine e operatori, l'ordine fra riserva e assegnazione e il controllo di disponibilità al momento dell'assegnazione.

Le scelte già accettate restano il quadro: servizi autonomi con dati propri ([ADR-0002](0002-struttura-backend-proposta.md)), PostgreSQL/JPA/Flyway/Testcontainers e dati simulati in un adattatore locale ([ADR-0004](0004-persistenza-prima-commessa-proposta.md)), riserva dell'intero fabbisogno con stato locale in Produzione e rilascio totale esplicito ([ADR-0005](0005-riserva-materiali-proposta.md)). Il [contratto della commessa](../../contracts/production/README.md) offre lo snapshot delle lavorazioni ordinate, senza assegnazioni né avanzamento.

Il [contratto concordato](../../contracts/work-planning/README.md) è l'autorità di campi, esiti e precedenze; questo ADR conserva motivazioni, alternative e conseguenze.

## Accordo del team del 15 dicembre 2026

**Accettata da Federico e Davide.** Fonte: la [review di Davide](https://github.com/Frero0/ProtoForge/pull/32#pullrequestreview-6354939265), APPROVED il 15 dicembre 2026 sull'head [`336fc7b2627413e640a953058e36477f811f87c2`](https://github.com/Frero0/ProtoForge/commit/336fc7b2627413e640a953058e36477f811f87c2) della [PR #32](https://github.com/Frero0/ProtoForge/pull/32), insieme alla conferma di Federico registrata sotto. Sullo stesso head la CI era verde. L'accordo di Davide è espresso nella sua review e non viene dedotto dal solo esito tecnico.

Davide accetta:

- le decisioni 1–9 come registrate in questo documento;
- il 409 RESERVATION_IN_USE sul rilascio di Produzione, deciso prima di salvare l'intenzione RELEASE e senza chiamare Magazzino;
- il formato degli ID pezzo `{codice}-P{n}`, con larghezza pari al maggiore fra 3 e le cifre della quantità;
- le quattro rotte: GET dell'anagrafica, GET del piano della commessa, PUT dell'assegnazione e POST del completamento con `{}`, con la `sequence` come identificativo della lavorazione;
- la divisione fra 422 per macchina o operatore sconosciuti, incompatibili o non qualificati e 409 per gli impedimenti di stato;
- la creazione del piano alla prima assegnazione riuscita, con GET senza scritture e nessuna riga dopo un rifiuto.

La review contiene due rilievi non bloccanti, sulla descrizione precisa della modifica al contratto delle riserve e sull'etichetta di un collegamento al forum. Sono recepiti con correzioni di testo descritte nella [scheda](../tasks/TSK-09-pianificazione-lavorazioni.md#revisione-di-davide-e-accordo--15-dicembre-2026). Le modifiche successive a `336fc7b` sono soltanto registrazioni documentali: quelle correzioni, questo accordo e l'aggiornamento degli stati. Decisioni, regole, percorsi, codici d'errore, scenari e dati del dataset non cambiano.

L'accettazione riguarda le decisioni e i contratti; non certifica implementazione, integrazione o comportamento runtime, che appartengono all'esecuzione di TSK-09.

### Conferma iniziale di Federico (storico)

Federico ha confermato il 15 dicembre 2026 le decisioni 1–9 sotto. È la sua conferma, non l'accordo del team: l'accordo di Davide si registra in questo documento dopo la sua review della preparazione, come avvenuto per l'[ADR-0005](0005-riserva-materiali-proposta.md#accordo-del-team-del-5-dicembre-2026). Fino ad allora la decisione resta Proposta e la modifica al contratto delle riserve resta proposta. Le scelte d'autore descritte più avanti (percorsi, codici d'errore, creazione del piano, formato degli ID pezzo) fanno parte di ciò che la review esamina.

Questo paragrafo conserva lo stato della proposta iniziale; l'accordo registrato sopra aggiorna lo stato corrente.

## Decisione accettata

### 1. Anagrafica di macchine e operatori

Produzione possiede un'anagrafica **simulata** di macchine e operatori, versionata nel [dataset](../../contracts/work-planning/work-planning-demo-data.json) e letta da un adattatore locale, come specifiche e preventivi di TSK-03. Manutenzione, introdotta in TSK-12, governerà fermi e interventi e riferirà le stesse macchine per ID; Produzione terrà la proiezione della disponibilità. Gli operatori sono figure di reparto, non account del realm.

### 2. Compatibilità e macchina ferma

Una macchina è compatibile con i codici di lavorazione che dichiara (CUT, DRILL, MILL nel dataset); un operatore è qualificato per i codici che dichiara. Un'assegnazione incompatibile, non qualificata o su macchina ferma è rifiutata con un codice che ne spiega il motivo (AC02-04). In TSK-09 la macchina ferma del dataset resta tale fino a TSK-12: la fermata è simulata e passa da una porta applicativa, che TSK-12 sostituirà con la proiezione degli eventi di Manutenzione senza cambiare l'API di assegnazione.

Rinvio: fermi reali, effetto su una lavorazione assegnata e controllo di versione facoltativo sono decisi in [ADR-0009](0009-manutenzione-fermi-proposta.md).

### 3. Granularità, stati e sequenza

Una lavorazione è una riga della specifica salvata nella commessa, eseguita sull'intera quantità. Ha tre stati: UNASSIGNED, ASSIGNED, COMPLETED. Finché non è completata si può riassegnare, conservando lo storico delle assegnazioni. È assegnabile soltanto la prima lavorazione non completata della commessa: lo snapshot ordinato di TSK-03 diventa la sequenza di lavoro.

### 4. Esclusività delle risorse

Una macchina e un operatore possono avere una sola lavorazione assegnata alla volta, anche fra commesse diverse. Il vincolo è reale nel database, con indici univoci parziali sulle lavorazioni ASSIGNED, così regge anche a richieste concorrenti su più processi; i conflitti sono 409. Non si introduce un calendario.

### 5. Riserva prima dell'assegnazione e rilascio bloccato

Assegnare richiede che lo stato locale di Produzione abbia per la commessa un tentativo di riserva RESERVED (ADR-0005). Non c'è alcuna chiamata a Magazzino: lo stato locale è la vista di Produzione e una chiamata remota aggiungerebbe attese ed esiti incerti a un'operazione che non li richiede.

US02 elenca la scelta delle risorse (passo 2) prima della riserva (passo 3) e lascia aperto ordine e atomicità. Questa decisione **rovescia l'ordine elencato**: prima la riserva, poi l'assegnazione. Così nessuna risorsa viene impegnata per una commessa senza materiali e non servono compensazioni quando la riserva fallisce.

Per conservare quella garanzia, il rilascio di Produzione risponde 409 RESERVATION_IN_USE se il tentativo è RESERVED e il piano ha lavorazioni assegnate o completate. È una modifica additiva al solo rilascio di Produzione nel [contratto delle riserve](../../contracts/material-reservations/README.md), che elenca con precisione ciò che cambia nell’OpenAPI; Magazzino e gli altri esiti non cambiano. «Additiva» indica l’estensione di esiti e schemi, non una compatibilità trasparente per il client attuale, che non riconosce il codice. TSK-11 mostrerà il nuovo errore. Assegnazioni e rilascio si serializzano sulla commessa nel database di Produzione: non può esistere una lavorazione assegnata con la riserva rilasciata.

### 6. Il piano è una risorsa nuova

Il piano delle lavorazioni è una risorsa distinta, collegata alla commessa per ID. Il contratto della commessa di TSK-03 resta invariato: stato CREATED, nessun nuovo campo, snapshot immutabile.

### 7. Completamento

Il completamento è registrato dalla persona con ruolo `production`: nessun nuovo ruolo, realm invariato. È idempotente per stato: ripeterlo su una lavorazione completata restituisce lo stesso completamento senza nuovo effetto. Salva un identificativo, la versione della lavorazione e l'istante UTC, insieme a macchina e operatore. TSK-09 non pubblica eventi né introduce RabbitMQ; la coerenza fra salvataggio e pubblicazione, compresa l'outbox, è decisa in TSK-10.

Rinvio: il completamento su macchina ferma è deciso in [ADR-0009 §7](0009-manutenzione-fermi-proposta.md#7-completamento-su-macchina-ferma).

### 8. Identità dei pezzi

Gli ID dei pezzi sono deterministici e derivano dalla commessa; Produzione li definisce e Qualità li registra al primo evento che li riguarda, con inserimento idempotente. La regola è decisa qui e implementata in TSK-10; TSK-09 non espone pezzi nelle API.

Rinvio: il momento in cui Qualità registra il pezzo è precisato in [ADR-0008 §1](0008-qualita-eventi-proposta.md#1-evento-di-completamento-lotto-e-pezzi).

Formato: `{codice commessa}-P{n}`, con `n` da 1 alla quantità della commessa, scritto in cifre decimali con zeri iniziali fino a una larghezza pari al **maggiore fra 3 e il numero di cifre della quantità**. La quantità massima accettata dal contratto della commessa è 2147483647, dieci cifre: la larghezza è quindi al massimo 10 e l'ID al massimo 44 caratteri (32 del codice, `-P`, 10 cifre). Esempi: PF-026 con 20 pezzi va da `PF-026-P001` a `PF-026-P020`; una commessa da 1000 pezzi usa `P0001`–`P1000`.

Il pezzo «P-020» di AC02-07 è l'etichetta breve del caso dimostrativo: il suo ID è `PF-026-P020`. La rilavorazione e le verifiche successive usano lo stesso ID, quindi non creano nuovi manufatti. Codice e quantità sono immutabili nello snapshot, perciò l'ID non cambia nel tempo. È anche univoco: il codice commessa è univoco e il suffisso dopo l'ultimo `-P` contiene solo cifre, quindi da un ID si ricava una sola coppia codice/numero. Gli zeri iniziali mantengono l'ordinamento alfabetico coerente con quello numerico dentro la commessa.

### 9. Responsabilità e coordinamento

Responsabile e revisore di TSK-09 sono nel [registro](../tasks/BOARD.md); quelli previsti per TSK-10 e TSK-11 nella [sequenza](../project-sequence.md#6--lavorazioni-e-qualità). Il contratto degli eventi di TSK-10 non viene scritto in parallelo da due persone.

### Scelte d'autore del contratto

**Percorsi.** Il piano appartiene alla commessa: `/api/production/work-orders/{orderId}/work-plan`, una sola risorsa per commessa, senza elenco dei piani. Le lavorazioni sono identificate dalla `sequence` dello snapshot, già stabile e univoca nella commessa, senza un nuovo ID. L'assegnazione è la sottorisorsa `.../operations/{sequence}/assignment` aggiornata con **PUT**: il client dichiara la coppia desiderata e ripetere la stessa richiesta non produce effetti. Il completamento è un comando **POST** su `.../completion` con corpo `{}`: registra un fatto e non sostituisce una rappresentazione; l'idempotenza deriva dallo stato della lavorazione, quindi non serve una chiave come per la riserva. L'anagrafica non appartiene a una commessa: GET `/api/production/resources` restituisce macchine e operatori in un'unica risposta, perché scegliere una risorsa compatibile e libera richiede di vederle; nessun filtro o paginazione.

**Codici d'errore.** Codici stabili e specifici, uno per motivo, così AC02-04 è dimostrabile e TSK-11 può spiegare ogni rifiuto. Si riusa la regola dei contratti esistenti: 422 quando i riferimenti inviati non sono utilizzabili per quella lavorazione in qualunque stato del sistema (macchina o operatore sconosciuti, incompatibili, non qualificati); 409 quando lo stato corrente lo impedisce e può cambiare (macchina ferma o occupata, operatore occupato, materiali non riservati, sequenza, lavorazione completata o non assegnata). MACHINE_STOPPED è 409 perché in TSK-12 la fermata diventerà temporanea. RESERVATION_IN_USE si aggiunge accanto a RESERVATION_NOT_ACTIVE, con gli stessi campi `requestId` e `stateUrl`. La precedenza dei controlli è fissa e documentata nel contratto per rendere riproducibili i test.

**Momento di creazione del piano.** Le righe del piano nascono alla **prima assegnazione riuscita** della commessa, nella stessa transazione e per tutte le lavorazioni dello snapshot. Prima, GET le deriva dallo snapshot senza scrivere. Un rifiuto non lascia righe e le commesse esistenti non richiedono migrazioni di dati. La serializzazione sulla commessa e l'unicità di commessa/sequence proteggono le creazioni concorrenti.

## Alternative considerate

- **Ordine di US02, assegnare prima di riservare:** impegnerebbe macchine e operatori per commesse che potrebbero non avere materiali e richiederebbe di annullare le assegnazioni al rifiuto della riserva.
- **Verifica remota della riserva in Magazzino a ogni assegnazione:** aggiunge una dipendenza sincrona, tempi di attesa ed esiti incerti; lo stato locale di ADR-0005 è già la vista autorevole di Produzione.
- **Bloccare il rilascio in Magazzino:** Magazzino non conosce il piano e non deve leggerne i dati.
- **Anagrafica posseduta da Manutenzione:** Manutenzione non esiste prima di TSK-12; Produzione resterebbe bloccata o dovrebbe copiarne i dati. Con l'anagrafica in Produzione Manutenzione riferisce le macchine per ID.
- **Disponibilità letta direttamente dal dataset nelle regole:** costringerebbe TSK-12 a modificare l'assegnazione; la porta isola la sorgente.
- **Lavorazioni per singolo pezzo o completamenti parziali:** moltiplicano righe e stati senza che US02 lo richieda; i pezzi contano per Qualità, in TSK-10.
- **Calendari o finestre temporali delle risorse:** richiedono durate e pianificazione nel tempo fuori dal prototipo.
- **Controllo di versione esplicito (If-Match) sull'assegnazione:** previene sovrascritture fra due persone, ma aggiunge un protocollo al client; la serializzazione e lo storico conservano comunque ogni decisione. Può essere valutato in TSK-11 se emerge il bisogno.
- **Righe del piano create con la commessa, alla prima GET o con un comando dedicato:** la prima cambia la creazione di TSK-03 e richiede una migrazione dei dati esistenti; la seconda rende una lettura una scrittura concorrente; la terza aggiunge un passo senza valore per l'utente.
- **Codici d'errore generici:** un solo codice per tutte le incompatibilità non soddisferebbe la motivazione richiesta da AC02-04.
- **ID pezzo a larghezza fissa di 10 cifre:** uniforme ma produce `PF-026-P0000000020`, lontano dal caso dimostrativo; ID casuali o UUID non sono ricostruibili dalla commessa e richiederebbero di comunicarli.
- **Nuovo ruolo operatore per il completamento:** richiede modifiche al realm e il legame fra persona e operatore, fuori da questo incremento.
- **Evento di completamento già in TSK-09:** anticiperebbe RabbitMQ e la decisione sull'outbox, che appartengono a TSK-10.

## Conseguenze

Produzione ottiene una nuova migrazione Flyway con le tabelle del piano, dello storico e dei completamenti, gli indici univoci parziali e i vincoli di commessa/sequence; JPA in validate e prove su PostgreSQL reale secondo ADR-0004. Il dataset viene confezionato nel JAR dalla fonte in `contracts/work-planning/`. La transazione di rilascio della riserva acquisisce il controllo sul piano; il resto del flusso di TSK-04 non cambia.

TSK-10 trova nel completamento identificativo, versione, istante e risorse da trasportare nell'evento, e la regola degli ID pezzo da implementare. TSK-11 deve mostrare piano, rifiuti e il nuovo 409 del rilascio: oggi l'interfaccia di TSK-08 tratta un 409 con codice sconosciuto come risposta inattesa con esito incerto, senza confermare il rilascio. TSK-12 sostituisce la sorgente della disponibilità e decide che cosa accade a una lavorazione già assegnata su una macchina che si ferma.

Limiti accettati: dopo il completamento la riserva resta impegnata, perché consumo dei materiali e chiusura della riserva sono fuori perimetro; lo storico cresce senza pulizia; due persone con ruolo `production` possono riassegnare in sequenza la stessa lavorazione e l'ultima decisione diventa corrente, con entrambe nello storico. Se una riconciliazione di TSK-04 osservasse una riserva rilasciata in Magazzino con lavorazioni assegnate, sarebbe un'anomalia di protocollo gestita dalle regole di ADR-0005: il piano non cambia automaticamente.

## Perimetro escluso

Eventi, RabbitMQ e outbox; servizio Qualità e registrazione dei pezzi; interfaccia (TSK-11); legame fra operatore e utente; calendari; completamenti parziali; consumo dei materiali; fermi reali e ripianificazione (TSK-12, TSK-13). Nessuna modifica al realm, al contratto della commessa o a Magazzino. Le tecnologie del corso non ancora pianificate per questa fase non entrano nel task.
