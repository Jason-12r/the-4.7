import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    strictPort: false,
    proxy: {
      '/api': 'http://localhost:12347',
      '/health': 'http://localhost:12347'
    }
  }
});

