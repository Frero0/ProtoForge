---
stato: corrente
aggiornato: 2027-01-02
---
# Fonti e riferimenti

## Fonti del progetto
| ID | Fonte consultata | Uso e limite |
| --- | --- | --- |
| SRC-01 | [PR1 Finale](https://docs.google.com/presentation/d/1Yo99f0ARiDrAKV9YUaJ2_opYzFC3YuR6/edit) | Business, US01/US02/US03, sottodomini e mockup; slide 2-10 |
| SRC-02 | [PR2 Semplice](https://docs.google.com/presentation/d/1oLW0hnvJZe1iF1Ko7QmGyQ6ajtvZaZax/edit) | Quattro servizi, US02/US03, eventi, aggregati e accesso; sezioni Architettura, Prototipo verticale e appendici A-E |
| SRC-03 | [PR2 avanzato](https://docs.google.com/presentation/d/1wJmKVTg9cG03V_dYT71xiTf0l2AlcrI_/edit) | Riferimento indicato dal team: ultima PR2 caricata, ProtoForge_PR2_avanzato.pptx; verticale, fermo/ripristino e mockup |
| SRC-04 | [Linee guida 9 CFU, copia su Drive](https://drive.google.com/file/d/1zrpBMsGcnO8YGkYaIg7CUs-7qtBSzWY7/view?usp=drivesdk) | Copia presente nella cartella progetto dal 22 novembre; requisiti minimi, addizionali e plus. Non equivale a verifica in tempo reale di Moodle |
| SRC-05 | [Cartella progetto](https://drive.google.com/drive/folders/1SE8j-uJsaWijbT_Q6gerDIp41v2orYeG) | Originali e materiali PR1/PR2 |
| SRC-06 | [Ingresso materiali TAASS](https://docs.google.com/document/d/1a3ioCtJ8BdXOPBshi6LTcSe7_RqRqeUO/edit) | Orientamento ai materiali didattici; non è lo stato di sviluppo del software |
| SRC-12 | [Verbale compilato su Drive](https://docs.google.com/document/d/1TBMTZO5OlkBK1dAk9jtMjthYb8d9vZPo/edit) | Revisione del 27 novembre 2026, 15:34 Europe/Rome; esiti e attività della chiamata, trascritti nel verbale della repository. Il numero Boot 4.2 riportato nella fonte diverge da SRC-09: verifica aperta in TSK-01 |

Le tre presentazioni sono state consultate come testo estratto, non come applicativi o dimostrazioni eseguibili.
Le PR2 contengono numerose schermate del mockup: usare titolo della sezione e versione del file per i rinvii, poiché il conteggio delle slide cambia fra versioni.

## Ricognizione del corso del 27 novembre 2026
| ID | Fonte | Evidenza e limite |
| --- | --- | --- |
| SRC-07 | [Moodle TAASS 3771](https://informatica.i-learn.unito.it/course/view.php?id=3771) | Accesso autenticato; letti i contenuti delle sezioni progetto, monolite, REST, split, Docker, gRPC, comunicazione asincrona, pattern e Kubernetes. Registrazioni non visionate |
| SRC-08 | [Docker e Nginx, sezione 9](https://informatica.i-learn.unito.it/course/view.php?id=3771&section=9) | Indicazioni sugli esempi e sul frontend con Nginx |
| SRC-09 | [POM ufficiale sf-monolith-docker](https://gitlab2.educ.di.unito.it/taass/taass2627/docker/sf-monolith-docker/-/blob/56f2af97cc03f231205e21f19da35d83cc1ceb5f/pom.xml) | POM letto: Java 25, Spring Boot 4.1.1, Web MVC, Data JPA, PostgreSQL. HEAD osservato 56f2af97cc03f231205e21f19da35d83cc1ceb5f; ultimo commit del POM 214a215e484d4b68a5b12eb63cbc47e4088a802d. Nessuna compilazione eseguita |
| SRC-10 | [Sezione 11](https://informatica.i-learn.unito.it/course/view.php?id=3771&section=11), [sezione 12](https://informatica.i-learn.unito.it/course/view.php?id=3771&section=12), [sezione 13](https://informatica.i-learn.unito.it/course/view.php?id=3771&section=13) | RabbitMQ/Kafka; Redis, idempotenza, outbox, 2PC/saga; Kubernetes. Sono argomenti didattici, non componenti già implementati |
| SRC-11 | Dispense originali: 05-Docker-parteA-stampa.pdf; 05-Docker-ParteB.pdf; 07 - Asynchronous Communication RabbitMQ - PartB.pdf | Docker A pp. 9-11 CLI/Desktop, pp. 18-21 PostgreSQL; Docker B pp. 6-15 reti; RabbitMQ B p. 2 management UI porta 15672. Originali nei materiali del corso e nelle fonti del progetto |

La presenza nei materiali non prova che ogni dettaglio sia stato trattato oralmente o che ogni tecnologia sia obbligatoria nel verticale. Postman è una richiesta esplicita del team; non è stata trovata una risorsa dal titolo Postman nelle sezioni lette. Le guide su Drive sono fonti secondarie: le versioni storiche non sostituiscono il codice della fase selezionata.

## Ricognizione del corso del 2 dicembre 2026

La [nota datata](../docs/course-updates/2026-12-02.md) documenta metodo, PDF effettivamente letti, indicazioni per i task e limiti. Integra SRC-07/SRC-10 senza sostituire le date delle letture precedenti.

- Kubernetes: [risorsa 308062](https://informatica.i-learn.unito.it/mod/resource/view.php?id=308062), file completo “09 - Kubernetes.pdf”, 31 pagine, aggiornamento indicato al 30/11. [Copia corrente su Drive](https://drive.google.com/file/d/1630C7f2-V5X_5vman55QqtCfMvyUYPyH/view). SHA-256 `c6c3cfa8326bb62f4d504bc7945af0559b43443f27769c5a4672fa6bac75aec1`.
- CI/CD: [risorsa 308328](https://informatica.i-learn.unito.it/mod/resource/view.php?id=308328), slide 30/11, “10 - Continuous Integration_Delivery.pdf”, 27 pagine. [Copia su Drive](https://drive.google.com/file/d/1JNCc-nJrPuSz8MmZrttJylnRubf46Hsi/view). SHA-256 `554b24ff3958eec63372a50c90040fb171eae6633b352b7039f8acf1f53b4a65`.
- [Linee guida 9 CFU originali](https://docs.google.com/document/d/1gO4TD3zfiVLTq7z8gQInRWR7OafDf_5VB5zYmm5Fhmo/edit), rilette dal collegamento Moodle; ultimo aggiornamento Drive indicato 2/11/2026. Non emerge un nuovo requisito imprescindibile che sostituisca le decisioni accettate.
- [Annuncio del 2/12](https://informatica.i-learn.unito.it/mod/forum/discuss.php?d=48692): lezione 7/12 annullata e termine previsto l'11 gennaio salvo cambiamenti.

Le registrazioni non sono state visionate. La sintesi CI/CD promessa dalla docente non è ancora visibile nella sezione controllata. La copertura del manuale su Drive rimane v6: acquisire una fonte e indicizzarla non significa averne già scritto il capitolo. Gli hash descrivono i PDF scaricati e caricati su Drive in questa verifica.

## Ricognizione del corso del 26 dicembre 2026

La [nota datata](../docs/course-updates/2026-12-26.md) riporta esito, contenuto degli esempi e decisioni. Gli esempi sono stati letti, non eseguiti; i video non sono stati visionati.

| ID | Fonte | Evidenza e limite |
| --- | --- | --- |
| SRC-34 | [Moodle TAASS 3771](https://informatica.i-learn.unito.it/course/view.php?id=3771) | Controllo autenticato: sedici sezioni, nessuna nuova; nessun annuncio dopo il 14 dicembre; slide invariate. Linee guida 9 CFU invariate dal 2 novembre, template PR2 dal 31 ottobre. Sintesi CI/CD del 30 novembre non pubblicata |
| SRC-35 | [GitLab del corso, gruppo `circuit-breaker`](https://gitlab2.educ.di.unito.it/taass/taass2627/circuit-breaker) | Creato l'8 dicembre, non collegato da Moodle. Repository `sf-ordini-cb`, `sf-tavoli-cb` e `kubernetes`; versioni e commit letti sono nella nota. Compatibilità con ProtoForge non verificata |
| SRC-36 | [GitLab del corso, `rmq/sf-ordini-rmq`](https://gitlab2.educ.di.unito.it/taass/taass2627/rmq/sf-ordini-rmq) | Ramo `pipeline`, commit 3cdadf70 del 2 dicembre: test unitari sulle transizioni di stato |
| SRC-37 | Foglio organizzativo del corso | Prima sessione di discussione a gennaio/febbraio |

## Preparazione di TSK-16 del 30 dicembre 2026

Controllo del **30 dicembre 2026** per [TSK-16](../docs/tasks/TSK-16-comunicazione-grpc.md) e [ADR-0012](../docs/adr/0012-comunicazione-grpc-proposta.md). Sono letture: nessun esempio è stato eseguito e la compatibilità con ProtoForge non è provata.

| ID | Fonte | Evidenza e limite |
| --- | --- | --- |
| SRC-38 | Dispense [06-gRPC-ParteA.pdf](https://drive.google.com/file/d/14C3u0vl9lhGDcucDqTilmcVfTwn1OpPX/view) e [06-gRPC-ParteB.pdf](https://drive.google.com/file/d/1bjfM_PiXy5_CLdDZZPEx4_4eoll-CxKd/view), copie su Drive | Testo letto, immagini no. Parte A: chiamate sincrone e loro limiti, `.proto`, stub, numeri dei campi, regole di compatibilità. Parte B: streaming, confronto con REST; indica gRPC per le chiamate interne e REST verso i browser |
| SRC-39 | [Linee guida 9 CFU originali](https://docs.google.com/document/d/1gO4TD3zfiVLTq7z8gQInRWR7OafDf_5VB5zYmm5Fhmo/edit) | Rilette. Per l'addizionale sulla comunicazione i meccanismi ammessi sono gRPC, RabbitMQ e Kafka. Lo streaming gRPC è fra i plus. Un requisito è completato solo se il team sa risponderne |
| SRC-40 | GitLab del corso, gruppo [`grpc`](https://gitlab2.educ.di.unito.it/taass/taass2627/grpc): `sf-tavoli-grpc`, main `39db167d` e 2-complete `159ee4ac`; `sf-ordini-grpc`, 2-complete `289c69c7` | Letti in parte: Boot 4.1.1, Java 25, starter gRPC di Spring Boot, server sulla porta 9090, un intercettore che converte gli errori in stati gRPC. Il file `.proto` è copiato nei due progetti: ProtoForge ne tiene uno solo. Non eseguiti |
| SRC-41 | Spring Boot: [documentazione gRPC](https://docs.spring.io/spring-boot/reference/io/grpc.html) e [BOM 4.2.0](https://repo.maven.apache.org/maven2/org/springframework/boot/spring-boot-dependencies/4.2.0/spring-boot-dependencies-4.2.0.pom) | BOM: grpc-java 1.84.1, spring-grpc 1.1.2, protobuf-java 4.36.2, protobuf-maven-plugin 5.1.12. La documentazione indica Netty come server predefinito, sulla porta 9090, e un server alternativo dentro il contenitore web. La pagina corrente riporta già la versione 4.2.1: ProtoForge usa 4.2.0. Letta in parte, sicurezza e client solo in sintesi |
| SRC-42 | [Plugin Pact per protobuf e gRPC](https://github.com/pactflow/pact-protobuf-plugin) | Dichiara Linux e Windows x86_64 e l'installazione a mano di una versione fissa; streaming non supportato. La pagina non parla di impronte pubblicate. Non provato |
| SRC-43 | gRPC: [attesa fra i collegamenti](https://github.com/grpc/grpc/blob/master/doc/connection-backoff.md), [chiamate durante l'attesa](https://github.com/grpc/grpc/blob/master/doc/wait-for-ready.md); sorgenti di [grpc-java 1.84.1](https://github.com/grpc/grpc-java/tree/v1.84.1/api/src/main/java/io/grpc), `ManagedChannel` e `ManagedChannelBuilder` | Attesa da 1 a 120 secondi dopo collegamenti falliti, durante la quale le chiamate falliscono subito; ripetizione disattivabile; azzeramento dell'attesa segnato come sperimentale. Comportamento con gli starter non provato |

## Prima tappa di TSK-16 del 30 dicembre 2026

Letture del **30 dicembre 2026** durante la [prova degli strumenti](../docs/tasks/TSK-16-comunicazione-grpc.md#prima-tappa--prova-degli-strumenti-su-linux--30-dicembre-2026). Che cosa è stato provato è scritto nella scheda.

| ID | Fonte | Evidenza e limite |
| --- | --- | --- |
| SRC-44 | Sorgenti di grpc-java 1.84.1 da Maven Central: `DnsNameResolver`, `ManagedChannelImpl`, `ServerImpl`, `ExponentialBackoffPolicy`; file `java.security` dell'immagine `eclipse-temurin:25.0.5.1_2-jre-noble` usata dallo stack | Indirizzo trovato conservato 30 secondi da gRPC e, separatamente, 30 da Java; nome non trovato 10 secondi in Java. `UNIMPLEMENTED` per un metodo sconosciuto prima degli intercettori. Letto, non provato |
| SRC-45 | Sorgenti di Spring Boot 4.2.0 da Maven Central: `spring-boot-grpc-server` e `spring-boot-grpc-client` | Il server parte solo con un servizio gRPC presente e, senza indirizzo, ascolta su tutte le interfacce; reflection e stato di salute attivi se non spenti |
| SRC-46 | [Rilascio 0.8.1 del plugin Pact](https://github.com/pact-foundation/pact-protobuf-plugin/releases/tag/v-0.8.1), con i file `.sha256`; sorgenti di Pact JVM 4.7.7 e del componente per i plugin 1.2.4 | Impronte pubblicate per i programmi, precisazione di SRC-42. Scaricamento automatico del plugin se manca, scelta della versione più recente, invio di statistiche salvo `pact_do_not_track`: letti nel codice e provati, tranne la scelta della versione |

## Controllo di Moodle del 2 gennaio 2027

| ID | Fonte | Evidenza e limite |
| --- | --- | --- |
| SRC-47 | [Moodle TAASS 3771](https://informatica.i-learn.unito.it/course/view.php?id=3771) e [GitLab del corso](https://gitlab2.educ.di.unito.it/taass/taass2627) | Controllo autenticato. Nessuna sezione nuova; nessun annuncio dopo il 14 dicembre; linee guida 9 CFU ferme al 2 novembre; sintesi CI/CD del 30 novembre non pubblicata. Sul GitLab nessun gruppo più recente di `circuit-breaker`. Repository e video non riaperti. Da ripetere dopo le lezioni di gennaio, previste fino all'11 |

## Preparazione di TSK-18 del 2 gennaio 2027

Controllo del **2 gennaio 2027** per [TSK-18](../docs/tasks/TSK-18-rapporto-collaudo.md) e [ADR-0013](../docs/adr/0013-rapporto-collaudo-gotenberg-proposta.md). Sono **letture**: l'immagine non è stata scaricata e nessun container è stato acceso. Ciò che è misurato lo hanno misurato altri, su versioni diverse.

| ID | Fonte | Evidenza e limite |
| --- | --- | --- |
| SRC-48 | Gotenberg, [repository al tag v9.19.1](https://github.com/gotenberg/gotenberg/tree/v9.19.1): licenza, `SECURITY.md`, `build/Dockerfile`, codice dei moduli `api` e `chromium`; [rilasci](https://github.com/gotenberg/gotenberg/releases) | Letto. Licenza MIT; 9.19.1 del 30 dicembre 2026, ultima pubblicata; 15 rilasci dal 27 novembre; solo l'ultima versione riceve correzioni. Utente 1001, porta 3000, `curl` presente, caratteri Liberation, DejaVu e Noto. Rotta `/forms/chromium/convert/html`. Chromium avviato con `no-sandbox` e `disable-dev-shm-usage`; profilo e file di lavoro sotto la cartella temporanea |
| SRC-49 | Docker Hub, [tag 9.19.1-chromium](https://hub.docker.com/r/gotenberg/gotenberg/tags?name=9.19.1-chromium), attraverso l'API pubblica | Impronta dell'indice `sha256:51b0f3c0a1da684c9f1ab4ef7b7255a05e219c3d21cef939cd5871dc6ccc0d36`; per amd64 474.242.559 byte compressi. Immagine non scaricata |
| SRC-50 | Documentazione ufficiale 9.x: [installazione](https://gotenberg.dev/docs/getting-started/installation), [configurazione](https://gotenberg.dev/docs/configuration), [produzione](https://gotenberg.dev/docs/operate/production), [limiti](https://gotenberg.dev/docs/operate/limits), [sicurezza](https://gotenberg.dev/docs/operate/secure), [uscite di rete](https://gotenberg.dev/docs/operate/outbound), [salute](https://gotenberg.dev/docs/system/health), [errori](https://gotenberg.dev/docs/reference/errors), [HTML in PDF](https://gotenberg.dev/docs/chromium/convert-html) | Letto. Minimo di 512 MiB; una conversione ogni 512 MiB; 429 a coda piena; 503 oltre il tempo o la memoria; opzioni per spegnere rotte, JavaScript e uscite. Con le uscite negate restano avvisi nel log a ogni avvio di Chromium. La sola lettura **non è descritta** in queste pagine |
| SRC-51 | [Proposta di aggiunta alla documentazione di Gotenberg](https://github.com/gotenberg/gotenberg.dev/pull/53), del 23 novembre 2026 | Aperta, non accolta alla data del controllo. Descrive la sola lettura con `/tmp` e la cartella dell'utente in memoria; chi l'ha scritta dichiara una conversione riuscita. Non è una pagina ufficiale e non è una nostra prova |
| SRC-52 | [Guida di terzi](https://computingforgeeks.com/gotenberg-html-to-pdf-api/) su Gotenberg 8 | **Non riaperta:** il sito risponde 403 alla lettura diretta. Il riassunto di un motore di ricerca conferma la sola lettura con `/tmp` e `/home/gotenberg` in memoria e un picco di 310 MB. I circa 150 MiB a riposo, i 233 MB e la versione 8.37.0 completa vengono da una lettura precedente e qui **non sono riscontrati** |
| SRC-53 | [Modifica di un altro progetto](https://github.com/simondietschi/dokunc/pull/14) che usa Gotenberg 8 in sola lettura | Letto. Senza la cartella dell'utente in memoria Chromium non partiva nella sua CI. Esperienza di terzi su una versione diversa |
| SRC-54 | GitHub: [MinIO](https://github.com/minio/minio) e [SeaweedFS](https://github.com/seaweedfs/seaweedfs), per le alternative scartate | MinIO è archiviato dal **25 aprile 2026**: riletta il 2 gennaio 2027, la pagina riporta «This repository was archived by the owner on Apr 25, 2026». Ultima modifica del 24 aprile. SeaweedFS è attivo, licenza Apache 2.0. Non provati |

### Prima tappa di TSK-18 del 2 gennaio 2027

| ID | Fonte | Evidenza e limite |
| --- | --- | --- |
| SRC-55 | RabbitMQ, codice al tag v4.4.2: [rabbit_quorum_queue.erl](https://github.com/rabbitmq/rabbitmq-server/blob/v4.4.2/deps/rabbit/src/rabbit_quorum_queue.erl) | Letto. Per le code quorum `messages` viene dalla tabella `queue_coarse_metrics`, scritta a ogni `handle_tick`; intervallo predefinito `TICK_INTERVAL` di 5.000 ms. Nelle pagine della documentazione consultate il ritardo non è descritto. Misurato anche da noi: numeri nella [scheda](../docs/tasks/TSK-18-rapporto-collaudo.md#prova-instabile-del-backup--2-gennaio-2027) |
| SRC-56 | Gotenberg: [rilasci](https://github.com/gotenberg/gotenberg/releases), [avvisi di sicurezza](https://github.com/gotenberg/gotenberg/security/advisories), [uscite di rete](https://gotenberg.dev/docs/operate/outbound) | Ricontrollati. La 9.19.1 è l'ultima versione e nessun avviso pubblicato la riguarda. Una risorsa rifiutata dalle regole viene omessa e il PDF esce lo stesso |
| SRC-57 | [Apache PDFBox](https://pdfbox.apache.org/) 3.0.8, da Maven Central | Ultima versione 3.0 pubblicata alla data del controllo. Usata solo nei test di Qualità |

## Riferimenti agli strumenti
- [Codex: AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md).
- [Claude Code: istruzioni e importazioni](https://code.claude.com/docs/en/memory).
- [Postman: esportare collection e ambienti](https://learning.postman.com/docs/getting-started/importing-and-exporting/exporting-data).
- [Postman: script di test](https://learning.postman.com/docs/tests-and-scripts/write-scripts/test-scripts).
Documentazione consultata il 27 novembre 2026; il caricamento effettivo deve essere verificato nelle installazioni dei membri del team.

## Autorità e aggiornamenti
La fonte di un requisito del corso è la documentazione della docente. Le PR definiscono la proposta del team; gli ADR accettati ne registrano l'evoluzione.
Il codice e le verifiche descrivono ciò che funziona effettivamente, non ciò che è soltanto previsto.
Una differenza fra fonti va riportata e risolta esplicitamente; la data più recente da sola non dimostra che una presentazione sia stata approvata.
Conservare su Drive gli originali; riportare qui link, versione consultata, sezione e data di controllo senza duplicare interi manuali.

## Verifica delle versioni del 1 dicembre 2026

Nuove letture per la sintesi [TSK-01](../docs/tasks/TSK-01-ambiente.md). Gli inventari restano rilievi del 27–28 novembre: non sono stati rieseguiti. Le evidenze seguenti verificano file e pubblicazioni, non la costruzione del progetto.

| ID | Fonte letta ora | Risultato e limite |
| --- | --- | --- |
| SRC-13 | SRC-09, [POM raw alla stessa revisione](https://gitlab2.educ.di.unito.it/taass/taass2627/docker/sf-monolith-docker/-/raw/56f2af97cc03f231205e21f19da35d83cc1ceb5f/pom.xml) | GET riuscita; XML letto: parent Boot 4.1.1, Java 25; Web MVC, DevTools, JPA, PostgreSQL, plugin Boot senza versione esplicita. Conferma indipendente del valore già riportato in SRC-09. Non riletta la versione corrente di altri branch del corso |
| SRC-14 | Spring: [requisiti](https://docs.spring.io/spring-boot/system-requirements.html), [parent 4.2.0](https://repo.maven.apache.org/maven2/org/springframework/boot/spring-boot-starter-parent/4.2.0/spring-boot-starter-parent-4.2.0.pom), [dipendenze 4.2.0](https://repo.maven.apache.org/maven2/org/springframework/boot/spring-boot-dependencies/4.2.0/spring-boot-dependencies-4.2.0.pom), [plugin 4.2.0](https://repo.maven.apache.org/maven2/org/springframework/boot/spring-boot-maven-plugin/4.2.0/spring-boot-maven-plugin-4.2.0.pom) | Pagina corrente: Boot 4.2.0 stabile, Java 17–27, Maven ≥3.6.3, Spring Framework ≥7.1.0. I tre POM rispondono HTTP 200; il BOM gestisce il plugin Boot a 4.2.0. Nessun effective POM o plugin eseguito |
| SRC-15 | Apache Maven: [download e requisiti](https://maven.apache.org/download.cgi), [URL ZIP dichiarato nel wrapper](https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/3.10.2/apache-maven-3.10.2-bin.zip) | Pagina corrente: 3.10.2 raccomandata, JDK ≥8 per eseguire Maven 3.10+. HEAD sullo ZIP: HTTP 200, application/zip. Archivio non scaricato; checksum, firma, contenuto ed esecuzione non verificati |
| SRC-16 | Apache Wrapper: [distribuzione](https://maven.apache.org/tools/wrapper/download.cgi), [funzionamento](https://maven.apache.org/tools/wrapper/), [POM distribuzione 3.3.4](https://repo.maven.apache.org/maven2/org/apache/maven/wrapper/maven-wrapper-distribution/3.3.4/maven-wrapper-distribution-3.3.4.pom) | 3.3.4 indicata come stabile; POM HTTP 200. `only-script` usa curl/wget su Unix e PowerShell su Windows per recuperare Maven; shell POSIX necessaria su Unix. La prima esecuzione può scaricare software. Integrità degli script locali rispetto alla distribuzione e funzionamento non collaudati |

Accesso e metodo: il lettore web non ha aperto il POM del corso e alcuni URL Central; il successivo accesso HTTP diretto ha restituito il POM raw XML, la pagina blob e i POM Central con successo. Nessuna fonte primaria necessaria è rimasta inaccessibile dopo il tentativo diretto. La pagina versionata `/spring-boot/4.2/maven-plugin/getting-started.html` nel lettore web mostrava ancora 4.2.0-RC2: non è stata usata per dichiarare stabile 4.2.0; la verifica si basa sulla pagina corrente dei requisiti, riletta direttamente, e sugli artefatti finali. Le pagine non fissate a commit possono cambiare dopo questa data.

Comandi/metodo riproducibili: GET HTTPS tramite curl o `urllib.request.urlopen` per XML e pagine; parsing XML con `xml.etree.ElementTree` per parent, proprietà Java e gestione plugin; richiesta HEAD per la distribuzione ZIP. Nessun Maven, wrapper o build eseguito. Il commit storico del POM didattico `214a215...` resta quello della ricognizione SRC-09: la nuova lettura è ancorata al commit completo del repository nel link, senza una nuova verifica della storia Git del corso.

Conclusione fattuale: la fonte del corso citata dichiara 4.1.1; il POM ProtoForge dichiara 4.2.0. Non è confermata l'attribuzione storica di 4.2 al POM Docker del corso contenuta in SRC-12. Il verbale storico resta intatto; la scelta di versione comune richiede una decisione esplicita del team.

## Verifica esecutiva del bootstrap TSK-02

Rilievo del 1 dicembre 2026 sul PC Linux di Federico; prove ed esiti applicativi nella [scheda](../docs/tasks/TSK-02-bootstrap-production.md#evidenze). Queste verifiche successive non riscrivono i limiti storici di SRC-14/15/16.

- Wrapper 3.3.4: scaricato lo [ZIP only-script ufficiale](https://repo.maven.apache.org/maven2/org/apache/maven/wrapper/maven-wrapper-distribution/3.3.4/maven-wrapper-distribution-3.3.4-only-script.zip); `mvnw` e `mvnw.cmd` coincidono byte per byte con i file iniziali. SHA-256 degli script: Unix `cae96cef89ebea3531221f4ae17c23cf8edf67d00eae8306d4186ae1bbed4d02`, Windows `46eedb8419bd14fe70d5bb2916d7b6f51806e51b39d5b76a42610384ca929c1c`. Conservati gli script originali; cambiati solo collocazione, permesso Unix e proprietà checksum della distribuzione.
- Maven 3.10.2: scaricato lo [ZIP approvato](https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/3.10.2/apache-maven-3.10.2-bin.zip) e confrontato SHA-512 con il [checksum ufficiale](https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/3.10.2/apache-maven-3.10.2-bin.zip.sha512): entrambi `a24007fbf26eb885de8ba07c54fa05bb12e97082d16bfcd37283708b9db60232768435a0165ef0ed7c1309af843c11bf797f9959b9ca0a7343b055a165d8761c`. SHA-256 calcolato sullo stesso archivio: `7d69999d218e025cf1c14691ba748a09706e47999bd505009403cef9d757c2df`, aggiunto come `distributionSha256Sum` per il controllo effettuato da entrambi gli script al download. L'URL `.sha256` risponde 404; non è stato usato come evidenza. È una verifica tramite HTTPS/checksum, non una verifica della firma PGP.
- Keycloak: [download ufficiale](https://www.keycloak.org/downloads) indica 26.8.2 alla lettura; [istruzioni container](https://www.keycloak.org/server/containers). Scaricata da Quay l'immagine `quay.io/keycloak/keycloak:26.8.2`, digest indice osservato `sha256:7e66a96e4739239070aeaf72e4c5decf0f7f682cfc725b9f7ea2b336eaba38b3`. Il tag 26.4.7 è stato soltanto controllato nel registro durante la ricognizione, non usato nel Compose. Il pin è una scelta esecutiva della prova locale autorizzata; non definisce l'immagine del deploy finale.
- Resource server: [documentazione ufficiale Spring Security JWT](https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html), per issuer, audience, chiavi pubbliche e conversione delle autorità. Verifica concreta dei validatori con JWT firmati nei test e con token Keycloak nella prova reale; nessun mock del decoder.
- Postman: pacchetto Linux dal [download ufficiale](https://dl.pstmn.io/download/latest/linux_64), installato solo nell'account locale dopo autorizzazione; versione letta 12.39.2. Runner Newman 6.2.1 installato temporaneamente fuori dalla repository per verificare la collection. Non sono dipendenze del servizio.

## Preparazione di TSK-04 del 5 dicembre 2026

[ProtoForge_TSK04_Preparazione_2026-12-05.md](https://drive.google.com/file/d/1VxXysNK9sCPpU-02tdgVFGtCkjtxGBn6/view), cartella ProtoForge / 03_Preparazione_sviluppo. Documento Markdown letto integralmente il 5 dicembre tramite accesso universitario; metadata: file modificato `2026-12-05T11:58:08.325Z`, dimensione 28896 byte. Proposte trasferite in [TSK-04](../docs/tasks/TSK-04-material-reservations.md), [ADR-0005 Proposto](../docs/adr/0005-riserva-materiali-proposta.md) e [contratto/dataset](../contracts/material-reservations/README.md), confrontate con main `ba5290ed081b8a6e55bda2f5c8c47fef954efcb4`.

Il dossier è una fonte preparatoria, non un'assegnazione o un accordo tecnico di entrambi. L'accordo limitato di Federico è registrato nell'ADR; le altre scelte richiedono revisione. Il dossier riferisce l'acquisizione del PDF Legacy del 5 dicembre: non è stata verificata qui e non costituisce una nuova ricognizione completa Moodle, che resta quella del [4 dicembre](../docs/course-updates/2026-12-04.md). Nessun materiale didattico o registro Drive è stato modificato.


Accordo successivo del 5 dicembre: l’[ADR-0005 Accettato](../docs/adr/0005-riserva-materiali-proposta.md#accordo-del-team-del-5-dicembre-2026) registra la conferma esplicita di Federico sulla preparazione corretta, anche per l’accettazione di Davide. Il dossier e i due paragrafi precedenti conservano la storia della proposta; non sono la fonte di questo accordo successivo. Revisione formale finale e integrazione della [PR #14](https://github.com/Frero0/ProtoForge/pull/14) restano pendenti.

Il 6 dicembre la revisione formale finale e l’integrazione della PR #14 hanno risolto le pendenze sopra riportate; [evidenze e stato corrente](../docs/tasks/TSK-04-material-reservations.md#integrazione-della-preparazione--6-dicembre-2026) sono nella scheda. Il dossier originario e i rapporti del 5 dicembre restano conservati.


## Preparazione di TSK-05 del 9 dicembre 2026

Storico della preparazione iniziale, precedente all’accordo registrato sotto. Consultazione delle fonti ufficiali il **9 dicembre 2026** per [TSK-05 inizialmente Proposta](../docs/tasks/TSK-05-react-base-local-login.md) e [ADR-0006 inizialmente Proposta](../docs/adr/0006-base-frontend-proposta.md). Le pagine correnti possono cambiare; questa ricognizione non fissa patch né dimostra una build. Le alternative e le motivazioni appartengono all’ADR, le domande operative alla scheda.

| ID | Fonte ufficiale consultata | Riscontro e limite della consultazione |
| --- | --- | --- |
| SRC-17 | [Node releases](https://nodejs.org/en/about/previous-releases) | Node 26 e 24 risultano LTS; tabella e politica del ciclo lette. Nessun runtime installato o aggiornato |
| SRC-18 | [Corepack nella documentazione Node 24](https://nodejs.org/docs/latest-v24.x/api/corepack.html), [npm ci v12](https://docs.npmjs.com/cli/v12/commands/npm-ci) | Corepack non distribuito da Node 25; npm ci richiede un lockfile coerente e non riscrive manifest/lockfile. L’URL corrente Corepack rimanda al repository ufficiale, letto come riscontro aggiuntivo; nessun gestore eseguito per installare pacchetti |
| SRC-19 | [React versions](https://react.dev/versions) | Linea corrente 19.x, documentazione riferita a 19.3; nessun pin introdotto |
| SRC-20 | Vite: [releases](https://vite.dev/releases), [opzioni server](https://vite.dev/config/server-options) | Linea 8 supportata; letti proxy, porta predefinita 5173 e strictPort per fallire se occupata. Queste opzioni riguardano lo sviluppo, non Nginx production |
| SRC-21 | React Router: [modalità](https://reactrouter.com/start/modes), [changelog](https://reactrouter.com/changelog) | Linea 8 disponibile, modalità Declarative/Data/Framework distinte; baseline v8 Node 22.22.0+, React 19.2.7+, Vite 7+ e politica LTS. Nessuna compatibilità del progetto collaudata |
| SRC-22 | [Download TypeScript](https://www.typescriptlang.org/download/), [versioni supportate da typescript-eslint](https://typescript-eslint.io/users/dependency-versions/) | TypeScript 7.0 indicato come corrente; supporto dichiarato del linter `>=4.8.4 <6.1.0` e compatibilità ESLint 8/9/10. Distinguere disponibilità del compilatore da supporto della toolchain |
| SRC-23 | [RFC 10017 — OAuth 2.0 for Browser-Based Applications](https://www.rfc-editor.org/rfc/rfc10017.html) | Letti client browser/Authorization Code con PKCE, architetture BFF e relativi compromessi, limiti della conservazione dei token nel browser. BFF fortemente raccomandato per applicazioni aziendali/sensibili/con dati personali; la proposta locale non decide il deploy production |
| SRC-24 | [Keycloak JavaScript adapter](https://www.keycloak.org/securing-apps/javascript-adapter) | Client pubblico, redirect specifici, web origins, code flow, PKCE S256 e token in memoria; letti anche limiti dei browser e rinnovo. Server locale già fissato a 26.8.2 dal progetto; nessun aggiornamento proposto |
| SRC-25 | oidc-client-ts: [guida](https://authts.github.io/oidc-client-ts/), [UserManagerSettings](https://authts.github.io/oidc-client-ts/interfaces/UserManagerSettings.html), [OidcClientSettings](https://authts.github.io/oidc-client-ts/interfaces/OidcClientSettings.html), sorgenti [UserManagerSettings.ts](https://raw.githubusercontent.com/authts/oidc-client-ts/main/src/UserManagerSettings.ts) e [OidcClientSettings.ts](https://raw.githubusercontent.com/authts/oidc-client-ts/main/src/OidcClientSettings.ts) | Distinti default browser userStore=sessionStorage e stateStore=localStorage; automaticSilentRenew=true. Override in memoria da configurare esplicitamente. Documentazione e sorgenti main correnti, da ricontrollare contro la release fissata alla presa in carico |
| SRC-26 | [react-oidc-context, repository e README ufficiali](https://github.com/authts/react-oidc-context) | Integrazione React con oidc-client-ts, protezione route e callback; onSigninCallback deve rimuovere i parametri OAuth dall’URL. Gli esempi non decidono lo storage del progetto |
| SRC-27 | [CORS in Spring Security](https://docs.spring.io/spring-security/reference/servlet/integrations/cors.html) | CORS/preflight da gestire prima di Security quando il browser chiama un’origine diversa. Fonte per l’alternativa al proxy, non autorizzazione a modificare Spring |
| SRC-28 | [Vitest, guida ufficiale](https://vitest.dev/guide/) | Framework integrato con Vite; requisiti dichiarati e configurazione letti, nessun test eseguito |
| SRC-29 | [React Testing Library, introduzione ufficiale](https://testing-library.com/docs/react-testing-library/intro/) | Test dei componenti dal punto di vista dell’interazione; fonte per la guardia route, senza introdurre una suite in questa PR |
| SRC-30 | [ESLint, guida ufficiale](https://eslint.org/docs/latest/use/getting-started) | Linea 10 e requisiti Node dichiarati; lettura della guida, nessuna configurazione creata |
| SRC-31 | Metadati pubblici npm, endpoint latest: [npm](https://registry.npmjs.org/npm/latest), [oidc-client-ts](https://registry.npmjs.org/oidc-client-ts/latest), [react-oidc-context](https://registry.npmjs.org/react-oidc-context/latest), [Vitest](https://registry.npmjs.org/vitest/latest), [React Testing Library](https://registry.npmjs.org/@testing-library/react/latest), [ESLint](https://registry.npmjs.org/eslint/latest), [typescript-eslint](https://registry.npmjs.org/typescript-eslint/latest) | GET dei soli metadati JSON con Invoke-RestMethod: osservati npm 12.2.3, oidc-client-ts 3.5.0, react-oidc-context 3.3.1, Vitest 5.1.2, Testing Library 16.3.3, ESLint 10.16.0 e typescript-eslint 8.75.0; letti engines/peer dependencies. Sono osservazioni datate, non pin accettati o pacchetti scaricati/installati |

Fonti locali lette al main `376ef7018d79bdaa5687cb3580517c739435d298`: istruzioni, indice/stato, registro/procedura/modelli, sequenza (fase 5 e TSK-05/06/07/08/14/15), roadmap, scheda TSK-04, ADR-0002/0003, architettura, guida di sviluppo, [login PKCE Postman](../tools/postman/README.md), [realm](../infra/keycloak/protoforge-local-realm.json), [Compose](../infra/compose.yaml) e [SecurityConfiguration Produzione](../backend/services/production/src/main/java/it/protoforge/production/infrastructure/security/SecurityConfiguration.java). Il realm importato contiene il client Postman; il client browser dedicato è soltanto proposto. Nessun file applicativo o export modificato, nessuna nuova verifica Moodle e nessun test applicativo eseguito.


## Accordo di TSK-05 del 9 dicembre 2026

Fonti ufficiali aggiuntive consultate il **9 dicembre 2026** per precisare l’uscita locale accettata nell’[accordo del team](../docs/adr/0006-base-frontend-proposta.md#accordo-del-team-del-9-dicembre-2026). La conferma di Federico è affidata alla review della PR #18; le fonti tecniche non sostituiscono tale conferma né provano il logout reale.

| ID | Fonte ufficiale consultata | Riscontro e limite della consultazione |
| --- | --- | --- |
| SRC-32 | Keycloak: [endpoint OIDC](https://www.keycloak.org/securing-apps/oidc-layers), [RP-Initiated Logout](https://www.keycloak.org/docs/latest/server_admin/#rp-initiated-logout) | Discovery OIDC ed endpoint `/realms/{realm-name}/protocol/openid-connect/logout`; `post_logout_redirect_uri` deve corrispondere a uno dei Valid Post Logout Redirect URIs e richiede `client_id` oppure `id_token_hint`. L’accordo sceglie `id_token_hint` e ritorno esatto `http://localhost:5173/` nel client dedicato. Nessun logout reale eseguito; revoca e logout federato esclusi da TSK-05 |
| SRC-33 | oidc-client-ts: [UserManager.signoutRedirect](https://authts.github.io/oidc-client-ts/classes/UserManager.html#signoutredirect), [SignoutRedirectArgs](https://authts.github.io/oidc-client-ts/types/SignoutRedirectArgs.html), [UserManager.ts](https://raw.githubusercontent.com/authts/oidc-client-ts/main/src/UserManager.ts) | API per avviare il logout con redirect; nel sorgente corrente la libreria recupera l’ID token dall’utente o dall’argomento `id_token_hint` prima di removeUser e costruisce la richiesta di uscita. Verificare contro la release 3.x esatta alla presa in carico, senza perdere l’ID token prima della richiesta. Nessuna implementazione o prova applicativa in questa registrazione |

Le fonti della preparazione iniziale restano come storia; le scelte ora accettate sono nell’ADR-0006 e nella tabella delle decisioni della scheda. Questa registrazione cambia soltanto Markdown: nessuna modifica al realm o alla toolchain installata, nessun servizio avviato.
