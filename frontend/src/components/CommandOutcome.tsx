import { useEffect, useRef, type ReactNode } from 'react';
import { ApiError, type ServiceName } from '../api/client';
import { useSession } from '../auth/SessionContext';
import type { CommandView } from '../commands/useCommand';
import { AfterLogin } from './AfterLogin';
import { ProblemBody } from './ServiceFailure';
import styles from '../pages/WorkOrders.module.css';
/** Esito dell'ultimo comando. `children` compare solo dopo un esito confermato; `state` è l'ultima lettura riuscita. */
export function CommandOutcome<S, R>({ view, service, state, children }: { view: CommandView<S, R>; service: ServiceName; state?: S; children?: ReactNode }) {
  const { command, outcome, stage, repeat } = view;
  const live = useSession().status === 'authenticated';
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
  const superseded = outcome.kind === 'refused' && outcome.error instanceof ApiError && outcome.error.code === 'OPERATION_CHANGED';
  const titles = { refused: 'Non eseguito', repeatable: 'Esito incerto', changed: 'La situazione è cambiata', uncertain: 'Esito incerto' };
  return <div ref={box} tabIndex={-1} role="alert" className={outcome.kind === 'refused' ? styles.error : styles.warning}>
    <h2>{titles[outcome.kind]}: {command.name}</h2><ProblemBody error={outcome.error} service={service} context={command.problem} />
    {superseded && <p>{(state !== undefined && command.changes?.(state)) || 'Che cosa è cambiato compare qui dopo la rilettura del piano. Se non compare, usa Aggiorna.'}</p>}
    {outcome.kind === 'repeatable' && <><p>Dopo una rilettura il comando non risulta registrato e la situazione è quella di partenza.{live && ' Ripeti invia gli stessi dati.'}</p>
      {live ? <button onClick={() => void repeat()}>Ripeti</button> : <AfterLogin />}</>}
    {outcome.kind === 'changed' && <p>Il comando non risulta registrato e la situazione non è più quella di partenza. Controlla quella attuale e decidi di nuovo.</p>}
    {outcome.kind === 'uncertain' && <><p>Non è stato possibile rileggere lo stato: il comando può essere stato registrato oppure no.{live && ' Usa Aggiorna.'} Nessun comando viene ripetuto da solo.</p><AfterLogin /></>}
  </div>;
}
