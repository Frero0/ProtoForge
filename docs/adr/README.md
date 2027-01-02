# Decisioni architetturali

Un Architecture Decision Record (ADR) conserva il contesto di una scelta, le alternative considerate e le sue conseguenze.

Per una nuova decisione, copiare [il modello](0000-template.md) in un file numerato, ad esempio `0001-organizzazione-repository.md`, e proporlo mediante pull request. Può accettare la decisione uno dei due componenti, secondo la [procedura](../tasks/README.md#revisione-indipendente).

Stati: **Proposta**, **Accettata**, **Superata**. Quando una decisione viene sostituita, conservare il documento e collegare quello nuovo.

Il modello non rappresenta una decisione adottata.

| ADR | Argomento | Stato |
| --- | --- | --- |
| [0001](0001-contesto-e-collaborazione.md) | Contesto condiviso e strumenti | Accettata il 27 novembre 2026 |
| [0002](0002-struttura-backend-proposta.md) | Organizzazione del backend | Accettata il 27 novembre 2026; versioni e parametri aperti espliciti |
| [0003](0003-versioni-bootstrap-proposta.md) | Versioni comuni per il bootstrap | Accettata il 1 dicembre 2026 |
| [0004](0004-persistenza-prima-commessa-proposta.md) | Persistenza, migrazioni e dati simulati della prima commessa | Accettata il 2 dicembre 2026 |
| [0005](0005-riserva-materiali-proposta.md) | Riserva dell'intero fabbisogno, recupero e rilascio | Accettato il 5 dicembre 2026 sulla conferma esplicita di Federico anche per Davide; preparazione approvata e integrata il 6 dicembre tramite PR #14 |
| [0006](0006-base-frontend-proposta.md) | Base React, toolchain, client API e login/uscita Keycloak locali | Accettata il 9 dicembre 2026 da Davide e Federico; conferma di Federico tramite review PR #18 e integrazione della preparazione restano distinte. Prima del merge la registrazione è proposta; Pronta decorre dall’integrazione |
| [0007](0007-pianificazione-lavorazioni-proposta.md) | Pianificazione e completamento delle lavorazioni, anagrafica simulata, blocco del rilascio della riserva, identità dei pezzi | Accettata il 15 dicembre 2026 da Federico e Davide; accordo di Davide nella [review](https://github.com/Frero0/ProtoForge/pull/32#pullrequestreview-6354939265) APPROVED della PR #32 sull'head `336fc7b` |
| [0008](0008-qualita-eventi-proposta.md) | Servizio Qualità, eventi con RabbitMQ, outbox e inbox, rilavorazione, test di contratto | Accettata il 19 dicembre 2026 da Federico e Davide; accordo di Davide nella [review](https://github.com/Frero0/ProtoForge/pull/35#pullrequestreview-6423394727) APPROVED della PR #35 sull'head `0ab39e6` |
| [0009](0009-manutenzione-fermi-proposta.md) | Servizio Manutenzione, fermi e ripristini, disponibilità reale delle macchine, controllo di versione facoltativo | Accettata il 23 dicembre 2026 da Federico |
| [0010](0010-accesso-completo-proposta.md) | Accesso con Google e GitHub, primo accesso senza ruoli, rinnovo, sessione finita e uscita | Accettata il 26 dicembre 2026 da Federico |
| [0011](0011-stack-production-proposta.md) | Ingresso Nginx, HTTPS locale, Keycloak e segreti production, immagini, Compose, memoria, dati e prove; ruolo «operatore» tolto dal disegno | Accettata il 27 dicembre 2026 da Federico |
| [0012](0012-comunicazione-grpc-proposta.md) | Specifica della commessa letta da Qualità in Produzione con gRPC: contratto `.proto`, identità, rete, tempi, guasti e test di contratto | Accettata il 30 dicembre 2026 da Federico |
| [0013](0013-rapporto-collaudo-gotenberg-proposta.md) | Rapporto di collaudo in PDF con Gotenberg, servizio di terze parti self-hosted: proprietario, contenuto, specifica, memoria e limiti accettati | Accettata il 2 gennaio 2027 da Federico |

La data e lo stato nel documento sono autorevoli. Il verbale registra gli esiti; le decisioni tecniche consolidate appartengono agli ADR. Non accettare automaticamente un ADR al termine di un task documentale.
