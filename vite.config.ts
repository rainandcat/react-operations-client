import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig(({ mode, command, isPreview }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_OPERATIONS_');
  const backendMode =
    command === 'serve' && !isPreview && mode !== 'test' && env.VITE_OPERATIONS_API === 'true';
  const pfx = process.env.OPERATIONS_DEV_TLS_PFX;

  if (backendMode && !pfx) {
    throw new Error('Set OPERATIONS_DEV_TLS_PFX to a localhost development certificate.');
  }

  return {
    server: backendMode
      ? {
          https: { pfx: readFileSync(pfx!), passphrase: process.env.OPERATIONS_DEV_TLS_PASSWORD },
          proxy: {
            '/api': {
              target: env.VITE_OPERATIONS_PROXY_TARGET || 'http://127.0.0.1:5080',
              xfwd: true
            }
          }
        }
      : undefined,
    plugins: [react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    }
  };
});
