import { cpSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

function copyStaticDirs() {
  return {
    name: 'copy-static-dirs',
    closeBundle() {
      for (const dir of ['assets', 'datasets']) {
        const src = resolve(process.cwd(), dir);
        const dest = resolve(process.cwd(), 'dist', dir);
        if (existsSync(src)) {
          cpSync(src, dest, { recursive: true });
        }
      }
    }
  };
}

export default defineConfig({
  base: '/Projet-js-iris-melvin/',
  plugins: [
    tailwindcss({
      // Disable Lightning CSS optimization
      optimize: false
    }),
    copyStaticDirs()
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          globe: ['globe.gl'],
          i18n: ['i18next', 'i18next-browser-languagedetector']
        }
      }
    }
  }
});
