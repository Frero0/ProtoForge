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
Il clone personale non è accessibile: stato del checkout e modifiche locali non verificati; nessuna operazione effettuata su di essi.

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
2. Preparare il branch dedicato dalla revisione remota indicata, senza intervenire sul clone personale non accessibile.
3. Sul PC di Federico, rilevare prima branch, revisione e modifiche presenti. Se il checkout è occupato, usare un worktree separato; non eseguire reset, clean o stash automatici.
4. Rilevare sistema, risorse, Java/javac, Git, Docker/Compose, Maven, IDE e Postman con i controlli di [inventario](../environments/federico.md), registrando output ed errori effettivi.
5. Distinguere versioni dichiarate nei file da software installato; non eseguire wrapper, installazioni, build o avvio per questo rilievo.
6. Aggiornare inventario, questa scheda e soltanto la riga TSK-01-FE del registro. Completato il rilievo, richiedere revisione a Davide tramite PR verso main.

## Evidenze
- Esito del 27 novembre 2026: **rilievo locale bloccato**, perché è accessibile soltanto un ambiente remoto, non il PC o il clone personale di Federico.
- [Riscontri, problemi e controlli da completare](../environments/federico.md). Le versioni locali non sono state rilevate e nessuna assenza di strumenti è accertata.
- L'albero remoto è stato controllato: nessun AGENTS.md aggiuntivo nelle directory interessate. Il backend esistente viene conservato integralmente.
- Verifiche documentali: lettura dei file alla revisione di partenza, confronto POM/proprietà wrapper con le dichiarazioni dei documenti e controllo dei percorsi collegati.
- Nessuna build, test applicativo, verifica del daemon Docker o prova GUI locale eseguita; nessuna dichiarazione di bootstrap verificato.
- PR: [#1](https://github.com/Frero0/ProtoForge/pull/1), in bozza; lavoro incompleto e non integrato. Revisione di Davide non ancora effettuata.
- Prossimo passo: riprendere il branch dal clone sul PC di Federico, controllando prima eventuali modifiche presenti, ed eseguire il rilievo locale. La decisione sulle versioni comuni resta a TSK-01.
