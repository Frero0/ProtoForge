import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import type { ProxyOptions } from 'vite';

// Il codice nel corpo aiuta solo la diagnosi: il client riconosce l'intestazione.
function service(target: string, code: string): ProxyOptions {
  return {
    target,
    configure(proxy) {
      proxy.on('error', (_error, _request, response) => {
        if ('writeHead' in response && !response.headersSent) {
          response.writeHead(502, {
            'Content-Type': 'application/json',
            'X-ProtoForge-Proxy-Error': 'unavailable',
          });
          response.end(JSON.stringify({ code }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react()],
  // Ogni asset resta un file: la Content-Security-Policy dell'immagine pubblicata blocca gli indirizzi data:, che Vite
  // userebbe per i file sotto i 4 KB, come le icone.
  build: { assetsInlineLimit: 0 },
  server: {
    host: 'localhost', port: 5173, strictPort: true,
    // Solo nei test, che leggono i dati di esempio da contracts/: se Vitest 5.1.2 riprende dalla cache un modulo che li
    // importa, non ne registra il permesso di lettura e Vite li nega («Denied ID»). Sviluppo e build restano su frontend/.
    ...(process.env.VITEST ? { fs: { allow: ['.', '../contracts'] } } : {}),
    proxy: {
      '^/api/production/': service('http://127.0.0.1:8080', 'PRODUCTION_UNAVAILABLE'),
      '^/api/quality/': service('http://127.0.0.1:8082', 'QUALITY_UNAVAILABLE'),
      '^/api/maintenance/': service('http://127.0.0.1:8083', 'MAINTENANCE_UNAVAILABLE'),
    },
  },
  test: { environment: 'jsdom', setupFiles: './src/test/setup.ts', restoreMocks: true,
    environmentOptions: { jsdom: { url: 'http://localhost:5173/' } }, maxWorkers: 2 },
});
