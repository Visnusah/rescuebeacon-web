import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Next to the mobile app, both share its Firebase config. In a clone of this repository alone,
// the config comes from .env.local here.
const mobileDir = fileURLToPath(new URL('../mobile', import.meta.url));
const ownDir = fileURLToPath(new URL('.', import.meta.url));
const envDir = existsSync(`${mobileDir}/.env.local`) ? mobileDir : ownDir;

export default defineConfig(({ command, mode }) => {
  // Demo sign-in exists only in `vite --mode demo`; a build can never contain it.
  const demo = command === 'serve' && mode === 'demo';
  return {
    plugins: [react(), tailwindcss()],
    envDir,
    envPrefix: ['VITE_', 'EXPO_PUBLIC_FIREBASE_'],
    define: { __DEMO__: JSON.stringify(demo) },
    server: {
      port: 5173,
      strictPort: true,
      proxy: { '/v1': { target: `http://127.0.0.1:${demo ? 4100 : 4000}` } },
    },
    build: { chunkSizeWarningLimit: 700 },
  };
});
