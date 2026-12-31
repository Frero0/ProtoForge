---
stato_documento: conclusa
aggiornato: 2026-12-31
---
# TSK-24 - Redesign grafico dell'interfaccia

## Risultato e riferimenti
Le schermate esistenti diventano più leggibili e coerenti fra loro: stessa struttura, stessi colori, caratteri, campi, pulsanti e messaggi. Il redesign cambia l'aspetto, non ciò che l'applicazione fa.

Riferimenti: [US02](../requirements/US02.md) e [US03](../requirements/US03.md) per i percorsi da preservare; [ADR-0006](../adr/0006-base-frontend-proposta.md) per la base del frontend, con CSS Modules e senza librerie di componenti. Assegnazione e stato sono nel [registro](BOARD.md).

## Ambito
Il livello di presentazione in `frontend/`, con i test pertinenti e le risorse grafiche necessarie.

Sono esclusi backend, API, contratti, database, infrastruttura, Keycloak, autenticazione, autorizzazioni e regole di business. Route, permessi, validazioni e sequenze dei comandi restano invariati. Non si aggiungono elenchi, filtri, statistiche o dati che i servizi non offrono.

Il lavoro procede per fasi, ognuna chiusa da una revisione visiva di Davide:

| Fase | Contenuto | Stato |
| --- | --- | --- |
| UI-01 | Design system e home Produzione | Realizzata e approvata graficamente, `755a876` |
| UI-02 | Home pubblica, Qualità, Manutenzione, più ruoli e attesa; layout separato prima dell'accesso | Realizzata, `dbca116` |
| UI-03.1 | Ricerca commessa | Realizzata; approvata graficamente da Davide il 29 dicembre 2026 |
| UI-03.2 | Nuova commessa | Realizzata; approvata graficamente da Davide il 29 dicembre 2026 |
| UI-03.3 | Dettaglio commessa, con il riquadro della riserva | Realizzata; approvata graficamente da Davide il 29 dicembre 2026 |
| UI-03.4 | Riserva materiali, pagina del tentativo | Realizzata; approvata graficamente da Davide il 29 dicembre 2026 |
| UI-03.5 | Lavorazioni | Realizzata; approvata graficamente da Davide il 29 dicembre 2026 |
| UI-03.6 | Esiti e rilavorazioni | Realizzata; approvata graficamente da Davide il 29 dicembre 2026 |
| UI-04.0 | Focus da tastiera ai limiti degli elenchi a pagine, nel componente condiviso | Realizzata; approvata da Davide il 29 dicembre 2026 |
| UI-04.1 | Lotti da verificare | Realizzata; approvata graficamente da Davide il 29 dicembre 2026 |
| UI-04.2 | Dettaglio del lotto | Realizzata; approvata graficamente da Davide il 29 dicembre 2026 |
| UI-04.3 | Verifica del singolo pezzo | Realizzata; approvata graficamente da Davide il 29 dicembre 2026 |
| UI-05.1 | Elenco delle macchine di Manutenzione | Realizzata; approvata graficamente da Davide il 29 dicembre 2026 |
| UI-05.2 | Dettaglio della macchina, con fermo e ripristino | Realizzata; approvata da Davide il 29 dicembre 2026 |
| UI-05.3 | Macchine ferme, viste da Produzione | Realizzata; approvata da Davide il 29 dicembre 2026 |
| UI-06.1 | Diagnostica di Produzione | Realizzata; approvata da Davide il 29 dicembre 2026 |
| UI-06.2 | Schermate secondarie: indirizzi errati, accesso, sessione, errore di visualizzazione | Realizzata; approvata da Davide il 29 dicembre 2026 |
| UI-07.1 | Rifiniture finali: scheda dei messaggi, titolo in uscita, testo dell'accesso non riuscito, attesa in Qualità | Realizzata; approvata da Davide il 29 dicembre 2026 |
| UI-07.2 | Correzione dell'errore «Denied ID» nei test; nessuna schermata | Realizzata; approvata da Davide il 29 dicembre 2026 |
| UI-08 | Ultime rifiniture: barra laterale sempre visibile, illustrazioni di Qualità e Manutenzione, marchio nella home pubblica, percorso cliccabile | Realizzata; approvata da Davide il 30 dicembre 2026 |
| UI-08-R1 | Tre rilievi della revisione su `0ace87b`: aree cliccabili del percorso, indirizzi codificati, test senza rete | Realizzata; approvata da Davide il 30 dicembre 2026 |

## Dipendenze e decisioni
- Le schermate da ridisegnare sono integrate con TSK-05, TSK-06, TSK-08, TSK-11, TSK-13 e TSK-14, tutte concluse.
- Il task non era previsto nella [sequenza](../project-sequence.md) e non ne modifica l'ordine di esecuzione.
- Ogni pagina ridisegnata usa un proprio file di stili. `WorkOrders.module.css` è condiviso da molte schermate: modificarlo cambierebbe anche quelle non ancora affrontate. Unica eccezione, chiesta da Davide: la correzione del pulsante «Aggiorna».
- Revisore della PR: Federico, in una sessione separata. La [revisione indipendente](README.md#revisione-indipendente) è necessaria prima del merge; la revisione visiva e quelle sulle singole fasi non la sostituiscono.

## Branch
- Base di partenza: main aggiornato, `9ac933475e5f7fdf66ddd898b22696f08480fa5a`.
- Branch di raccolta: `ui/redesign`, che riunisce le fasi consolidate. Comprende UI-01, UI-02 e tutta UI-03, integrata il 29 dicembre 2026 in fast-forward da `dbca116` a `458dc36`, e tutta UI-04, integrata nello stesso giorno in fast-forward da `458dc36` a `4932340`, e tutta UI-05, sempre in fast-forward, da `4932340` a `e24a635`, e tutta UI-06, da `e24a635` a `a25b227`. Il 30 dicembre 2026 comprende anche UI-07, in fast-forward da `a25b227` a `4a11da8`, e UI-08 con UI-08-R1, in fast-forward da `4a11da8` a `25fd690`.
- Branch di lavoro di UI-03: `ui/commesse`, creato da `ui/redesign` in `dbca116`. Eccezione alla base main: UI-03 usa il design system e il layout di UI-01 e UI-02, non ancora integrati su main.
- Branch di lavoro di UI-04: `ui/qualita`, creato da `ui/redesign` in `458dc36618c0a843e87f9a0f186b2f12f6d1cb97`, per lo stesso motivo.
- Branch di lavoro di UI-05: `ui/manutenzione`, creato da `ui/redesign` in `4932340dc934177d475a89f33941d8c221107503`, per lo stesso motivo.
- Branch di lavoro di UI-06: `ui/diagnostica`, creato da `ui/redesign` in `e24a635c6f218ac3c0b4b280badd0791b825c595`, per lo stesso motivo.
- Branch di lavoro di UI-07: `ui/rifiniture`, creato da `ui/redesign` in `a25b22767d231a4fafd661d691259b89bcb7e137`, per lo stesso motivo.
- Branch di lavoro di UI-08: `ui/final-polish`, creato da `ui/redesign` in `4a11da8e0ea73c0338d6754d95ca5f3aef9e3b87`, per lo stesso motivo.
- Destinazione della PR: main, a partire da `ui/redesign`. Pubblicazione del ramo e apertura della PR autorizzate da Davide il 30 dicembre 2026; il merge non è compreso. I rami delle fasi restano locali.
- Branch di chiusura: `fix/tsk-24-quantita-chiusura`, creato da main in `681a53a42fc66efb950da94fe0045f483692eeef`, dopo il merge della PR #57. Contiene le quantità intere senza decimali, la correzione di un commento e la [chiusura documentale](#chiusura-documentale--31-dicembre-2026).

## Criteri di accettazione
- Ricerca, validazioni, navigazione, permessi e messaggi esistenti si comportano come prima; i test esistenti passano senza indebolirli.
- Nessuna richiesta nuova ai servizi e nessun dato inventato.
- Le schermate si leggono senza scorrimento orizzontale da 320 px al desktop, con focus visibile e comandi alti almeno 44 px.
- Le schermate fuori dalla fase in corso non cambiano aspetto.
- Test, TypeScript, lint e build riusciti; schermate prima e dopo consegnate per la revisione visiva.

## Piano dell'incaricato
Per ogni fase: salvare le schermate di partenza, intervenire solo sulle pagine comprese, eseguire i controlli del frontend, verificare desktop e mobile, fermarsi per la revisione visiva. Dopo l'approvazione la fase si consolida in `ui/redesign`.

UI-03.1: titolo con breve descrizione e pulsante «Nuova commessa»; una scheda per la ricerca tramite UUID; stili in `WorkOrderSearch.module.css`; la pagina usa l'intera area di lavoro, come le home.

UI-03.2: i cinque campi esistenti in due gruppi, «Dati della commessa» e «Riferimenti tecnici e commerciali»; azione di creazione ed esito dell'invio nella parte finale del modulo; stili in `NewWorkOrder.module.css`. Logica di invio, validazione e focus invariata.

UI-03.3: codice e stato della commessa nell'intestazione, riepilogo con quantità, data e ID, collegamenti a lavorazioni ed esiti; due colonne con specifica e lavorazioni previste da una parte, riserva e preventivo dall'altra; stili in `WorkOrderDetail.module.css`. Su richiesta di Davide stati e data sono tradotti solo a schermo, in `workOrders/presentation.ts`, e la riga «HTTP 200 · Dati salvati in Produzione» non compare più; gli errori conservano il codice HTTP. La data resta in UTC e il valore originale è nell'elemento `time`. Il riquadro della riserva non deduce lo stato dei materiali dal tentativo ricordato dal browser. Lettura, richiesta di riserva e contratti invariati.

UI-03.4: in alto un pannello con lo stato del tentativo e, subito sotto, i comandi che agiscono su di esso, compresa la conferma del rilascio. Il colore segue lo stato: verde acqua per la riserva confermata, ambra per attesa ed esiti incerti, rosso per il rifiuto, neutro per la riserva rilasciata e per ogni dato non più confermato. Sotto, due colonne: motivo del rifiuto e fabbisogno da una parte, riferimenti dall'altra. Fabbisogno e scorte insufficienti sono tabelle, che su schermi stretti diventano blocchi con etichette. La pagina non calcola quantità mancanti e non dichiara disponibili i materiali che il servizio non cita. Su richiesta di Davide le quantità usano a schermo la notazione italiana, virgola per i decimali e punto per le migliaia: la conversione riguarda solo il testo, senza arrotondamenti, e conserva i tre decimali e le unità del servizio (dal 31 dicembre 2026 i decimali tutti zero non si mostrano: [decisione 3](#chiusura-documentale--31-dicembre-2026)). Stili in `MaterialReservation.module.css`, struttura condivisa con il dettaglio. Comandi, conferme, focus e chiamate invariati.

UI-03.5: due colonne, piano ordinato a sinistra e modulo di assegnazione a destra, come nel mockup della PR2; una sola colonna quando lo spazio è stretto. Nel piano la descrizione precede il codice; stato, «prossima» e «da ripianificare» sono etichette distinte, ricavate dalle stesse indicazioni di prima. I nomi accompagnano gli ID solo se l'elenco delle risorse già letto contiene quell'ID. Il modulo mostra per ogni risorsa disponibilità, motivo e codici eseguiti o qualifiche; tutte restano selezionabili. La conferma e l'esito del completamento compaiono nella lavorazione interessata, l'esito dell'assegnazione sotto il suo pulsante. Date e quantità seguono le convenzioni già approvate, solo a schermo: la notazione italiana si trova ora in `workOrders/presentation.ts`, condivisa con la riserva. Stili in `WorkPlanning.module.css`; i componenti condivisi per lettura, conferma ed esito non cambiano. Comandi, conferme, preselezione da Macchine ferme e chiamate invariati.

UI-03.6: i sei conteggi in una fascia unica, con segno e colore solo dove ci sono pezzi in quello stato. I pezzi sono divisi per stato, nell'ordine operativo già previsto; gli accettati stanno in un gruppo richiudibile, una riga per pezzo, con le stesse informazioni. Le pagine da 20 restano, ma ogni gruppo ha le proprie. Conferma ed esito compaiono nel pezzo interessato e lo seguono quando cambia gruppo; se diventa accettato, l'esito resta sopra gli elenchi, perché nel gruppo richiuso non si vedrebbe. Il difetto usa le etichette di Qualità con il codice accanto; un codice sconosciuto resta com'è. Stili in `WorkOrderOutcomes.module.css`; il riquadro che segue il pezzo è in `components/MovingBox.tsx` e la data in `components/Instant.tsx`, ora condivisa con Lavorazioni. Comandi, conferme, significato dei conteggi, condizione di «Commessa chiudibile» e chiamate invariati.

## Evidenze e passaggio di consegne
UI-03.1, 29 dicembre 2026, Windows, Node 26.15.0:
- 1.185 test superati in 38 file, TypeScript e build riusciti; lint con il solo avviso già presente in `RequireSession.tsx`.
- Browser con l'applicazione reale e una sessione simulata, a 1440, 820, 390 e 320 px: nessuno scorrimento orizzontale, comandi alti 44 px, UUID errato con messaggio e focus sul campo, UUID valido che apre l'indirizzo del dettaglio.
- Confronto automatico con `dbca116` a 1440 e 390 px: home, nuova commessa, diagnostica, macchine ferme, qualità, manutenzione e collegamento non valido sono identici.
- Non eseguito: prova con accesso Keycloak reale e con le API accese; lettore di schermo; Linux.

UI-03.2, 29 dicembre 2026, Windows, Node 26.15.0:
- 1.186 test superati in 38 file, con una prova nuova sui due gruppi e i campi verificati disabilitati durante l'invio; TypeScript e build riusciti; lint con il solo avviso già presente.
- Browser con l'applicazione reale, sessione e risposte simulate, a 1440, 820, 390 e 320 px: modulo vuoto, errori di campo con focus sul primo, invio in corso, rifiuto 409 con valori conservati. Due invii ravvicinati generano una sola richiesta. Commessa salvata a sessione finita verificata a 1440 px.
- Confronto automatico a 1440 e 390 px: home, diagnostica, macchine ferme, qualità, manutenzione, dettaglio in errore e collegamento non valido sono identici a `dbca116`; la ricerca è identica a UI-03.1.
- Non eseguito: creazione reale con Keycloak e API accese; lettore di schermo; Linux.

UI-03.3, 29 dicembre 2026, Windows, Node 26.15.0:
- 1.186 test superati in 38 file, TypeScript e build riusciti; lint con il solo avviso già presente. I test del dettaglio cercano ora stati e data tradotti, l'assenza dei valori grezzi e della riga HTTP, e il valore originale nell'attributo `datetime`.
- Browser con l'applicazione reale, sessione e risposte simulate, a 1440 e 390 px: commessa appena creata, caricamento, errori 404, 403, 503, 502 e risposta inattesa, ID non valido, sessione scaduta; per la riserva nessun tentativo, tentativo noto o chiuso, invio, rifiuto, esito incerto, memoria locale non valida e risposta arrivata a sessione finita. Stato ordinario anche a 1100, 820 e 320 px; testi alla lunghezza massima o quasi a 1440 e 320 px. Nessuno scorrimento orizzontale. Due clic ravvicinati generano una sola richiesta.
- Confronto automatico con `81229e4` a 1440 e 390 px su 15 viste: aspetto identico. Lavorazioni, esiti, macchine ferme, qualità e manutenzione sono confrontate nello stato di errore di lettura, non con dati caricati.
- Non eseguito: prova con Keycloak reale e API accese; lettore di schermo; Linux.

UI-03.4, 29 dicembre 2026, Windows, Node 26.15.0:
- 1.186 test superati in 38 file, TypeScript e build riusciti; lint con il solo avviso già presente. Il test del rifiuto legge ora intestazioni e celle delle due tabelle; quello dell'esito incerto verifica anche il titolo «Ultima osservazione».
- Browser con l'applicazione reale, sessione e risposte simulate, a 1440 e 390 px: i sei stati del tentativo e i tre motivi di rifiuto; caricamento, errori 404, 403, 503 e risposta inattesa; rilettura in corso e fallita; conferma del rilascio, riserva in uso, rilascio e riconciliazione dall'esito incerto; memoria locale non disponibile, tentativo bloccante, sessione scaduta, ID non valido. Rifiuto anche a 1100, 820 e 320 px; testi lunghi a 1440 e 320 px. Nessuno scorrimento orizzontale.
- Stessi comandi disponibili in ogni stato rispetto alla versione precedente. Due clic ravvicinati sulla conferma generano un solo rilascio; Esc chiude la conferma e riporta il focus su «Rilascia riserva».
- Notazione italiana delle quantità, dopo la prima revisione: 1.189 test superati in 38 file, con tre prove nuove su migliaia, milioni e quantità di 15 cifre intere; TypeScript, build e lint con lo stesso esito. Stati riprovati nel browser, con quantità oltre il migliaio a 1440, 390 e 320 px.
- Confronto automatico con `634fa99` a 1440 e 390 px su 19 viste, compreso il dettaglio commessa: aspetto identico. Lavorazioni, esiti, macchine ferme, diagnostica, qualità e manutenzione sono confrontate nello stato di errore di lettura, non con dati caricati.
- Non eseguito: prova con Keycloak reale e API accese; lettore di schermo; Linux.

UI-03.5, 29 dicembre 2026, Windows, Node 26.15.0:
- 1.192 test superati in 38 file, con tre prove nuove: piano di cinque lavorazioni, posizione di conferma ed esiti, qualifiche e risorse non adatte selezionabili. TypeScript e build riusciti; lint con il solo avviso già presente. Le prove che cercavano «CUT · Assegnata · prossima» leggono ora descrizione, codice ed etichette; le altre sono invariate.
- Browser con l'applicazione reale, sessione simulata e il simulatore dei test, a 1440 e 390 px: 38 stati, fra cui assegnazione, riassegnazione, completamento, risorse incompatibili, occupate e ferme, rifiuti, lavorazione cambiata, esiti incerti, preselezione, errori di lettura e sessione scaduta. Alcuni stati anche a 1280, 1100, 820 e 320 px. Nessuno scorrimento orizzontale.
- Confronto automatico con `e76aebe` a 1440 px sui 34 stati già censiti: stessi pulsanti, focus, messaggi e comandi inviati. Cambia solo il testo della conferma, che riporta anche descrizione e nomi.
- Conferma ed esiti dell'assegnazione e del completamento ricevono il focus come prima; gli esiti provati sono interamente visibili a 1440, 1280 e 390 px.
- Non eseguito: prova con Keycloak reale e API accese; lettore di schermo; Linux.

UI-03.6, 29 dicembre 2026, Windows, Node 26.15.0:
- 1.197 test superati in 38 file, con cinque prove nuove: gruppi e accettati richiusi, difetto in italiano e codice sconosciuto, posizione di conferma ed esito con il focus, pagine per gruppo e notazione italiana, integrità della paginazione. Due attese esistenti leggono ora i titoli dei gruppi e dei pezzi; le altre sono invariate. TypeScript e build riusciti; lint con il solo avviso già presente.
- Browser con l'applicazione reale, sessione simulata e il simulatore dei test, a 1440 e 390 px: i 33 stati già censiti più accettati aperti, storico aperto e difetto sconosciuto. Alcuni anche a 1100, 820 e 320 px. Nessun errore, nessuno scorrimento orizzontale, comandi alti almeno 44 px.
- Paginazione: 164 pezzi in quattro gruppi e dodici pagine compaiono una volta sola, nell'ordine di prima; cambiare pagina non genera chiamate né modifica i conteggi. Se un pezzo cambia gruppo mentre si guarda l'ultima pagina, compare solo nel nuovo.
- Con 12 pezzi respinti, a 1440 e 390 px: decisione, completamento, rifiuto e ripetizione lasciano l'esito interamente visibile, con il focus, nel pezzo giusto. Esc riporta il focus al pulsante. Se il pezzo viene poi accettato da un aggiornamento automatico, la pagina non scorre: il focus resta sull'esito, che può trovarsi fuori vista.
- Non eseguito: prova con Keycloak reale e API accese; lettore di schermo; Linux.

Icone della build, 29 dicembre 2026, Windows, Node 26.15.0. Vite incorporava nel codice, come indirizzi `data:`, i file sotto i 4 KB: tredici delle quattordici immagini del design system. La Content-Security-Policy dell'immagine pubblicata ammette solo file della stessa origine e le bloccava; in sviluppo non si notava. Ora `build.assetsInlineLimit: 0` in `vite.config.ts` mantiene ogni asset come file; la regola di sicurezza non cambia.
- Build servita dall'immagine nginx e dal `nginx.conf` del progetto, in un container temporaneo, con accesso e risposte dei servizi simulati: 13 viste a 1440 e 390 px, comprese home pubblica, home con uno o più ruoli e attesa del ruolo. Prima 302 immagini bloccate su 308, dopo nessuna e nessuna violazione segnalata dal browser. Marchio, icone, illustrazione, favicon e font arrivano con il tipo corretto.
- Le 26 schermate sono identiche, pixel per pixel, a quelle della build precedente con la regola disattivata nel solo browser di prova. I 14 file pubblicati sono uguali ai sorgenti.
- 1.192 test superati in 38 file, TypeScript, build e lint riusciti, con il solo avviso già presente. In un'esecuzione precedente `WorkPlanning.test.tsx` non si era caricato per un errore di Vite sui file di `contracts/` («Denied ID»); non si è ripetuto nella suite completa successiva né in 16 caricamenti di prova. Causa non accertata.
- Non eseguito: immagine completa costruita dalla CI, Keycloak e API reali, altri browser.

Pulsante «Aggiorna», 29 dicembre 2026, Windows, Node 26.15.0. Approvato da Davide. Al passaggio del mouse il testo diventava bianco su sfondo bianco: `.quiet:hover` in `WorkOrders.module.css` cambiava solo il testo, contando sullo sfondo blu del layout, che però `.quiet` copre. Il difetto era già su main. Ora la stessa regola indica anche lo sfondo, il blu degli altri pulsanti, e non vale per i pulsanti disattivati.
- Misure nel browser a 1440 e 390 px, con il simulatore dei test, su Macchine ferme, elenco dei lotti, lotto, pezzo, elenco delle macchine e scheda della macchina: contrasto al passaggio del mouse da 1 a 11,1. Colori a riposo, contorno del focus e altezza invariati; focus e mouse insieme restano leggibili. Il pulsante disattivato conserva i colori di riposo, attenuati come prima.
- Lo stile è lo stesso di «Precedente», «Successiva», «Chiudi l'avviso», «Scarta il testo» e «Scarta il modulo», corretti insieme. I primi tre sono stati provati, gli ultimi due no.
- Lavorazioni ed Esiti hanno stili propri e non cambiano. Le altre sei pagine a riposo sono identiche al pixel, a entrambe le larghezze.
- 1.197 test superati in 38 file, TypeScript, build e lint riusciti, con il solo avviso già presente.

Orario dell'ultima lettura, 29 dicembre 2026, Windows, Node 26.15.0. Approvato da Davide. In Lavorazioni ed Esiti le cifre avevano larghezze diverse e la fascia accanto si spostava a ogni lettura. Ora gli stili delle due pagine usano cifre a larghezza fissa; componente, testo e letture non cambiano.
- Browser con il simulatore dei test e un orologio simulato, a 1440, 1100, 820, 390 e 320 px: 17 orari diversi in Esiti e 5 in Lavorazioni. Prima la fascia variava fino a 19 px in Esiti e 16 in Lavorazioni; dopo, orario, pulsante, fascia e celle restano nella stessa posizione. Nessuno scorrimento orizzontale.
- In un minuto, prima e dopo: 12 letture automatiche in Esiti, nessuna in Lavorazioni.
- 1.197 test superati in 38 file, TypeScript, build e lint riusciti, con il solo avviso già presente.

UI-03-R2, conferma e pagine in Esiti, 29 dicembre 2026, Windows, Node 26.15.0. Approvato da Davide, commit `aa80d34`. Rilievo P2 della revisione su `a11553f`: con almeno 21 pezzi in un gruppo, una rilettura poteva spostare il pezzo su un'altra pagina mentre la conferma del completamento era aperta. La conferma stava nella riga del pezzo e spariva con lei, ma la richiesta restava in memoria: il focus andava perso e la conferma ricompariva cambiando pagina.
- Ora la conferma segue il pezzo. Se il pezzo è in un'altra pagina, resta nel suo gruppo, prima o dopo l'elenco, dal lato in cui si trova il pezzo. Se aveva il focus lo conserva e resta visibile.
- Se il pezzo non è più nella rilavorazione mostrata, la conferma si chiude con l'avviso «Conferma chiusa», che riceve il focus solo se era andato perso. La richiesta si cancella: nessuna lettura la riapre.
- «Annulla» riporta il focus al pulsante del pezzo o, se è in un'altra pagina, ai comandi di pagina del gruppo.
- Regole, comandi e letture non cambiano: il completamento parte solo da «Conferma completamento».
- Sette test nuovi. Dei primi cinque, quattro fallivano sul codice di `a11553f`. Prova nel browser con il simulatore a 1440 e 390 px, e a 320 px per lo spostamento alla pagina successiva: conferma e focus visibili dopo ogni rilettura, un solo comando e solo dopo la conferma.
- 1.204 test superati in 38 file, TypeScript, build e lint riusciti, con il solo avviso già presente.
- Rinviato a UI-04 e affrontato in UI-04.0: quando «Precedente» o «Successiva» si disattiva perché si è arrivati alla prima o all'ultima pagina, il focus da tastiera si perde. Il difetto è in `components/Paged.tsx`, vale per tutti gli elenchi a pagine ed era già su main.

UI-03-R2, stili condivisi, 29 dicembre 2026. Approvato da Davide, commit `9a0a7db`. Rilievo P3: Lavorazioni, Esiti e Riserva importavano stili generici dai moduli della home e del dettaglio. Le regole usate da più pagine sono ora in `frontend/src/pages/Shared.module.css`; i moduli della home e del dettaglio contengono solo ciò che usano le rispettive pagine.
- Le regole sono spostate senza modifiche. Otto selettori che legavano una classe condivisa a una pagina sono riscritti con classi locali o con l'elemento, con lo stesso effetto.
- Confronto fra le build prima e dopo l'estrazione: 53 situazioni di tutte le pagine interessate a 1440, 820, 390 e 320 px. Stili calcolati identici per tutti gli elementi, anche al passaggio del mouse e con il focus su 214 comandi a 1440 px. Immagini identiche in 210 casi su 212; i due restanti, ripetuti, differivano a volte anche fra due copie della stessa versione.
- 1.204 test superati in 38 file, TypeScript, build e lint riusciti, con il solo avviso già presente, dopo entrambe le correzioni.

Esito della revisione automatica in una sessione separata, 29 dicembre 2026: P2 e P3 approvati entrambi sul commit `9a0a7db`, come riferito da Davide.

UI-04.0, focus negli elenchi a pagine, 29 dicembre 2026, Windows, Node 26.15.0. Approvato da Davide. Quando il pulsante di pagina con il focus si disattivava, alla prima o all'ultima pagina o per una rilettura, chi usa la tastiera perdeva la posizione. Accadeva in Qualità, Manutenzione ed Esiti. La correzione è in `components/Paged.tsx`.
- Il focus passa all'indicazione «Pagina 3 di 3». Se una rilettura lascia una pagina sola, passa all'elenco. Non va al pulsante opposto, perché un altro Invio riporterebbe indietro.
- La finestra scorre fino al focus solo se la persona ha cambiato pagina, non per una rilettura. Chi ha il focus altrove lo conserva. Nessuna fermata in più con Tab.
- In `WorkOrderOutcomes.module.css` il contorno del focus sull'elenco è interno, come già per i comandi di pagina, perché il gruppo taglia ciò che sporge.
- Sei test nuovi in `Paged.test.tsx`. Dei primi cinque, quattro fallivano sul codice di `458dc36`; il sesto riguarda lo scorrimento, aggiunto dopo.
- Browser con il simulatore dei test a 1440 e 390 px, da tastiera e con il mouse, su cinque elenchi: focus mai perso, ogni elemento mostrato una volta, nessuna chiamata API al cambio di pagina, letture automatiche invariate. In Esiti la conferma del completamento resta aperta e visibile cambiando pagina; un solo comando, dopo la conferma.
- Aspetto a riposo identico al pixel a `ui/commesse` nelle tre pagine, a entrambe le larghezze. Cambia solo il contorno del focus, visibile da tastiera.
- 1.210 test superati in 39 file, TypeScript, build e lint riusciti, con il solo avviso già presente. Non provati lettore di schermo e altri browser.

UI-04.1, Lotti da verificare, 29 dicembre 2026, Windows, Node 26.15.0. Approvata da Davide, commit `849d859`. La pagina usa il design system e tutta l'area di lavoro, come Commesse. Gli stili sono in `OpenLots.module.css`.
- Ogni lotto è una scheda con codice, data di apertura e i cinque conteggi già presenti. «Da verificare» e «Da riverificare», che tengono il lotto nell'elenco, sono più grandi; gli zeri sono attenuati.
- I lotti con pezzi tornati dalla rilavorazione hanno un avviso arancione con il loro numero. L'ordine resta quello del servizio, dal meno recente.
- Il collegamento resta uno solo, sul codice, e ora copre tutta la scheda; «Apri il lotto» lo rende visibile.
- Date e numeri sono in notazione italiana; l'istante originale resta nell'attributo della data. Sopra l'elenco compare quanti lotti contiene.
- L'elenco non ha paginazione né filtri, come da [contratto](../../contracts/quality/README.md#elenco-dei-lotti-aperti): nessuno dei due è stato aggiunto.
- Lettura ogni 5 secondi, elenco vuoto, errori, sessione finita e permessi invariati; nessun comando inviato.
- Browser con il simulatore dei test: elenco, elenco vuoto ed errore a 1440 e 390 px; codice di 32 caratteri e lotto da un milione di pezzi a sette larghezze da 320 a 1440 px, senza scorrimento orizzontale. Tastiera, clic e riletture a 1440 e 390 px.
- Le pagine del lotto e del pezzo sono identiche a `ui/commesse`, al pixel e negli stili, a 1440 e 390 px.
- Un test nuovo; quelli esistenti non sono cambiati. 1.211 test superati in 39 file, TypeScript, build e lint riusciti, con il solo avviso già presente. Non provati Keycloak e API reali, lettore di schermo e altri browser.

UI-04.2, dettaglio del lotto, 29 dicembre 2026, Windows, Node 26.15.0. Approvata da Davide, commit `7b8f718`. La pagina riprende il dettaglio commessa ed Esiti; gli stili sono in `QualityLot.module.css`.
- In testa il codice del lotto, poi apertura, intervallo dei pezzi e i cinque conteggi già presenti, con lo stesso aspetto dell'elenco dei lotti.
- Prima il lavoro da fare: «Da riverificare», in evidenza quando contiene pezzi, accanto a «Scegli un pezzo». Sotto, «Pezzi già verificati» in righe compatte, su due colonne quando c'è spazio.
- Ogni pezzo ha un solo collegamento, sul suo ID, che copre tutta la riga. Nei pezzi da riverificare «Apri la verifica» lo rende visibile.
- Il numero accanto ai titoli è il totale dei pezzi dell'elenco, che prima si ricavava solo sfogliando le pagine. La data è in notazione italiana; l'istante originale resta nell'attributo.
- Dati, messaggi, numero proposto, controllo del numero, letture, permessi, pagine da 20 pezzi e gestione del focus sono invariati. `Paged.tsx` e `LotParts.tsx` non cambiano.
- Conteggi e segni dell'elenco dei lotti sono ora in `components/LotSummary.tsx`, la riga di lettura in `Shared.module.css`: li usano entrambe le pagine.
- Elenco dei lotti e verifica del pezzo sono identici a `849d859`, al pixel, a 1440, 700 e 390 px.
- Browser con il simulatore dei test: cinque situazioni a 1440 e 390 px; codice di 32 caratteri, 200 pezzi ed elenchi di 45 e 79 pezzi a sette larghezze da 320 a 1440 px, senza scorrimento orizzontale. Pagine da tastiera, collegamenti, numero errato, riletture e sessione finita a 1440 e 390 px: focus mai perso, nessuna chiamata in più, nessun comando inviato.
- Due test nuovi; quelli esistenti non sono cambiati. 1.213 test superati in 39 file, TypeScript, build e lint riusciti, con il solo avviso già presente. Non provati Keycloak e API reali, lettore di schermo e altri browser.

UI-04.3, verifica del singolo pezzo, 29 dicembre 2026, Windows, Node 26.15.0. Approvata da Davide. Gli stili sono in `PieceInspection.module.css` e `InspectionForm.module.css`.
- Identificativo e stato del pezzo sono in testa; i cinque conteggi del lotto stanno in una riga. Modulo a sinistra e storico a destra; su una colonna, in una riverifica lo storico precede il modulo.
- «Accettato» e «Respinto» sono due riquadri costruiti sui pulsanti di scelta nativi, senza preselezione. Accanto al pulsante si legge che una verifica registrata non può essere modificata.
- Invio, rifiuti ed esiti incerti compaiono sotto il pulsante. «Registrato» parla della registrazione; dentro, un riquadro distinto riporta l'esito del pezzo. Un respingimento registrato non ha l'aspetto di un errore.
- Durante l'invio i campi sono fermi: prima il testo scritto in quel momento andava perso. Basta lo stato di invio già esistente; richiesta e logica dei comandi non cambiano. Dopo un rifiuto o un esito incerto il modulo torna modificabile con il suo contenuto.
- Le note dello storico conservano gli a capo.
- Avvisi del lotto, riquadro con titolo e pagina «ID non valido» sono ora stili condivisi con il dettaglio del lotto. Le altre pagine di Qualità e quelle di Commesse confrontate con `7b8f718` a 1440, 700 e 390 px sono identiche; il dettaglio commessa solo nella variante «non trovata» e il tentativo di riserva non è stato confrontato, perché il simulatore non ne fornisce i dati.
- Verifiche: 1.217 test in 39 file, TypeScript, build e lint, con il solo avviso già noto in `RequireSession.tsx`. Con il simulatore: 22 situazioni a 1440 e 390 px, tastiera, doppio clic con una sola richiesta, ripetizione, pezzo successivo, nessuno scorrimento orizzontale fra 320 e 1440 px.
- Limiti: nessuna prova con Keycloak e servizi reali, lettore di schermo, altri browser o dispositivi touch.
- Comportamenti preesistenti lasciati invariati: aprendo il pezzo successivo il focus da tastiera riparte dall'inizio della pagina; durante l'invio il focus non è su alcun elemento e torna sull'esito alla risposta.

Riepilogo di UI-04, 29 dicembre 2026. Quattro commit locali sopra `458dc36`, creati in `ui/qualita` e integrati in `ui/redesign`:

| Commit | Contenuto | Test superati |
| --- | --- | --- |
| `5237d01` | UI-04.0, focus negli elenchi a pagine | 1.210 |
| `849d859` | UI-04.1, lotti da verificare | 1.211 |
| `7b8f718` | UI-04.2, dettaglio del lotto | 1.213 |
| `4932340` | UI-04.3, verifica del singolo pezzo | 1.217 |

Per ognuno sono riusciti anche TypeScript, build e lint, e le schermate sono state provate con il simulatore dei test su desktop e mobile, come descritto sopra.

Verifiche ancora mancanti per UI-04:
- Keycloak e servizi reali, compresa la sessione che scade o si rinnova durante l'invio di una verifica.
- Lettore di schermo, altri browser e dispositivi touch reali; il mobile è stato provato come larghezza della finestra.
- Linux e immagine completa costruita dalla CI.
- Aspetto del dettaglio commessa con i dati e del tentativo di riserva dopo l'ultima modifica a `Shared.module.css`, che aggiunge regole e toglie la sottolineatura ai collegamenti con l'aspetto del pulsante primario.
- Revisione indipendente sulla PR. Revisore: Federico, in una sessione separata.

Esito della revisione automatica in una sessione separata, 29 dicembre 2026: positivo sul commit `4932340`, come riferito da Davide.

UI-05.1, elenco delle macchine, 29 dicembre 2026, Windows, Node 26.15.0. Approvata da Davide, commit locale `0905478` in `ui/manutenzione`. La pagina riprende l'elenco dei lotti; gli stili propri sono in `Machines.module.css`.
- Ogni macchina è una scheda con identificativo, nome e stato. «Disponibile» e «Ferma» si distinguono per segno, colore e testo.
- Il fermo aperto sta in un riquadro arancione con numero, motivo, inizio e descrizione, gli stessi dati di prima. La data è in notazione italiana; l'istante originale resta nell'attributo.
- Il collegamento resta uno solo, sull'identificativo, e copre tutta la scheda; «Apri la macchina» lo rende visibile. Il titolo contiene ancora lo stato, per chi usa un lettore di schermo.
- Sopra l'elenco compare quante macchine contiene e quante sono ferme, ricavato dai dati già letti. Ordine del servizio invariato; nessun filtro.
- Elenco vuoto: il [contratto](../../contracts/maintenance/README.md) richiede almeno una macchina e il client lo tratta come risposta inattesa. Il comportamento non cambia: si vede l'avviso di errore, non un elenco vuoto.
- Gli stili delle schede sono passati da `OpenLots.module.css` a `Shared.module.css`, perché li usano entrambi gli elenchi. Nove situazioni di Qualità, Commesse, dettaglio macchina e Macchine ferme sono identiche al pixel a `4932340`, a 1440, 700 e 390 px.
- Browser con il simulatore dei test: nove situazioni a 1440 e 390 px, compresi caricamento, errori, sessione finita e testi lunghi; tastiera, clic e riletture; nessuno scorrimento orizzontale fra 320 e 1440 px. Nessun comando inviato.
- Due test nuovi; quelli esistenti non sono cambiati. 1.219 test superati in 39 file, TypeScript, build e lint riusciti, con il solo avviso già presente. Non provati Keycloak e API reali, lettore di schermo e altri browser.

UI-05.2, dettaglio della macchina, 29 dicembre 2026, Windows, Node 26.15.0. Approvata da Davide, commit locale `5625d94` in `ui/manutenzione`. Gli stili propri sono in `MachinePage.module.css` e `StoppageForm.module.css`.
- Identificativo, nome e stato aprono la pagina. Se la macchina è ferma, un riquadro riassume il fermo aperto con gli stessi dati dello storico.
- Modulo a sinistra e storico a destra; su telefono uno sotto l'altro. La fascia del modulo è arancione per il fermo e verde petrolio per il ripristino.
- Conferma ed esito compaiono sotto il modulo che li ha prodotti. Quando il modulo passa all'operazione successiva, l'esito gli resta sopra.
- Le date dello storico sono in notazione italiana; l'istante originale resta nell'attributo.
- Campi, controlli, conferme, comandi, riletture e bozze superate non cambiano. Gli stati restano due, Disponibile e Ferma: il contratto non prevede uno stato di intervento.
- Gli stili comuni con la verifica del pezzo sono passati in `Shared.module.css` e `FormPanel.module.css`, il segno della macchina in `MachineMark`. Sedici situazioni di Qualità, Commesse, elenco delle macchine e Macchine ferme, a 1440, 700 e 390 px, sono identiche a prima anche nel pacchetto di produzione.
- Browser con il simulatore dei test: 23 situazioni a 1440 e 390 px, compresi conflitti, esito incerto, testo superato, storico a pagine, errori e sessione finita. Provati tastiera, Esc, doppio clic su conferme e Ripeti con un solo invio, focus durante le riletture e larghezze fra 320 e 1440 px. Contrasto minimo del testo 5,7.
- Tre test nuovi; quelli esistenti non sono cambiati. 1.222 test superati in 39 file, TypeScript, build e lint riusciti, con il solo avviso già presente. Non provati Keycloak e API reali, lettore di schermo e altri browser.

UI-05.3, Macchine ferme, 29 dicembre 2026, Windows, Node 26.15.0. Approvata da Davide. Gli stili propri sono in `StoppedMachines.module.css`.
- Una scheda per fermo: a sinistra la macchina, con motivo e inizio; a destra la lavorazione coinvolta, con commessa, codice e operatore, oppure «Nessuna lavorazione coinvolta».
- «Da ripianificare» ha l'arancione del piano; «In attesa» è neutra; il ritorno in servizio è un avviso verde petrolio sopra le schede.
- Le macchine alternative hanno segno ed etichetta di Lavorazioni. «Scegli» apre il piano con la stessa preselezione di prima, senza inviare nulla. «Apri il piano» è sempre accanto ai dati della commessa.
- Sopra l'elenco compare il numero delle macchine ferme, contato sulle voci ricevute. La data è in notazione italiana.
- Letture, stati, preselezione e avvisi di ritorno non cambiano. Il servizio fornisce solo il codice della lavorazione e l'ID dell'operatore: non si mostrano altri nomi.
- Browser con il simulatore dei test: 16 situazioni a 1440 e 390 px, fra cui assenza di alternative, alternativa che si libera, uno o due ritorni in servizio, errori, attesa, sessione finita, piano preselezionato e piano cambiato. Provati tastiera, focus e larghezze fra 320 e 1600 px. Nessun comando inviato. Undici situazioni delle altre pagine, a 1440, 700 e 390 px, sono identiche a prima, anche nel pacchetto di produzione.
- Due test nuovi. In due test esistenti il controllo sulla frase unica della lavorazione è diventato un controllo su stato, commessa, lavorazione e operatore, perché ora sono campi distinti. 1.224 test superati in 39 file, TypeScript, build e lint riusciti, con il solo avviso già presente. Non provati Keycloak e API reali, lettore di schermo e altri browser.

Riepilogo di UI-05, 29 dicembre 2026. Tre commit locali sopra `4932340`, creati in `ui/manutenzione` e integrati in `ui/redesign`:

| Commit | Contenuto | Test superati |
| --- | --- | --- |
| `0905478` | UI-05.1, elenco delle macchine | 1.219 |
| `5625d94` | UI-05.2, dettaglio della macchina | 1.222 |
| `e24a635` | UI-05.3, Macchine ferme | 1.224 |

Per ognuno sono riusciti anche TypeScript, build e lint, e le schermate sono state provate con il simulatore dei test su desktop e mobile, come descritto sopra.

Verifiche ancora mancanti per UI-05:
- Keycloak e servizi reali, compresi l'arrivo in Produzione di un fermo o di un ripristino registrato in Manutenzione e la sessione che scade o si rinnova durante l'invio.
- Lettore di schermo, altri browser e dispositivi touch reali; il mobile è stato provato come larghezza della finestra.
- Linux e immagine completa costruita dalla CI; il pacchetto di produzione è stato provato in locale, senza l'immagine nginx.
- Aspetto del dettaglio commessa con i dati e del tentativo di riserva dopo le modifiche a `Shared.module.css`, già aperto da UI-04.
- Revisione indipendente sulla PR. Revisore: Federico, in una sessione separata.

Esito della revisione automatica in una sessione separata, 29 dicembre 2026: positivo sul commit `e24a635`, come riferito da Davide.

UI-06.1, Diagnostica di Produzione, 29 dicembre 2026, Windows, Node 26.15.0. Approvata da Davide, commit locale `ec586a3` in `ui/diagnostica`. Gli stili propri sono in `Diagnostics.module.css`.
- In alto l'esito della verifica, con segno, colore, messaggio e codice HTTP; accanto, «Ripeti la verifica». Sotto, due schede: account e ruolo; raggiungibilità di Produzione e permesso di accesso.
- Raggiungibilità e permesso si ricavano dalla sola risposta già ricevuta. Il permesso è «Autorizzato» o «Negato» solo se Produzione lo ha detto; altrimenti resta «Non verificato».
- La pagina dichiara che l'esito riguarda solo Produzione. Nessun controllo su altri servizi, nessuna statistica.
- Richiesta, controllo della risposta, messaggi e permessi non cambiano. Resta una sola lettura, `GET /api/production/diagnostics`, ripetuta soltanto su richiesta.
- Browser con il simulatore: 14 situazioni a 1440 e 390 px, compresi attesa, 401, 403, 404, 503, servizio non raggiungibile, rete assente, tempo scaduto, risposta inattesa, più ruoli e sessione finita. Provati tastiera, ripetizione e larghezze fra 320 e 1600 px. Undici situazioni delle altre pagine, a 1440, 700 e 390 px, sono identiche a `e24a635` nel pacchetto di produzione.
- Dieci test nuovi; quelli esistenti non sono cambiati. 1.234 test superati in 40 file, TypeScript, build e lint riusciti, con il solo avviso già presente. Alla prima esecuzione tre file non si erano caricati per l'errore intermittente «Denied ID» di Vite sui file di `contracts/`; ripetuta l'intera suite, è passata. Non provati Keycloak e API reali, lettore di schermo e altri browser.

UI-06.2, schermate secondarie, 29 dicembre 2026, Windows, Node 26.15.0. Approvata da Davide.
- Pagina non trovata, ID non valido, accesso in corso, accesso non completato, richiesta di accesso ed errore di visualizzazione usano la scheda già approvata di «In attesa di abilitazione», attraverso il componente `MessageCard`.
- «Sessione scaduta» e «Rinnovo della sessione in corso» restano avvisi sopra la pagina aperta, con colori, caratteri e pulsante del design system.
- «ID non valido» aveva due aspetti diversi in sette indirizzi: ora è unico. I tre testi restano quelli di prima.
- Lasciate com'erano, perché già coerenti: pagina iniziale con i suoi messaggi, «In attesa di abilitazione», errori di lettura e di richiesta dentro le pagine.
- Con sessione autenticata ogni indirizzo usa la stessa area di lavoro: l'elenco delle pagine ridisegnate in `Layout.tsx` non serve più.
- Testi, azioni, destinazioni, avvio dell'accesso, ritorno e rinnovo non cambiano. I file di `auth/` non sono stati modificati.
- Browser: 26 situazioni a 1440 e 390 px con sessione simulata, larghezze fra 320 e 1600 px, tastiera. Con il Keycloak locale vero: ritorno senza dati, ritorno con codice falso e invio alla pagina di accesso. Keycloak irraggiungibile è stato simulato bloccando la richiesta. Diciotto situazioni delle altre pagine, a 1440, 700 e 390 px, identiche a `ec586a3`.
- Tre test nuovi e uno esteso. 1.237 test superati in 40 file, TypeScript, build e lint riusciti, con il solo avviso già presente. Non provati un accesso completo con Keycloak, lettore di schermo e altri browser.

Riepilogo di UI-06, 29 dicembre 2026. Due commit in `ui/diagnostica` sopra `e24a635`, integrati in `ui/redesign` in fast-forward:

| Commit | Contenuto | Test superati |
| --- | --- | --- |
| `ec586a3` | UI-06.1, Diagnostica di Produzione | 1.234 |
| `a25b227` | UI-06.2, schermate secondarie | 1.237 |

Verifiche ancora mancanti per UI-06:
- Accesso completo con Keycloak: ingresso, ritorno alla pagina richiesta, uscita, scadenza e rinnovo della sessione con le schermate nuove.
- Diagnostica con il servizio Produzione reale, compresi 401, 403 e servizio spento.
- Lettore di schermo, altri browser e dispositivi touch reali; il mobile è stato provato come larghezza della finestra.
- Linux e immagine completa costruita dalla CI; il pacchetto di produzione è stato provato in locale, senza l'immagine nginx.
- Revisione indipendente sulla PR. Revisore: Federico, in una sessione separata. La revisione automatica in una sessione separata su UI-06, commit `a25b227`, ha dato esito positivo, come riferito da Davide.

Restano aperte anche le verifiche elencate per UI-05.

UI-07.1, rifiniture finali, 29 dicembre 2026, Windows, Node 26.15.0. Approvata da Davide.
- Gli stili della scheda dei messaggi stanno in `MessageCard.module.css` e non più nel modulo della home. Li usa anche «In attesa di abilitazione». L'aspetto non cambia.
- Durante l'uscita da una pagina protetta il titolo è «Attendi un momento», sopra «Uscita in corso…»; prima era «Accesso in corso». Durante l'accesso resta «Accesso in corso».
- Dopo un accesso non riuscito il testo è «Accesso non completato. Puoi riprovare.», corretto sia accanto ad «Accedi di nuovo» sia nella pagina iniziale. In `auth/` cambia solo questa stringa, come autorizzato da Davide.
- Nelle tre pagine di Qualità l'attesa della prima lettura ha il riquadro e l'indicatore già usati in Manutenzione. Con i dati caricati le pagine non cambiano.
- Browser con sessione e servizi simulati, 35 situazioni a 1440 e 390 px: 58 confronti identici a `a25b227`; gli altri 12 sono le sei situazioni modificate, alle due larghezze.
- Commit locale `94665af` in `ui/rifiniture`. Un test nuovo. 1.238 test superati in 40 file, TypeScript, build e lint riusciti, con il solo avviso già presente. Non provati Keycloak e API reali, lettore di schermo e altri browser.

UI-07.2, errore «Denied ID» nei test, 29 dicembre 2026, Windows, Node 26.15.0. Approvata da Davide, in un commit separato da UI-07.1.
- Causa: difetto di Vitest 5.1.2, usato con Vite 8.4.2. Vitest conserva su disco i moduli già trasformati. Quando ne riprende uno che importa un file `?raw` fuori da `frontend/`, registra il permesso di lettura per il percorso senza `?raw`, mentre Vite controlla anche quello completo. Se il file importato non è a sua volta in cache, la lettura è negata.
- Accadeva in due casi: più processi di test avviati insieme a cache vuota; un file di `contracts/` modificato dopo un'esecuzione dei test. Nel secondo caso l'errore si ripeteva finché non si svuotava la cache.
- Correzione: durante i test `vite.config.ts` ammette in lettura anche `contracts/`, e nessun'altra cartella. La condizione è la variabile `VITEST`, impostata da Vitest.
- Prima e dopo, nello stesso worktree: quattro processi a cache vuota, errore in 6 giri su 9 e poi in 0 su 10; file importato tolto dalla cache, errore e poi nessun errore. Il contratto modificato è provato in una copia separata: errore e poi nessun errore. I contratti del progetto non sono stati toccati.
- Attiva solo nei test: per sviluppo, build e anteprima la configurazione risolta è uguale a prima, il pacchetto di produzione è identico e il server di sviluppo continua a negare `contracts/` (403). Nei test `docs/`, `context/` e gli altri file fuori da `frontend/` restano negati.
- Due test nuovi fissano questi confini. 1.240 test superati in 40 file, sia in quattro processi a cache vuota condivisa sia con `npm test` in un solo processo; TypeScript, build e lint riusciti, con il solo avviso già presente.
- Limiti sulla CI: non eseguita, né provato Linux. Dal workflow risulta un'installazione da zero con un solo processo di test, situazione in cui l'errore non compariva nemmeno prima. La correzione serve soprattutto in locale e proteggerebbe la CI se in futuro dividesse i test o conservasse la cache.
- Il difetto resta in Vitest: importare in `?raw` da un'altra cartella esterna lo ripresenterebbe. La riga si può togliere quando Vitest lo corregge.

Riepilogo di UI-07, 29 dicembre 2026. Due commit locali in `ui/rifiniture` sopra `a25b227`, integrati in `ui/redesign` in fast-forward il 30 dicembre 2026:

| Commit | Contenuto | Test superati |
| --- | --- | --- |
| `94665af` | UI-07.1, rifiniture finali | 1.238 |
| `4a11da8` | UI-07.2, errore «Denied ID» nei test | 1.240 |

Verifiche ancora mancanti per UI-07:
- Uscita e accesso non riuscito con Keycloak vero, con il titolo e il testo nuovi.
- Attesa della prima lettura in Qualità con il servizio reale.
- Lettore di schermo, altri browser e dispositivi touch reali.
- Suite di test su Linux e sulla CI con la correzione di UI-07.2.
- Revisione indipendente sulla PR. Revisore: Federico, in una sessione separata. La revisione automatica in una sessione separata su UI-07, commit `4a11da8`, ha dato esito positivo, come riferito da Davide.

Restano aperte anche le verifiche elencate per UI-05 e UI-06.

UI-08, ultime rifiniture, 30 dicembre 2026, Windows, Node 26.15.0. Approvata da Davide, compreso il marchio nella home pubblica. Commit `0ace87b` in `ui/final-polish` sopra `4a11da8`.
- **Barra laterale.** Oltre 800 px resta ferma mentre la pagina scorre, alta quanto la finestra. Se il menu è più alto della finestra scorre al suo interno, e la voce raggiunta con la tastiera diventa visibile. Dimensioni, colori e contenuti sono quelli di prima; fino a 800 px non cambia nulla.
- **Illustrazioni.** `caliper.svg` per Qualità, un calibro che misura un componente, e `gear.svg` per Manutenzione, un ingranaggio con la chiave sul dado. Stessa area di disegno, griglia, colori e spessori di `printer.svg`. Produzione e più ruoli conservano la stampante.
- **Home pubblica.** Su richiesta di Davide la stampante lascia il posto al marchio: `protoforge.svg` riunisce il simbolo esistente, ripreso da `brand.svg` senza ridisegnarlo, e la scritta «ProtoForge» con le poche linee di costruzione e una quota, su una griglia che sfuma ai bordi. La scritta usa il Manrope Bold del design system convertito in tracciati, perché un SVG caricato come immagine non può usare i caratteri della pagina. Oltre 1100 px il disegno è largo 640 px invece di 480. Testi, pulsante e misure del riquadro non cambiano.
- **Percorso nell'intestazione.** Prima si fermava alla voce del menu, anche nelle pagine interne. Ora arriva alla pagina corrente, che è testo; i livelli precedenti sono collegamenti alle route esistenti, con gli identificativi già presenti nell'indirizzo. Dopo un clic il focus passa al contenuto, perché il collegamento usato non esiste più.
- **Quando un livello resta testo.** Il nome dell'area porta alla pagina iniziale solo a chi ha quell'unico ruolo, perché per lui è la pagina di quell'area; con più ruoli non esiste una pagina dell'area. Nelle aree che il menu non propone tutto il percorso è testo. Un identificativo errato non entra in nessun collegamento: si legge «ID non valido», e per un indirizzo inesistente sotto una voce del menu «Pagina non trovata». Il percorso è solo testo e collegamenti: non decide permessi.
- **File.** `WorkspaceNavigation.tsx` e il suo modulo di stile, `Home.tsx` e il suo modulo, i tre disegni e i test. Routing, guardie e autenticazione non cambiano. Nessuna dipendenza nuova.
- **Test.** 33 nuovi in `Layout.test.tsx`. Quattro controlli esistenti sono stati adattati perché ora l'intestazione contiene un secondo elemento di navigazione e un elenco: cercano nel contenuto principale, o indicano il nome del menu, e verificano le stesse cose. 1.273 test superati in 40 file, TypeScript, build e lint riusciti, con il solo avviso già presente.
- **Browser**, con sessione e servizi simulati: storico di una macchina lungo 3.800 px, finestra alta 380 px, larghezze 320, 390, 800, 801, 1024 e 1440 px senza scorrimento orizzontale; tutti i collegamenti del percorso seguiti da tastiera in 12 situazioni. Le home Produzione e con più ruoli sono identiche a prima, pixel per pixel, a 1440 e 390 px. Nella home pubblica cambia solo il disegno: posizione e misure di testi, pulsante e riquadro sono uguali a 320, 390, 700, 801, 900, 1101 e 1440 px. Pacchetto di produzione aperto in locale con la stessa Content-Security-Policy dell'immagine nginx: i disegni si caricano senza violazioni.
- **Su schermi stretti** un percorso di quattro livelli occupa due o tre righe e l'intestazione di quelle pagine è più alta: 44 px per ogni riga in più, dopo UI-08-R1.
- **Non provati:** Keycloak e API reali, lettore di schermo, altri browser e dispositivi touch, Linux e CI.

UI-08-R1, rilievi della revisione automatica in una sessione separata su `0ace87b`, 30 dicembre 2026, Windows, Node 26.15.0. Approvata da Davide, nel commit separato `25fd690` in `ui/final-polish` sopra `0ace87b`. I tre rilievi sono stati riprodotti prima di correggerli.
- **P2, aree cliccabili del percorso.** Quando il percorso andava a capo, le righe distavano 22 px e le aree di 44 px si coprivano: toccando la parte bassa di «Produzione» si apriva «Dettaglio commessa». Accadeva fino a 540 px e di nuovo poco sopra gli 800 px. Ora fra le righe c'è lo spazio che manca per arrivare a 44 px. Le aree restano di 44 px e su una riga sola non cambia nulla.
- **P3, indirizzi codificati.** Con un identificativo valido ma codificato, per esempio `MC%2DSAW-01`, la pagina si apriva e il percorso diceva «ID non valido»; con la sezione codificata il percorso mancava. Il percorso ora usa `matchRoutes`, la funzione del router, con la stessa decodifica e la stessa precedenza. I suoi collegamenti contengono l'identificativo decodificato e controllato. Router, route, guardie e regole di validazione non cambiano.
- **P3, test isolati.** I test di `Layout.test.tsx` che aprono pagine interne facevano 15 richieste reali a `localhost:5173`, tutte di sola lettura e con un token finto. Ora passano da `openApp` e dal trasporto simulato `Plant`, come gli altri test delle pagine. Le asserzioni esistenti non cambiano.
- **Test.** 13 nuovi: undici indirizzi codificati, malformati o non validi, in cui titolo della pagina e percorso devono concordare; le misure delle aree scritte negli stili; la lettura dal trasporto simulato. Il test sulle misure non sostituisce la prova nel browser, perché jsdom non dispone gli elementi. 1.286 test superati in 40 file, TypeScript, build e lint riusciti, con il solo avviso già presente.
- **Rete.** Suite completa eseguita con i servizi demo accesi e un registratore delle connessioni: nessuna richiesta. Lo stesso registratore ne contava 15 prima della correzione.
- **Browser**, con dati simulati: sette percorsi a 20 larghezze da 320 a 1440 px, nessuna sovrapposizione e nessuno scorrimento orizzontale; 405 clic al centro e ai bordi e 27 attivazioni da tastiera, tutti alla destinazione del collegamento. A 1440 px l'intestazione è identica a prima, pixel per pixel.
- **Non provati:** dispositivi touch reali, altri browser, lettore di schermo, Keycloak e API reali, Linux e CI.

Pubblicazione, 30 dicembre 2026. Davide autorizza la pubblicazione di `ui/redesign` e la PR verso main.
- **Contenuto.** Tutte le fasi da UI-01 a UI-08-R1, 28 commit sopra `9ac9334`, che è ancora la testa di main: nessuna divergenza. Il commit che contiene questa registrazione aggiunge solo documenti.
- **Controlli automatici** ripetuti su `25fd690` nel worktree di `ui/redesign`, Windows, Node 26.15.0 e npm 12.2.3: 1.286 test superati in 40 file, TypeScript, build e lint riusciti, con il solo avviso già presente.
- **Contenuti riservati.** Cercati in tutte le righe aggiunte dai 28 commit: nessuna credenziale, percorso personale, schermata di revisione o file temporaneo. I soli token presenti sono valori finti dei test.
- **Prove manuali.** Davide riferisce di averne svolte prima di autorizzare la pubblicazione. Scenari ed esiti non sono registrati qui: nessun percorso specifico, compresi US02, US03 e l'accesso completo con Keycloak, si considera per questo superato.
- **Revisioni indipendenti.** Esito positivo della revisione automatica in una sessione separata su `9a0a7db`, `4932340`, `e24a635`, `a25b227` e `4a11da8`, come riferito da Davide. Su `0ace87b` tre rilievi, corretti in `25fd690`; del ricontrollo di queste correzioni non è registrato alcun esito.

Aggiornamento con main, 31 dicembre 2026, Windows, Node 26.15.0 e npm 12.2.3.
- **Main integrato** fino ad `a1d1aae`, con un merge in `ui/redesign`: commit `5bda366`.
- **Conflitti risolti**, due: `context/STATE.md` e `docs/tasks/BOARD.md`. Restano le voci di TSK-16 presenti in main, seguite da quelle di TSK-24. `frontend/` è identico a `29649de`.
- **Prove rieseguite** su `5bda366`, dopo `npm ci`: 1.286 test superati in 40 file, con la suite divisa in tre parti; TypeScript, build e lint riusciti, con il solo avviso già presente. Il commit che contiene questa nota cambia solo documenti.
- **Non rieseguite:** le prove nel browser.

Condizioni poste prima del merge: CI sul commit finale della PR e revisione indipendente di Federico, in una sessione separata, riferita al suo SHA esatto. Entrambe sono soddisfatte, come registrato nella chiusura. Gli elenchi di verifiche mancanti delle singole fasi descrivono la situazione di allora; i limiti rimasti sono qui sotto.

## Chiusura documentale — 31 dicembre 2026

TSK-24 è conclusa con l'integrazione di questa registrazione, prima della quale la chiusura è proposta. Non servono altre PR di stato.

### Integrazione, revisione e CI
- **PR.** [PR #57](https://github.com/Frero0/ProtoForge/pull/57), unita a main il 31 dicembre 2026 con squash nel commit `681a53a42fc66efb950da94fe0045f483692eeef`. Unico parent `a1d1aae73c6758415b891530b19701ad5d886e22` e albero identico all'head approvato, verificati.
- **Revisione.** **APPROVATA** da Federico, in una sessione e in un worktree separati, sull'head `2dac506f1593ff092cc2e4359b9c57b3ea0be05c`, su Ubuntu. [Esito completo nella PR](https://github.com/Frero0/ProtoForge/pull/57). Nessun rilievo bloccante, uno minore sul focus.
- **Prove della revisione**, tutte automatizzate: controlli del frontend; accesso, US02, US03, errori, servizi spenti e sessione con servizi e Keycloak reali; schermate a 1440, 390 e 320 px; build servita da Nginx con accesso simulato. Il dettaglio è nella PR.
- **CI.** Verde sull'head della PR, con `publish` saltato come previsto per una PR: [run della PR](https://github.com/Frero0/ProtoForge/actions/runs/52928436510). Verde anche sul commit di main, compreso `publish`: [run di main](https://github.com/Frero0/ProtoForge/actions/runs/52936318186).

### Decisioni di Federico, 31 dicembre 2026
Federico ha guardato le schermate e ha aperto il redesign in locale, accanto alla versione precedente.

| | Decisione | Motivo | Che cosa sostituisce |
| --- | --- | --- | --- |
| 1 | Il fondo pagina non c'è più | Ha visto la nuova interfaccia e la preferisce così | La [decisione del 27 dicembre in TSK-15](TSK-15-stack-production.md#limiti-e-prove-non-eseguite) |
| 2 | A sessione finita menu e nome non si vedono più; avviso e modulo compilato restano | Ha visto la nuova interfaccia e la preferisce così | Quanto previsto in [TSK-14](TSK-14-accesso-completo.md#tappa-5--26-dicembre-2026) |
| 3 | Le quantità intere si mostrano senza decimali inutili: «20 PCE» invece di «20,000 PCE» | I decimali tutti zero sono inutili da leggere | I tre decimali sempre visibili di UI-03.4 |

Le prime due erano già realizzate nella PR #57. La terza è realizzata insieme a questa chiusura.

### Quantità intere
- **Regola.** Se i decimali ricevuti sono tutti zero non si mostrano; se almeno uno è diverso da zero si mostrano tutti e tre. Vale per ogni unità: `1200.000 PCE` diventa «1.200 PCE», `150.000 KG` «150 KG», `2.500 KG` «2,500 KG».
- **Dove.** `workOrders/presentation.ts`, sul testo ricevuto e senza conversione in numero. Dati, contratti e richieste ai servizi non cambiano.
- **Commento.** In `auth/SessionProvider.tsx` il commento segue ora la decisione 2; il codice è invariato.
- **Prove**, Windows, Node 26.15.0 e npm 12.2.3, dopo `npm ci`: 1.300 test superati in 41 file, con la suite divisa in due parti; 14 nuovi in `presentation.test.ts`, anche con 15 cifre intere. Le attese di `MaterialReservation.test.tsx` seguono la nuova regola. TypeScript, build e lint riusciti, con il solo avviso già presente.
- **Browser**, prova automatizzata con l'applicazione reale, accesso e risposte simulati, a 1440 e 390 px: pagina della riserva confermata, rifiutata e con 1.200 pezzi. Quantità come da regola, nessuno scorrimento orizzontale, nessun errore in console, soltanto letture. Non sostituisce una revisione visiva di una persona.

### Limiti rimasti
Prove che la revisione della PR #57 dichiara non eseguite:
- lettore di schermo;
- altri browser e dispositivi touch reali;
- utente con più ruoli insieme;
- scadenza naturale della sessione: nella revisione è stata chiusa uscendo da un'altra scheda;
- sessione che finisce durante un invio.

**Difetto minore, focus dopo il doppio clic su «Registra».** Nella verifica di un pezzo, `PieceInspection.tsx`, dopo un doppio clic il focus va al contenuto della pagina invece che all'esito, dove va con un clic singolo. Parte comunque un solo comando. Non è corretto in questa chiusura e non ha un task assegnato.
