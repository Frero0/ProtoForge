import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { isOrderId } from '../routing';
import jobs from '../design/assets/card-jobs.svg';
import shared from './Shared.module.css';
import styles from './WorkOrderSearch.module.css';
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
  return <div className={styles.page}>
    <div className={styles.heading}>
      <div>
        <h1>Commesse</h1>
        <p>Apri una commessa esistente oppure creane una nuova.</p>
      </div>
      <Link className={`${shared.primary} ${styles.action}`} to="/commesse/nuova">Nuova commessa</Link>
    </div>
    <section className={styles.card} aria-labelledby="search-title">
      <div className={styles.about}>
        <span className={styles.icon}><img src={jobs} alt="" /></span>
        <h2 id="search-title">Cerca una commessa</h2>
        <p>Usa l’ID ricevuto alla creazione. È riportato anche nel dettaglio della commessa.</p>
      </div>
      <form className={styles.form} onSubmit={search} noValidate>
        <label htmlFor="order-id">ID commessa</label>
        <input ref={input} id="order-id" value={id} onChange={event => { setId(event.target.value); setInvalid(false); }}
          required autoComplete="off" spellCheck={false} aria-invalid={invalid} aria-describedby={invalid ? 'id-help id-error' : 'id-help'} />
        <button className={`${shared.primary} ${styles.action}`} type="submit">Cerca per ID</button>
        <p id="id-help" className={styles.hint}>Inserisci l’UUID completo. La ricerca per codice non è disponibile.</p>
        {invalid && <p id="id-error" className={styles.error} role="alert">ID non valido. Inserisci un UUID completo, senza spazi.</p>}
      </form>
    </section>
  </div>;
}
