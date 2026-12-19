import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Same-origin /api proxy, so no CORS setup is needed.
export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.FRONTEND_PORT) || 5173,
    proxy: { '/api': `http://backend:${process.env.BACKEND_PORT || 3000}` },
  },
});
