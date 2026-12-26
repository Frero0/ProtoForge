import { vi } from 'vitest';
import { User } from 'oidc-client-ts';
import type { Session } from '../auth/SessionContext';
// Token finto: solo il segmento centrale è leggibile, come fa il menu.
export function fakeToken(roles?: string[]) {
  return `test.${btoa(JSON.stringify(roles ? { realm_access: { roles } } : {}))}.test`;
}
export function fakeSession({ status = 'authenticated', roles, expiresAt, state, renewal = 'regular' }:
  { status?: Session['status']; roles?: string[]; expiresAt?: number; state?: unknown; renewal?: Session['renewal'] } = {}): Session {
  const access = fakeToken(roles);
  return { status, user: status === 'authenticated' ? new User({ access_token: access, token_type: 'Bearer', userState: state,
    ...(expiresAt === undefined ? {} : { expires_at: expiresAt }),
    profile: { sub: 'demo', name: 'Persona demo', iss: 'local', aud: 'client', exp: 9999999999, iat: 0 } }) : null,
    message: '', token: () => access, login: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined), expire: vi.fn().mockResolvedValue(undefined),
    renewal, renew: vi.fn().mockResolvedValue('renewed') };
}
