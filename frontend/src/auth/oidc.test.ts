import { afterEach, describe, expect, it } from 'vitest';
import { createUserManager, displayIdentity, returnPath } from './oidc';
afterEach(() => { localStorage.clear(); sessionStorage.clear(); });
describe('confine OIDC', () => {
  it('conserva User soltanto in memoria e non abilita rinnovo o revoca', async () => {
    const manager = createUserManager();
    await manager.settings.userStore.set('test-user', 'test-only-token');
    expect(await manager.settings.userStore.get('test-user')).toBe('test-only-token');
    expect(localStorage.length).toBe(0); expect(sessionStorage.length).toBe(0);
    expect(manager.settings.automaticSilentRenew).toBe(false); expect(manager.settings.revokeTokensOnSignout).toBe(false);
    expect(manager.settings.disablePKCE).toBe(false);
    expect(manager.settings.redirect_uri).toBe('http://localhost:5173/auth/callback');
    expect(manager.settings.post_logout_redirect_uri).toBe('http://localhost:5173/');
  });
  it('mantiene lo stato del redirect nel default persistente della libreria', async () => {
    const manager = createUserManager(); await manager.settings.stateStore.set('test-state', 'test-correlation');
    expect(localStorage.getItem('oidc.test-state')).toBe('test-correlation'); expect(sessionStorage.length).toBe(0);
  });
  it('non accetta destinazioni esterne dal ritorno del login', () => {
    expect(returnPath({ returnTo: 'https://external.invalid' })).toBe('/diagnostica');
  });
  it('mostra il ruolo dal claim e non lo deduce dal nome', () => {
    const jwt = `test.${btoa(JSON.stringify({ realm_access: { roles: ['production'] } }))}.test`;
    expect(displayIdentity(jwt, { name: 'Demo' })).toEqual({ name: 'Demo', role: 'production' });
    expect(displayIdentity('invalid', { name: 'production-demo' }).role).toBe('Nessun ruolo production');
  });
});
