import { defineConfig } from 'vite';

export default defineConfig({
  base: '/minimind/',
  server: { port: 5186, strictPort: true },
  build: { chunkSizeWarningLimit: 1800 },
});
