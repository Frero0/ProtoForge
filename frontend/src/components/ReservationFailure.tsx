import { ApiError, errorMessage } from '../api/client';
import styles from '../pages/WorkOrders.module.css';
const messages: Record<string, string> = {
  IDEMPOTENCY_KEY_REUSED: 'La chiave è già associata a un’altra commessa. Puoi inviare una nuova richiesta esplicita.',
  RESERVATION_NOT_ACTIVE: 'La riserva non è attiva. Rileggi il tentativo prima di scegliere un’altra azione.',
  DEMAND_NOT_DEFINED: 'Il fabbisogno non è definito per questa specifica e revisione.',
  DEMAND_OUT_OF_RANGE: 'Il fabbisogno supera i limiti ammessi.',
  ORDER_NOT_FOUND: 'Commessa non trovata.', REQUEST_NOT_FOUND: 'Tentativo non trovato o non associato a questa commessa.',
  VALIDATION_ERROR: 'Richiesta non valida.', UNSUPPORTED_MEDIA_TYPE: 'Formato della richiesta non supportato.',
  DATABASE_UNAVAILABLE: 'Il database di Produzione è temporaneamente indisponibile.',
};
export function ReservationFailure({ error }: { error: unknown }) {
  const apiError = error instanceof ApiError ? error : null;
  const message = apiError ? messages[apiError.code ?? ''] ?? errorMessage(apiError, 'Produzione')
    : 'Memoria locale non disponibile o dati della riserva non validi. Conserva il collegamento al tentativo.';
  return <div role="alert" className={styles.error}><h2>{apiError?.outcomeUnconfirmed ? 'Esito incerto' : 'Operazione non riuscita'}</h2>
    <p>{message}</p>{apiError?.outcomeUnconfirmed && <p>Non è possibile confermare la riserva o il rilascio. La chiave viene conservata. Nessun comando viene ripetuto automaticamente. Se il tentativo è noto, rileggilo prima di ripetere un comando.</p>}
    {apiError?.status !== undefined && <p>HTTP {apiError.status}</p>}
  </div>;
}
