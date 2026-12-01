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
Revisione di partenza: `980a6b2acc5333c0fb923b3ba818de061f70c36b` (main remoto, 27 novembre 2026).
Branch: `chore/federico-environment`. Destinazione: `main`.
Ripresa locale dal commit remoto `6ab304ac51282b3e94d80123ac585fcf71c8112e`; main remoto confermato alla revisione sopra. Checkout pulito: nessun worktree aggiuntivo necessario; cartella sorella ProtoForge esclusa dal lavoro.

## Contenuto dell'inventario
- Sistema operativo/architettura e risorse utili per Docker.
- Versioni realmente rilevate di Java, javac, Git, Docker e Compose; Maven se presente.
- IDE e Postman disponibili oppure mancanti.
- Comandi eseguiti, output sintetico, problemi e prossimo intervento utile; niente credenziali o configurazioni personali.
- Fonte dell'eventuale indicazione Spring Boot 4.2: POM/commit, documento o altra provenienza. Non confondere versione del framework con plugin IDE; verificare il contenuto corrente del POM senza dedurre da esso le installazioni locali.
- Esito: inventario completo oppure rilievo bloccato, con motivazione. Non usare “bootstrap verificato” per una sola verifica delle versioni.

## Criteri di accettazione
L'altro componente può leggere che cosa è disponibile, che cosa manca e quali verifiche sono state eseguite.
L'evidenza riguarda la macchina di Federico, non l'ambiente di un servizio remoto.
Inventario revisionato e integrato; la decisione sulle versioni comuni si consolida nella chiusura di TSK-01.

## Piano dell'incaricato
1. Leggere istruzioni, registro, scheda comune, ADR-0002 e sequenza; confrontarli con i file effettivamente presenti su main.
2. Recuperare il branch remoto della PR #1 dopo aver controllato branch, modifiche e worktree del clone locale.
3. Sul PC di Federico, rilevare prima branch, revisione e modifiche presenti. Se il checkout è occupato, usare un worktree separato; non eseguire reset, clean o stash automatici.
4. Rilevare sistema, risorse, Java/javac, Git, Docker/Compose, Maven, IDE e Postman con i controlli di [inventario](../environments/federico.md), registrando output ed errori effettivi.
5. Distinguere versioni dichiarate nei file da software installato; non eseguire wrapper, installazioni, build o avvio per questo rilievo.
6. Aggiornare inventario, questa scheda e soltanto la riga TSK-01-FE del registro. Completato il rilievo, richiedere revisione a Davide tramite PR verso main.

## Evidenze del rilievo (prima della revisione)
- Rilievo locale del 27 novembre 2026 completato: [inventario, comandi, risultati e limiti](../environments/federico.md). Il precedente blocco di accesso al PC è superato.
- Inventariati sistema, risorse, versioni installate, Docker CLI/Compose e accesso al daemon sul PC; rilevati IDE dai comandi e dai metadati, registrata la mancata individuazione di Postman nei canali controllati. Prove GUI e JDK dell'IDE restano non verificati.
- Confermate separatamente le dichiarazioni POM/wrapper; discrepanze documentali e questioni di versione restano alla sintesi TSK-01, senza modifiche alla configurazione comune.
- Nessun AGENTS.md aggiuntivo nelle directory interessate. Conservati backend, commit precedenti e tutte le righe del registro diverse da TSK-01-FE.
- Verifiche documentali: diff circoscritto ai tre file previsti, controllo collegamenti locali e `git diff --check`. Nessuna build, test applicativo, installazione, aggiornamento o esecuzione del wrapper.
- PR: [#1](https://github.com/Frero0/ProtoForge/pull/1), verso main, aggiornata per la revisione. Revisione di Davide e integrazione ancora pendenti; task non concluso.
- Prossimo passo: Davide revisiona il rilievo; confrontare poi i due inventari nella chiusura di TSK-01. Gli eventuali controlli manuali dell'IDE e la disponibilità di Postman sono indicati nell'inventario.

## Chiusura individuale — 1 dicembre 2026

Il criterio di inventario leggibile, locale, revisionato e integrato è soddisfatto: [PR #1](https://github.com/Frero0/ProtoForge/pull/1), approvazione di Davide del 28 novembre sul commit `0fc6a35bc170d4c5a5612a9a1cc64050ff3aa0af`, squash merge del 1 dicembre `eee373fb5384818df4b1294a7e7e2667c8a35c68`. Il contenuto integrato di inventario e scheda è stato confrontato con la revisione approvata. Le indicazioni di revisione pendente sopra descrivono lo stato storico della consegna.

Stato aggiornato a **Conclusa** nel registro. Limiti di IDE, compatibilità e prove applicative restano quelli dell’inventario, senza impedirne la chiusura documentale. La decisione sulle versioni è distinta e resta a [TSK-01 comune](TSK-01-ambiente.md), In corso. Nessuna nuova prova sul PC svolta in questa sintesi.
