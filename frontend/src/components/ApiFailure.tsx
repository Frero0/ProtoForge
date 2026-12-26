import { type ApiError, errorMessage } from '../api/client';
import { AfterLogin } from './AfterLogin';
import styles from '../pages/WorkOrders.module.css';
export function ApiFailure({ error }: { error: ApiError }) {
  let title = 'Richiesta non riuscita';
  let message = errorMessage(error, 'Produzione');
  if (error.outcomeUnconfirmed) {
    title = 'Esito non confermato';
    message = 'Non è possibile confermare il salvataggio. Nessun nuovo invio viene eseguito automaticamente. Un nuovo invio può ricevere 409 perché il codice è già presente. Senza l’ID restituito non è possibile recuperare la commessa tramite codice.';
  } else if (error.kind === 'forbidden') {
    title = 'Accesso negato';
  } else if (error.kind === 'client') {
    switch (error.status) {
      case 400: message = 'Richiesta non valida. Controlla i dati inseriti; il servizio non specifica i campi errati.'; break;
      case 404: title = 'Commessa non trovata'; message = 'Non esiste una commessa con questo ID. Puoi cercare un altro ID.'; break;
      case 409: title = 'Codice già presente'; message = 'Il codice identifica già una commessa. La ricerca per codice non è disponibile: per aprire il dettaglio serve l’ID restituito alla creazione.'; break;
      case 415: message = 'Il servizio non ha accettato il formato della richiesta.'; break;
      case 422: title = 'Prerequisiti non utilizzabili'; message = 'Specifica, revisione, preventivo o quantità non sono utilizzabili insieme. Controlla i riferimenti e la quantità.'; break;
    }
  } else if (error.status === 503 && error.code === 'DATABASE_UNAVAILABLE') {
    title = 'Database non disponibile'; message = 'Il database è temporaneamente indisponibile. Dopo il ripristino puoi ripetere l’operazione.';
  }
  return <div className={styles.error} role="alert"><h2>{title}</h2><p>{message}</p>{error.outcomeUnconfirmed && <AfterLogin />}
    {error.status !== undefined && <p className={styles.meta}>HTTP {error.status}</p>}
  </div>;
}
