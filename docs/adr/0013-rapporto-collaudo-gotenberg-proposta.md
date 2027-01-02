---
stato: accettata
aggiornato: 2027-01-02
---
# ADR-0013 — Rapporto di collaudo in PDF con Gotenberg

Stato: **Accettata** da Federico il 2 gennaio 2027, secondo la [procedura](../tasks/README.md#revisione-indipendente) che consente a uno dei due componenti di accettare una decisione. Davide non ha partecipato: è informato nella PR della preparazione, può proporre modifiche e questo documento non gli attribuisce accordi o verifiche.
Attività: [TSK-18](../tasks/TSK-18-rapporto-collaudo.md), fase 9 «Addizionali».
Base documentale: main `f026818bfc0dc6c495577d1458ded244c397b6bf`.

## Contesto

Quando tutti i pezzi di una commessa sono accettati, in Qualità non resta nulla da fare e il lotto sparisce dall'elenco di lavoro. Le verifiche restano salvate, ma si leggono solo un pezzo alla volta. Manca un documento che dica, tutto insieme, **che cosa è stato controllato, rispetto a quale specifica e con quale esito**.

L'addizionale [A03](../requirements/README.md) chiede l'uso di un servizio di terze parti non visto a lezione, esterno oppure installato in proprio. Il verbale di avvio non lo aveva scelto.

Termini usati qui:

- **Lotto finito:** lotto in cui **tutti** i pezzi della commessa sono accettati. Non vuol dire «commessa chiusa»: il comando di chiusura non esiste.
- **Rapporto di collaudo:** documento PDF che raccoglie le verifiche di un lotto finito.
- **Servizio di terze parti:** programma scritto e mantenuto da altri. Può stare su Internet oppure essere *self-hosted*, cioè acceso da noi.
- **Gotenberg:** programma libero che riceve una pagina HTML attraverso HTTP e restituisce un PDF.
- **Chromium:** il browser su cui si basa Google Chrome. Gotenberg lo usa, senza finestre, per impaginare e stampare.
- **Sandbox:** recinto con cui Chromium isola di norma le pagine che apre dal resto del sistema.
- **Impronta** (*digest*)**:** codice calcolato sul contenuto di un'immagine. Se il contenuto cambia, cambia l'impronta.

Rotte, codici e controlli sono nel [contratto](../../contracts/inspection-report/README.md). Questo documento conserva motivi, alternative e conseguenze.

## Decisione accettata

### 1. Servizio

Si usa **Gotenberg**, self-hosted, in un container. Crea il rapporto di collaudo in PDF.

Si parte da `gotenberg/gotenberg:9.19.1-chromium`, la variante con il solo Chromium, con versione **e** impronta fissate.

*Motivo.* Fa una cosa sola e utile al dominio. Ha licenza MIT, non chiede account o credenziali, non manda dati fuori dal PC e funziona senza Internet, anche durante l'esame. Impaginare un PDF è un lavoro che non conviene riscrivere.

*Scartate.*

- **Foto dei difetti in un archivio S3:** più lavoro, cioè caricamento, controlli sui file, volume, copie e ripristino, e dati della stessa verifica in due posti. Il candidato era SeaweedFS; MinIO è escluso perché il progetto è archiviato dal 25 aprile 2026.
- **Avviso di fermo con ntfy:** ripete in parte la pagina delle macchine ferme.
- **Email attraverso un fornitore esterno:** credenziali, dati verso terzi, un'uscita di rete e la dipendenza da Internet durante l'esame.
- **Libreria PDF dentro Qualità:** non è un servizio di terze parti. Porterebbe inoltre memoria e guasti della generazione dentro il servizio che registra le verifiche.

*Conseguenze.* Il costo è un container in più, con la sua memoria e i suoi aggiornamenti. Secondo la sua politica di sicurezza, solo l'ultima versione di Gotenberg riceve correzioni, e i rilasci sono molto frequenti: si resta su una versione fissata e la si ricontrolla prima della discussione, in TSK-20.

### 2. Proprietario

Il rapporto è di **Qualità**. Il resto del servizio vede una propria interfaccia, per esempio «componi il PDF di questo rapporto», e non sa che dietro c'è Gotenberg.

I microservizi **restano quattro**. Gotenberg è un componente di infrastruttura, come PostgreSQL o RabbitMQ.

*Motivo.* Verifiche, note e rilavorazioni completate sono già in Qualità. L'interfaccia permette di provare i casi d'uso senza Gotenberg e di sostituirlo toccando un solo punto.

*Scartata.* **Produzione come proprietaria:** ha solo una copia degli esiti, senza le note.

*Conseguenza.* Gotenberg non si conta nel requisito R01.

### 3. Quando

Il rapporto esiste **solo a lotto finito**. Non dice mai «commessa chiusa».

*Motivo.* Un rapporto a metà lavoro potrebbe essere scambiato per quello definitivo. Un pezzo accettato non cambia più stato, quindi un lotto finito resta finito.

*Conseguenza.* Per un lotto in corso la risposta è un rifiuto chiaro, senza coinvolgere altri servizi.

### 4. Conservazione

Il PDF **non si conserva**: si rigenera a ogni richiesta.

*Motivo.* A lotto finito verifiche ed esiti non cambiano più, e la specifica della commessa è una fotografia non modificabile. I dati hanno già la loro casa nel database, con le loro copie di sicurezza.

*Scartata.* **Salvare il file:** servirebbero un volume o una tabella, una regola di cancellazione e altre copie.

*Conseguenze.* Due rapporti dello stesso lotto hanno **gli stessi dati**, non gli stessi byte: cambia almeno la data di creazione. Se Gotenberg è spento il rapporto non si può avere, nemmeno se era già stato scaricato.

### 5. Elenco dei lotti finiti

Nella pagina di Qualità, sotto i lotti da verificare, compare l'elenco **«Lotti finiti»**. Serve una lettura nuova; `GET /api/quality/lots` non cambia.

*Motivo.* Oggi un lotto finito non si raggiunge da nessuna schermata, se non conoscendone l'indirizzo. L'elenco esistente risponde a un'altra domanda, «che cosa devo fare», e ha un contratto già in uso.

*Scartata.* **Aggiungere i lotti finiti all'elenco esistente:** ne cambierebbe il significato per chi già lo legge.

### 6. Contenuto

Il rapporto è **per uso interno e completo**:

- commessa e quantità;
- specifica: titolo, ID, revisione, materiale, tolleranze;
- per ogni pezzo, **tutte** le verifiche con data, esito, difetto e note;
- le rilavorazioni completate.

*Motivo.* Mostrare solo l'esito finale nasconderebbe i pezzi respinti e poi rilavorati, che sono ciò che un controllo interno vuole sapere.

*Conseguenza.* Le **note sono leggibili** da chiunque riceva il file. Il contratto di Qualità chiede già di non scrivervi dati personali. Il rapporto non è pensato per il cliente.

### 7. Specifica

Qualità legge la specifica da Produzione con la **chiamata gRPC esistente** ([ADR-0012](0012-comunicazione-grpc-proposta.md)). Se non arriva, **il rapporto non si genera**: un messaggio chiaro e «Riprova». Mai un rapporto senza tolleranze.

*Motivo.* «Conforme» ha senso solo rispetto a una specifica. Nella pagina del pezzo la specifica è un aiuto e può mancare; qui è parte del documento.

*Scartata.* **Rapporto con la dicitura «specifica non disponibile»:** resterebbe in circolazione anche dopo il ritorno di Produzione.

*Conseguenza.* Il rapporto dipende da due servizi, Produzione e Gotenberg. Se ne manca uno, il rapporto aspetta; le verifiche si registrano lo stesso.

### 8. Memoria

Gotenberg è il **nono container** dello stack production, con un limite iniziale di **512 MiB**. La somma dei limiti passa da 4.096 a **4.608 MiB**. Si aggiorna così il totale dell'[ADR-0011](0011-stack-production-proposta.md#8-memoria); il criterio di misura resta quello.

*Motivo.* 512 MiB è il minimo indicato dalla documentazione ufficiale.

*Conseguenza.* È un valore **letto, non misurato**. Si misura sotto carico nella prima tappa e sullo stack completo. **Un limite diverso richiede una decisione di Federico.**

### 9. Persone

Federico è autore, Davide revisore, anche su Windows. Se Davide manca, rivede Federico in una sessione separata, registrata come tale.

### 10. PR

Le PR sono **tre**: preparazione, applicativo unico a tappe, chiusura.

*Motivo.* Lettura, generazione, schermata e stack hanno senso insieme. A metà, su `main` resterebbe un container che nessuno usa.

*Conseguenza.* La PR applicativa è ampia: la revisione segue le [tappe della scheda](../tasks/TSK-18-rapporto-collaudo.md#piano-dellincaricato).

## Limiti accettati

- **Chromium senza sandbox.** Gotenberg lo avvia con `no-sandbox`: letto nel codice della 9.19.1. Se una pagina sfruttasse un difetto di Chromium, non troverebbe quel recinto. La difesa sta intorno: l'HTML lo scrive solo Qualità, con ogni testo reso innocuo; JavaScript è spento; il container non ha privilegi, segreti, volumi o uscita verso Internet, e vede soltanto Qualità.
- **Traffico in chiaro sulla rete interna.** Chi controlla il PC può leggere il contenuto del rapporto mentre passa. È lo stesso livello delle altre chiamate interne; la cifratura fra servizi si valuta con Istio in TSK-17.
- **Chi scarica non viene registrato.** Il sistema non sa chi ha chiesto un rapporto e quando. Come per le verifiche, l'identità della persona non viene salvata.
- **Note leggibili nel rapporto.** Vedere la [decisione 6](#6-contenuto).

## Conseguenze generali

- A03 ha un servizio scelto e un uso concreto, ma resta **non verificato** finché l'esecuzione non lo dimostra.
- Rotte, contratti, eventi, realm e segreti esistenti non cambiano. Non cambia nemmeno `infra/compose.yaml`: in sviluppo Gotenberg sta in un file Compose separato, perché quello esistente serve anche a riaprire gli stack conservati.
- Lo stack production riceve un container e una rete dedicata. Quello definitivo si aggiorna solo dopo il merge applicativo, con un backup.
- Gotenberg non conserva nulla: in TSK-17 potrà diventare un Deployment senza stato. Qui non si anticipa.
- La decisione non certifica l'implementazione, che è l'esecuzione di TSK-18.

## Perimetro escluso

- Chiusura della commessa e consumo dei materiali.
- Firma digitale, archiviazione e invio del rapporto; un rapporto per il cliente.
- Ripetizioni automatiche, circuit breaker e WireMock: TSK-21.
- Kubernetes, Istio e cifratura fra servizi: TSK-17.

Le fonti lette, con ciò che è misurato da terzi e ciò che non si è aperto, sono in [SOURCES](../../context/SOURCES.md#preparazione-di-tsk-18-del-2-gennaio-2027).
