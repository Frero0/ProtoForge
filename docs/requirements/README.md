---
stato: base-progettuale
aggiornato: 2027-01-02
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
| R01 | Quattro microservizi, almeno tre di dominio | Quattro servizi con responsabilità e dati propri | Realizzati 4 di 4: Produzione ([TSK-03](../tasks/TSK-03-first-persistent-work-order.md), [TSK-09](../tasks/TSK-09-pianificazione-lavorazioni.md)), Magazzino ([TSK-04](../tasks/TSK-04-material-reservations.md)), Qualità ([TSK-10](../tasks/TSK-10-qualita-eventi.md)) e Manutenzione ([TSK-12](../tasks/TSK-12-manutenzione-fermi.md)); accesi insieme nello stack completo di [TSK-15](../tasks/TSK-15-stack-production.md#chiusura-documentale--29-dicembre-2026). Dimostrazione finale con TSK-20 |
| R02 | Due storie articolate con collaborazione | Percorsi US02 e US03 dimostrabili | Parziale: US02 percorsa dal browser fino alla commessa chiudibile, con evidenze nella [chiusura di TSK-11](../tasks/TSK-11-schermate-lavorazioni-qualita.md#chiusura-documentale--23-dicembre-2026); il comando di chiusura non esiste. US03 percorsa dal browser su Linux, con prove automatizzate della revisione e prova manuale parziale nella [chiusura di TSK-13](../tasks/TSK-13-schermate-fermi-ripianificazione.md#chiusura-documentale--26-dicembre-2026); Windows non provato in quel task. Entrambe percorse sullo stack completo in [TSK-15](../tasks/TSK-15-stack-production.md#chiusura-documentale--29-dicembre-2026), dal browser su Linux e su Windows. Dimostrazione finale con TSK-20 |
| R03 | Comunicazione sincrona REST | Riserva materiali Produzione-Magazzino | Realizzata in [TSK-04](../tasks/TSK-04-material-reservations.md), con evidenze Linux e Windows nella scheda; eseguita anche sullo stack completo in [TSK-15](../tasks/TSK-15-stack-production.md#chiusura-documentale--29-dicembre-2026). Dimostrazione finale con TSK-20 |
| R04 | Comunicazione asincrona RabbitMQ o Kafka | Eventi di qualità e manutenzione su RabbitMQ | Realizzata: eventi fra Produzione e Qualità in [TSK-10](../tasks/TSK-10-qualita-eventi.md) ed eventi di Manutenzione in [TSK-12](../tasks/TSK-12-manutenzione-fermi.md), con evidenze nelle schede; eseguita anche sullo stack completo in [TSK-15](../tasks/TSK-15-stack-production.md#chiusura-documentale--29-dicembre-2026). Dimostrazione finale con TSK-20 |
| R05 | Separazione coerente con DDD e low coupling | Dati privati, aggregati e confini documentati | Da dettagliare |
| R06 | Frontend, ingress e deploy completo Compose in production mode | Avvio riproducibile sul portatile del team | **Verificato**: frontend con accesso ([TSK-05](../tasks/TSK-05-react-base-local-login.md)), commessa ([TSK-06](../tasks/TSK-06-work-order-form-detail.md)), riserva ([TSK-08](../tasks/TSK-08-material-reservation-ui.md)), lavorazioni, verifiche e rilavorazione ([TSK-11](../tasks/TSK-11-schermate-lavorazioni-qualita.md)), fermi, ripristini e ripianificazione ([TSK-13](../tasks/TSK-13-schermate-fermi-ripianificazione.md)); ingresso Nginx e stack completo in Compose production mode in [TSK-15](../tasks/TSK-15-stack-production.md#chiusura-documentale--29-dicembre-2026). Avvio da zero con un comando ripetuto dalla CI a ogni PR e riuscito sui due PC. Su Windows non eseguiti la prova definitiva della memoria e lo scaricamento delle immagini pubblicate |
| R07 | Spring Security, JWT/OAuth2, due provider e più ruoli | Endpoint protetti, accessi consentiti e negati, login esterni | **Verificato**: controllo JWT/ruolo in [TSK-02](../tasks/TSK-02-bootstrap-production.md#evidenze); permessi di metodo sulle API della commessa in [TSK-03](../tasks/TSK-03-first-persistent-work-order.md); identità applicativa fra Produzione e Magazzino in [TSK-04](../tasks/TSK-04-material-reservations.md); login locale con PKCE in [TSK-05](../tasks/TSK-05-react-base-local-login.md); ruolo `quality` in [TSK-10](../tasks/TSK-10-qualita-eventi.md) e ruolo `maintenance` in [TSK-12](../tasks/TSK-12-manutenzione-fermi.md). Login con Google e GitHub, rinnovo e uscita in [TSK-14](../tasks/TSK-14-accesso-completo.md#chiusura-documentale--26-dicembre-2026), con accesso reale di Federico riuscito con entrambi; collegamento fra i due con la stessa email provato solo con provider simulati. I quattro [ruoli previsti](../architecture.md#accesso) sono realizzati; «operatore» non è un ruolo di accesso ([ADR-0011](../adr/0011-stack-production-proposta.md#11-ruolo-operatore)). Configurazione production in [TSK-15](../tasks/TSK-15-stack-production.md#chiusura-documentale--29-dicembre-2026): Keycloak persistente, HTTPS, realm senza utenti di prova, accesso reale di Federico riuscito con entrambi i provider su Linux. Gli accessi reali non sono ripetibili in CI, che usa provider simulati, e non sono stati eseguiti su Windows |
| R08 | Presentazione aggiornata, UML essenziale e topologia messaggi | Coerenza fra sistema eseguito e documentazione | PR2 disponibile; allineamento finale da svolgere con TSK-20, insieme alla checklist dei requisiti e al diagramma RabbitMQ con exchange, code e binding key |

La copia delle linee guida consultata indica fino a 26 per un nucleo imprescindibile realizzato bene. Per mirare al 30 richiede tutti gli addizionali seguenti, oltre alla qualità del lavoro e alla discussione. Non è una garanzia di voto.

| ID | Addizionale | Proposta da discutere |
| --- | --- | --- |
| A01 | Un ulteriore meccanismo di comunicazione fra quelli previsti | gRPC: Qualità legge in Produzione la specifica della commessa, per mostrare le tolleranze a chi verifica. Deciso nell'[ADR-0012](../adr/0012-comunicazione-grpc-proposta.md), in [TSK-16](../tasks/TSK-16-comunicazione-grpc.md#chiusura-documentale--2-gennaio-2027). **Realizzato e provato** su Linux, in CI e su Windows, con la dimostrazione provata da Federico su Linux: [esito di ogni criterio](../tasks/TSK-16-comunicazione-grpc.md#esito-di-ogni-criterio) e [limiti](../tasks/TSK-16-comunicazione-grpc.md#prove-non-eseguite-e-limiti). Dimostrazione finale con TSK-20 |
| A02 | Deploy Kubernetes/Minikube, anche parziale | TSK-17, dopo un verticale stabile e dopo TSK-18; Istio è l'ultima tappa e non serve all'addizionale |
| A03 | Servizio terzo non visto a lezione, esterno o self-hosted | Gotenberg, self-hosted: crea il rapporto di collaudo in PDF di un lotto finito. Scelto nell'[ADR-0013](../adr/0013-rapporto-collaudo-gotenberg-proposta.md), da realizzare con [TSK-18](../tasks/TSK-18-rapporto-collaudo.md). Keycloak non si conta automaticamente. **Non verificato** |

SAGA/outbox, streaming gRPC, osservabilità e altri plus sono estensioni distinte nelle linee guida. L'outbox è realizzata in [TSK-10](../tasks/TSK-10-qualita-eventi.md); gli altri non si assumono già implementati. I [plus su cui il piano punta](../project-sequence.md#9--addizionali) sono outbox, Istio con circuit breaker e osservabilità; i laboratori Kafka e Redis di TSK-22 non si presentano come plus.
Tutti i membri devono saper spiegare ciò che il team dichiara completato.

## Esito della chiamata del 27 novembre
Il team punta al voto pieno per incrementi. Il verbale cita “gRPC/rabbit” e Kubernetes/Minikube, con outbox/SAGA come plus.
RabbitMQ è già previsto da R04: non soddisfa da solo A01. La dicitura è precisata dall'[ADR-0012](../adr/0012-comunicazione-grpc-proposta.md#2-meccanismo): per A01 si usa gRPC.
A03 resta necessario rispetto alla copia delle linee guida consultata. Il verbale non indicava il servizio terzo: lo sceglie l'[ADR-0013](../adr/0013-rapporto-collaudo-gotenberg-proposta.md#1-servizio). Questi punti non bloccano il rilievo degli ambienti e vanno chiusi nel piano degli addizionali.
Nessun requisito passa a verificato per la sola registrazione di una decisione.

## Criterio di tracciabilità
Ogni scheda funzionale deve riferire almeno una US e i suoi criteri. Test, demo e documenti devono usare gli stessi identificativi.
Un requisito passa a verificato solo con evidenze riproducibili. Un servizio stub non va conteggiato come uno dei quattro servizi di dominio effettivi.
