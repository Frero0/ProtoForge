---
stato: base-progettuale
aggiornato: 2026-11-27
fonti: [SRC-01, SRC-02, SRC-03, SRC-04]
---
# Requisiti e copertura

## Perimetro
Il prototipo realizza [US02](US02.md) e [US03](US03.md) mediante Produzione, Magazzino, Qualità e Manutenzione.
Progettazione e Commerciale sono dati/accessi simulati; Lavorazioni esterne, Logistica e Amministrazione non sono implementati nel verticale iniziale.
US01 resta contesto di business. Il sistema supporta decisioni umane e registra attività: non esegue lavorazioni fisiche né certifica autonomamente la conformità.
Le fonti sono in [SOURCES](../../context/SOURCES.md).

## Matrice dei requisiti del corso, team di due persone
| ID | Obbligo o obiettivo | Evidenza finale prevista | Stato effettivo |
| --- | --- | --- | --- |
| R01 | Quattro microservizi, almeno tre di dominio | Quattro servizi con responsabilità e dati propri | Progettato in PR2 |
| R02 | Due storie articolate con collaborazione | Percorsi US02 e US03 dimostrabili | Descritto |
| R03 | Comunicazione sincrona REST | Riserva materiali Produzione-Magazzino | Da implementare |
| R04 | Comunicazione asincrona RabbitMQ o Kafka | Eventi di qualità e manutenzione su RabbitMQ | Da implementare |
| R05 | Separazione coerente con DDD e low coupling | Dati privati, aggregati e confini documentati | Da dettagliare |
| R06 | Frontend, ingress e deploy completo Compose in production mode | Avvio riproducibile sul portatile del team | Da implementare |
| R07 | Spring Security, JWT/OAuth2, due provider e più ruoli | Endpoint protetti, accessi consentiti e negati, login esterni | Da implementare |
| R08 | Presentazione aggiornata, UML essenziale e topologia messaggi | Coerenza fra sistema eseguito e documentazione | PR2 disponibile; allineamento finale da svolgere |

La copia delle linee guida consultata indica fino a 26 per un nucleo imprescindibile realizzato bene. Per mirare al 30 richiede tutti gli addizionali seguenti, oltre alla qualità del lavoro e alla discussione. Non è una garanzia di voto.

| ID | Addizionale | Proposta da discutere |
| --- | --- | --- |
| A01 | Un ulteriore meccanismo di comunicazione fra quelli previsti | Valutare gRPC su un'interazione motivata |
| A02 | Deploy Kubernetes/Minikube, anche parziale | Pianificare dopo un verticale stabile |
| A03 | Servizio terzo non visto a lezione, esterno o self-hosted | Scegliere un uso utile; non conteggiare automaticamente Keycloak |

SAGA/outbox, streaming gRPC, osservabilità e altri plus sono estensioni distinte nelle linee guida: non si assumono già implementati né tutti necessari al bootstrap.
Tutti i membri devono saper spiegare ciò che il team dichiara completato.

## Criterio di tracciabilità
Ogni issue funzionale deve riferire almeno una US e i suoi criteri. Test, demo e documenti devono usare gli stessi identificativi.
Un requisito passa a verificato solo con evidenze riproducibili. Un servizio stub non va conteggiato come uno dei quattro servizi di dominio effettivi.
