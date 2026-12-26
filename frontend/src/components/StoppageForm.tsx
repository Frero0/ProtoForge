import { useRef, useState, type FormEvent } from 'react';
import { reasonLabels, textLimit, textProblem, type Expected, type StoppageReason } from '../maintenance/model';
import styles from '../pages/WorkOrders.module.css';
/** Numero e tipo fanno parte della bozza: la descrizione di un fermo non diventa mai il lavoro svolto. */
export interface StoppageDraft extends Expected { reason: StoppageReason | ''; text: string }
export const emptyStoppageDraft = ({ kind, number }: Expected): StoppageDraft => ({ kind, number, reason: '', text: '' });
export const sameTarget = (a: Expected | undefined, b: Expected | undefined) => !!a && !!b && a.kind === b.kind && a.number === b.number;
/** Stessa bozza inviata: basta una differenza perché contenga un testo che la persona non ha ancora registrato. */
export const sameDraft = (a: StoppageDraft | undefined, b: StoppageDraft | undefined) => sameTarget(a, b) && a?.reason === b?.reason && a?.text === b?.text;
type Errors = Partial<Record<'reason' | 'text', string>>;
export function checkStoppageDraft({ kind, reason, text }: StoppageDraft): Errors {
  const problem = textProblem(text);
  const texts = { missing: kind === 'stoppage' ? 'Scrivi la descrizione del fermo.' : 'Scrivi il lavoro svolto.', blank: 'Scrivi almeno un carattere oltre a spazi, tabulazioni e a capo.',
    long: `Il testo supera ${textLimit} caratteri.`, unstorable: 'Il testo contiene un carattere che non si può salvare: riscrivilo.' };
  return { ...(kind === 'stoppage' && !reason ? { reason: 'Scegli il motivo.' } : {}), ...(problem ? { text: texts[problem] } : {}) };
}
/** Modulo del fermo o del ripristino: chiede la conferma, non invia. */
export function StoppageForm({ draft, busy, blocked, onChange, onReview }: { draft: StoppageDraft; busy: boolean; blocked: boolean;
  onChange: (draft: StoppageDraft) => void; onReview: (opener: HTMLButtonElement | null) => void }) {
  const [errors, setErrors] = useState<Errors>({}); const form = useRef<HTMLFormElement>(null); const stoppage = draft.kind === 'stoppage';
  const set = (change: Partial<StoppageDraft>) => { setErrors({}); onChange({ ...draft, ...change }); };
  function submit(event: FormEvent) {
    event.preventDefault(); if (busy || blocked) return;
    const found = checkStoppageDraft(draft); setErrors(found); const [first] = Object.keys(found);
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus(); else onReview(form.current?.querySelector<HTMLButtonElement>('[type="submit"]') ?? null);
  }
  return <form ref={form} className={styles.group} onSubmit={submit} noValidate aria-labelledby="stoppage-title"><h2 id="stoppage-title">{stoppage ? 'Fermo' : 'Ripristino del fermo'} {draft.number}</h2>
    {stoppage && <div className={styles.field}><label htmlFor="reason">Motivo</label>
      <select id="reason" name="reason" required value={draft.reason} aria-invalid={!!errors.reason} aria-describedby={errors.reason ? 'reason-error' : undefined} onChange={event => set({ reason: event.target.value as StoppageReason | '' })}>
        <option value="">Scegli…</option>{Object.entries(reasonLabels).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select>
      {errors.reason && <p id="reason-error" className={styles.fieldError}>{errors.reason}</p>}</div>}
    {/* Nessun maxlength: conterebbe due volte i caratteri fuori dal piano di base, come le emoji. */}
    <div className={styles.field}><label htmlFor="text">{stoppage ? 'Descrizione' : 'Lavoro svolto'}</label>
      <textarea id="text" name="text" rows={4} required value={draft.text} aria-invalid={!!errors.text} aria-describedby={`text-help${errors.text ? ' text-error' : ''}`} onChange={event => set({ text: event.target.value })} />
      <p id="text-help" className={styles.hint}>Da 1 a {textLimit} caratteri, ora {[...draft.text].length}. Non inserire dati personali.</p>
      {errors.text && <p id="text-error" className={styles.fieldError}>{errors.text}</p>}</div>
    <div className={styles.actions}><button type="submit" disabled={busy || blocked}>{stoppage ? `Registra il fermo ${draft.number}` : `Registra il ripristino del fermo ${draft.number}`}</button></div></form>;
}
