import { roleLabels } from '../design/roleLabels';
import { allowedReturnPath } from '../routing';
import { InMemoryWebStorage, Log, UserManager, WebStorageStateStore } from 'oidc-client-ts';

/**
 * In sviluppo valgono gli indirizzi concordati dello stack locale. Nella build si ricava tutto dall'origine della pagina:
 * la stessa immagine funziona a qualunque indirizzo e il ramo di sviluppo non entra nei file compilati.
 */
const addresses = import.meta.env.DEV
  ? { appOrigin: 'http://localhost:5173', issuer: 'http://localhost:8180/realms/protoforge-local', clientId: 'protoforge-frontend-local' }
  : { appOrigin: window.location.origin, issuer: `${window.location.origin}/identity/realms/protoforge`, clientId: 'protoforge-frontend' };
export const { appOrigin, issuer, clientId } = addresses;

export function createUserManager() {
  Log.setLevel(Log.NONE);
  return new UserManager({
    authority: issuer, client_id: clientId,
    redirect_uri: `${appOrigin}/auth/callback`, post_logout_redirect_uri: `${appOrigin}/`,
    response_type: 'code', response_mode: 'query', scope: 'openid profile',
    disablePKCE: false, automaticSilentRenew: false, monitorSession: false,
    loadUserInfo: false,
    // La revoca la chiede l'uscita, prima di chiudere la sessione: se fallisse qui, la libreria non uscirebbe.
    revokeTokensOnSignout: false, revokeTokenTypes: ['refresh_token'],
    userStore: new WebStorageStateStore({ store: new InMemoryWebStorage() }),
    // stateStore resta nel default della libreria: sopravvive al redirect, non contiene User.
    requestTimeoutInSeconds: 5, staleStateAgeInSeconds: 300,
  });
}

export function cleanCallbackUrl() {
  window.history.replaceState(null, '', window.location.pathname);
}

export function returnPath(state: unknown): string {
  return allowedReturnPath(state && typeof state === 'object' && 'returnTo' in state ? state.returnTo : undefined);
}

// Il ruolo informa menu e intestazione: l'autorizzazione rimane nel servizio.
function realmRoles(accessToken: string): string[] {
  try {
    const segment = accessToken.split('.')[1];
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const payload: unknown = JSON.parse(atob(normalized));
    if (payload && typeof payload === 'object' && 'realm_access' in payload) {
      const realm = payload.realm_access;
      if (realm && typeof realm === 'object' && 'roles' in realm && Array.isArray(realm.roles)) {
        return realm.roles.filter((role): role is string => typeof role === 'string');
      }
    }
  } catch { /* Un token illeggibile equivale a nessun ruolo noto. */ }
  return [];
}

const knownRoles = ['maintenance', 'production', 'quality'] as const;
export type Menu = Record<typeof knownRoles[number], boolean>;
export function menuFor(accessToken: string | undefined): Menu {
  // Chi non è ancora entrato vede tutte le voci; chi è entrato, solo quelle dei propri ruoli.
  const roles = accessToken === undefined ? knownRoles : realmRoles(accessToken); const shows = (role: keyof Menu) => roles.includes(role);
  return { maintenance: shows('maintenance'), production: shows('production'), quality: shows('quality') };
}
/** Falso per chi non ha ruoli e per chi ha solo `inventory`, che non apre pagine. */
export const opensPages = (accessToken: string) => Object.values(menuFor(accessToken)).some(Boolean);

export function displayIdentity(accessToken: string, profile: { name?: unknown; preferred_username?: unknown }) {
  const roles = realmRoles(accessToken); const known = knownRoles.filter(role => roles.includes(role));
  const name = typeof profile.name === 'string' ? profile.name
    : typeof profile.preferred_username === 'string' ? profile.preferred_username : 'Utente locale';
  return { name, role: known.map(role => roleLabels[role]).join(', ') || 'Nessun ruolo che apre le pagine' };
}
