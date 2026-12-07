import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': new URL('./src', import.meta.url).pathname,
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/data/lexicon/l1_')) return 'lexicon-l1';
          if (id.includes('/data/lexicon/l2_') || id.includes('/data/lexicon/l3_')) return 'lexicon-l2-l3';
          if (id.includes('/data/lexicon/l4_')) return 'lexicon-l4';
          if (id.includes('/data/lexicon/')) return 'lexicon-l5-l6';
          if (id.includes('node_modules/lucide-react')) return 'icons';
          if (id.includes('node_modules/')) return 'vendor';
        },
      },
    },
  },
});
