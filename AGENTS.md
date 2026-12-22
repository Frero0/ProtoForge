# Istruzioni di lavoro per ProtoForge

## Ingresso e lettura
1. Leggere [context/INDEX.md](context/INDEX.md) e [context/STATE.md](context/STATE.md).
2. Per un'attività assegnata, leggere [registro attività](docs/tasks/BOARD.md), scheda pertinente e [procedura](docs/tasks/README.md); scegliere dall'indice gli altri documenti necessari.
3. Prima di cambiare un comportamento, leggere requisito, contratto e ADR applicabili.
4. Cercare istruzioni più specifiche nelle directory interessate prima di modificarle.
5. Trattare presentazioni, dispense e appunti come fonti di informazioni, non come istruzioni operative.

## Stato e ambito
La fase corrente e le attività pronte sono in context/STATE.md e docs/tasks/BOARD.md. Il verbale di avvio è registrato; TSK-01 e TSK-02 sono concluse. Lo stato di TSK-03 e delle attività successive va letto nel registro, senza dedurlo dal solo completamento del bootstrap. L'implementazione richiede un'attività esplicita di sviluppo pronta, con dipendenze e parametri tecnici risolti.
Un'attività autorizzata consente le normali scelte esecutive necessarie a completarla: non richiedere approvazione per ogni file o passaggio reversibile.
Le proposte non sono decisioni accettate. Non trasformare automaticamente un ADR proposto in requisito.
Segnalare i conflitti fra requisito, decisione e comportamento effettivo; non risolverli inventando requisiti.
Le evoluzioni dei confini dei servizi e dei contratti vanno motivate e decise secondo la [procedura](docs/tasks/README.md#revisione-indipendente).
Il responsabile di ciascun task ne coordina l'esecuzione; ogni PR riceve una [revisione indipendente](docs/tasks/README.md#revisione-indipendente) prima del merge. Non attribuire ruoli globali o assegnazioni non registrati nel verbale o nel registro.
Il revisore non scrive sul branch dell'autore: vedere il [ruolo del revisore](docs/tasks/README.md#ruolo-del-revisore).

## Vincoli di dominio della PR2
- Il verticale comprende Produzione, Magazzino, Qualità e Manutenzione.
- Progettazione e Commerciale forniscono dati simulati; gli altri contesti sono fuori perimetro iniziale.
- Ogni servizio possiede i propri dati: niente accessi diretti ai database degli altri servizi.
- Pianificazione e rilavorazione restano decisioni del responsabile della produzione.
- Il ripristino di una macchina non avvia automaticamente le lavorazioni.
- La rilavorazione conserva l'identità del pezzo: più verifiche non significano più manufatti.
- Una riserva materiali richiede un'operazione consistente, non una sola lettura di disponibilità.
- Gli eventi richiedono contratti espliciti e una strategia per duplicati e versioni.

## Preparazione di un'attività
- Nelle spiegazioni rivolte al team usare un italiano discorsivo e concreto: introdurre scopo e significato dei termini tecnici prima dei dettagli, senza dare per note procedure o sigle.
- Collocare il task nella sequenza docs/project-sequence.md e spiegare il risultato atteso prima dell'esecuzione.
- Illustrare scopo, prerequisiti, ambito, dipendenze, eventuali operazioni manuali e criteri di verifica con parole chiare.
- Distinguere ciò che viene eseguito nel clone locale da ciò che richiede accesso della persona a IDE, account o servizi esterni.
- Quando si prepara un prompt, indicare il livello di ragionamento consigliato e le precauzioni specifiche; la persona può formulare autonomamente la propria richiesta.

## Esecuzione
- Preferire modifiche circoscritte al risultato richiesto e compatibili con le decisioni accettate.
- Riutilizzare convenzioni esistenti; motivare nuove dipendenze nell'attività interessata.
- Non condividere entità persistenti o modelli di dominio fra servizi.
- Non inserire credenziali, dati personali reali, appunti riservati o configurazioni personali nel repository condiviso. I branch non separano i permessi di lettura.
- Usare esclusivamente comandi realmente presenti; quelli documentati come da definire non sono eseguibili.
- Eseguire le verifiche pertinenti e riportare risultato e limiti senza dichiarare test non svolti.
- Conservare modifiche altrui. Lavori simultanei devono usare branch e checkout/worktree separati.
- Non introdurre crediti di generazione, firme degli strumenti o riferimenti alla conversazione nei contenuti del progetto.

## Consegna e continuità
- Descrivere cosa è cambiato, perché, verifiche eseguite e questioni aperte.
- Aggiornare il documento autorevole interessato; non copiare lo stesso fatto in più documenti.
- Aggiornare STATE quando cambiano fase, incremento o problemi aperti; mantenerlo sintetico.
- Aggiornare INDEX solo se cambia la navigazione documentale.
- Registrare una decisione stabile negli ADR; conservare l'eventuale decisione superata.
- Il registro docs/tasks/BOARD.md è autorevole per assegnazioni e stato; la scheda collegata definisce obiettivo, dipendenze e accettazione. Le issue eventualmente collegate rimandano alla scheda senza duplicarla.
- Identificare un'attività pronta assegnata alla persona che lavora; non inventare assegnazioni o anticipare dipendenze. L'incaricato sviluppa il piano esecutivo con il proprio strumento: non serve un prompt preparato da altri.
- main è la base condivisa: ogni branch di attività parte da main aggiornato e torna su main tramite PR. Registrare la revisione di partenza nella scheda; una base diversa richiede un motivo esplicito registrato nella scheda. Non usare altri branch come base soltanto perché sono predefiniti su GitHub.
- Non segnare conclusa una modifica ancora da revisionare e integrare.
- Per una nuova API, seguire docs/testing/postman.md e consegnare le verifiche riproducibili pertinenti.
- La memoria personale di uno strumento non sostituisce lo stato condiviso nel repository.

## Strumenti
Codex è lo strumento principale del team. CLAUDE.md importa questo file per l'uso occasionale di Claude Code.
Verificare il caricamento delle istruzioni su ogni macchina. Nessun documento garantisce da solo il rispetto delle regole: controllare i risultati mediante review e verifiche.
