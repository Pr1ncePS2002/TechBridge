import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// vitest types are wired through the test field below
/// <reference types="vitest" />

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  server: {
    port: 5173,
    // dev-only proxy means components can hit `/api/...` without worrying about CORS
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
