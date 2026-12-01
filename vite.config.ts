import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Local-first: the only network call the app ever makes is licence activation
// in the sold build. In dev, /api/licenses is proxied straight to Lemon Squeezy
// (in production the Cloudflare Pages Function in functions/ does this).
export default defineConfig({
  plugins: [react()],
  server: {
    host: 'localhost',
    port: 5173,
    proxy: {
      '/api/licenses': {
        target: 'https://api.lemonsqueezy.com',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/licenses/, '/v1/licenses'),
      },
    },
  },
  preview: { host: 'localhost', port: 4173 },
  build: { target: 'es2020', sourcemap: false },
});
