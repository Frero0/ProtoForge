import { afterEach, describe, expect, it } from 'vitest';
import { createUserManager, displayIdentity, returnPath } from './oidc';
afterEach(() => { localStorage.clear(); sessionStorage.clear(); });
describe('confine OIDC', () => {
  it('conserva User soltanto in memoria ; il rinnovo e l’uscita li guida l’applicazione, che revoca il solo refresh token', async () => {
    const manager = createUserManager();
    await manager.settings.userStore.set('test-user', 'test-only-token');
    expect(await manager.settings.userStore.get('test-user')).toBe('test-only-token');
    expect(localStorage.length).toBe(0); expect(sessionStorage.length).toBe(0);
    expect(manager.settings.automaticSilentRenew).toBe(false); expect(manager.settings.revokeTokensOnSignout).toBe(false); expect(manager.settings.revokeTokenTypes).toEqual(['refresh_token']);
    expect(manager.settings.disablePKCE).toBe(false);
    expect(manager.settings.redirect_uri).toBe('http://localhost:5173/auth/callback');
    expect(manager.settings.post_logout_redirect_uri).toBe('http://localhost:5173/');
  });
  it('mantiene lo stato del redirect nel default persistente della libreria', async () => {
    const manager = createUserManager(); await manager.settings.stateStore.set('test-state', 'test-correlation');
    expect(localStorage.getItem('oidc.test-state')).toBe('test-correlation'); expect(sessionStorage.length).toBe(0);
  });
  it('non accetta destinazioni esterne dal ritorno del login', () => {
    expect(returnPath({ returnTo: 'https://external.invalid' })).toBe('/');
  });
  it('mostra il ruolo dal claim e non lo deduce dal nome', () => {
    const jwt = `test.${btoa(JSON.stringify({ realm_access: { roles: ['production'] } }))}.test`;
    expect(displayIdentity(jwt, { name: 'Demo' })).toEqual({ name: 'Demo', role: 'Produzione' });
    expect(displayIdentity('invalid', { name: 'production-demo' }).role).toBe('Nessun ruolo che apre le pagine');
  });
});


describe('allowlist del ritorno alle pagine di commessa', () => {
  it.each(['/diagnostica', '/commesse', '/commesse/nuova', '/commesse/1e230650-4da9-4c06-9647-f41fd5062001'])(
    'accetta soltanto un percorso interno esatto: %s', path => expect(returnPath({ returnTo: path })).toBe(path));
  it.each(['https://localhost:5173/commesse', 'http://localhost:5173/commesse', '//localhost:5173/commesse',
    '\\external.invalid', '/commesse\\nuova', '/commesse/%6euova', '/%63ommesse', '/commesse/%252f',
    '/commesse/../diagnostica', '/commesse/', '/commesse/UUID', '/commesse/nuova?x=1', '/commesse#x', '/auth/callback',
    '/commesse/1e230650-4da9-4c06-9647-f41fd5062001/extra', '/commesse/1e230650-4da9-4c06-9647-f41fd5062001\n',
    ' /commesse', null, 42])('rifiuta destinazioni estranee o codificate: %j', path => {
      expect(returnPath({ returnTo: path })).toBe('/');
    });
});
