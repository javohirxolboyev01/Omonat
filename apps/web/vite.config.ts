/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const pkg = (name: string) => fileURLToPath(new URL(`../../packages/${name}/src/index.ts`, import.meta.url));

// Workspace packages are consumed as TypeScript source so Vite can tree-shake them.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  envDir: '../..',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@omonat/constants': pkg('constants'),
      '@omonat/validation': pkg('validation'),
      '@omonat/shared-types': pkg('shared-types'),
      '@omonat/api-client': pkg('api-client'),
    },
    dedupe: ['zod', 'react', 'react-dom'],
  },
  server: {
    port: 5173,
    host: true,
    // dev tunnel (Telegram Mini App needs https) + same-origin API
    allowedHosts: ['.trycloudflare.com'],
    proxy: { '/api': { target: 'http://localhost:3000', changeOrigin: true } },
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router'],
          query: ['@tanstack/react-query'],
          i18n: ['i18next', 'react-i18next'],
          forms: ['react-hook-form', '@hookform/resolvers', 'zod'],
        },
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
