# TSK-01-FE - Inventario ambiente Federico

## Risultato
Produrre docs/environments/federico.md con l'inventario effettivo della propria macchina, a supporto di [TSK-01](TSK-01-ambiente.md).
Responsabile: Federico. Revisore: Davide. Stato autorevole nel [registro](BOARD.md); scadenza non ancora concordata.
L'assegnazione comune a entrambi deriva dal verbale; questa scheda separa le evidenze locali.

## Ambito e dipendenze
Leggere AGENTS, INDEX, STATE, TSK-01 e ADR-0002. Serve accesso al proprio clone; eventuali strumenti mancanti sono risultati da registrare, non motivi per inventarne la presenza.
Modificare il proprio inventario, questa scheda e la sola propria riga del registro se cambia stato.
Non modificare POM, configurazione comune o inventario dell'altro; non installare/aggiornare programmi per una richiesta di solo inventario.

## Branch
Base: main aggiornato. Destinazione PR: main.
Branch consigliato: chore/federico-environment.
Revisione di partenza: da annotare alla presa in carico, senza sovrascrivere modifiche già presenti.

## Contenuto dell'inventario
- Sistema operativo/architettura e risorse utili per Docker.
- Versioni realmente rilevate di Java, javac, Git, Docker e Compose; Maven se presente.
- IDE e Postman disponibili oppure mancanti.
- Comandi eseguiti, output sintetico, problemi e prossimo intervento utile; niente credenziali o configurazioni personali.
- Fonte dell'eventuale indicazione Spring Boot 4.2: POM/commit, documento o altra provenienza. Non confondere versione del framework con plugin IDE; il POM del progetto non esiste ancora.
- Esito: inventario completo oppure rilievo bloccato, con motivazione. Non usare “bootstrap verificato” per una sola verifica delle versioni.

## Criteri di accettazione
L'altro componente può leggere che cosa è disponibile, che cosa manca e quali verifiche sono state eseguite.
L'evidenza riguarda la macchina di Federico, non l'ambiente di un servizio remoto.
Inventario revisionato e integrato; la decisione sulle versioni comuni si consolida nella chiusura di TSK-01.

## Piano dell'incaricato
Da compilare alla presa in carico con il proprio strumento.

## Evidenze
Da compilare dopo il rilievo: revisione di partenza, risultati, PR e revisione reciproca.
