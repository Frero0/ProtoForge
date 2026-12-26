import { useEffect, useMemo, useRef, useState } from 'react';
import { useTokenExpiry } from '../auth/useTokenExpiry';
import { Reader, type ReaderOptions, type ReaderState } from './Reader';
export interface Reading<T> extends ReaderState<T> {
  expired: boolean;
  control: Pick<Reader<T>, 'refresh' | 'hold' | 'release' | 'readDuringCommand' | 'update'>;
}
/** `read` e `finished` devono essere stabili: quando cambiano, la lettura ricomincia. */
export function useReader<T>({ read, periodic, finished }: Pick<ReaderOptions<T>, 'read' | 'periodic' | 'finished'>): Reading<T> {
  const { expired, isExpired, limit } = useTokenExpiry();
  const [state, setState] = useState<ReaderState<T>>({ loading: true });
  const reader = useRef<Reader<T> | null>(null);
  useEffect(() => {
    const current = new Reader<T>({ read, periodic, finished, expired: isExpired, changed: setState });
    reader.current = current; current.start();
    return () => current.dispose();
  }, [read, periodic, finished, isExpired]);
  // Una nuova scadenza fa partire solo una lettura che era stata saltata.
  useEffect(() => { reader.current?.resume(); }, [limit]);
  const control = useMemo<Reading<T>['control']>(() => ({
    refresh: () => reader.current?.refresh(), hold: () => reader.current?.hold(),
    release: readNow => reader.current?.release(readNow), update: change => reader.current?.update(change),
    readDuringCommand: (asked, custom) => reader.current!.readDuringCommand(asked, custom),
  }), []);
  return { ...state, expired, control };
}
