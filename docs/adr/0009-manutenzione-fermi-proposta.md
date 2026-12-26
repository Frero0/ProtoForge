---
stato: accettata
aggiornato: 2026-12-23
---
# ADR-0009 — Servizio Manutenzione, fermi e ripristini

Stato: **Accettata** da Federico il 23 dicembre 2026, secondo la [procedura](../tasks/README.md#revisione-indipendente) che consente a uno dei due componenti di accettare una decisione. Davide è informato nella PR della preparazione; questo documento non gli attribuisce accordi o verifiche.
Attività: [TSK-12](../tasks/TSK-12-manutenzione-fermi.md), fase 7 «Fermi e ripristini».
Base documentale: main `41b8dd0c89cdb95e7d3b495accd86695023dfb74`.

## Contesto

[US03](../requirements/US03.md) chiede che il personale di Manutenzione registri il fermo e il ripristino di una macchina, che Produzione lo sappia e che il responsabile della produzione decida come ripartire. Il ripristino non deve riavviare nulla da solo.

Oggi la fermata è finta: il dataset di TSK-09 dichiara MC-CNC-02 ferma per sempre e le regole la leggono da una porta applicativa, cioè un'interfaccia che nasconde da dove arriva il dato. [ADR-0007](0007-pianificazione-lavorazioni-proposta.md#2-compatibilità-e-macchina-ferma) prevede che questo task sostituisca la sorgente con i fermi veri e decida che cosa accade a una lavorazione già assegnata. [ADR-0008](0008-qualita-eventi-proposta.md) offre gli strumenti: eventi su RabbitMQ, outbox (la tabella in cui il messaggio si salva insieme al fatto), inbox (la tabella dei messaggi già elaborati) e DLQ (la coda dei messaggi non elaborabili).

Il problema centrale è il **ritardo**. Produzione conosce un fermo solo quando l'evento arriva. Nel frattempo può accettare un'assegnazione su una macchina già ferma, e un fermo può arrivare mentre qualcuno sta assegnando o completando proprio su quella macchina.

Campi, codici e precedenze sono nei contratti: [Manutenzione](../../contracts/maintenance/README.md), [eventi](../../contracts/events/README.md#eventi-di-manutenzione), [macchine ferme viste da Produzione](../../contracts/machine-stoppages/README.md), [pianificazione](../../contracts/work-planning/README.md#fermi-reali-e-controllo-di-versione). Questo ADR conserva motivi, alternative e conseguenze.

## Decisione accettata

### 1. Il fermo

Un fermo e il relativo intervento sono **una sola scheda**. All'apertura si indicano il motivo (`BREAKDOWN`, guasto; `PLANNED_MAINTENANCE`, manutenzione programmata; `OTHER`, altro) e una descrizione obbligatoria di 1–500 caratteri. Al ripristino si descrive il lavoro svolto, anch'esso obbligatorio, di 1–500 caratteri.

Il fermo parte subito, con istanti assegnati dal server; non si registrano fermi futuri. Una macchina ha al massimo un fermo aperto, garantito da un **indice univoco parziale**, cioè un vincolo del database che vale solo per le righe non ancora ripristinate.

*Motivo.* AC03-01 chiede di poter risalire a macchina, intervento e inizio del fermo: una scheda li contiene tutti e non lascia interventi senza fermo o fermi senza spiegazione.

*Scartate.* **Interventi separati dal fermo**: servirebbero un secondo ciclo di vita e regole per collegarli, senza un criterio che li richieda. **Fermi programmati nel futuro**: richiedono un calendario, che [ADR-0007 §4](0007-pianificazione-lavorazioni-proposta.md#4-esclusività-delle-risorse) esclude, e qualcosa che li faccia scattare all'ora prevista.

### 2. API di Manutenzione

Prefisso `/api/maintenance`. Il fermo si registra con PUT `/machines/{machineId}/stoppages/{number}`, il ripristino con PUT `.../stoppages/{number}/restoration`. Il numero cresce di uno per macchina ed è indicato da chi registra: una richiesta ripetuta o in ritardo non diventa così un fermo in più.

- Prima registrazione: 201.
- Ripetizione identica: 200 senza effetto, anche se il fermo nel frattempo è stato ripristinato.
- Stesso numero e contenuto diverso: 409.
- Numero inatteso: 409, con quello atteso.
- Nuovo fermo mentre uno è aperto: 409.

Due letture servono alle schermate di TSK-13: l'elenco delle macchine con stato, fermo aperto e prossimo numero, e lo storico di una macchina.

*Motivo.* È lo schema delle verifiche di Qualità, già provato: il numero identifica il fatto ed è comprensibile per la persona.

*Scartate.* **UUID scelto dal client**: idempotente, ma due persone che segnalano lo stesso guasto creerebbero due schede e la persona non saprebbe che cosa significa l'identificativo. **POST idempotente per stato**: una richiesta di fermo arrivata in ritardo, dopo il ripristino, fermerebbe di nuovo la macchina.

### 3. Macchine riferite per ID

L'anagrafica resta di Produzione ([ADR-0007 §1](0007-pianificazione-lavorazioni-proposta.md#1-anagrafica-di-macchine-e-operatori)). Manutenzione tiene un elenco locale di soli ID e nomi, letto dallo stesso dataset versionato e confezionato nel proprio JAR. Un ID sconosciuto riceve 404 MACHINE_NOT_FOUND.

*Motivo.* Manutenzione deve rifiutare una macchina inesistente e mostrarne il nome senza dipendere da Produzione. L'anagrafica è simulata e cambia solo con una nuova versione del codice. L'ID è nel percorso, e negli altri contratti ciò che manca nel percorso è un 404.

*Scartate.* **Chiamata REST a Produzione**: un guasto di Produzione impedirebbe di registrare un fermo. **Controllo del solo formato**: un errore di battitura fermerebbe una macchina che non esiste, e l'evento finirebbe in DLQ. **Evento con l'anagrafica**: aggiunge un flusso e uno stato iniziale da gestire per dati che non cambiano. **422 per la macchina sconosciuta**: è lo stato usato in work-planning, dove però l'ID è nel corpo del comando; nel percorso sarebbe un'eccezione agli altri contratti.

### 4. Eventi

`maintenance.machine-stopped` e `maintenance.machine-restored`, con la busta comune di ADR-0008.

| Campo | Valore |
| --- | --- |
| `producer` / `aggregateType` | `maintenance` / `machine` |
| `aggregateId` | ID della macchina |
| `aggregateVersion` | Fermo numero n: 2n−1. Ripristino numero n: 2n |
| `correlationId` | ID del fermo, che lega apertura e ripristino |

Il fermo porta macchina, `stoppageId`, numero, motivo e istante; il ripristino macchina, `stoppageId`, numero e istante. I testi liberi restano in Manutenzione.

In Produzione, per ogni macchina, **vince la versione più alta**, anche se ne manca una intermedia. Il confronto vale fra i due tipi di evento. L'inbox di TSK-10 cerca l'ultima versione per tipo e aggregato, quindi qui non basta: un vecchio fermo non troverebbe il ripristino successivo e fermerebbe di nuovo la macchina. Il riferimento è la versione salvata nella **proiezione** della macchina, cioè nella copia locale che Produzione aggiorna con gli eventi. L'inbox resta la barriera contro la ripetizione dello stesso `eventId`.

| Situazione | Esito |
| --- | --- |
| Ripristino arrivato senza il suo fermo | Applicato |
| Fermo vecchio arrivato dopo | SUPERSEDED |
| Stesso fatto con un altro `eventId` | ALREADY_APPLIED |
| Macchina sconosciuta, o versione incoerente con il numero | DLQ, INCONSISTENT_FACT |

La coda è `production.maintenance-events`, con la propria DLQ e gli stessi argomenti delle altre. Manutenzione ha l'outbox e nessuna inbox, perché non riceve eventi.

*Motivo.* Lo stato di una macchina è l'ultimo fatto che la riguarda: chi è alla versione 4 non ha bisogno della 3 per sapere che la macchina è disponibile. La formula 2n−1/2n dà un ordine unico ai due tipi senza un contatore in più.

*Scartate.* **Coda di Qualità condivisa**: un messaggio di Qualità fermo sui ritentativi ritarderebbe i fermi, e viceversa. **Ordine rigido senza salti**: un messaggio finito in DLQ bloccherebbe tutti i successivi della stessa macchina fino a un intervento a mano.

### 5. Stato iniziale

Nessun evento ricevuto significa macchina disponibile. `simulatedAvailability` esce dal dataset e le prove di TSK-09 su MC-CNC-02 registrano prima un fermo vero.

*Motivo.* Una sola sorgente: la macchina è ferma se e solo se Manutenzione lo ha detto.

*Scartate.* **Fermo iniziale con un comando demo**: un'altra via per creare fermi, da mantenere e spiegare. **Dataset valido fino al primo evento**: MC-CNC-02 sarebbe ferma in Produzione e disponibile in Manutenzione, senza un fermo da ripristinare.

### 6. Lavorazione coinvolta

«Da ripianificare» è uno stato **ricavato**, non salvato: una lavorazione ASSIGNED su una macchina ferma. Resta assegnata; macchina e operatore restano impegnati; nessuna riassegnazione automatica. Al ripristino il segno sparisce e l'assegnazione torna valida, ma nulla riparte da solo.

Ripetere la stessa coppia macchina/operatore su una macchina ferma resta 200 senza effetto: è la regola di TSK-09 e **non** è una conferma dell'assegnazione.

*Motivo.* Un dato ricavato non può contraddire quelli da cui deriva, e il responsabile resta l'unico a decidere (AC03-03, AC03-05).

*Scartate.* **Segno salvato fino a una decisione**: resterebbe acceso anche dopo il ripristino, chiedendo una conferma che nessun criterio richiede. **Assegnazione tolta dal fermo**: un evento cambierebbe il piano al posto della persona, e un fermo breve costerebbe una nuova pianificazione.

### 7. Completamento su macchina ferma

Il completamento riceve 409 MACHINE_STOPPED. Se la lavorazione è già COMPLETED la ripetizione resta 200.

*Motivo.* Un completamento è definitivo e può aprire il lotto in Qualità: meglio rifiutarlo che non poterlo annullare.

*Limite.* Un lavoro finito davvero prima del guasto si registra dopo il ripristino, con l'istante di quel momento.

*Scartate.* **Completamento permesso**: accetterebbe come finito un lavoro interrotto dal guasto. **Permesso con conferma**: aggiunge un campo al comando e sposta sulla persona un controllo che il sistema sa fare.

### 8. Macchine ferme viste da Produzione

Rotta nuova di sola lettura, ruolo `production`: GET `/api/production/machine-stoppages`. Una voce per macchina ferma, con ID, nome, motivo, inizio e la lavorazione coinvolta oppure `null`. La lavorazione porta commessa, codice, `sequence`, codice lavorazione, versione, operatore e le **macchine alternative**: compatibili, disponibili e libere. Se l'elenco è vuoto si attende: macchina, operatore e riserva restano impegnati.

Piano e anagrafica **non ricevono campi**: il client di TSK-11 rifiuta quelli che non conosce.

*Motivo.* Chi decide trova in una risposta che cosa è fermo, che cosa ne risente e dove può spostarlo. La versione serve al controllo della decisione 10.

*Scartate.* **Comando di annullamento dell'assegnazione**: nessun criterio lo chiede e aprirebbe la questione della riserva. **Rotta senza alternative**: ogni client dovrebbe ricostruire la regola di compatibilità incrociando anagrafica e piani.

### 9. Gara fra evento e comandi

La proiezione ha una riga per macchina. Assegnazione e completamento la bloccano **in lettura** dopo la commessa; l'evento la blocca **in scrittura** e non tocca commesse o lavorazioni.

**Rendere bloccabile una riga assente.** Una macchina mai fermata non ha una riga, e un lock su una riga che non esiste non blocca nulla: evento e comando non si vedrebbero. Perciò chi arriva, comando o evento, esegue prima `INSERT ... ON CONFLICT DO NOTHING` di una riga neutra (versione 0, disponibile) e poi la blocca, nella stessa transazione. Se un'altra transazione sta inserendo la stessa riga, l'INSERT ne attende la fine; la lettura con lock che segue vede il dato già salvato, perché l'isolamento è READ COMMITTED. Il comando usa `FOR SHARE`: `FOR KEY SHARE` non basterebbe, perché non si oppone all'aggiornamento di colonne non chiave. L'ID si controlla sull'anagrafica prima dell'INSERT, così non nascono righe per macchine inesistenti.

**Ordine dei lock.**

| Chi | Primo | Secondo | Terzo |
| --- | --- | --- | --- |
| Assegnazione | Commessa, in scrittura | Macchina richiesta, in lettura | Righe del piano e indici univoci |
| Completamento | Commessa, in scrittura | Macchina assegnata, in lettura | Righe del piano e outbox |
| Evento di Manutenzione | Riga dell'inbox | Macchina, in scrittura | — |

**Perché non c'è deadlock.** Un deadlock richiede un ciclo di attese. L'evento, quando attende la macchina, possiede solo la propria riga dell'inbox, che nessun comando chiede; quando possiede la macchina non attende altro. Chi attende l'evento quindi non è mai atteso da lui. Ogni comando blocca una sola macchina e sempre dopo la commessa, quindi due comandi non si attendono in croce sulle macchine. I conflitti fra due assegnazioni restano quelli di TSK-09, decisi dagli indici univoci.

**Esiti.** Se il comando prende la riga per primo, riesce; l'evento attende il commit e la lavorazione, se ancora ASSIGNED, risulta subito coinvolta. Se vince l'evento, il comando riceve 409 MACHINE_STOPPED. Un lock non ottenuto entro 1 s è un errore tecnico: 503 per il comando, nuovo tentativo per l'evento.

Resta il **ritardo di propagazione**: un'assegnazione accettata prima che Produzione riceva il fermo risulta coinvolta appena l'evento arriva.

*Scartate.* **Sola segnalazione, senza lock**: un'assegnazione e un completamento potrebbero riuscire dopo che Produzione ha registrato il fermo. **Chiamata sincrona a Manutenzione**: renderebbe Produzione dipendente dalla sua disponibilità e non chiuderebbe comunque la finestra fra risposta e commit.

### 10. Controllo di versione facoltativo

Assegnazione e completamento accettano l'intestazione HTTP `If-Match: "<versione>"`, con cui il client dichiara la versione della lavorazione che ha visto. Senza intestazione nulla cambia. Forma non valida: 400. Versione diversa: 412 OPERATION_CHANGED.

- Nell'assegnazione si controlla dopo OPERATION_ALREADY_COMPLETED e dopo la ripetizione della stessa coppia (200).
- Nel completamento si controlla dopo la ripetizione su COMPLETED (200) e prima di MACHINE_STOPPED.

È l'ultima tappa dell'esecuzione. Il frontend riceve solo il nuovo codice in elenco, il messaggio e il test; le schermate lo useranno in TSK-13.

*Motivo.* Con i fermi la ripianificazione diventa frequente e due persone possono decidere sulla stessa lavorazione partendo da schermate diverse. [ADR-0007](0007-pianificazione-lavorazioni-proposta.md#alternative-considerate) aveva scartato questo controllo in assenza del bisogno e TSK-11 lo ha lasciato senza un task. Le ripetizioni vengono prima, così un comando ripetuto dopo una risposta persa resta 200.

*Scartate.* **Rinvio a TSK-13**: unirebbe schermate e modifica del contratto. **Rinvio senza task**: lascia aperto un limite noto.

### 11. Accesso

Ruolo realm `maintenance`, utente `maintenance-demo` e audience `protoforge-maintenance` sui client Postman e frontend, con uno script di provisioning ripetibile sul modello di Qualità. Solo `maintenance` usa le API di Manutenzione; `production` legge i fermi da Produzione.

Porta 8083, database `maintenance`, utente PostgreSQL `maintenance_app`. L'utente RabbitMQ `maintenance-service` pubblica solo i due eventi, non legge e non configura; `production-service` legge anche la coda nuova. Il job `maintenance` entra in `ci`.

*Motivo.* Ogni servizio conserva dati, credenziali e permessi propri, come in [ADR-0002](0002-struttura-backend-proposta.md) e ADR-0008 §7.

### 12. Prove

- **Pact** per i due eventi: chi riceve dichiara i campi che gli servono, chi pubblica dimostra di produrli.
- PostgreSQL e RabbitMQ reali con Testcontainers. Niente H2: il comportamento da provare sono lock e indici parziali di PostgreSQL.
- Gare: fermo/assegnazione, fermo/completamento, due fermi, fermo/ripristino.
- Runner con processi reali: broker fermo, arresto dopo il commit, duplicati, evento vecchio e DLQ.
- Regressioni e collection Postman. Prova guidata su Linux nello stack `protoforge-tsk12`, con i servizi Java avviati uno per volta e al massimo due accesi insieme: prima Magazzino e Produzione, poi Produzione e Manutenzione. Qualità resta spenta.

## Scelte d'autore

Nomi e codici non fissati dalle decisioni, scelti nella preparazione. Si possono correggere senza riaprire la decisione.

- **Nomi dei campi.** Manutenzione: `reason`, `description`, `workPerformed`, `stoppageId`, `number`, `stoppedAt`, `restoration`, `restoredAt`, `status`, `openStoppage`, `nextStoppageNumber`. Eventi: `stoppageNumber` per il numero. Produzione: `machineStoppages`, `affectedOperation`, `operationCode`, `operationVersion`, `alternativeMachines`.
- **Codici di Manutenzione.** STOPPAGE_CONFLICT e RESTORATION_CONFLICT (stesso numero, contenuto diverso), MACHINE_ALREADY_STOPPED (fermo ancora aperto), MACHINE_NOT_STOPPED (ripristino senza un fermo aperto), STOPPAGE_NUMBER_UNEXPECTED con `expectedStoppageNumber`.
- **404 solo per la macchina.** Un numero di fermo mai registrato resta un 409: ripristinarlo è STOPPAGE_NUMBER_UNEXPECTED, oppure MACHINE_NOT_STOPPED se nulla è fermo.
- **`nextStoppageNumber` nullo con un fermo aperto**, come `nextInspectionNumber` in Qualità: finché non si ripristina, un nuovo fermo non è ammesso.
- **Descrizioni di soli spazi rifiutate.** Un testo obbligatorio deve contenere almeno un carattere diverso da spazio, tabulazione e a capo. Il testo si salva com'è, senza rifilature.
- **`reason` a forma fissa nell'evento e nella lettura di Produzione,** come il codice difetto di ADR-0008: un motivo nuovo non richiede una nuova `eventVersion`. In Manutenzione l'elenco è chiuso.
- **Un ripristino con lo stesso numero ma `stoppageId` diverso** da quello del fermo già applicato è un fatto incoerente e va in DLQ.
- **Posizione di 412 nel completamento:** subito dopo la ripetizione su COMPLETED, quindi anche prima di OPERATION_NOT_ASSIGNED, nella stessa posizione relativa dell'assegnazione.
- **Forma di `If-Match`.** Un solo valore fra virgolette, intero senza zeri iniziali. `*`, elenchi e valori deboli (`W/"1"`) sono 400. Le risposte non aggiungono l'intestazione `ETag`: la versione è già nel corpo.
- **Ordine degli elenchi.** Macchine nell'ordine dell'anagrafica, storico per numero crescente, macchine ferme dalla più vecchia. Nessun filtro né paginazione.
- **Dataset separato per i nuovi eventi**, `machine-events-demo-data.json`: i test di Qualità e il runner di TSK-10 eseguono tutto il contenuto di quello esistente e non conoscono Manutenzione.

## Conseguenze

Nasce il quarto servizio di dominio. Produzione riceve una migrazione con la proiezione, un secondo consumatore e la lettura delle macchine ferme; `GET /resources` mostra la disponibilità reale senza cambiare forma. Il contratto di work-planning cambia in modo additivo, tranne un punto: il completamento può essere rifiutato per una macchina ferma.

Con il broker fermo Manutenzione continua a registrare fermi e ripristini; Produzione li conosce alla ripresa.

Limiti accettati:

- Fra la registrazione del fermo e la sua ricezione, Produzione può accettare assegnazioni e completamenti su quella macchina.
- Un lavoro finito prima del guasto si registra dopo il ripristino.
- Una scheda registrata non si corregge né si cancella; un fermo aperto per errore si chiude con un ripristino.
- Se il ripristino finisce in DLQ, per Produzione la macchina resta ferma finché il messaggio non viene ripubblicato a mano o non arriva un fatto più recente.
- L'ordinamento usa le versioni, non gli istanti; storico, outbox e inbox crescono senza pulizia.
- Una macchina ferma senza alternative tiene impegnati operatore e materiali fino al ripristino.
- L'identità di chi registra non viene salvata, come in Qualità.

## Perimetro escluso

Schermate di macchine e ripianificazione (TSK-13); calendari e fermi futuri; annullamento di un'assegnazione; ricambi e costi degli interventi. Resilienza delle chiamate (TSK-21), Kafka e Redis (TSK-22), saga e 2PC (TSK-23) restano nelle rispettive fasi. Magazzino e Qualità non cambiano.
