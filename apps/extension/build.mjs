import { build } from 'esbuild';
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('dist', { recursive: true });

await build({
  entryPoints: ['src/popup.ts'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outfile: 'dist/popup.js',
  logLevel: 'info',
});

await build({
  entryPoints: ['src/background.ts'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outfile: 'dist/background.js',
  logLevel: 'info',
});

const manifest = JSON.parse(readFileSync('manifest.json', 'utf8'));
manifest.background.service_worker = 'background.js';
manifest.action.default_popup = 'popup.html';
writeFileSync('dist/manifest.json', JSON.stringify(manifest, null, 2));
copyFileSync('popup.html', 'dist/popup.html');
console.log('built dist/');
