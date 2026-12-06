---
stato: accettato
aggiornato: 2026-12-06
---
# ADR-0005 — Riserva persistente dell'intero fabbisogno

Stato: **Accettato** il 5 dicembre 2026; proposta iniziale della stessa data.
Attività: [TSK-04](../tasks/TSK-04-material-reservations.md), fase 4 «Magazzino e riserva».
Base documentale: main `ba5290ed081b8a6e55bda2f5c8c47fef954efcb4`.

## Contesto e autorità delle scelte

[US02 AC02-02/03](../requirements/US02.md) richiede che la riserva impedisca il sovraimpegno e renda espliciti i conflitti. [ADR-0002](0002-struttura-backend-proposta.md) ha già accettato REST, PostgreSQL, applicazioni autonome e database/utenti distinti, senza accessi ai dati altrui. [ADR-0003](0003-versioni-bootstrap-proposta.md) conserva le versioni comuni. [ADR-0004](0004-persistenza-prima-commessa-proposta.md) e il [contratto della commessa](../../contracts/production/README.md) sono accettati per Produzione; non hanno già deliberato l'estensione delle scelte di persistenza a Magazzino.

## Accordo del team del 5 dicembre 2026

**Accettato da Federico e Davide**, sulla preparazione corretta alla revisione [`dea342b35e7a1e47780f6c0dc4c949bb478222d3`](https://github.com/Frero0/ProtoForge/commit/dea342b35e7a1e47780f6c0dc4c949bb478222d3) della [PR #14](https://github.com/Frero0/ProtoForge/pull/14). Fonte: conferma esplicita fornita da Federico, che approva la preparazione corretta e conferma l'accettazione di Davide delle decisioni tecniche e dei nominativi proposti. Non si deduce l'accordo dal solo commento di revisione tecnica e non si registra un'approvazione GitHub per conto di Davide.

L'accordo comprende questo ADR, [contratto OpenAPI e dataset](../../contracts/material-reservations/README.md), criteri AC04-01–14 e piano delle verifiche nella [scheda](../tasks/TSK-04-material-reservations.md), incluse le correzioni B1/B2 e M1–M3. Comprende quindi anche ricette/unità/snapshot, atomicità multiriga, concorrenza e duplicati, timeout/recupero/rilascio, estensione JPA/Flyway/validate/Testcontainers a Magazzino, provisioning conservativo e identità/permessi. I nominativi confermati sono registrati nel [BOARD](../tasks/BOARD.md), autorevole per assegnazioni e stato.

Il paragrafo seguente conserva le condizioni di avvio alla data dell’accordo del 5 dicembre. Revisione finale e integrazione sono state completate il 6 dicembre tramite [PR #14](https://github.com/Frero0/ProtoForge/pull/14); stato corrente ed evidenze sono nella [scheda](../tasks/TSK-04-material-reservations.md#integrazione-della-preparazione--6-dicembre-2026).

L'accettazione tecnica non modifica il disegno revisionato né certifica l'implementazione o le verifiche applicative future. TSK-04 resta **Bloccata** fino alla revisione formale finale e all'integrazione della preparazione su main. La PR può passare da draft a pronta per la revisione; questo non rende Pronta l'attività.

### Accordo iniziale di Federico (storico)

Federico ha confermato il 5 dicembre **riserva dell'intero fabbisogno, rilascio totale esplicito e recupero inizialmente manuale degli esiti incerti**. È il suo accordo su queste tre scelte. Non attesta l'accordo di Davide sul presente ADR, sul contratto o sugli altri dettagli. Tutto il disegno nuovo qui sotto resta proposto, da revisionare e concordare. La sola integrazione di documentazione non equivale ad accettazione tecnica.

Questo paragrafo conserva lo stato della proposta iniziale; l’accordo successivo registrato sopra aggiorna lo stato corrente.

La fonte preparatoria è il dossier del 5 dicembre [registrato nelle fonti](../../context/SOURCES.md#preparazione-di-tsk-04-del-5-dicembre-2026). Il contratto è l'autorità dei campi e degli esiti; questo ADR conserva motivazioni, consistenza e conseguenze. TSK-03 resta Conclusa. CREATED descrive la commessa esistente, non una conferma di materiali o un avvio di lavorazioni.

## Alternative

- Leggere la disponibilità e aggiornare dopo: non impedisce che due richieste impegnino gli stessi materiali.
- Riservare riga per riga o soltanto una parte: richiede compensazioni e un diverso significato di successo. Proponiamo tutte le righe oppure nessuna.
- Un database condiviso o una transazione distribuita: viola la proprietà dei dati oppure introduce coordinamento non deliberato. Proponiamo transazioni locali e recupero esplicito.
- Ricalcolare il fabbisogno a ogni tentativo: una fixture aggiornata cambierebbe la richiesta già decisa. Proponiamo uno snapshot immutabile.
- Retry automatici senza identità durevole: possono duplicare impegni dopo un timeout. Proponiamo identità stabile e azione manuale di recupero; un processo automatico futuro richiederà accordo separato.
- Scadenza automatica o rilascio parziale: richiedono politiche di durata/consumo fuori da questo incremento. Proponiamo rilascio totale esplicito senza scadenza.

## Decisione accettata

### Fabbisogno e proprietà

Una ricetta di Progettazione simulata fornisce quantità per manufatto. Produzione la seleziona dalla coppia specifica/revisione già salvata e dalla revisione di ricetta configurata nel dataset. Il materiale principale deve coincidere con quello della specifica salvata. Totale di ogni riga = quantità della commessa × quantità per manufatto, con decimali esatti, senza arrotondamenti. Non si deducono quantità da materialCode o dalle descrizioni CUT/DRILL.

Produzione salva, prima di ogni primo invio, uno snapshot separato con origine, quantità per manufatto e totali. Snapshot e intenzione iniziale sono nella stessa transazione locale; richieste concorrenti sullo stesso ordine scelgono una sola versione. Dopo il primo tentativo durevole, anche rifiutato, nessun cambio fixture modifica quello snapshot. Per una vecchia commessa senza ricetta corrispondente si rifiuta con 422; non si riscrivono i dati di TSK-03. I nuovi endpoint espongono il fabbisogno senza aggiungere campi al WorkOrder accettato.

Magazzino possiede catalogo, unità canoniche, giacenze, richieste e riserve. Produzione possiede snapshot, chiavi del chiamante, intenzioni e ultima osservazione remota. Gli ID esterni non hanno foreign key fra database. Non si condividono entità persistenti, repository o modelli di dominio.

### Persistenza e concorrenza locale

Adottiamo per Magazzino JPA, migrazioni SQL Flyway, Hibernate validate e Testcontainers/PostgreSQL reale, per riusare un percorso già verificato in Produzione. È l'estensione motivata accettata con questo ADR, senza nuove librerie di contratto o aggiornamenti di versione impliciti.

Adottiamo database inventory e ruolo inventory_app sulla stessa istanza locale PostgreSQL, senza privilegi amministrativi né accessi al database production. Ogni processo migra solo il proprio schema. La futura esecuzione dovrà verificare privilegi in entrambi i sensi. Su volume esistente serve provisioning esplicito e conservativo: initdb eseguito solo alla prima inizializzazione non aggiorna un volume già in uso. Provare sia database vuoto sia aggiunta di inventory a Produzione già popolata, senza cancellarne il volume. Anche l'aggiornamento del realm esistente deve avere una procedura verificata: non presumere che reimportare il JSON lo sostituisca.

Per ogni materiale: available = onHand − reserved e 0 ≤ reserved ≤ onHand. La riserva non riduce onHand. Magazzino serializza richieste sulla stessa identità, poi le decisioni della stessa commessa, quindi blocca tutte le giacenze in ordine di materialCode. Valida tutte le righe e salva decisione e variazione di reserved in una sola transazione. Una riga insufficiente produce REJECTED persistito e nessun impegno su tutte le righe. Materiali/unità non utilizzabili producono anch'essi un rifiuto persistito. Errori tecnici provocano rollback, mai un falso rifiuto di scorte.

Vincoli univoci e lock PostgreSQL proteggono requestId e l'unica riserva attiva per commessa anche su più processi. Un vincolo sulla sola requestId non protegge due ID diversi per lo stesso ordine: serve serializzazione durevole per workOrderId e vincolo di unicità attiva. Le race sulle righe ancora inesistenti vanno risolte tramite vincoli e rilettura in nuova transazione, senza 500 da duplicato. Il rilascio usa lo stesso ordine dei lock. Nessun synchronized locale sostituisce questa prova.

Produzione serializza la commessa e impone l'unicità della chiave cliente e del tentativo non terminale per ordine nel database. Una breve transazione registra intenzione e requestId; HTTP avviene fuori dalla transazione; una seconda transazione registra la risposta solo se ancora compatibile con intenzione e versione. Nessun lock resta aperto durante la rete. Non esiste atomicità fra i due database.

### Identità, stati e recupero

Il [contratto](../../contracts/material-reservations/README.md) definisce chiavi, equivalenza semantica, risposte e transizioni. Chiavi e decisioni restano durevoli senza pulizia automatica. Un rifiuto non viene rivalutato con la stessa chiave. Dopo rifiuto o rilascio è ammesso un nuovo tentativo con nuova chiave, conservando lo snapshot e la storia.

Magazzino conserva RESERVED, REJECTED o RELEASED. RELEASED è terminale: un vecchio PUT non può riattivare la riserva. Produzione distingue intenzione RESERVE/RELEASE da ultimo stato remoto osservato. Timeout e crash possono lasciare PENDING/UNKNOWN o RELEASE_PENDING; non autorizzano un nuovo tentativo né un rilascio automatico.

Il recupero iniziale è un comando manuale ripetibile: legge Magazzino e, se necessario, reinvia solo lo stesso comando con lo stesso requestId. Un 404 non dimostra che un vecchio invio non possa ancora arrivare. Dopo intenzione RELEASE, riconciliare significa completare il rilascio; una risposta RESERVED tardiva non annulla quell'intenzione. Versioni remote e revisione locale impediscono regressioni. Il contratto descrive anche rifiuti, risposte malformate e mancanza di autorizzazione del client applicativo, senza confonderli con il ruolo umano.

Limiti concordati e configurabili: connessione 1 s, risposta 3 s, attesa pool 1 s e limite complessivo della singola chiamata 5 s; lock DB 1 s e statement 2 s. Riconciliazione: al massimo una GET e un invio mutativo, budget rete totale 10 s; endpoint complessivo 15 s incluse transazioni locali e acquisizione token. Altre operazioni: una chiamata mutativa, budget endpoint 10 s. Nessun retry automatico mutativo per invocazione. Anche token e pool devono rispettare un budget: la futura implementazione dovrà provarne il limite effettivo. Lock timeout/deadlock sono errori tecnici recuperabili, non conflitti di scorte.

### Permessi

La persona con ruolo production opera attraverso Produzione; il nuovo client applicativo protoforge-production-service ottiene un proprio token con client credentials, audience protoforge-inventory e permessi dedicati. Non inoltra implicitamente il token umano. Il ruolo umano inventory legge stock e richieste in Magazzino, senza comandi di riserva/rilascio diretti.

Identità proprietaria derivata da claim JWT verificati, mai da un campo sourceService. Il servizio applicativo può operare soltanto sulle proprie richieste; ruolo, client autorizzato, audience, issuer, firma e tempi sono verificati alle rotte e ai metodi applicativi. Nessun isolamento per singolo utente umano è introdotto: tutti gli utenti production ammessi operano sulle commesse demo, preservando la corretta associazione ordine/tentativo. Segreti e token rimangono locali. Nomi e matrice sono nel contratto e sono compresi nell’accordo registrato sopra.

## Conseguenze e condizioni

Si può spiegare e ripetere una riserva senza sovraimpegno, ma un timeout può richiedere intervento umano. Il materiale resta impegnato fino al rilascio esplicito confermato; non si promette convergenza spontanea. Storia durevole e snapshot richiedono spazio e un futuro accordo prima di introdurre cancellazioni.

Niente consumi, rifornimenti, assegnazioni, eventi, frontend, CI, A03, outbox o SAGA in questo task. Le prove previste e i blocchi di avvio sono nella scheda. Nessuna configurazione runtime o implementazione deriva da questa preparazione.
