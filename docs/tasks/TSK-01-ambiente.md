# TSK-01 - Verificare ambienti e versioni

## Risultato e assegnazione
Attività concordata per entrambi nel [verbale](../meetings/2026-11-27-verbale.md).
[Registro](BOARD.md): Federico e Davide coordinano ciascuno il rilievo della propria macchina e revisionano quello dell'altro.
Sottoattività: [TSK-01-FE](TSK-01-FE-ambiente.md) e [TSK-01-DA](TSK-01-DA-ambiente.md).
L'inventario non avvia il bootstrap e non richiede di modificare il sistema.

## Ambito
Raccogliere sistema operativo, architettura, Java/Javac effettivi, Git, Docker/Compose e risorse disponibili. Annotare IDE, Postman e Maven eventualmente già presenti.
Registrare assenze o problemi senza dichiarare l'ambiente pronto e senza aggiornare automaticamente gli strumenti.
Ogni persona produce un inventario separato: docs/environments/federico.md e docs/environments/davide.md. Non creare questi file con risultati fittizi.

## Fonti e divergenza da risolvere
[ADR-0002](../adr/0002-struttura-backend-proposta.md), [sviluppo](../development.md), [ricognizione](../course-tooling.md), SRC-09 e SRC-12 in [SOURCES](../../context/SOURCES.md).
Java 25 è indicato nel verbale. Il verbale riporta Spring Boot 4.2 attribuendolo al POM Docker; il riferimento SRC-09 documenta 4.1.1.
Verificare file, commit e valore del parent Spring Boot della fonte scelta; distinguere versione del framework da plugin IDE o altri strumenti.
La repository non ha ancora un POM: non dedurre una versione effettiva del progetto da software installato.
Chiudere esplicitamente la discrepanza prima del pin; registrare eventuale correzione come esito successivo senza alterare il testo storico del verbale.
Verificare poi versioni di Maven Wrapper e plugin, evitando di copiarle da guide relative ad altre fasi.

## Branch
Base e destinazione PR: main. Sottoattività su branch e checkout separati, come indicato nelle rispettive schede.
Annotare la revisione di partenza. La sintesi comune si realizza dopo le due evidenze, senza modificare gli stessi file in parallelo.

## Criteri di accettazione
- Inventari reali di entrambi, con comandi eseguiti, versioni e problemi; revisione reciproca.
- Fonte della versione Spring selezionata e discrepanza risolta esplicitamente; wrapper/plugin fissati o blocco motivato.
- Compatibilità distinta dalla sola presenza dei programmi; nessuna build/API dichiarata provata prima di eseguirla.
- Esito consolidato in development, ADR-0002 e STATE, con eventuali problemi, incaricato e prossimo passo.
- Responsabile di TSK-02 e confine della sua verifica di sicurezza concordati prima di renderlo pronto.

## Piano ed evidenze
Da compilare con i risultati effettivi. La scadenza non è stata ancora concordata.
