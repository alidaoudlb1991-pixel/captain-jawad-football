import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        // Round 55: three and cannon-es ship as their own files so the game code stays a small, fast-download chunk
        manualChunks: { three: ['three'], cannon: ['cannon-es'] },
      },
    },
  },
});
