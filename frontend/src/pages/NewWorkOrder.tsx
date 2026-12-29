import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError } from '../api/client';
import { useProductionApi } from '../api/useApi';
import { useSession } from '../auth/SessionContext';
import { createWorkOrder } from '../api/workOrders';
import { ApiFailure } from '../components/ApiFailure';
import { emptyOrderForm, fieldLabels, orderFields, validateOrderForm, type FieldErrors, type OrderField } from '../workOrders/model';
import shared from './Shared.module.css';
import styles from './NewWorkOrder.module.css';
const fieldHelp: Record<OrderField, { hint: string; placeholder: string; numeric?: boolean }> = {
  code: { hint: 'Da 1 a 32 caratteri: maiuscole ASCII, cifre e trattini. Inizia con una lettera o cifra.', placeholder: 'PF-026' },
  quantity: { hint: 'Intero da 1 a 2147483647, senza decimali o esponenti.', placeholder: '20', numeric: true },
  specificationId: { hint: 'Da 1 a 64 caratteri: maiuscole ASCII, cifre e trattini. Inizia con una lettera o cifra.', placeholder: 'SPEC-DEMO-026' },
  specificationRevision: { hint: 'Intero da 1 a 2147483647, senza decimali o esponenti.', placeholder: '1', numeric: true },
  quoteId: { hint: 'Da 1 a 64 caratteri: maiuscole ASCII, cifre e trattini. Inizia con una lettera o cifra.', placeholder: 'QUOTE-DEMO-026' },
};
const groups: { id: string; title: string; description: string; fields: OrderField[] }[] = [
  { id: 'order-data', title: 'Dati della commessa', description: 'Il codice che la identifica e il numero di pezzi da produrre.', fields: ['code', 'quantity'] },
  { id: 'order-references', title: 'Riferimenti tecnici e commerciali', description: 'La specifica approvata, con la sua revisione, e il preventivo accettato.',
    fields: ['specificationId', 'specificationRevision', 'quoteId'] },
];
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
  return <div className={styles.page}>
    <div className={styles.heading}>
      <div>
        <h1>Nuova commessa</h1>
        <p>Compila i dati e i riferimenti. Tutti i campi sono obbligatori.</p>
      </div>
      <Link className={styles.back} to="/commesse">Torna alla ricerca</Link>
    </div>
    <form className={`${styles.card} ${styles.form}`} onSubmit={event => void submit(event)} noValidate aria-busy={submitting}>
      {groups.map(group => <fieldset key={group.id} className={styles.group} disabled={submitting} aria-labelledby={group.id}>
        <div className={styles.about}>
          <h2 id={group.id}>{group.title}</h2>
          <p>{group.description}</p>
        </div>
        <div className={styles.fields}>
          {group.fields.map(field => <div key={field} className={styles.field}>
            <label htmlFor={field}>{fieldLabels[field]}</label>
            <input id={field} ref={element => { inputs.current[field] = element; }} required type="text"
              inputMode={fieldHelp[field].numeric ? 'numeric' : 'text'} autoComplete="off" autoCapitalize="off" spellCheck={false}
              value={form[field]} placeholder={fieldHelp[field].placeholder} aria-invalid={!!errors[field]}
              aria-describedby={`${field}-help${errors[field] ? ` ${field}-error` : ''}`}
              onChange={event => setForm(previous => ({ ...previous, [field]: event.target.value }))} />
            <p className={styles.hint} id={`${field}-help`}>{fieldHelp[field].hint}</p>
            {errors[field] && <p className={styles.error} id={`${field}-error`}>{errors[field]}</p>}
          </div>)}
        </div>
      </fieldset>)}
      {(savedId || failure) && <div className={styles.feedback}>
        {savedId && <div className={styles.success} role="status"><h2>Commessa salvata</h2><p>ID: <code>{savedId}</code>. Dopo l’accesso apri il <Link to={`/commesse/${savedId}`}>dettaglio</Link>.</p></div>}
        {failure && <ApiFailure error={failure} />}
      </div>}
      <div className={styles.submit}>
        <div className={styles.notes}>
          <p className={styles.hint}>I valori vengono inviati come inseriti, senza correzioni automatiche. Resta su questa pagina fino all’esito dell’invio.</p>
          {submitting && <p role="status">Invio in corso. Attendi la risposta prima di lasciare la pagina.</p>}
        </div>
        <button className={`${shared.primary} ${styles.action}`} disabled={submitting || !!savedId} type="submit">{submitting ? 'Invio in corso…' : 'Crea commessa'}</button>
      </div>
    </form>
  </div>;
}
