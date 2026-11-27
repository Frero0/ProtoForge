---
stato: piano-operativo
aggiornato: 2026-11-27
---
# Sequenza operativa del progetto

Questa guida rende leggibile la [roadmap](roadmap.md). Il [registro](tasks/BOARD.md) conserva incaricati e stato; il [verbale](meetings/2026-11-27-verbale.md) conserva gli esiti della chiamata.
Le fasi sono risultati progressivi, non un'unica richiesta di implementazione. Servizi e dipendenze si introducono quando servono a un'attività verificabile.

## Prima di ogni task
Presentare questi elementi prima di proporre il prompt o avviare l'esecuzione:
1. Posizione nel progetto: fase attuale e dipendenze già soddisfatte.
2. Scopo: quale problema si risolve e perché serve adesso.
3. Risultato: file o comportamento osservabile atteso e confine dell'attività.
4. Prerequisiti: versioni, decisioni, accessi e servizi necessari.
5. Operazioni manuali: che cosa deve fare la persona nel proprio ambiente e quando.
6. Verifica: prove da eseguire, risultati attesi e condizioni che bloccano il passo successivo.
7. Uso dello strumento: livello di ragionamento motivato e richiesta naturale riferita alla scheda.

La spiegazione accompagna l'autonomia del responsabile. Non richiede una raccolta di prompt predisposti da un altro membro; le normali scelte esecutive rientrano nell'attività autorizzata.

## Ordine dei risultati
| Fase | Risultato | Dipendenze e passaggio successivo |
| --- | --- | --- |
| 0. Base condivisa | Verbale, decisioni, regole e piano disponibili su main | Preparazione documentale; non dimostra l'esecuzione del software |
| 1. Inventari locali | TSK-01-FE e TSK-01-DA: evidenze separate delle due macchine | Entrambi possono iniziare; strumenti mancanti e problemi sono risultati da registrare |
| 2. Baseline tecnica | Confronto inventari, versione Spring Boot risolta, wrapper/plugin fissati, responsabile e sicurezza di TSK-02 definiti | Chiusura comune di TSK-01; nessun pin implicito della versione 4.2 o 4.1.1 |
| 3. Bootstrap Produzione | TSK-02: servizio costruibile e avviabile, configurazione e verifica tecnica/sicurezza documentate | Build e avvio riproducibili su entrambe le macchine; non include tutto il backend |
| 4. Prima feature locale | TSK-03: commessa creata/letta, dati persistenti, migrazioni e permessi concordati, verifiche API/Postman | Contratto e dati simulati definiti; demo ripetibile del caso locale |
| 5. Magazzino e REST | TSK-04: riserva consistente dei materiali fra Produzione e Magazzino | Contratti, conflitti, indisponibilità e rilascio dopo fallimento chiariti |
| 6. Qualità ed eventi | Completamento, verifica, conformità e rilavorazione dello stesso pezzo tramite RabbitMQ | Contratti, consegna, duplicati e strategia fra commit locale e pubblicazione espliciti prima dell'integrazione |
| 7. Manutenzione ed eventi | Fermo/ripristino e ripianificazione umana di US03 | Eventi duplicati o fuori ordine trattati; nessun riavvio automatico delle lavorazioni |
| 8. Verticale completo | Frontend, Nginx, ruoli, login esterni e quattro servizi collegati, demo in Compose production mode | È un traguardo di integrazione: frontend, sicurezza e infrastruttura iniziano prima in attività circoscritte |
| 9. Addizionali | Meccanismo ulteriore da precisare, Kubernetes/Minikube e servizio terzo A03 da scegliere | Pianificazione distinta dopo un nucleo stabile; outbox/SAGA come plus esplicitamente concordati |
| 10. Preparazione finale | Percorsi, fallimenti, documenti e presentazione coerenti; entrambi sanno spiegare e dimostrare il progetto | Evidenze reali e discussione; l'obiettivo di voto non è una garanzia |

Le fasi 3-8 seguono il percorso T02-T07 della roadmap; le attività esecutive ulteriori saranno scomposte e assegnate nel registro.

## Lavori trasversali e parallelismo
- Sicurezza: configurazione e confine degli endpoint dal bootstrap; autorizzazioni in ogni feature; Keycloak e provider esterni integrati prima della demo finale.
- Frontend: scegliere il framework e avviare un task quando i primi contratti sono stabili, anche in parallelo alle fasi backend successive.
- Infrastruttura: aggiungere Compose, PostgreSQL, broker, identity provider e Nginx nei rispettivi task, con risorse e versioni riproducibili.
- Contratti, migrazioni, documentazione e test: accompagnano ogni incremento; Postman accompagna le API effettivamente disponibili.
- Kafka, Redis e altri argomenti del corso: esercizi separati e riproducibili quando non rientrano nel flusso principale, senza aggiungerli come dipendenze prive di motivazione.

Parallelismo solo con confini e contratti concordati, branch e checkout distinti. Chi esegue il task lo coordina; l'altro revisiona.

## Passo immediato: inventario di ciascuna macchina
Scopo: sapere che cosa è disponibile prima di scegliere installazioni e configurazioni.
Ambito: rilievo locale e report; non si crea ancora il servizio Spring e non si installa automaticamente l'intero stack.
Operazioni della persona: aprire il clone aggiornato in IDE, rendere disponibile l'ambiente locale a Codex e indicare la propria sottoattività.
Risultati: docs/environments/federico.md e docs/environments/davide.md, con versioni, comandi realmente eseguiti, assenze e problemi.
Schede: [Federico](tasks/TSK-01-FE-ambiente.md), [Davide](tasks/TSK-01-DA-ambiente.md).
Ragionamento consigliato: medio per il rilievo; alto solo se emerge una verifica di compatibilità o una discrepanza che richiede analisi.
Dopo i report: revisione reciproca, confronto delle versioni e chiusura comune; poi assegnazione di TSK-02.

## Passaggi manuali futuri
Non sono tutti necessari oggi. Verranno spiegati nel task pertinente:
- Installazioni o correzioni locali, dopo aver rilevato che cosa manca.
- Accettazione invito GitHub, identità Git e accesso al clone.
- Configurazione dei provider Google/GitHub e segreti locali per il login esterno.
- Importazione ed esecuzione delle collection Postman e uso delle interfacce di ispezione.
- Verifica sull'altra macchina, revisione delle PR e prova del deploy.
