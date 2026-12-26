import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { AuthProvider } from 'react-oidc-context';
import { createUserManager, cleanCallbackUrl } from './auth/oidc';
import { signedOut } from './auth/signedOut';
import { SessionProvider } from './auth/SessionProvider';
import { App } from './App';
const manager = createUserManager();
void manager.clearStaleState().catch(() => undefined);
createRoot(document.getElementById('root')!).render(<StrictMode>
  <AuthProvider userManager={manager} skipSigninCallback={window.location.pathname !== '/auth/callback'}
    onSigninCallback={cleanCallbackUrl}
    matchSignoutCallback={() => window.location.pathname === '/' && new URLSearchParams(window.location.search).has('state')}
    onSignoutCallback={() => { cleanCallbackUrl(); signedOut.confirm(); }}>
    <SessionProvider manager={manager}><BrowserRouter><App /></BrowserRouter></SessionProvider>
  </AuthProvider>
</StrictMode>);
