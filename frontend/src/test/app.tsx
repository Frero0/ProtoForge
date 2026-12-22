import { StrictMode } from 'react';
import { act, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { App } from '../App';
import { SessionContext, type Session } from '../auth/SessionContext';
import type { Plant } from './plant';
import { fakeSession } from './session';
/** L'applicazione intera, in StrictMode come in sviluppo, sul trasporto simulato. */
export function openApp(path: string, plant: Plant, value: Session = fakeSession()) {
  vi.stubGlobal('fetch', plant.transport);
  return { value, ...render(<StrictMode><SessionContext.Provider value={value}><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></SessionContext.Provider></StrictMode>) };
}
/** Fa avanzare i tempi simulati e le promesse in attesa. */
export const pass = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
