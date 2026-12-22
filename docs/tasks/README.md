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
3. Verificare stato del checkout e modifiche presenti. Usare main come base aggiornata e destinazione della PR, registrando la revisione nella scheda; rispettare soltanto eccezioni esplicite, con il motivo registrato nella scheda. Aggiornare una base pulita senza sovrascrivere lavoro; usare un branch dedicato.
4. Proporre e annotare nella scheda un piano proporzionato, con le verifiche necessarie. Le normali scelte implementative spettano all'incaricato; confini dei servizi, contratti condivisi o decisioni mancanti richiedono una decisione motivata, secondo la [procedura](#revisione-indipendente).
5. Se il lavoro è autorizzato e pronto, implementare l'incremento, eseguire verifiche reali e aggiornare i documenti interessati.
6. Riportare evidenze e limiti nella scheda; portare l'attività in revisione e far verificare le modifiche prima dell'integrazione, secondo la [revisione indipendente](#revisione-indipendente).

## Decisioni mancanti e autonomia
Se manca una scelta che impedisce il risultato, riportare il blocco e le alternative concrete; continuare la parte indipendente se utile.
Non convertire un ADR proposto in decisione accettata. Non allargare un task fino a costruire tutto il backend.
Non è richiesto tornare in una chat centrale per approvare ogni passaggio; decisioni condivise, conflitti e cambi di perimetro si decidono e si motivano secondo la [procedura](#revisione-indipendente).
Commit, push e integrazione seguono l'incarico ricevuto e le convenzioni della repository.

## Ruolo del revisore

### Revisione indipendente
Regola decisa da Federico il 22 dicembre 2026, perché il lavoro non si fermi quando uno dei due componenti non è disponibile. Sostituisce la revisione reciproca obbligatoria.

- Ogni PR è verificata prima del merge in una sessione di lavoro diversa da quella che l'ha realizzata, in un worktree separato e senza scrivere sul branch della PR.
- La verifica può svolgerla l'altro componente oppure avviarla lo stesso autore. La verifica è sempre necessaria; basta una delle due forme.
- L'esito va nella PR, riferito allo SHA esatto: **APPROVATA** oppure **MODIFICHE RICHIESTE**, con chi l'ha svolta, sistema usato, prove eseguite e non eseguite. L'autore non può approvare la propria PR su GitHub: in quel caso vale un commento.
- Non si attribuisce mai a un componente una verifica o un accordo che non ha dato.
- Dopo una correzione si verifica di nuovo il nuovo head.
- Le decisioni possono essere accettate da uno dei due componenti. La regola comprende contratti, architettura, confini dei servizi e base dei branch; il motivo si scrive in un ADR o nella scheda prima di applicarle. L'altro è informato nella PR e può proporre modifiche anche dopo il merge, con una nuova PR.
- Le prove su un sistema non disponibile si dichiarano non eseguite e non bloccano il merge, salvo che riguardino proprio quel sistema.
- Una richiesta di modifiche già aperta su GitHub dall'altro componente la chiude lui.

### Regole per chi verifica
Valgono in entrambe le forme.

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
