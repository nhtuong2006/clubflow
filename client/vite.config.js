import { defineConfig } from 'vite';

const apiProxy = { '/api': { target: 'http://localhost:3001', changeOrigin: true } };

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy }
});
