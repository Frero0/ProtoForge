# TSK-01-DA - Inventario ambiente Davide

## Risultato
Produrre docs/environments/davide.md con l'inventario effettivo della propria macchina, a supporto di [TSK-01](TSK-01-ambiente.md).
Responsabile: Davide. Revisore: Federico. Stato autorevole nel [registro](BOARD.md); scadenza non ancora concordata.
L'assegnazione comune a entrambi deriva dal verbale; questa scheda separa le evidenze locali.

## Ambito e dipendenze
Leggere AGENTS, INDEX, STATE, TSK-01 e ADR-0002. Serve accesso al proprio clone; eventuali strumenti mancanti sono risultati da registrare, non motivi per inventarne la presenza.
Modificare il proprio inventario, questa scheda e la sola propria riga del registro se cambia stato.
Non modificare POM, configurazione comune o inventario dell'altro; non installare/aggiornare programmi per una richiesta di solo inventario.

## Branch
Base: main aggiornato. Destinazione PR: main.
Branch consigliato: chore/davide-environment.
Revisione di partenza: `980a6b2acc5333c0fb923b3ba818de061f70c36b`, `main` allineato a `origin/main` dopo fetch del 27 novembre 2026. Branch effettivo: `chore/davide-environment`.

## Contenuto dell'inventario
- Sistema operativo/architettura e risorse utili per Docker.
- Versioni realmente rilevate di Java, javac, Git, Docker e Compose; Maven se presente.
- IDE e Postman disponibili oppure mancanti.
- Comandi eseguiti, output sintetico, problemi e prossimo intervento utile; niente credenziali o configurazioni personali.
- Fonte dell'eventuale indicazione Spring Boot 4.2: POM/commit, documento o altra provenienza. Non confondere versione del framework con plugin IDE; il POM presente va distinto dalle installazioni locali.
- Esito: inventario completo oppure rilievo bloccato, con motivazione. Non usare “bootstrap verificato” per una sola verifica delle versioni.

## Criteri di accettazione
L'altro componente può leggere che cosa è disponibile, che cosa manca e quali verifiche sono state eseguite.
L'evidenza riguarda la macchina di Davide, non l'ambiente di un servizio remoto.
Inventario revisionato e integrato; la decisione sulle versioni comuni si consolida nella chiusura di TSK-01.

## Piano dell'incaricato
Presa in carico il 27 novembre 2026 da Davide, nella fase 1 della [sequenza operativa](../project-sequence.md): conoscere gli ambienti prima del confronto delle versioni e del bootstrap.

1. Leggere istruzioni, stato, registro, schede TSK-01 e ADR-0002; verificare assegnazione e limiti.
2. Controllare il checkout e aggiornare i riferimenti remoti; creare `chore/davide-environment` da `main` aggiornato, conservando lavoro e file ignorati presenti.
3. Rilevare sul computer locale sistema e risorse, versioni effettive, disponibilità di IDE e Postman, risposta del motore Docker e stato WSL. Distinguere presenza da funzionamento.
4. Verificare la provenienza locale di Spring Boot e del Wrapper, registrando eventuali divergenze con la documentazione senza modificare configurazioni comuni.
5. Scrivere l'inventario, verificare contenuti e collegamenti, aggiornare solo questa scheda e la riga TSK-01-DA del registro; consegnare per la revisione di Federico.

Non sono necessarie installazioni per il rilievo. Gli eventuali interventi manuali successivi saranno indicati nell'inventario; nessuna build, avvio applicativo o modifica alle versioni comuni rientra in questo incarico.

## Evidenze del rilievo (prima della revisione)
Inventario effettivo: [ambiente Davide](../environments/davide.md), con comandi, risultati, problemi e interventi successivi. Rilievo completo sul computer locale; compatibilità complessiva e bootstrap non verificati.

Checkout iniziale pulito, file ignorati già presenti conservati. Modifiche limitate all'inventario, a questa scheda e alla sola riga TSK-01-DA del registro. La divergenza fra documentazione e POM/Wrapper già versionati è registrata nell'inventario per la sintesi comune, senza modificare backend o configurazione.

Verifica della consegna: controllo del diff, `git diff --check`, verifica dei collegamenti locali e dell'ambito dei file. Nessuna build o prova applicativa eseguita.

Consegna locale per revisione. Inventario iniziale pubblicato sul branch dedicato nel commit `6ecda711b156b32693ee1f59993d043bf5522cf5`; integrazione non eseguita. Revisione di Federico pendente: non dichiarare conclusa prima della revisione e dell'integrazione.

## Riesame del 27 novembre 2026, 16:49 Europe/Rome

Ripetuti i controlli Docker/Compose dopo l'avvio manuale di Docker Desktop: motore raggiungibile e Compose disponibile, tutti e tre i comandi documentati nell'inventario con uscita 0. Conservata l'evidenza dell'errore iniziale, ora risolto. Nessuna configurazione comune modificata.

Controllo dei criteri di accettazione:

| Criterio | Riscontro | Esito |
| --- | --- | --- |
| Disponibilità, assenze e verifiche leggibili dall'altro componente | Inventario con sistema/risorse, versioni, IDE/Postman, comandi, errori, limiti e prossimi interventi | Soddisfatto per la consegna locale |
| Evidenza della macchina di Davide | Rilievo Windows locale; nuova interrogazione del motore Docker Desktop della stessa macchina | Soddisfatto |
| Inventario revisionato e integrato | Revisione di Federico e integrazione non ancora avvenute | Pendente; stato In revisione |
| Decisione sulle versioni comuni nella chiusura TSK-01 | Provenienza POM/Wrapper/Boot e discrepanza documentate, configurazione comune invariata | Rinviata alla sintesi comune prevista |

Controllati anche tutti i contenuti richiesti dalla scheda: presenti sistema/architettura/risorse, Java/javac/Git/Docker/Compose/Maven, IDE/Postman, comandi e risultati, problemi e passi successivi, fonte Boot con commit e distinzione dal plugin IDE, esito esplicito dell'inventario. La frase iniziale della scheda sull'assenza del POM è superata dall'evidenza versionata riportata nell'inventario; la discrepanza resta aperta per la sintesi comune. Non dichiarata alcuna build, prova applicativa o compatibilità complessiva.

## Riesame individuale del 28 novembre 2026 (stato di allora)

Aggiornato soltanto l'inventario per la presenza effettiva di Postman Desktop 12.38.6, verificata dall'eseguibile del processo locale. Conservato lo storico del rilievo precedente. Nessuna prova API o build eseguita.

Tutti i contenuti individuali richiesti sono documentati: strumenti, risorse, comandi, risultati, limiti, problemi, provenienza Boot e situazione POM/Wrapper. Non rimangono lacune nel rilievo individuale; restano non soddisfatti i criteri finali di revisione da parte di Federico e integrazione. Lo stato rimane **In revisione**.

Il confronto dei due ambienti, la riconciliazione della documentazione con POM/Wrapper presenti e la decisione comune sulla versione Spring Boot appartengono alla chiusura di TSK-01. Configurazione IDE e prove applicative non sono criteri di questo inventario. Nessuna modifica a configurazioni comuni, registro o attività successive.

## Chiusura individuale — 1 dicembre 2026

Il criterio di inventario leggibile, locale, revisionato e integrato è soddisfatto: [PR #2](https://github.com/Frero0/ProtoForge/pull/2), [via libera documentale di Federico](https://github.com/Frero0/ProtoForge/pull/2#issuecomment-7318466228) sul commit `d888f488e96642a977f5c6cef67200084eb9fac1`; successivo commit `840fbd036ab23b63b64b93e5757c5a68b22826f9` di sola sincronizzazione con main e risoluzione del registro; squash merge del 1 dicembre `01572623f6ac615462e6f5cd6cf17da6c3c2958f`. Inventario e scheda integrati sono identici alla revisione documentale esaminata. Il via libera è un commento, non un'autoapprovazione formale; non ripete né certifica le prove eseguite da Davide sul proprio PC. Le indicazioni di revisione pendente sopra sono storiche.

Stato aggiornato a **Conclusa** nel registro. Limiti di IDE, compatibilità e prove applicative restano quelli dell’inventario, senza impedirne la chiusura documentale. La decisione sulle versioni è distinta e resta a [TSK-01 comune](TSK-01-ambiente.md), In corso. Nessuna nuova prova sul PC svolta in questa sintesi.
