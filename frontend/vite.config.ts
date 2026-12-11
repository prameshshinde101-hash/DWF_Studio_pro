import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'studio-entry',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          // The same HTML opens directly from disk or at the server's /studio/ URL.
          const hosted = html.replace(/(src|href)="(favicon\.svg|vendor\/[^"]+|[^"/]+\.(?:png|MP4))"/g, '$1="/$2"');
          return hosted.replace('</head>', '<script type="module" src="/src/studio.ts"></script></head>');
        },
      },
    },
  ],
  server: {
    port: 5173,
    host: "127.0.0.1",
    proxy: {
      '/api': {
        target: process.env.API_PROXY_TARGET || 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
});
