#!/usr/bin/env node
// Builds the static Yantra page assets from source:
//   yantra-src/yantra.js  -> public/yantra.js        (minified)
//   src/yantra-input.css  -> public/yantra.css       (Tailwind v4, minified)
//   public/yantra.css     -> inlined into public/index.html <style>
// Run: npm run build:yantra          (everything)
//      npm run build:yantra-css      (stylesheet only, --css-only)
//
// Both binaries are resolved from their own package and run through this same
// Node process, so the build never shells out to `npx` and never depends on
// what node_modules/.bin happens to contain:
//   * Tailwind v4 lives in @tailwindcss/cli, whose `tailwindcss` bin name is
//     also claimed by the v3 engine the Next app still uses — which one wins
//     node_modules/.bin/tailwindcss is decided by install order.
//   * terser is a pinned devDependency; `npx terser` would download whatever
//     version is current and the output would drift between machines.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const run = (args) => execFileSync(process.execPath, args, { stdio: 'inherit' });
const pkgDir = (name) => path.dirname(require.resolve(`${name}/package.json`));

const cssOnly = process.argv.includes('--css-only');

const tailwindCli = path.join(pkgDir('@tailwindcss/cli'), require('@tailwindcss/cli/package.json').bin.tailwindcss);
run([tailwindCli, '-i', './src/yantra-input.css', '-o', './public/yantra.css', '--minify']);

if (!cssOnly) {
  const terser = path.join(pkgDir('terser'), 'bin/terser');
  run([terser, './yantra-src/yantra.js', '-c', '-m', '--format', 'comments=false', '-o', './public/yantra.js']);

  const css = readFileSync('./public/yantra.css', 'utf8');
  const html = readFileSync('./public/index.html', 'utf8');
  const STYLE = /<style[^>]*>[\s\S]*?<\/style>/;
  if (!STYLE.test(html)) throw new Error('no <style> block found in public/index.html');
  const next = html.replace(STYLE, () => `<style>${css}</style>`);
  writeFileSync('./public/index.html', next);
  console.log(`inlined ${css.length} bytes of CSS into public/index.html`);
}
