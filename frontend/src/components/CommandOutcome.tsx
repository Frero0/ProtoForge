import { useEffect, useRef, type ReactNode } from 'react';
import type { ServiceName } from '../api/client';
import type { CommandView } from '../commands/useCommand';
import { ProblemBody } from './ServiceFailure';
import styles from '../pages/WorkOrders.module.css';
/** Esito dell'ultimo comando. `children` compare solo dopo un esito confermato. */
export function CommandOutcome<S, R>({ view, service, children }: { view: CommandView<S, R>; service: ServiceName; children?: ReactNode }) {
  const { command, outcome, stage, repeat } = view;
  const box = useRef<HTMLDivElement>(null);
  // Il pulsante usato può essere sparito o disabilitato: il focus si recupera solo se è andato perso.
  useEffect(() => { if (outcome && (document.activeElement === document.body || !document.activeElement)) box.current?.focus(); }, [outcome]);
  if (!command) return null;
  if (!outcome) return <div className={styles.group} role="status"><p>{stage === 'checking'
    ? `Esito incerto: ${command.name}. Rilettura dello stato in corso…` : `Invio in corso: ${command.name}…`}</p></div>;
  if (outcome.kind === 'confirmed') {
    const warning = command.intervention?.(outcome.result);
    return <div ref={box} tabIndex={-1} role={warning ? 'alert' : 'status'} className={warning ? styles.warning : styles.success}>
      <h2>{outcome.via === 'reading' ? 'Risulta registrato' : outcome.replay ? 'Già registrato' : 'Registrato'}</h2>
      <p>{command.confirmation(outcome.result, outcome.replay)}</p>
      {warning && <p><strong>Registrato, ma un’altra persona è intervenuta nel frattempo.</strong> {warning}</p>}{children}</div>;
  }
  const titles = { refused: 'Non eseguito', repeatable: 'Esito incerto', changed: 'La situazione è cambiata', uncertain: 'Esito incerto' };
  return <div ref={box} tabIndex={-1} role="alert" className={outcome.kind === 'refused' ? styles.error : styles.warning}>
    <h2>{titles[outcome.kind]}: {command.name}</h2><ProblemBody error={outcome.error} service={service} />
    {outcome.kind === 'repeatable' && <><p>Dopo una rilettura il comando non risulta registrato e la situazione è quella di partenza. Ripeti invia gli stessi dati.</p>
      <button onClick={() => void repeat()}>Ripeti</button></>}
    {outcome.kind === 'changed' && <p>Il comando non risulta registrato e la situazione non è più quella di partenza. Controlla quella attuale e decidi di nuovo.</p>}
    {outcome.kind === 'uncertain' && <p>Non è stato possibile rileggere lo stato: il comando può essere stato registrato oppure no. Usa Aggiorna. Nessun comando viene ripetuto da solo.</p>}
  </div>;
}
