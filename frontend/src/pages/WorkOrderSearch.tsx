import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { isOrderId } from '../routing';
import styles from './WorkOrders.module.css';
export function WorkOrderSearch() {
  const [id, setId] = useState('');
  const [invalid, setInvalid] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isOrderId(id)) { setInvalid(true); input.current?.focus(); return; }
    void navigate(`/commesse/${id}`);
  }
  return <section className={styles.page}><h1>Commesse</h1>
    <p>Apri una commessa con l’ID ricevuto alla creazione, oppure inserisci una nuova commessa.</p>
    <Link className="button" to="/commesse/nuova">Nuova commessa</Link>
    <form className={styles.form} onSubmit={search} noValidate>
      <div className={styles.field}><label htmlFor="order-id">ID commessa</label>
        <input ref={input} id="order-id" value={id} onChange={event => { setId(event.target.value); setInvalid(false); }}
          required autoComplete="off" spellCheck={false} aria-invalid={invalid} aria-describedby={invalid ? 'id-help id-error' : 'id-help'} />
        <p id="id-help" className={styles.hint}>Inserisci l’UUID completo. La ricerca per codice non è disponibile.</p>
        {invalid && <p id="id-error" className={styles.fieldError} role="alert">ID non valido. Inserisci un UUID completo, senza spazi.</p>}
      </div>
      <div className={styles.actions}><button type="submit">Cerca per ID</button></div>
    </form>
  </section>;
}
