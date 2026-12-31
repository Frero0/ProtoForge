import { useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import styles from '../pages/WorkOrders.module.css';
export const pageSize = 20;
/**
 * Elenco a pagine: la pagina scelta resta la stessa quando una rilettura aggiunge elementi. Se `followed` è in un'altra pagina,
 * `aside` compare prima o dopo l'elenco, dal lato in cui si trova. `pages` riceve il focus quando l'elemento non è mostrato.
 * Se il pulsante con il focus si disattiva o sparisce, il focus passa all'indicazione della pagina o, senza più pagine, all'elenco:
 * non al pulsante opposto, che un altro Invio attiverebbe tornando indietro. La pagina scorre fin lì solo se l'ha cambiata la persona.
 */
export function Paged<T>({ items, label, render, followed, aside, pages }:
  { items: T[]; label: string; render: (item: T) => ReactNode; followed?: T; aside?: ReactNode; pages?: Ref<HTMLElement> }) {
  const [chosen, setChosen] = useState(0);
  const last = Math.max(0, Math.ceil(items.length / pageSize) - 1); const page = Math.min(chosen, last);
  const index = followed === undefined ? -1 : items.indexOf(followed); const side = index < 0 ? 0 : Math.floor(index / pageSize) - page;
  const list = useRef<HTMLUListElement>(null); const position = useRef<HTMLSpanElement>(null); const held = useRef(false);
  const turned = useRef(false); const turn = (to: number) => { turned.current = true; setChosen(to); };
  useLayoutEffect(() => {
    const reveal = turned.current; turned.current = false; const active = document.activeElement;
    if (!held.current || (active !== document.body && !active?.matches(':disabled'))) return;
    held.current = false; const place = position.current ?? list.current; if (!place) return;
    // Solo ora può ricevere il focus: altrimenti lo prenderebbe anche un clic sul testo.
    place.tabIndex = -1; place.focus({ preventScroll: !reveal });
  });
  return <>{side < 0 && aside}<ul ref={list} className={styles.list} aria-label={label}>{items.slice(page * pageSize, (page + 1) * pageSize).map(render)}</ul>{side > 0 && aside}
    {last > 0 && <nav ref={pages} tabIndex={pages ? -1 : undefined} className={styles.actions} aria-label={`Pagine: ${label}`}
      onFocus={() => { held.current = true; }} onBlur={() => { held.current = false; }}>
      <button className={styles.quiet} disabled={page === 0} onClick={() => turn(page - 1)}>Precedente</button>
      <span ref={position}>Pagina {page + 1} di {last + 1}</span>
      <button className={styles.quiet} disabled={page === last} onClick={() => turn(page + 1)}>Successiva</button></nav>}</>;
}
