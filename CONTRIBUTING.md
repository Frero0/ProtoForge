# Collaborare a ProtoForge

## Preparazione

Ogni componente del gruppo usa il proprio account GitHub e configura il proprio nome e indirizzo email per i commit. È possibile usare l'indirizzo `noreply` fornito da GitHub.

Per invitare il secondo componente del gruppo: **Settings → Collaborators → Add people**, quindi selezionare il suo account GitHub. L'invito va accettato: la condivisione del solo collegamento alla repository privata non concede accesso.

## Branch

`main` è la base condivisa di Federico e Davide. I branch delle attività partono da `main` aggiornato e le pull request tornano su `main`. Le schede registrano la revisione di partenza; una base diversa richiede un motivo esplicito registrato nella scheda. Per ogni attività si crea un branch breve e dedicato:

| Prefisso | Utilizzo | Esempio |
| --- | --- | --- |
| `feat/` | Nuove funzionalità | `feat/material-reservation` |
| `fix/` | Correzioni | `fix/duplicate-quality-event` |
| `docs/` | Documentazione | `docs/local-setup` |
| `chore/` | Configurazione e manutenzione | `chore/backend-bootstrap` |

Prima di iniziare, registrare assegnazione e presa in carico nel [registro attività](docs/tasks/BOARD.md). Leggere base e destinazione nella scheda; aggiornare una base pulita e creare il branch dedicato conservando qualsiasi lavoro presente.

## Commit e pull request

- Scrivere commit piccoli e coerenti con messaggi descrittivi, ad esempio `docs: descrive il flusso di riserva materiali`.
- Aprire una pull request verso la destinazione dichiarata nella scheda, collegando ID del task ed eventuale issue.
- Descrivere il comportamento introdotto e riportare le verifiche effettivamente svolte.
- Far verificare la pull request prima del merge secondo la [revisione indipendente](docs/tasks/README.md#revisione-indipendente); usare una draft PR per il lavoro ancora in corso.
- Preferire lo squash merge ed eliminare il branch remoto concluso.
- Aggiornare la propria base condivisa dopo l'integrazione.

La revisione indipendente è una convenzione di lavoro; eventuali vincoli automatici dipendono dalle regole configurate sulla repository.

## Criteri di completamento

Un'attività è conclusa quando soddisfa i criteri della scheda, è stata verificata e la documentazione necessaria è aggiornata. Per modifiche al codice, indicare i test eseguiti e gli eventuali limiti ancora aperti. Le modifiche alla sola documentazione richiedono la verifica dei contenuti e dei collegamenti.

Con il primo codice applicativo, documentare versioni degli strumenti e comandi riproducibili di build, test e avvio. Aggiungere i controlli automatici quando sono disponibili comandi reali da eseguire.

## Configurazione e dati

- Conservare password, token e segreti fuori dal repository.
- Usare file `.env.example` con valori dimostrativi quando viene introdotta la configurazione locale.
- Versionare wrapper di build, lockfile e migrazioni necessari a riprodurre l'ambiente.
- Usare dati dimostrativi per seed e test.

## Decisioni di progetto

Le decisioni che incidono su più componenti vanno motivate e registrate in un [ADR](docs/adr/README.md) o nella scheda prima di applicarle; può accettarle uno dei due componenti, secondo la [procedura](docs/tasks/README.md#revisione-indipendente). API ed eventi devono avere contratti espliciti e coerenti fra produttore e consumatore.

## Coordinamento e continuità

Codex è lo strumento principale del team. Claude Code usa le stesse regole tramite CLAUDE.md e AGENTS.md.
Ogni persona lavora nel proprio clone; attività simultanee usano checkout/worktree separati e branch distinti.
Il registro indica un esecutore, chi può svolgere la revisione e lo stato; la scheda collegata indica i criteri di completamento. Le eventuali issue rimandano alla scheda. Chi svolge la revisione verifica le modifiche e deve saperle spiegare.
Il responsabile di ciascun task ne coordina l'esecuzione. Il [registro attività](docs/tasks/BOARD.md) conserva le assegnazioni correnti e l'accordo operativo del 2 dicembre; la revisione resta necessaria prima dell'integrazione. Il verbale e gli inventari conservano le responsabilità e le evidenze storiche.
Prima di passare il lavoro, aggiornare il documento autorevole interessato e, se cambia il punto raggiunto, context/STATE.md.
Per il lavoro autonomo vedere [procedura attività](docs/tasks/README.md); per la verifica degli ambienti vedere [docs/development.md](docs/development.md).
