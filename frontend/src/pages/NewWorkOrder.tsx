import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError } from '../api/client';
import { useProductionApi } from '../api/useApi';
import { useSession } from '../auth/SessionContext';
import { createWorkOrder } from '../api/workOrders';
import { ApiFailure } from '../components/ApiFailure';
import { emptyOrderForm, fieldLabels, orderFields, validateOrderForm, type FieldErrors, type OrderField } from '../workOrders/model';
import styles from './WorkOrders.module.css';
const fieldHelp: Record<OrderField, { hint: string; placeholder: string; numeric?: boolean }> = {
  code: { hint: 'Da 1 a 32 caratteri: maiuscole ASCII, cifre e trattini. Inizia con una lettera o cifra.', placeholder: 'PF-026' },
  quantity: { hint: 'Intero da 1 a 2147483647, senza decimali o esponenti.', placeholder: '20', numeric: true },
  specificationId: { hint: 'Da 1 a 64 caratteri: maiuscole ASCII, cifre e trattini. Inizia con una lettera o cifra.', placeholder: 'SPEC-DEMO-026' },
  specificationRevision: { hint: 'Intero da 1 a 2147483647, senza decimali o esponenti.', placeholder: '1', numeric: true },
  quoteId: { hint: 'Da 1 a 64 caratteri: maiuscole ASCII, cifre e trattini. Inizia con una lettera o cifra.', placeholder: 'QUOTE-DEMO-026' },
};
export function NewWorkOrder() {
  const api = useProductionApi();
  const navigate = useNavigate();
  const [form, setForm] = useState({ ...emptyOrderForm });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<ApiError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [savedId, setSavedId] = useState<string>();
  const { status } = useSession(); const live = useRef(true); live.current = status === 'authenticated';
  const inFlight = useRef(false);
  const alive = useRef(true);
  const inputs = useRef<Partial<Record<OrderField, HTMLInputElement | null>>>({});
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // La guardia sincrona copre anche due invii prima del prossimo render.
    if (inFlight.current) return;
    const checked = validateOrderForm(form);
    setErrors(checked.errors); setFailure(null);
    if (!checked.value) {
      const first = orderFields.find(field => checked.errors[field]);
      if (first) inputs.current[first]?.focus();
      return;
    }
    inFlight.current = true; setSubmitting(true);
    try {
      const { order } = await createWorkOrder(api, checked.value);
      // A sessione finita il dettaglio chiederebbe l'accesso: l'ID si mostra qui.
      if (alive.current && !live.current) setSavedId(order.id);
      else if (alive.current) void navigate(`/commesse/${order.id}`, { replace: true, state: { createdId: order.id } });
    } catch (error) {
      if (alive.current) setFailure(error instanceof ApiError ? error : new ApiError('invalid'));
    } finally {
      inFlight.current = false;
      if (alive.current) setSubmitting(false);
    }
  }
  return <section className={styles.page}><h1>Nuova commessa</h1>
    <p>Inserisci codice, quantità e riferimenti a una specifica approvata e a un preventivo accettato. Tutti i campi sono obbligatori.</p>
    <Link to="/commesse">Torna alla ricerca</Link>
    {savedId && <div className={styles.success} role="status"><h2>Commessa salvata</h2><p>ID: <code>{savedId}</code>. Dopo l’accesso apri il <Link to={`/commesse/${savedId}`}>dettaglio</Link>.</p></div>}
    {failure && <ApiFailure error={failure} />}
    <form className={styles.form} onSubmit={event => void submit(event)} noValidate aria-busy={submitting}>
      <fieldset className={styles.fields} disabled={submitting}><legend>Dati della commessa</legend>
        {orderFields.map(field => <div key={field} className={styles.field}>
          <label htmlFor={field}>{fieldLabels[field]}</label>
          <input id={field} ref={element => { inputs.current[field] = element; }} required type="text"
            inputMode={fieldHelp[field].numeric ? 'numeric' : 'text'} autoComplete="off" autoCapitalize="off" spellCheck={false}
            value={form[field]} placeholder={fieldHelp[field].placeholder} aria-invalid={!!errors[field]}
            aria-describedby={`${field}-help${errors[field] ? ` ${field}-error` : ''}`}
            onChange={event => setForm(previous => ({ ...previous, [field]: event.target.value }))} />
          <p className={styles.hint} id={`${field}-help`}>{fieldHelp[field].hint}</p>
          {errors[field] && <p className={styles.fieldError} id={`${field}-error`}>{errors[field]}</p>}
        </div>)}
      </fieldset>
      <p className={styles.hint}>I valori vengono inviati come inseriti, senza correzioni automatiche. Resta su questa pagina fino all’esito dell’invio.</p>
      <div className={styles.actions}><button disabled={submitting || !!savedId} type="submit">{submitting ? 'Invio in corso…' : 'Crea commessa'}</button></div>
      {submitting && <p role="status">Invio in corso. Attendi la risposta prima di lasciare la pagina.</p>}
    </form>
  </section>;
}
