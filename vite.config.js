import { defineConfig } from 'vite';

// Tên repo GitHub Pages: https://<user>.github.io/taekwondo-arena/
const BASE = '/taekwondo-arena/';

export default defineConfig(({ command }) => ({
  // Khi chạy dev server vẫn giữ '/', khi build mới dùng base của GitHub Pages
  base: command === 'serve' ? '/' : BASE,
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
  },
  server: { host: '127.0.0.1', port: 5173 },
}));
