---
stato: rilievo-bloccato
aggiornato: 2026-11-27
---
# Ambiente di Federico

## Esito e provenienza

**Rilievo bloccato: PC e clone personale non accessibili.** Non è un inventario completo e non certifica un bootstrap verificato.
È stato possibile leggere la repository remota, ma non eseguire comandi sul computer di Federico. I dati del servizio remoto non sono utilizzati come evidenza della macchina personale.

Attività: [TSK-01-FE](../tasks/TSK-01-FE-ambiente.md). Responsabile Federico, revisore Davide.
Base documentale: main `980a6b2acc5333c0fb923b3ba818de061f70c36b`, branch `chore/federico-environment`. Questo SHA identifica la base remota, non l'HEAD del clone personale.

## Verifiche locali

| Elemento | Risultato reale |
| --- | --- |
| Clone, branch, HEAD e modifiche locali | Non verificabili: clone personale non accessibile; nessuna modifica effettuata sul PC |
| Sistema operativo e architettura | Non rilevati |
| CPU, RAM, spazio disponibile per Docker | Non rilevati |
| Java e javac | Versioni non rilevate |
| Git | Versione e identità locale non verificate |
| Docker CLI e daemon | Presenza, versione e accesso non verificati |
| Docker Compose | Presenza e versione non verificate |
| Maven di sistema | Presenza e versione non verificate |
| IDE e JDK configurato nell'IDE | Non verificati |
| Postman | Presenza, versione e apertura non verificate |

**Strumenti mancanti accertati: nessuno.** Mancano le evidenze, non una prova dell'assenza dei programmi. Un comando non trovato nel PATH richiederà anche il controllo di eventuali installazioni esterne al PATH.

## Riscontri sui file remoti

Lettura effettiva alla base indicata, senza esecuzione:

| File o fonte | Riscontro | Limite |
| --- | --- | --- |
| [POM](../../backend/pom.xml) | Parent Spring Boot `4.2.0`; proprietà Java `25`; plugin Spring Boot senza versione esplicita | Dichiarazioni del progetto, non versioni installate né prova di risoluzione delle dipendenze |
| [Proprietà wrapper](../../backend/.mvn/wrapper/maven-wrapper.properties) | `wrapperVersion=3.3.4`, distribuzione Maven `3.10.2`, tipo `only-script` | Wrapper non eseguito; download e compatibilità non verificati |
| Albero della repository | Presenti `backend/mvnw`, `backend/mvnw.cmd`, sorgenti e test iniziali; `backend/mvnw` ha modo Git `100644` | Il bit eseguibile manca nell'albero Git; permessi sul PC non verificati. Nessun file modificato |
| [SRC-12](../../context/SOURCES.md) e verbale | Indicazione Boot 4.2 attribuita al POM del corso | Provenienza storica riportata nei documenti; originale non riesaminato nel presente rilievo |
| [SRC-09](../../context/SOURCES.md) | La ricognizione registra Boot 4.1.1 e Java 25 nel POM ufficiale al commit `56f2af97cc03f231205e21f19da35d83cc1ceb5f` | Evidenza documentale precedente; codice del corso non riesaminato nel presente rilievo |

Il POM corrente fornisce una fonte concreta per la dichiarazione Boot 4.2.0 **in ProtoForge**, ma non dimostra che tale valore provenga dal POM ufficiale del corso. La discrepanza resta aperta in TSK-01.

## Problemi e prossimo intervento

1. Accesso al PC assente: completare i controlli sotto dal clone locale prima di portare l'inventario in revisione.
2. I documenti STATE, development e TSK-01 descrivono ancora una repository senza POM, wrapper o applicazione, mentre questi file sono presenti alla base indicata. Riconciliare lo stato con il team nella sintesi TSK-01; i file esistenti non attestano una build riuscita.
3. Versioni Boot del corso e del progetto da confrontare prima di consolidare la configurazione comune. La presenza di un pin nel POM non chiude da sola la decisione condivisa.
4. Permesso eseguibile del wrapper da valutare nel task pertinente; non correggerlo né eseguirlo durante il solo inventario.

## Controlli da eseguire sul PC

I comandi seguenti sono **da eseguire**, non risultati già ottenuti. Per Linux, dalla radice del clone, annotare output sintetico ed errori con data del rilievo.

Prima controllare il lavoro presente:

```bash
git status --short --branch
git branch --show-current
git rev-parse HEAD
git diff --stat
git diff --cached --stat
```

Non sovrascrivere file modificati o non tracciati. Dopo aver controllato lo stato, recuperare i riferimenti remoti con `git fetch origin` e verificare il branch dedicato. Se il checkout contiene altro lavoro, usare un worktree separato per `origin/chore/federico-environment`, senza reset, pulizie o stash automatici. Registrare la revisione main osservata alla ripresa e segnalare eventuali aggiornamenti rispetto alla base sopra.

Controlli di sola lettura:

```bash
cat /etc/os-release
uname -m
lscpu
free -h
df -h .
command -v java javac git docker mvn
java -version
javac -version
git --version
mvn -version
docker --version
docker compose version
docker info --format '{{.ServerVersion}}'
command -v idea intellij-idea-community intellij-idea-ultimate code postman
```

Per ogni comando, registrare esito e output utile; evitare hostname, percorsi personali e identificativi non necessari. Se Docker non risponde, conservare l'errore distinguendo CLI assente, daemon irraggiungibile e permessi insufficienti. Non avviare servizi né aggiungere permessi durante il rilievo. La richiesta formattata a Docker limita l'output alla versione del server.

IDE e Postman possono esistere anche senza comando nel PATH: controllare il menu applicazioni e, se presenti, aprire la schermata della versione. Nell'IDE verificare anche il JDK selezionato, che può differire da quello del terminale. Registrare titolo e versione senza pubblicare dati dell'account.

Confrontare i risultati con Java 25 indicato nel verbale; non aggiornare programmi o dipendenze. Il Maven Wrapper può scaricare software alla prima esecuzione: non richiamarlo per questo inventario. Non occorrono build o test applicativi per registrare le versioni.

## Passaggio successivo

Sostituire gli elementi non rilevati con prove locali reali, mantenendo data e provenienza; aggiornare evidenze nella scheda e soltanto la riga TSK-01-FE del registro. Quando il rilievo è completo, passare a In revisione e farlo esaminare da Davide. Chiusura e integrazione restano distinte dalla preparazione di questo documento.
