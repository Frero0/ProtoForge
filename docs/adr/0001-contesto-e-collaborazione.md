---
stato: accettata
aggiornato: 2026-12-22
---
# ADR-0001 - Contesto condiviso e strumenti

Stato: Accettata
Data: 2026-11-27

## Contesto
Due sviluppatori devono riprendere il progetto su macchine diverse. Entrambi usano Codex; Federico può usare occasionalmente Claude Code.
La documentazione del corso e le presentazioni restano su Drive. Il contesto necessario allo sviluppo deve essere disponibile nel clone.

## Decisione
Versionare istruzioni, indice, stato corrente, requisiti e decisioni nella repository.
Usare AGENTS.md come unica fonte delle regole comuni e CLAUDE.md come importazione con @AGENTS.md.
Usare Codex come riferimento principale; gli strumenti non possiedono versioni separate dei requisiti.
Conservare gli originali su Drive e indicizzarli in context/SOURCES.md.
Caricare sempre soltanto indice e stato oltre alle istruzioni; leggere gli approfondimenti in base all'attività.
Usare main come base condivisa; creare da main aggiornato branch dedicati alle attività e integrare mediante PR su main. Usare GitHub per PR e discussioni. Il registro docs/tasks/BOARD.md conserva assegnazioni e stato; le schede collegate contengono obiettivi, dipendenze e accettazione, disponibili anche localmente. Le issue opzionali rimandano alle schede.
Ciascun incaricato sviluppa il piano con il proprio strumento a partire dalle regole condivise; non sono necessari prompt predisposti da un altro membro. Questo dettaglio operativo è stato precisato il 27 novembre.
Il responsabile di ciascun task ne coordina l'esecuzione; la revisione è reciproca, come registrato nel verbale del 27 novembre. Non è deliberato un coordinatore globale del progetto.
STATE conserva la fase attuale, non una copia dell'intera cronologia di Git.
Le scelte tecniche registrate nella chiamata sono consolidate in ADR-0002; le questioni aperte restano distinte dalle decisioni accettate.

Rinvio del 22 dicembre 2026: la revisione reciproca è sostituita dalla [revisione indipendente](../tasks/README.md#revisione-indipendente), decisa da Federico.

## Alternative
Una cartella Drive contenente anche il codice renderebbe ambigua la sincronizzazione con Git.
Due insiemi di regole completi, uno per strumento, richiederebbero manutenzione duplicata.

## Conseguenze
Ogni modifica mantiene coerente il suo documento autorevole. Le impostazioni personali restano locali.
Il caricamento effettivo delle istruzioni viene verificato su ogni macchina prima del primo task.
