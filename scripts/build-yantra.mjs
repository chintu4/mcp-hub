#!/usr/bin/env node
// Builds the static Yantra page assets from source:
//   yantra-src/yantra.js  -> public/yantra.js        (minified)
//   src/yantra-input.css  -> public/yantra.css       (Tailwind, minified)
//   public/yantra.css     -> inlined into public/index.html <style>
// Run: npm run build:yantra
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });

run('npx', ['tailwindcss', '-c', './tailwind.yantra.config.js', '-i', './src/yantra-input.css', '-o', './public/yantra.css', '--minify']);
run('npx', ['terser', './yantra-src/yantra.js', '-c', '-m', '--format', 'comments=false', '-o', './public/yantra.js']);

const css = readFileSync('./public/yantra.css', 'utf8');
const html = readFileSync('./public/index.html', 'utf8');
const STYLE = /<style[^>]*>[\s\S]*?<\/style>/;
if (!STYLE.test(html)) throw new Error('no <style> block found in public/index.html');
const next = html.replace(STYLE, () => `<style>${css}</style>`);
writeFileSync('./public/index.html', next);
console.log(`inlined ${css.length} bytes of CSS into public/index.html`);
