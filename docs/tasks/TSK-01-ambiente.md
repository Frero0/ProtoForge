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
La repository contiene già POM, wrapper e sorgenti iniziali in backend/: distinguere dichiarazioni versionate, strumenti installati e comportamento non ancora verificato.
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

## Sintesi comune — presa in carico del 1 dicembre 2026

Federico prepara la sintesi per la revisione di Davide nell'assegnazione comune esistente. Fase 2 della [sequenza](../project-sequence.md): scegliere la configurazione dopo gli inventari, prima del bootstrap. Stato TSK-01: **In corso**; la scadenza non è concordata.

Branch: `docs/tsk-01-sintesi`, creato da origin/main `01572623f6ac615462e6f5cd6cf17da6c3c2958f` dopo fetch; PR verso main. Checkout iniziale pulito; conservati branch e worktree preesistenti. Cartella sorella ProtoForge esclusa.

Piano: verificare revisioni e merge degli inventari; confrontare disponibilità e limiti; leggere POM e wrapper locali; rileggere fonte originale del corso e fonti ufficiali; proporre versioni senza modificarle; aggiornare i documenti autorevoli e consegnare la PR a Davide. Nessuna installazione, esecuzione wrapper, build o avvio.

## Evidenze e documenti autorevoli

- Sottoattività individuali revisionate e integrate, ora Concluse: prove e revisioni nelle rispettive [schede FE](TSK-01-FE-ambiente.md) e [DA](TSK-01-DA-ambiente.md). Controllati via GitHub stato MERGED, commit approvati/esaminati, commento di via libera e commit squash; confronto dei contenuti integrati con le revisioni esaminate. Nessuna nuova certificazione dei PC.
- [Sviluppo](../development.md): confronto operativo degli inventari e situazione effettiva del backend.
- Lettura locale: POM e proprietà wrapper provengono dal commit `71d40a3bd95051de3fe3fa38cd7daf4eb78507b5`; confermati parent Boot, proprietà Java, plugin senza override esplicito, versione e URL wrapper. Rispetto al POM didattico, il POM locale include Web MVC e relativo starter di test, ma non JPA/PostgreSQL/DevTools: non è una copia equivalente dell’esempio né una prova dei quattro servizi. `backend/mvnw` resta versionato con modo `100644`.
- [SOURCES](../../context/SOURCES.md#verifica-delle-versioni-del-1-dicembre-2026): nuove letture esterne, URL, risultati e limiti; fonte corso riletta alla revisione fissata, non ricognizione precedente riciclata.
- [ADR-0003](../adr/0003-versioni-bootstrap-proposta.md): configurazione accettata il 1 dicembre 2026; prove del Wrapper demandate a TSK-02. ADR-0002 conserva le decisioni già consolidate.
- Controlli di consegna: `git diff --check`, collegamenti locali e ambito documentale; POM, wrapper, inventari e verbale conservati. Nessun test applicativo o download di distribuzioni eseguito.

## Decisioni e passi necessari alla chiusura

1. Federico e Davide accettano o modificano ADR-0003: versione Boot e scelta esplicita di divergere dal POM didattico, Java e politica delle patch, distribuzione Maven, Wrapper e gestione dei plugin. La nuova lettura chiarisce cosa dichiara il corso; non decide la versione di ProtoForge.
2. Concordare come applicare e verificare la configurazione approvata: eventuale task circoscritto o inclusione esplicita in TSK-02, permesso eseguibile Linux e integrità del download wrapper. Pin non applicati in questa PR; se un controllo deve attendere il bootstrap, registrarne limite e responsabile senza dichiararlo già superato.
3. Revisionare e integrare questa sintesi, registrare l'accettazione dell'ADR quando avviene e consolidare i parametri approvati in development e STATE. TSK-01 non si chiude con la sola approvazione degli inventari.
4. Prima di rendere TSK-02 Pronta, concordare incaricato e revisore, compilare la scheda (obiettivo, branch/base, dipendenze, accettazione), decidere il riuso/ricollocazione del backend iniziale rispetto ai quattro servizi e il perimetro di sicurezza: quali endpoint tecnici esporre, quali proteggere, come osservare accesso consentito/negato e gestione del token nella prova. Non basta la formula “smoke di sicurezza”.
5. Definire le prove riproducibili di build, test e avvio sui due PC nel bootstrap e le eventuali operazioni manuali IDE. Postman di Federico è da rendere disponibile prima delle API pertinenti; memoria Docker da ricontrollare sotto carico. Questi limiti di inventario non sono prove applicative fallite né obbligo di uniformare tutti gli IDE.

Responsabile TSK-02 e data della verifica congiunta restano da concordare; nessuna assegnazione nuova introdotta. Le scelte frontend/migrazioni e gli addizionali restano ai task pertinenti.

## Accordo del 1 dicembre 2026

Federico e Davide accettano ADR-0003, incluso Boot 4.2.0 come scelta di ProtoForge distinta dal corso. Mantenute inizialmente le patch Java rilevate; aggiornamenti soggetti a verifica e revisione. Applicazione e prova del Wrapper demandate a TSK-02. I punti 1 e 2 precedenti sono risolti sul piano decisionale; prove reali, revisione e integrazione restano pendenti. Nessuna nuova assegnazione o avvio di TSK-02.

## Chiusura e passaggio a TSK-02 - 1 dicembre 2026
Stato corrente: **Conclusa**. Le indicazioni In corso e pendenti nelle sezioni precedenti descrivono le revisioni storiche.
La [PR #3](https://github.com/Frero0/ProtoForge/pull/3), approvata da Davide sulla revisione 18ada70a1da3ee6b93aef5debe4edc35c5359048, è integrata con squash in 30c3d2cedb5569dd6c840707321b66cfc0203433. Inventari e sintesi sono integrati; ADR-0003 è accettata.
Federico prende in carico TSK-02, con Davide revisore; riuso del backend in backend/services/production/ e prima prova degli accessi con Keycloak locale concordati.
La [scheda TSK-02](TSK-02-bootstrap-production.md) definisce endpoint, token, esiti, build e prove su entrambi i PC. Le verifiche wrapper e applicative sono consegne di quel task, non risultati già ottenuti da TSK-01.
La data del controllo congiunto si concorderà per la ripetizione delle prove; non impedisce la presa in carico.
