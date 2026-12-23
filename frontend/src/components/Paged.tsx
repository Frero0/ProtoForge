import { useState, type ReactNode } from 'react';
import styles from '../pages/WorkOrders.module.css';
export const pageSize = 20;
/** Elenco a pagine: la pagina scelta resta la stessa quando una rilettura aggiunge elementi. */
export function Paged<T>({ items, label, render }: { items: T[]; label: string; render: (item: T) => ReactNode }) {
  const [chosen, setChosen] = useState(0);
  const last = Math.max(0, Math.ceil(items.length / pageSize) - 1); const page = Math.min(chosen, last);
  return <><ul className={styles.list} aria-label={label}>{items.slice(page * pageSize, (page + 1) * pageSize).map(render)}</ul>
    {last > 0 && <nav className={styles.actions} aria-label={`Pagine: ${label}`}>
      <button className={styles.quiet} disabled={page === 0} onClick={() => setChosen(page - 1)}>Precedente</button>
      <span>Pagina {page + 1} di {last + 1}</span>
      <button className={styles.quiet} disabled={page === last} onClick={() => setChosen(page + 1)}>Successiva</button></nav>}</>;
}
