---
stato: proposta
aggiornato: 2026-12-01
fonti: [SRC-13, SRC-14, SRC-15, SRC-16]
---
# ADR-0003 — Versioni comuni per il bootstrap

Stato: **Proposta**, da discutere e accettare esplicitamente da Federico e Davide.
Data: 2026-12-01.
Attività: [TSK-01](../tasks/TSK-01-ambiente.md); base della proposta `01572623f6ac615462e6f5cd6cf17da6c3c2958f`.

## Contesto

[ADR-0002](0002-struttura-backend-proposta.md) conferma Maven/Wrapper e Java 25 indicato nel verbale, ma lascia aperti i parametri esatti. Gli inventari individuali sono integrati: mostrano la stessa versione principale Java e versioni Maven diverse. Non sono prove di build.

Le [nuove letture](../../context/SOURCES.md#verifica-delle-versioni-del-1-dicembre-2026) confermano Boot 4.1.1 nel POM didattico alla revisione citata, mentre il backend iniziale di ProtoForge dichiara 4.2.0. La disponibilità ufficiale di 4.2.0 rende possibile proporlo, senza attribuirlo al corso. Il verbale non viene corretto retroattivamente.

## Alternative

- Allinearsi esattamente all'esempio del corso (Boot 4.1.1): confronto didattico più diretto, ma modifica del parent già versionato e necessità di valutare una patch più recente della linea 4.1. Non è un vincolo imposto automaticamente dall'esempio.
- Mantenere Boot 4.2.0 del backend iniziale: release stabile disponibile e requisiti dichiarati compatibili con Java 25/Maven proposti; riduce cambi del pin e richiede di accettare esplicitamente lo scostamento dal corso. Compatibilità dei casi applicativi ancora da provare.
- Rinviare i pin o usare Maven installato liberamente: lascia le build dipendenti dalle macchine e non risolve TSK-01. Non raccomandato.

## Configurazione proposta, non ancora deliberata

| Elemento | Proposta | Motivo e limite |
| --- | --- | --- |
| JDK | Temurin Java 25 LTS; proprietà Java 25; mantenere per ora le patch 25.x rilevate, senza imporre un aggiornamento in questo task | Entrambi già su Java 25; uniformare la versione principale evita cambi inutili. Eventuale patch identica per CI/immagine va fissata nel task che introduce quell'ambiente |
| Spring Boot parent | 4.2.0 | Release stabile verificata, già nel POM; supporto dichiarato Java 17–27 e Maven ≥3.6.3. È una scelta ProtoForge distinta dal riferimento didattico 4.1.1 |
| Maven usato dal progetto | 3.10.2 via Wrapper | Pubblicato e raccomandato da Apache, già dichiarato nel wrapper; rende irrilevante la differenza fra Maven installati. Richiede JDK ≥8, requisito inferiore al JDK del progetto |
| Maven Wrapper | 3.3.4, tipo `only-script` | Release stabile disponibile; mantenere il tipo già presente, nessun JAR aggiuntivo. Da verificare download, integrità e avvio sui due sistemi |
| Plugin Boot | 4.2.0 tramite gestione del parent/BOM | Il POM del BOM ufficiale gestisce questa versione; nessun pin divergente del plugin. Effective POM da verificare nel bootstrap |
| Altri plugin | Gestione fornita dal parent Boot approvato; nessun override iniziale | Non inventare pin separati; rilevare le versioni risolte nel bootstrap prima di modificarle per esigenze reali |

Non si propone di uniformare versioni esatte di Git, Docker, Compose o IDE: gli inventari attestano presenza e daemon raggiungibili, non lo stack futuro. Le immagini dei servizi andranno fissate nei relativi task.

## Conseguenze e condizioni

Questa proposta non modifica né rende approvati i pin già presenti. POM e wrapper restano invariati durante la sintesi; non si esegue build. I requisiti ufficiali permettono di ritenere plausibile la combinazione, non di dichiararla funzionante.

Dopo accettazione: concordare il task che applica/verifica la configurazione, controllare provenienza degli script e integrità del download, gestire il bit eseguibile mancante di `backend/mvnw` su Linux e provare wrapper/build sui due PC nel bootstrap autorizzato. Non è necessario installare Maven globale identico. Il pin del plugin gestito va confermato dall'effective POM nella prova reale.

La decisione definitiva va registrata qui con data e stato, dopo confronto del team. Le responsabilità di TSK-02, la sua scheda e la prova di sicurezza restano da concordare; l'accettazione di questo ADR da sola non rende il bootstrap Pronto.
