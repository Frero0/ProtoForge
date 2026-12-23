---
stato: accettato
aggiornato: 2026-12-23
---
# Macchine ferme viste da Produzione: contratto per TSK-12

Quando una macchina si ferma, il responsabile della produzione deve sapere quale lavorazione ne risente e dove può spostarla. Questo contratto descrive la lettura che lo mostra. La decisione si registra con l'assegnazione della [pianificazione](../work-planning/README.md), che resta l'unico modo di cambiare il piano.

Le decisioni sono accettate nell'[ADR-0009](../../docs/adr/0009-manutenzione-fermi-proposta.md); criteri e verifiche sono nella [scheda TSK-12](../../docs/tasks/TSK-12-manutenzione-fermi.md).

- [OpenAPI 3.1](machine-stoppages-v1.openapi.json): rotta, schemi ed esempi.
- [Dataset](machine-stoppages-demo-data.json): esempi, controesempi, scenari, gare e permessi.

## Risultato osservabile

GET `/api/production/machine-stoppages`, ruolo `production`, risponde 200 con `machineStoppages`: una voce per ogni macchina ferma, dalla più vecchia; a parità di istante decide l'ID. Nessuna macchina ferma dà un elenco vuoto. Non ci sono parametri, filtri o paginazione, e la lettura non scrive nulla.

| Campo della voce | Significato |
| --- | --- |
| `machineId`, `machineName` | Macchina, come nell'anagrafica |
| `reason`, `stoppedAt` | Motivo e inizio, ricevuti da Manutenzione. La descrizione resta in Manutenzione |
| `affectedOperation` | Lavorazione coinvolta, oppure `null` |

| Campo della lavorazione | Significato |
| --- | --- |
| `workOrderId`, `workOrderCode` | Commessa |
| `sequence`, `operationCode` | Lavorazione nella commessa e suo codice |
| `operationVersion` | Versione nel piano, utilizzabile in [`If-Match`](../work-planning/README.md#controllo-di-versione-facoltativo) |
| `operatorId` | Operatore assegnato |
| `alternativeMachines` | Macchine compatibili, disponibili e libere, nell'ordine dell'anagrafica |

## Lavorazione coinvolta

È coinvolta, cioè **da ripianificare**, la lavorazione ASSIGNED su una macchina ferma. Una macchina ha al massimo una lavorazione assegnata, quindi la voce ne contiene al massimo una. Il segno è ricavato a ogni lettura e non è salvato da nessuna parte.

- Il fermo non toglie l'assegnazione: macchina, operatore e riserva dei materiali restano impegnati.
- La persona può riassegnare a una macchina alternativa, con lo stesso operatore o con un altro qualificato. La lavorazione esce allora dalla voce, che resta con `null`.
- Se `alternativeMachines` è vuoto, si attende il ripristino o che una macchina si liberi.
- Al ripristino la voce sparisce e l'assegnazione torna valida, con la stessa versione. Nulla riparte da solo.

Una macchina è un'alternativa se il suo elenco di codici contiene quello della lavorazione, non è ferma e non ha una lavorazione assegnata. L'elenco è un aiuto alla scelta, non una prenotazione: fra la lettura e l'assegnazione una macchina può essere occupata o fermarsi, e l'assegnazione risponde allora 409.

## Da dove arriva lo stato

Produzione aggiorna una **proiezione**, cioè una propria copia dello stato di ogni macchina, con gli [eventi di Manutenzione](../events/README.md#eventi-di-manutenzione). Nessun evento ricevuto significa macchina disponibile. La stessa proiezione alimenta `availability` in GET `/api/production/resources` e il codice MACHINE_STOPPED di assegnazione e completamento.

Lo stato è quello noto a Produzione. Fra la registrazione del fermo e la sua ricezione passa un breve ritardo, più lungo se RabbitMQ è fermo; un'assegnazione accettata in quell'intervallo compare qui appena l'evento arriva.

La risposta deriva da più letture eseguite sulla stessa fotografia del database (REPEATABLE READ in sola lettura), come il piano: un comando concorrente è visibile per intero o per nulla.

## Esiti

| HTTP | Significato |
| --- | --- |
| 200 | Elenco, anche vuoto |
| 401 / 403 | Token non valido, scaduto o con audience errata / token valido senza ruolo `production` |
| 503 | DATABASE_UNAVAILABLE, `application/problem+json` con schema chiuso |

## Vincoli che gli schemi non esprimono

- Una voce per macchina, nell'ordine indicato; nomi uguali a quelli dell'anagrafica.
- Nessuna alternativa è una delle macchine elencate come ferme, è incompatibile con `operationCode` o ha una lavorazione assegnata.
- `operationVersion` e `operatorId` coincidono con il piano della commessa.

## Sicurezza

JWT con audience `protoforge-production` e ruolo realm `production`, verificato alla rotta e al metodo applicativo. `maintenance-demo`, `quality-demo` e `viewer-demo` ricevono 403.

## Scenari

| Scenario | Cosa dimostra |
| --- | --- |
| stopped-machine-replanning | Lavorazione coinvolta, completamento e assegnazioni rifiutati, ripetizione della stessa coppia, riassegnazione e completamento |
| restoration-without-replanning | Al ripristino l'assegnazione torna valida senza cambiare versione; ripetizione di un completamento su macchina ferma |
| no-alternatives | Due macchine ferme, nessuna alternativa, riserva ancora impegnata |
| version-check | `If-Match` su assegnazione e completamento |

Negli scenari `machineStopped` e `machineRestored` indicano l'arrivo del relativo evento; `ifMatch` è il valore letterale dell'intestazione; `getMachine` legge la voce di una macchina nell'anagrafica e `getOperation` una lavorazione nel piano. `concurrencyScenarios` descrive le gare da provare su PostgreSQL reale, nei due ordini. La preparazione verifica forma e coerenza, non il comportamento runtime.
