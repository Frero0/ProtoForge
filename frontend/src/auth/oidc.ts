import { allowedReturnPath } from '../routing';
import { InMemoryWebStorage, Log, UserManager, WebStorageStateStore } from 'oidc-client-ts';

export const appOrigin = 'http://localhost:5173';
export const issuer = 'http://localhost:8180/realms/protoforge-local';

export function createUserManager() {
  Log.setLevel(Log.NONE);
  return new UserManager({
    authority: issuer, client_id: 'protoforge-frontend-local',
    redirect_uri: `${appOrigin}/auth/callback`, post_logout_redirect_uri: `${appOrigin}/`,
    response_type: 'code', response_mode: 'query', scope: 'openid profile',
    disablePKCE: false, automaticSilentRenew: false, monitorSession: false,
    loadUserInfo: false, revokeTokensOnSignout: false,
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

export interface Menu { production: boolean; quality: boolean }
export function menuFor(accessToken: string | undefined): Menu {
  const roles = accessToken ? realmRoles(accessToken) : [];
  const menu = { production: roles.includes('production'), quality: roles.includes('quality') };
  return menu.production || menu.quality ? menu : { production: true, quality: true };
}

export function displayIdentity(accessToken: string, profile: { name?: unknown; preferred_username?: unknown }) {
  const known = realmRoles(accessToken).filter(role => role === 'production' || role === 'quality').sort();
  const name = typeof profile.name === 'string' ? profile.name
    : typeof profile.preferred_username === 'string' ? profile.preferred_username : 'Utente locale';
  return { name, role: known.join(', ') || 'Nessun ruolo production o quality' };
}
