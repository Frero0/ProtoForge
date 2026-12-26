/** Vero dopo un ritorno da Keycloak che conferma l'uscita. Vive quanto la pagina: nulla è salvato nel browser. */
let confirmed = false; const listeners = new Set<() => void>();
export const signedOut = {
  confirm() { confirmed = true; listeners.forEach(listener => listener()); },
  read: () => confirmed,
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
};
