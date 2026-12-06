import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Génère sw.js avec la liste des fichiers à mettre en cache (hors ligne).
function serviceWorker(): Plugin {
  return {
    name: 'sw-precache',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const files = Object.keys(bundle).map((f) => './' + f);
      const assets = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png', ...files.filter((f) => f !== './index.html')];
      const version = Date.now().toString(36);
      const tpl = readFileSync(resolve(__dirname, 'src/sw-template.js'), 'utf8');
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: tpl.replace('__VERSION__', version).replace('__ASSETS__', JSON.stringify(assets)) });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [preact(), serviceWorker()],
  test: { include: ['tests/**/*.test.ts'] },
} as never);
