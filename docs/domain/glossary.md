---
stato: base-progettuale
aggiornato: 2027-01-02
fonti: [SRC-01, SRC-02, SRC-03]
---
# Glossario di dominio

| Termine | Significato nel progetto | Responsabilità |
| --- | --- | --- |
| Commessa | Insieme di pezzi richiesti, riferimento alle specifiche e percorso produttivo | Produzione |
| Lavorazione | Operazione pianificata/eseguita su uno o più pezzi della commessa | Produzione |
| Assegnazione | Scelta di macchina, operatore e finestra temporale per una lavorazione | Produzione |
| Manufatto | Singolo pezzo identificabile, anche quando viene rilavorato | Qualità per conformità; riferimento in Produzione |
| Verifica qualità | Controllo registrato sul pezzo rispetto a criteri e revisione identificabili | Qualità |
| Non conformità | Esito che impedisce di considerare il pezzo accettato | Qualità |
| Rilavorazione | Nuova lavorazione decisa per il medesimo pezzo dopo un esito negativo | Produzione |
| Giacenza | Quantità di materiale governata dal magazzino | Magazzino |
| Prenotazione / riserva | Impegno di una quantità per una commessa | Magazzino |
| Intervento | Attività manutentiva associata al macchinario, registrata nella stessa scheda del fermo | Manutenzione |
| Fermo | Intervallo di indisponibilità manutentiva, numerato per macchina | Manutenzione |
| Ripristino | Ritorno in disponibilità, senza avvio automatico dei lavori | Manutenzione |
| Lavorazione coinvolta / da ripianificare | Lavorazione assegnata a una macchina ferma, finché non viene riassegnata o la macchina non è ripristinata | Produzione |
| Specifica tecnica | Requisiti del pezzo, materiale, tolleranze e revisione | Progettazione, simulata nel verticale |
| Specifica della commessa | Fotografia della specifica tecnica, salvata nella commessa alla creazione e non modificabile. È quella con cui il pezzo è prodotto e verificato | Produzione; Qualità la consulta senza conservarla ([TSK-16](../tasks/TSK-16-comunicazione-grpc.md)) e la mostra nella pagina del pezzo |
| Tolleranza | Scostamento ammesso di una misura rispetto a quella prevista. Oltre, il pezzo è fuori tolleranza | Fa parte della specifica |
| Lotto finito | Lotto in cui tutti i pezzi della commessa sono accettati. Non equivale a una commessa chiusa, comando che oggi non esiste | Qualità |
| Rapporto di collaudo | Documento PDF per uso interno con specifica, verifiche e rilavorazioni completate di un lotto finito. Si rigenera a ogni richiesta e non si conserva ([TSK-18](../tasks/TSK-18-rapporto-collaudo.md)) | Qualità |
| Proiezione | Copia locale di informazioni ricevute da un altro servizio | Servizio consumatore |

I nomi delle directory e delle API possono essere in inglese. Il significato rimane quello definito qui; scegliere un lessico coerente nei contratti.
Macchinario ha viste diverse: capacità e assegnazioni in Produzione, guasti e fermi in Manutenzione. L'anagrafica è di Produzione e Manutenzione la riferisce per ID; le viste non impongono un modello persistente condiviso.
La persona della manutenzione è nominata diversamente nelle versioni delle PR: la differenza non modifica il ruolo.
