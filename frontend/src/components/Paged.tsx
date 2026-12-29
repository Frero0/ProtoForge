import { useState, type ReactNode, type Ref } from 'react';
import styles from '../pages/WorkOrders.module.css';
export const pageSize = 20;
/**
 * Elenco a pagine: la pagina scelta resta la stessa quando una rilettura aggiunge elementi. Se `followed` è in un'altra pagina,
 * `aside` compare prima o dopo l'elenco, dal lato in cui si trova. `pages` riceve il focus quando l'elemento non è mostrato.
 */
export function Paged<T>({ items, label, render, followed, aside, pages }:
  { items: T[]; label: string; render: (item: T) => ReactNode; followed?: T; aside?: ReactNode; pages?: Ref<HTMLElement> }) {
  const [chosen, setChosen] = useState(0);
  const last = Math.max(0, Math.ceil(items.length / pageSize) - 1); const page = Math.min(chosen, last);
  const index = followed === undefined ? -1 : items.indexOf(followed); const side = index < 0 ? 0 : Math.floor(index / pageSize) - page;
  return <>{side < 0 && aside}<ul className={styles.list} aria-label={label}>{items.slice(page * pageSize, (page + 1) * pageSize).map(render)}</ul>{side > 0 && aside}
    {last > 0 && <nav ref={pages} tabIndex={pages ? -1 : undefined} className={styles.actions} aria-label={`Pagine: ${label}`}>
      <button className={styles.quiet} disabled={page === 0} onClick={() => setChosen(page - 1)}>Precedente</button>
      <span>Pagina {page + 1} di {last + 1}</span>
      <button className={styles.quiet} disabled={page === last} onClick={() => setChosen(page + 1)}>Successiva</button></nav>}</>;
}
