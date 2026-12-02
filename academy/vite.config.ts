import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Fully static: no backend and no network calls. Progress lives in localStorage.
export default defineConfig({
  plugins: [react()],
  server: { host: 'localhost', port: 5174 },
  preview: { host: 'localhost', port: 4174 },
  build: { target: 'es2020', sourcemap: false },
});
