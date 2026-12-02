---
stato: inventario-rilevato
aggiornato: 2026-11-27
---
# Ambiente di Federico

## Esito e provenienza

**Inventario locale rilevato, in attesa della revisione di Davide.** Non certifica un bootstrap verificato.
Rilievo del 27 novembre 2026 sul PC di Federico, dal clone `ProtoForge-main`; la cartella sorella `ProtoForge` non è stata aperta né modificata.
I controlli di sistema sono stati confermati fuori dal sandbox: `systemd-detect-virt` restituisce `none` (uscita 1); nel sandbox restituiva `container-other`. L'errore Docker del sandbox non è un problema del PC.

Attività: [TSK-01-FE](../tasks/TSK-01-FE-ambiente.md). Responsabile Federico, revisore Davide.
Base main confermata dopo fetch: `980a6b2acc5333c0fb923b3ba818de061f70c36b`.
Ripresa del branch remoto `chore/federico-environment` a `6ab304ac51282b3e94d80123ac585fcf71c8112e`, collegato alla [PR #1](https://github.com/Frero0/ProtoForge/pull/1).
Checkout iniziale pulito su main, nessuna modifica locale o file non tracciato; unico worktree di questo clone. Passaggio al branch dedicato senza reset, clean, stash o necessità di un altro worktree. Commit preesistenti conservati.

## Sistema e risorse

| Controllo eseguito | Risultato sintetico |
| --- | --- |
| `cat /etc/os-release` | Ubuntu 26.04.1 LTS (Resolute Raccoon) |
| `uname -m` | x86_64 |
| `lscpu` | AMD Ryzen 9 9955HX, 16 core / 32 CPU logiche; AMD-V |
| `free -h` | RAM 14 GiB totali, circa 5.5 GiB disponibili; swap 4 GiB, circa 2 GiB usati |
| `df -h .` | Filesystem del clone: 1.8 TiB totali, 1.6 TiB disponibili, uso 11% |

Risorse disponibili fotografate durante il rilievo, non una misura del consumo del futuro sistema Compose.

## Software effettivamente rilevato

| Comando / prova | Risultato | Esito e limite |
| --- | --- | --- |
| `java -version` | OpenJDK Temurin 25.0.4.1+1 LTS | Uscita 0; versione principale coerente con Java 25 del verbale |
| `javac -version` | 25.0.4.1 | Uscita 0 |
| `git --version` | 2.53.0 | Uscita 0; fetch del branch riuscito |
| `mvn -version` | Apache Maven 3.9.12, JVM Eclipse Adoptium 25.0.4.1 | Uscita 0; Maven installato, distinto dal wrapper |
| `docker --version` | 29.1.3, build 29.1.3-0ubuntu4.1 | Uscita 0 |
| `docker compose version` | 2.40.3+ds1-0ubuntu1 | Uscita 0 |
| `docker info --format '{{.ServerVersion}}'` | Server 29.1.3 | Uscita 0 sul PC; nel sandbox uscita 1, permission denied sul socket. Nessun servizio avviato o permesso cambiato |
| Metadati `product-info.json` dell'installazione IntelliJ e launcher desktop | IntelliJ IDEA 2026.2.3, build 262.10968.63 | Installazione presente fuori dal PATH; apertura GUI e JDK scelto nell'IDE non verificati |
| `code --version` | VS Code 1.148.0, x64 | Uscita 0 sul PC; installazione snap confermata da `snap list` |
| `nvim --version` | Neovim 0.12.6 | Uscita 0 |
| Ricerca Postman | Non rilevato | Comando assente dal PATH; nessun pacchetto snap o Debian rilevato, nessun launcher desktop o candidato nelle directory controllate |

`command -v` (equivalente ricerca PATH tramite `shutil.which`) ha individuato Java, javac, Git, Maven, Docker, Code e Neovim; non ha individuato `idea`, `intellij-idea-community`, `intellij-idea-ultimate`, `postman` o `flatpak`.
Per non confondere PATH e installazione, controllati launcher in `/usr/share/applications`, directory utente delle applicazioni e degli export Flatpak, export Flatpak di sistema e launcher snap. Controllate inoltre le directory di installazione `/opt`, `~/.local/opt`, `~/Applications`, `/usr/local/bin`, `/usr/local/share` e le voci di primo livello in `~/.local/share`. IntelliJ è confermato dai propri metadati. `snap list` non elenca Postman; `dpkg-query -W -f='${binary:Package} ${Version}\n' '*postman*'` termina con uscita 1, nessun pacchetto corrispondente.
Postman risulta quindi assente dai canali controllati; non è escluso un archivio portabile in un percorso diverso o l'uso via browser. Non è stata eseguita una ricerca indiscriminata dei file personali.

## Versioni dichiarate nei file: non installazioni

Lettura del contenuto locale conservato alla ripresa:

| File o fonte | Riscontro | Limite |
| --- | --- | --- |
| [POM](https://github.com/Frero0/ProtoForge/blob/71d40a3bd95051de3fe3fa38cd7daf4eb78507b5/backend/pom.xml) | Parent Spring Boot `4.2.0`; proprietà Java `25`; plugin Spring Boot senza versione esplicita | Dichiarazioni, non versione installata o dipendenze risolte. Ultimo commit del POM: `71d40a3bd95051de3fe3fa38cd7daf4eb78507b5` |
| [Proprietà wrapper](https://github.com/Frero0/ProtoForge/blob/71d40a3bd95051de3fe3fa38cd7daf4eb78507b5/backend/.mvn/wrapper/maven-wrapper.properties) | `wrapperVersion=3.3.4`, distribuzione Maven `3.10.2`, tipo `only-script` | Wrapper non eseguito; Maven 3.10.2 non rilevato come installazione. Download e compatibilità non verificati |
| `git ls-files -s backend/mvnw` | Modo Git `100644` | Bit eseguibile assente nel file versionato; nessuna correzione effettuata |
| [SRC-12 e SRC-09](../../context/SOURCES.md) | Verbale: Boot 4.2; ricognizione del corso: Boot 4.1.1 / Java 25 al commit `56f2af97cc03f231205e21f19da35d83cc1ceb5f` | Evidenze documentali precedenti; originali esterni non riesaminati |

Il POM locale documenta Boot 4.2.0 in ProtoForge, ma non ne dimostra la provenienza dal POM del corso. La discrepanza resta aperta in TSK-01. Non sono stati modificati pin o configurazioni comuni.

## Problemi, limiti e prossimo intervento

1. Postman non rilevato nei canali controllati: prima delle future verifiche API decidere come renderlo disponibile; nessuna installazione effettuata.
2. IDE installati, ma apertura grafica e JDK effettivamente selezionato non verificati. Controllo manuale successivo: aprire IntelliJ, verificare Project SDK e JVM usata da Maven; non dedurli dalla JVM del terminale. Nel clone non sono presenti `.idea` o `backend/.idea` da cui ricavare una configurazione di progetto.
3. STATE, development e TSK-01 descrivono ancora una repository senza POM, wrapper o applicazione, mentre questi file esistono. Riconciliare nella sintesi comune TSK-01; questa sottoattività conserva l'ambito dei tre file assegnati.
4. Confrontare gli inventari e risolvere provenienza/versione Boot, scelta Maven/wrapper e permesso del wrapper prima del bootstrap. La disponibilità di Docker e Java non prova la compatibilità applicativa.

Nessuna installazione o aggiornamento, esecuzione del wrapper, download Maven, build, test applicativo o avvio di container. Le prove GUI e l'uso di Postman non sono stati eseguiti. Il rilievo dei comandi è completo; i limiti sopra restano espliciti per la revisione e le attività successive.
