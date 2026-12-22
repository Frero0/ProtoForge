import { useRef, useState, type FormEvent } from 'react';
import { defectLabels, outcomeLabels, type DefectCode, type InspectionReport, type Outcome } from '../inspections/model';
import styles from '../pages/WorkOrders.module.css';
/** Il numero fa parte della bozza: una verifica compilata per un numero non diventa mai quella successiva. */
export interface Draft { number: number; outcome: Outcome | ''; defectCode: DefectCode | ''; notes: string }
export const emptyDraft = (number: number): Draft => ({ number, outcome: '', defectCode: '', notes: '' });
export const notesLimit = 500;
type Errors = Partial<Record<'outcome' | 'defectCode' | 'notes', string>>;
export function checkDraft({ outcome, defectCode, notes }: Draft): { errors: Errors; report?: InspectionReport } {
  const errors: Errors = {};
  if (!outcome) errors.outcome = 'Scegli l’esito.';
  if (outcome === 'REJECTED' && !defectCode) errors.defectCode = 'Scegli il codice del difetto.';
  // Il contratto conta i caratteri Unicode, non le unità di String.length.
  if ([...notes].length > notesLimit) errors.notes = `Le note superano ${notesLimit} caratteri.`;
  if (!outcome || Object.keys(errors).length) return { errors };
  return { errors, report: { outcome, ...(outcome === 'REJECTED' && defectCode ? { defectCode } : {}), ...(notes.trim() ? { notes } : {}) } };
}
export function InspectionForm({ pieceId, draft, busy, stale, onChange, onSubmit }: { pieceId: string; draft: Draft; busy: boolean; stale: boolean;
  onChange: (draft: Draft) => void; onSubmit: (report: InspectionReport) => void }) {
  const [errors, setErrors] = useState<Errors>({}); const form = useRef<HTMLFormElement>(null);
  const set = (change: Partial<Draft>) => { setErrors({}); onChange({ ...draft, ...change }); };
  function submit(event: FormEvent) {
    event.preventDefault(); if (stale) return;
    const { errors: found, report } = checkDraft(draft); setErrors(found);
    if (report) onSubmit(report); else form.current?.querySelector<HTMLElement>(`[name="${Object.keys(found)[0]}"]`)?.focus();
  }
  return <form ref={form} className={styles.group} onSubmit={submit} noValidate aria-labelledby="inspection-title"><h2 id="inspection-title">Verifica numero {draft.number}</h2>
    <fieldset className={styles.choices} aria-describedby={errors.outcome ? 'outcome-error' : undefined}><legend>Esito</legend>
      {(['ACCEPTED', 'REJECTED'] as const).map(outcome => <label key={outcome} className={styles.choice}>
        <input type="radio" name="outcome" checked={draft.outcome === outcome} onChange={() => set({ outcome })} /><span>{outcome === 'ACCEPTED' ? 'Accettato' : 'Respinto'}</span></label>)}
      {errors.outcome && <p id="outcome-error" className={styles.fieldError}>{errors.outcome}</p>}</fieldset>
    {draft.outcome === 'REJECTED' && <div className={styles.field}><label htmlFor="defect">Codice del difetto</label>
      <select id="defect" name="defectCode" required value={draft.defectCode} aria-invalid={!!errors.defectCode} aria-describedby={errors.defectCode ? 'defect-error' : undefined}
        onChange={event => set({ defectCode: event.target.value as DefectCode | '' })}><option value="">Scegli…</option>
        {Object.entries(defectLabels).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select>
      {errors.defectCode && <p id="defect-error" className={styles.fieldError}>{errors.defectCode}</p>}</div>}
    <div className={styles.field}><label htmlFor="notes">Note (facoltative)</label>
      <textarea id="notes" name="notes" rows={3} value={draft.notes} aria-invalid={!!errors.notes} aria-describedby={`notes-help${errors.notes ? ' notes-error' : ''}`} onChange={event => set({ notes: event.target.value })} />
      <p id="notes-help" className={styles.hint}>Fino a {notesLimit} caratteri, ora {[...draft.notes].length}. Non inserire dati personali.</p>
      {errors.notes && <p id="notes-error" className={styles.fieldError}>{errors.notes}</p>}</div>
    <div className={styles.actions}><button type="submit" disabled={busy || stale}>{draft.outcome ? `Registra ${pieceId} come ${outcomeLabels[draft.outcome]}` : `Registra la verifica di ${pieceId}`}</button></div>
  </form>;
}
