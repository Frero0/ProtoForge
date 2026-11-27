---
stato: verifica-ambienti
aggiornato: 2026-11-27
---
# Ambiente di sviluppo e uso degli strumenti

## Situazione reale
La repository contiene documentazione. Non esistono ancora wrapper di build, applicazioni, Compose o suite di test.
Il verbale indica Java 25 e Spring Boot 4.2; SRC-09 documenta invece Boot 4.1.1 nel POM Docker controllato. La discrepanza deve essere risolta in [TSK-01](tasks/TSK-01-ambiente.md) prima di fissare dipendenze. Maven e Maven Wrapper sono confermati; versione del wrapper e plugin ancora da verificare.
L'organizzazione accettata è in [ADR-0002](adr/0002-struttura-backend-proposta.md). PostgreSQL, Nginx, Compose e il disegno di sicurezza sono confermati; nessun comando applicativo è al momento verificato.

## Preparazione di ciascuna macchina
1. Accettare l'invito e clonare la repository fuori dalle cartelle sincronizzate con Drive.
2. Configurare la propria identità Git e verificare accesso in lettura/scrittura.
3. Leggere AGENTS, INDEX e STATE.
4. Aprire Codex dalla radice e chiedere di riepilogare istruzioni, fase e documenti necessari, senza modifiche.
5. Confrontare il riepilogo con i file effettivi. In Claude Code verificare anche l'importazione di AGENTS tramite CLAUDE.md.
6. Svolgere la propria sottoattività TSK-01: [Federico](tasks/TSK-01-FE-ambiente.md) o [Davide](tasks/TSK-01-DA-ambiente.md), salvando l'inventario separato previsto. Registrare strumenti mancanti e problemi prima di proporre interventi.

Ogni persona usa il proprio clone. Attività contemporanee richiedono branch e checkout/worktree separati.
Il cambio di strumento riparte dai file condivisi.

## Passaggio al bootstrap
Dopo gli inventari e la revisione reciproca, risolvere la versione Spring Boot, fissare wrapper/plugin e aggiornare questo documento con le versioni comuni verificate. Concordare responsabile di TSK-02 e perimetro della sua verifica tecnica/sicurezza. Solo allora rendere pronto il bootstrap di Produzione.
Il controllo congiunto previsto dal verbale avviene al completamento del bootstrap; data e scadenze restano da fissare.

## Lavorare per attività
Il [registro](tasks/BOARD.md) contiene incaricati e stato. La [procedura](tasks/README.md) descrive selezione, piano, sviluppo e revisione; ogni scheda usa il [modello](tasks/TEMPLATE.md).
Ciascun responsabile formula la propria richiesta naturale e costruisce il piano con il proprio strumento, nel perimetro delle decisioni accettate. Non occorre ricevere un prompt da un altro membro.
La scheda deve rendere disponibili localmente obiettivo, fonti, ambito, dipendenze, base del branch e criteri di accettazione. Le eventuali issue rimandano alla scheda.
Per API effettivamente introdotte, seguire le [verifiche Postman](testing/postman.md).

## Scelta del ragionamento
- Medio: documentazione e configurazione con scelte già fissate.
- Alto: bootstrap applicativo, contratti, logica di dominio e integrazioni.
- Molto alto: problemi distribuiti specifici, concorrenza o revisione di fallimenti complessi.
- Ultra: solo per una difficoltà eccezionale concreta.

Un'attività deve coprire un incremento verificabile; l'intera architettura non è un singolo task.

## Informazioni da aggiungere con il bootstrap
Versioni esatte, wrapper, comandi di build e test per servizio, avvio delle dipendenze, configurazione dimostrativa, migrazioni, seed, arresto e reset esplicito dei dati.
Documentare i comandi dopo verifica reale, con prerequisiti e risultati attesi.
