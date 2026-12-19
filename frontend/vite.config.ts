import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Same-origin /api proxy, so no CORS setup is needed.
export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.FRONTEND_PORT) || 5173,
    proxy: {
      '/api': {
        target: `http://backend:${process.env.BACKEND_PORT || 3000}`,
        configure(proxy) {
          proxy.on('proxyReq', (outgoing, incoming) => {
            // Use the socket address so a client cannot supply its own forwarded IP.
            outgoing.setHeader('X-Forwarded-For', incoming.socket.remoteAddress ?? '');
          });
        },
      },
    },
  },
});
