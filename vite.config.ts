import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Local-first: no proxies, no external services. Dev server binds to localhost only.
export default defineConfig({
  plugins: [react()],
  server: { host: 'localhost', port: 5173 },
  preview: { host: 'localhost', port: 4173 },
  build: { target: 'es2020', sourcemap: false },
});
