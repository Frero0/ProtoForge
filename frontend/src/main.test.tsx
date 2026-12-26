import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocked = vi.hoisted(() => ({ render: vi.fn(), manager: { clearStaleState: vi.fn().mockResolvedValue(undefined) } }));
vi.mock('react-dom/client', () => ({ createRoot: () => ({ render: mocked.render }) }));
vi.mock('./auth/oidc', async importOriginal => ({
  ...await importOriginal<typeof import('./auth/oidc')>(), createUserManager: () => mocked.manager,
}));
type Callbacks = { userManager: unknown; skipSigninCallback: boolean; onSigninCallback: () => void;
  matchSignoutCallback: () => boolean; onSignoutCallback: () => void };
async function bootstrap(path: string) {
  window.history.replaceState(null, '', path);
  await import('./main');
  const tree = mocked.render.mock.calls[0][0] as ReactElement<{ children: ReactElement<Callbacks> }>;
  return tree.props.children.props;
}
beforeEach(() => { vi.resetModules(); vi.clearAllMocks(); });
describe('collegamento dei callback OIDC all’avvio', () => {
  it('elabora il callback di login e rimuove query e frammento dall’URL', async () => {
    const props = await bootstrap('/auth/callback?code=test-only&state=test-only#fragment');
    expect(props.userManager).toBe(mocked.manager);
    expect(props.skipSigninCallback).toBe(false);
    props.onSigninCallback();
    expect(window.location.href).toBe('http://localhost:5173/auth/callback');
  });
  it.each([['/?state=test-only', true], ['/', false], ['/diagnostica?state=test-only', false]])(
    'riconosce il ritorno di uscita %s: %s', async (path, expected) => {
      const props = await bootstrap(path);
      expect(props.skipSigninCallback).toBe(true);
      expect(props.matchSignoutCallback()).toBe(expected);
    });
  it('ripulisce il ritorno pubblico di uscita senza effettuare un nuovo login', async () => {
    const props = await bootstrap('/?state=test-only#fragment');
    props.onSignoutCallback();
    expect(window.location.href).toBe('http://localhost:5173/');
  });
  it('solo il ritorno di uscita confermato fa comparire l’avviso di uscita', async () => {
    const props = await bootstrap('/?state=test-only'); const { signedOut } = await import('./auth/signedOut');
    props.onSigninCallback(); expect(signedOut.read()).toBe(false); props.onSignoutCallback(); expect(signedOut.read()).toBe(true);
  });
});
