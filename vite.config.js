import { defineConfig } from 'vite';

// Tên repo GitHub Pages: https://<user>.github.io/taekwondo-arena/
const BASE = '/taekwondo-arena/';

export default defineConfig(({ command, isPreview }) => ({
  // Dev server giữ '/'; build và preview dùng base của GitHub Pages
  base: command === 'serve' && !isPreview ? '/' : BASE,
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
  },
  server: { host: '127.0.0.1', port: 5173 },
}));
