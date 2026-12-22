import { useEffect, useId, useRef, type ReactNode } from 'react';
import styles from '../pages/WorkOrders.module.css';
/** Conferma dei comandi definitivi: il focus parte da Annulla, Esc annulla. */
export function ConfirmBox({ title, confirm, onConfirm, onCancel, children }:
  { title: string; confirm: string; onConfirm: () => void; onCancel: () => void; children: ReactNode }) {
  const cancel = useRef<HTMLButtonElement>(null); const id = useId();
  useEffect(() => cancel.current?.focus(), []);
  return <div role="dialog" aria-labelledby={id} className={styles.group} onKeyDown={event => { if (event.key === 'Escape') onCancel(); }}>
    <h2 id={id}>{title}</h2>{children}
    <div className={styles.actions}><button ref={cancel} onClick={onCancel}>Annulla</button><button onClick={onConfirm}>{confirm}</button></div></div>;
}
