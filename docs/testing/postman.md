---
stato: convenzione
aggiornato: 2026-11-27
---
# Verificare e dimostrare le API con Postman

Postman è richiesto per verifiche manuali riproducibili e preparazione alla discussione del progetto.
La prima collection riguarda gli endpoint tecnici del bootstrap di Produzione: [export e procedura](../../tools/postman/README.md). Introdurre gli export successivi insieme alle API effettive; esiti e limiti di questa prova sono registrati in TSK-02.

## Consegna per un'attività API
- Collection esportata in tools/postman/ con nome del componente e richieste organizzate per caso d'uso.
- Ambiente dimostrativo con variabili per URL e dati di esempio; nessuna credenziale reale, token, cookie o informazione personale.
- Procedura per ottenere dati di partenza, inviare richieste nell'ordine corretto e ripetere la prova; documentare eventuali operazioni di reset.
- Risposte attese coerenti con il contratto: codici HTTP, campi essenziali e script di verifica proporzionati.
- Caso riuscito e casi di errore pertinenti: input non valido, risorsa assente, conflitto, dipendenza indisponibile quando riproducibile.
- Quando la sicurezza è presente: credenziali assenti/scadute, ruolo non autorizzato e ruolo ammesso, con risultati attesi distinti.
- Risultato dell'esecuzione reale e limiti nella scheda del task.

Gli scenari possono salvare in variabili gli identificativi restituiti, evitando ID fissi dipendenti dalla macchina.
Quando è disponibile l'ingresso Nginx, includere la prova del percorso d'ingresso previsto per il client; distinguere eventuali chiamate dirette usate solo per diagnosi.
La gestione di conflitti e duplicati distribuiti richiede anche verifiche appropriate al caso: una singola richiesta Postman riuscita non prova correttezza concorrente.

## Riproducibilità e dati
Esportare e ispezionare i JSON prima di versionarli. Inserire solo valori dimostrativi e istruzioni per valorizzare localmente i segreti.
L'esportazione non sostituisce la verifica del contenuto: eliminare eventuali segreti anche da header, body, esempi di risposta e script.
Importare e rieseguire la collection sull'altro ambiente, riportando l'esito. L'uso della CLI o di un runner in CI potrà essere deciso quando esisterà una collection funzionante.
Le collection accompagnano i test automatici del codice; non li sostituiscono.

## Riferimenti ufficiali
[Esportazione](https://learning.postman.com/docs/getting-started/importing-and-exporting/exporting-data), [script di test](https://learning.postman.com/docs/tests-and-scripts/write-scripts/test-scripts).
