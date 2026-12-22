import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import type { Reading } from '../reading/useReader';
import { CommandRun, type Command, type Outcome, type Stage } from './CommandRun';
export interface CommandView<S, R> {
  command?: Command<S, R>; outcome?: Outcome<R>; stage?: Stage;
  run: (command: Command<S, R>) => Promise<void>; repeat: () => Promise<void>;
}
// Dopo una risposta o un rifiuto si rilegge; dopo una rilettura completa basta attendere la prossima.
function needsReading<R>(outcome: Outcome<R> | undefined, partial: boolean): boolean {
  if (outcome?.kind === 'refused') return !(outcome.error instanceof ApiError && outcome.error.kind === 'unauthorized');
  if (outcome?.kind === 'confirmed' && outcome.via === 'response') return true;
  return partial && outcome?.kind !== 'uncertain';
}
/** `partial` legge solo ciò che serve a riconoscere l'esito, quando la pagina legge anche altro. */
export function useCommand<S, R>({ data, control }: Pick<Reading<S>, 'data' | 'control'>,
  partial?: (signal: AbortSignal, current: S | undefined) => Promise<S>): CommandView<S, R> {
  const [view, setView] = useState<Pick<CommandView<S, R>, 'command' | 'outcome' | 'stage'>>({});
  const current = useRef<CommandRun<S, R> | null>(null);
  // Guardia sincrona: copre anche due clic prima del prossimo render.
  const active = useRef(false); const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const perform = useCallback(async (run: CommandRun<S, R>, action: () => Promise<void>) => {
    if (active.current) return;
    active.current = true; current.current = run; control.hold();
    try { await action(); }
    finally {
      active.current = false;
      const outcome = run.outcome;
      if (alive.current) {
        if (outcome?.kind === 'confirmed') control.update(state => run.command.apply(state, outcome.result));
        setView({ command: run.command, outcome });
      }
      control.release(needsReading(outcome, !!partial));
    }
  }, [control, partial]);
  const run = useCallback((command: Command<S, R>) => {
    const next = new CommandRun<S, R>(command, asked => control.readDuringCommand(asked, partial),
      stage => { if (alive.current) setView({ command, stage }); });
    return perform(next, () => next.start());
  }, [control, partial, perform]);
  const repeat = useCallback(async () => {
    const run = current.current; if (run) await perform(run, () => run.repeat());
  }, [perform]);
  useEffect(() => {
    const run = current.current;
    if (data !== undefined && run && !active.current && run.observe(data)) setView({ command: run.command, outcome: run.outcome });
  }, [data]);
  return { ...view, run, repeat };
}
