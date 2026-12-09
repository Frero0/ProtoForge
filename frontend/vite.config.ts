import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: 'localhost', port: 5173, strictPort: true,
    proxy: {
      '^/api/production/': {
        target: 'http://127.0.0.1:8080',
        configure(proxy) {
          proxy.on('error', (_error, _request, response) => {
            if ('writeHead' in response && !response.headersSent) {
              response.writeHead(502, {
                'Content-Type': 'application/json',
                'X-ProtoForge-Proxy-Error': 'unavailable',
              });
              response.end(JSON.stringify({ code: 'PRODUCTION_UNAVAILABLE' }));
            }
          });
        },
      },
    },
  },
  test: { environment: 'jsdom', setupFiles: './src/test/setup.ts', restoreMocks: true,
    environmentOptions: { jsdom: { url: 'http://localhost:5173/' } }, maxWorkers: 2 },
});
