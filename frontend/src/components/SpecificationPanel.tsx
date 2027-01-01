import { useCallback, useEffect, useRef } from 'react';
import { ApiError } from '../api/client';
import { problemText } from '../api/problemText';
import { readSpecification } from '../api/specification';
import { useQualityApi } from '../api/useApi';
import { useSession } from '../auth/SessionContext';
import { useReader, type Reading } from '../reading/useReader';
import type { Specification } from '../specification/model';
import shared from '../pages/Shared.module.css';
import { focusIfLost } from './focus';
import styles from './SpecificationPanel.module.css';
const finished = () => true;
/** La specifica non cambia: una sola lettura automatica, quando il lotto è noto. Poi la chiede solo la persona. */
export function useSpecification(orderId: string, lotKnown: boolean) {
  const api = useQualityApi();
  const read = useCallback((signal: AbortSignal) => readSpecification(api, orderId, signal), [api, orderId]);
  return useReader({ read, periodic: false, once: true, enabled: lotKnown, finished });
}
function Failure({ error }: { error: unknown }) {
  const forbidden = error instanceof ApiError && error.kind === 'forbidden';
  return <><h2 id="specification-title">Specifica non disponibile</h2>
    <p>{problemText(error, 'Qualità').message}{!forbidden && ' La verifica si può registrare anche senza la specifica.'}</p></>;
}
/** Riquadro con uno stato proprio: un suo errore non riguarda pezzo, lotto, modulo o comando in corso. */
export function SpecificationPanel({ reading: { data, error, loading, control } }: { reading: Reading<Specification> }) {
  const live = useSession().status === 'authenticated'; const panel = useRef<HTMLElement>(null);
  // Guardia sincrona: copre anche due clic prima del prossimo render.
  const asked = useRef(false);
  useEffect(() => {
    if (loading || !asked.current) return;
    asked.current = false;
    // Con la specifica «Riprova» sparisce: se aveva il focus passa al riquadro, senza far scorrere la pagina.
    focusIfLost(panel.current, true);
  }, [loading, data, error]);
  const retry = () => { if (asked.current) return; asked.current = true; control.refresh(); };
  // A sessione finita lo dice già l'avviso sopra la pagina.
  const told = !live && error instanceof ApiError && error.kind === 'unauthorized';
  const failed = !data && error !== undefined && !told;
  return <section ref={panel} tabIndex={-1} className={failed ? shared.changed : shared.panel} aria-labelledby="specification-title">
    {failed ? <>
      {/* Un elemento nuovo a ogni esito: l'avviso si annuncia una volta per tentativo, mai durante l'attesa. */}
      {loading ? <div key="waiting"><Failure error={error} /></div> : <div key="failed" role="alert"><Failure error={error} /></div>}
      {/* Durante l'attesa il pulsante non è disabilitato, perché perderebbe il focus. */}
      <div className={styles.again}><button type="button" className={`${shared.secondary} ${styles.retry}`} disabled={!live} aria-disabled={loading || undefined} onClick={retry}>Riprova</button>
        {loading && <p role="status">Lettura in corso…</p>}</div>
    </> : <><h2 id="specification-title">Specifica della commessa</h2>
      {data ? <dl className={styles.values}>
        <div className={styles.tolerances}><dt>Tolleranze</dt><dd>{data.tolerances}</dd></div>
        <div><dt>Materiale</dt><dd>{data.materialCode}</dd></div><div><dt>Titolo</dt><dd>{data.title}</dd></div>
        <div><dt>ID specifica</dt><dd>{data.specificationId}</dd></div><div><dt>Revisione</dt><dd>{data.specificationRevision}</dd></div></dl>
        : <p className={`${shared.hint} ${styles.waiting}`}>{loading && live ? 'Lettura della specifica…' : 'Non ancora letta: serve una sessione valida.'}</p>}</>}
  </section>;
}
