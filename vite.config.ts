import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `--mode artifact` builds a single classic (non-module) bundle that is inlined
// into one self-contained HTML page by scripts/build-artifact.mjs. This avoids
// module-script CORS failures in sandboxed / null-origin hosts.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  build:
    mode === 'artifact'
      ? {
          outDir: 'dist-artifact',
          modulePreload: false,
          cssCodeSplit: false,
          rollupOptions: {
            output: { format: 'iife', inlineDynamicImports: true, entryFileNames: 'app.js', assetFileNames: 'app[extname]' },
          },
        }
      : {},
  test: { globals: true, environment: 'node' },
}));
