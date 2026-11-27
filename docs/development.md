---
stato: preparazione
aggiornato: 2026-11-27
---
# Ambiente di sviluppo e uso degli strumenti

## Situazione reale
La repository contiene documentazione. Non esistono ancora wrapper di build, applicazioni, Compose o suite di test.
Le versioni devono essere deliberate e provate: il riferimento didattico della fase Docker dichiara Java 25 e Spring Boot 4.1.1, come descritto nella [ricognizione](course-tooling.md).
L'architettura tecnica proposta è in [ADR-0002](adr/0002-struttura-backend-proposta.md). Nessun comando applicativo è al momento verificato.

## Preparazione di ciascuna macchina
1. Accettare l'invito e clonare la repository fuori dalle cartelle sincronizzate con Drive.
2. Configurare la propria identità Git e verificare accesso in lettura/scrittura.
3. Leggere AGENTS, INDEX e STATE.
4. Aprire Codex dalla radice e chiedere di riepilogare istruzioni, fase e documenti necessari, senza modifiche.
5. Confrontare il riepilogo con i file effettivi. In Claude Code verificare anche l'importazione di AGENTS tramite CLAUDE.md.
6. Annotare nella scheda di preparazione sistema operativo, versioni e risorse per Docker.

Ogni persona usa il proprio clone. Attività contemporanee richiedono branch e checkout/worktree separati.
Il cambio di strumento riparte dai file condivisi.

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
