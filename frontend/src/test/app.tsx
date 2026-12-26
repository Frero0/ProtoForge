import { StrictMode } from 'react';
import { act, render } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { vi } from 'vitest';
import { App } from '../App';
import { SessionContext, type Session } from '../auth/SessionContext';
import type { Plant } from './plant';
import { fakeSession } from './session';
/** Rende osservabile lo stato di navigazione, che l'interfaccia non mostra. */
const LocationState = () => <output data-testid="location-state" hidden>{JSON.stringify(useLocation().state)}</output>;
/** L'applicazione intera, in StrictMode come in sviluppo, sul trasporto simulato. */
export function openApp(path: string, plant: Plant, value: Session = fakeSession(), state?: unknown) {
  vi.stubGlobal('fetch', plant.transport);
  return { value, ...render(<StrictMode><SessionContext.Provider value={value}><MemoryRouter initialEntries={[state === undefined ? path : { pathname: path, state }]}><App /><LocationState /></MemoryRouter></SessionContext.Provider></StrictMode>) };
}
/** Fa avanzare i tempi simulati e le promesse in attesa. */
export const pass = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
