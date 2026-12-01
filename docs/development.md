---
stato: sintesi-ambienti
aggiornato: 2026-12-01
---
# Ambiente di sviluppo e uso degli strumenti

## Situazione reale
La repository contiene documentazione e un backend iniziale in `backend/`: POM, wrapper Unix/Windows, sorgente applicativo e test iniziale. Il POM dichiara parent Boot 4.2.0 e Java 25; il wrapper dichiara versione 3.3.4 e distribuzione Maven 3.10.2. Sono file già versionati, non una configurazione comune automaticamente accettata. Non esiste un Compose tracciato e non risultano build, test applicativi o avvio verificati nelle attività di inventario/sintesi.

Gli inventari [Federico](environments/federico.md) e [Davide](environments/davide.md) sono le fonti dei dati delle macchine; restano fotografie del 27–28 novembre, senza un nuovo rilievo in questa sintesi. La revisione e l'integrazione dei due lavori sono registrate nelle rispettive schede; le frasi di consegna ancora presenti negli inventari sono storiche. TSK-01 comune resta In corso.

## Confronto operativo degli inventari

| Aspetto | Confronto e conseguenza |
| --- | --- |
| Java e Maven | Entrambi su Temurin Java 25, con patch diverse. Maven installato diverso fra i due PC; usare una distribuzione fissata dal wrapper eviterebbe dipendenza dal Maven globale. Non è stato eseguito il wrapper |
| Docker e Compose | Disponibili su entrambi, con versioni e sistemi operativi diversi. Federico: daemon raggiungibile fuori dal sandbox; Davide: raggiungibile dopo avvio manuale di Desktop. Nessuna prova del futuro stack o dei container |
| Risorse | Memoria disponibile inferiore sul PC di Davide al rilievo; ricontrollarla prima delle prove con più servizi. Non dedurre dai totali il consumo reale del sistema futuro |
| IDE e Postman | IDE presenti, JDK selezionato e importazione Maven non verificati. Postman rilevato da Davide il 28 novembre; non rilevato da Federico nei canali controllati. Organizzare la sua disponibilità prima delle API pertinenti, senza installazioni in questa sintesi |

Le differenze non impediscono la chiusura degli inventari e non provano incompatibilità. Prove GUI, build, avvio e sicurezza devono avere comandi e risultati nei task applicativi.

## Versioni comuni accettate

La nuova lettura del POM didattico conferma la divergenza dal backend locale; fonti, disponibilità e requisiti ufficiali sono registrati una sola volta in [SOURCES](../context/SOURCES.md#verifica-delle-versioni-del-1-dicembre-2026). Non è stata corretta retroattivamente la fonte del verbale.

La configurazione accettata e le alternative considerate sono in [ADR-0003](adr/0003-versioni-bootstrap-proposta.md), **Accettata** il 1 dicembre 2026; applicazione e prova del Wrapper demandate a TSK-02. [ADR-0002](adr/0002-struttura-backend-proposta.md) resta autorevole per l'organizzazione accettata. Non esiste ancora un comando di build/avvio del progetto verificato da consegnare al team.

## Preparazione di ciascuna macchina
1. Accettare l'invito e clonare la repository fuori dalle cartelle sincronizzate con Drive.
2. Configurare la propria identità Git e verificare accesso in lettura/scrittura.
3. Leggere AGENTS, INDEX e STATE.
4. Aprire Codex dalla radice e chiedere di riepilogare istruzioni, fase e documenti necessari, senza modifiche.
5. Confrontare il riepilogo con i file effettivi. In Claude Code verificare anche l'importazione di AGENTS tramite CLAUDE.md.
6. Consultare gli inventari conclusi nelle sottoattività TSK-01: [Federico](tasks/TSK-01-FE-ambiente.md) o [Davide](tasks/TSK-01-DA-ambiente.md), per i dati rilevati. Eventuali nuovi rilievi dovranno distinguere data, macchina e cambiamenti senza sovrascrivere la provenienza delle prove precedenti.

Ogni persona usa il proprio clone. Attività contemporanee richiedono branch e checkout/worktree separati.
Il cambio di strumento riparte dai file condivisi.

## Passaggio al bootstrap
Gli inventari sono integrati; la configurazione è accettata, con applicazione e prova del Wrapper in TSK-02. Occorre integrare la sintesi comune. L'elenco preciso di decisioni e condizioni è nella [scheda TSK-01](tasks/TSK-01-ambiente.md#decisioni-e-passi-necessari-alla-chiusura). TSK-02 resta Bloccata: incaricato, scheda e confine della verifica di sicurezza non sono ancora concordati.

Le prove successive distingueranno ciò che si esegue nel clone (wrapper, build, test e avvio autorizzati) dai controlli manuali del JDK nell'IDE e dalle configurazioni di servizi esterni. Nessun comando applicativo viene presentato come già validato. Il controllo congiunto previsto dal verbale avviene al completamento del bootstrap; data e scadenze restano da fissare.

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
