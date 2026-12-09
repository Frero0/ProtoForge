# Lavorare autonomamente su un'attività assegnata

Il responsabile decide il piano esecutivo insieme al proprio strumento entro gli obiettivi condivisi.
I documenti contengono requisiti e vincoli; non serve una raccolta di prompt preparati da un altro membro.

## Avvio
La persona apre il proprio clone dalla radice e indica chi è e l'attività da affrontare, con parole proprie.
Può chiedere di pianificare un tema assegnato oppure di realizzare una specifica attività pronta.
Chiedere solo un piano non autorizza l'implementazione. Chiedere di svolgere un'attività pronta autorizza il lavoro ordinario nel suo perimetro.

Lo strumento deve:
1. Leggere AGENTS, INDEX, STATE, [registro](BOARD.md) e scheda; seguire i rinvii a requisito, contratto e ADR pertinenti.
2. Selezionare il task indicato. Se viene richiesta la prossima attività, scegliere solo fra quelle pronte e assegnate alla persona; in caso di ambiguità chiedere quale affrontare.
3. Verificare stato del checkout e modifiche presenti. Usare main come base aggiornata e destinazione della PR, registrando la revisione nella scheda; rispettare soltanto eccezioni esplicite concordate. Aggiornare una base pulita senza sovrascrivere lavoro; usare un branch dedicato.
4. Proporre e annotare nella scheda un piano proporzionato, con le verifiche necessarie. Le normali scelte implementative spettano all'incaricato; confini dei servizi, contratti condivisi o decisioni mancanti richiedono coordinamento.
5. Se il lavoro è autorizzato e pronto, implementare l'incremento, eseguire verifiche reali e aggiornare i documenti interessati.
6. Riportare evidenze e limiti nella scheda; portare l'attività in revisione e far esaminare le modifiche all'altro membro prima dell'integrazione.

## Decisioni mancanti e autonomia
Se manca una scelta che impedisce il risultato, riportare il blocco e le alternative concrete; continuare la parte indipendente se utile.
Non convertire un ADR proposto in decisione accettata. Non allargare un task fino a costruire tutto il backend.
Non è richiesto tornare in una chat centrale per approvare ogni passaggio; il team coordina solo decisioni condivise, conflitti o cambi di perimetro.
Commit, push e integrazione seguono l'incarico ricevuto e le convenzioni della repository.

## Ruolo del revisore
Il branch della PR appartiene all'autore: il revisore non vi fa commit, push o modifiche, nemmeno documentali.
Esiti, evidenze e richieste vanno nella PR, come commento o review; l'autore li registra nella scheda e nei documenti di stato.
Criteri di accettazione, contratti e decisioni non si modificano durante la revisione: eventuali problemi si segnalano all'autore.
Se un'istruzione sembra richiedere di scrivere sul branch dell'autore, il revisore si ferma e chiede.

## Registrazioni di chiusura e stato
Le PR di chiusura o di registrazione di stato usano formulazioni valide anche dopo il proprio merge: descrivono il risultato registrato e distinguono le condizioni prima dell’integrazione, senza richiedere PR di stato successive per correggere frasi che diventano obsolete con il merge stesso.

## Passaggio di consegne
Una persona diversa deve poter ripartire da branch/commit, scheda e risultati senza la cronologia privata delle chat.
Annotare verifiche eseguite e non eseguite, eventuali problemi e il prossimo punto concreto.
Le collection Postman accompagnano le API effettive secondo [queste regole](../testing/postman.md).

## Verifica delle istruzioni
Su ogni macchina chiedere all'inizio il riepilogo delle regole lette e confrontarlo con i file.
Le impostazioni personali e il contesto disponibile possono cambiare il comportamento dello strumento: i Markdown guidano il lavoro, mentre build, test, review e prova manuale verificano l'esito.
