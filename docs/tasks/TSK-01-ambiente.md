# TSK-01 - Verificare ambienti e versioni

## Risultato
Documentare una configurazione riproducibile per entrambi i componenti, coerente con la fase del corso selezionata.
Assegnazioni e stato: [registro](BOARD.md). Attività documentale: non avvia il bootstrap applicativo.

## Riferimenti e ambito
[Sviluppo](../development.md), [ricognizione](../course-tooling.md), SRC-09 in [SOURCES](../../context/SOURCES.md), ADR-0002 ancora proposto.
Raccogliere sistemi operativi, versioni effettive di Java, Git, Docker/Compose e strumenti disponibili, risorse locali e accessi.
Java 25 / Spring Boot 4.1.1 sono dichiarati nel POM Docker del corso; confrontare la fase scelta con eventuali esempi più recenti prima del pin.
Non copiare automaticamente le versioni Java 21 delle prime fasi. Il numero esatto del wrapper Maven deve essere verificato nelle fonti e poi registrato.

## Branch
Base e destinazione: da concordare nella chiamata; pre-config contiene oggi il contesto documentale, ma non è una scelta implicita per il successivo sviluppo.
Branch di lavoro e revisione di partenza: da annotare alla presa in carico.

## Criteri di accettazione
- Inventario di entrambi gli ambienti con comandi eseguiti e output sintetico, senza credenziali o dati personali.
- Fonte e motivazione delle versioni proposte; compatibilità distinta dalla presenza dei programmi.
- Esito registrato nel verbale/ADR appropriato e in development; eventuali problemi con responsabile e prossimo passo.
- Nessuna build o API dichiarata funzionante se non eseguita.
- Responsabile e revisore definiti nel registro prima della presa in carico.

## Piano ed evidenze
Da compilare dall'incaricato con il proprio strumento.
