import { defineConfig } from 'vite';

// Le front (Vite) proxifie /api vers le petit backend Express (server/index.ts)
// afin que les clés API (Claude, TTS, Whisper) ne soient jamais exposées au client.
export default defineConfig({
  server: {
    port: 5173,
    proxy: { '/api': { target: 'http://localhost:8787', changeOrigin: true } },
  },
  preview: {
    proxy: { '/api': { target: 'http://localhost:8787', changeOrigin: true } },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 4000,
  },
  optimizeDeps: { exclude: ['@dimforge/rapier3d-compat'] },
});
