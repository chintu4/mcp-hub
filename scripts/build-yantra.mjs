#!/usr/bin/env node
// Builds the static Yantra page assets from source:
//   yantra-src/yantra.js  -> public/yantra.js        (minified)
//   src/yantra-input.css  -> public/yantra.css       (Tailwind v4, minified)
//   public/yantra.css     -> inlined into public/index.html <style>
//   simple-icons (dev)    -> yantra-src/bundled-icons.generated.js
//                            (slug -> path data, then substituted into the
//                             BUNDLED_ICONS declaration in yantra-src/yantra.js)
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
//
// The icon map is generated, never hand-maintained: simple-icons is a
// devDependency and only the path strings for slugs that are actually in
// CATALOG are written out. Nothing from the package reaches public/.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const run = (args) => execFileSync(process.execPath, args, { stdio: "inherit" });
const pkgDir = (name) => path.dirname(require.resolve(`${name}/package.json`));

const cssOnly = process.argv.includes("--css-only");

const ICONS_OUT = "./yantra-src/bundled-icons.generated.js";
const BUNDLED_ICONS_DECL = "const BUNDLED_ICONS = Object.create(null);";

// Catalog slugs are named after the service plus a suffix ('-mcp',
// '-mcp-bridge', '-bridge'), so the simple-icons slug is usually the name
// without the suffix, or without its dashes ('google-forms' -> 'googleforms').
// These are the three catalog names that need an explicit mapping instead.
const ICON_ALIASES = {
  postgres: "postgresql",
  gdrive: "googledrive",
  gcp: "googlecloud",
};

// simple-icons ships its paths at 3-4 decimal places, which is more precision
// than a 16px tile can show. Rounding to one decimal and dropping the
// separators the path grammar lets you omit takes about a third off the bytes;
// arc flags are read as single characters, which is what makes the packed
// `a.683.683 0 00-1.16.126` form safe to rewrite.
function minifyPath(d) {
  const out = [];
  let i = 0;
  let cmd = "";
  let last = "";
  const isDigit = (c) => c >= "0" && c <= "9";
  const push = (token) => {
    if (last && !/[a-zA-Z]/.test(last)) {
      const nextIsDot = token[0] === ".";
      const nextIsSigned = token[0] === "-" || token[0] === "+";
      if (!nextIsSigned) {
        if (nextIsDot) {
          if (!last.includes(".")) out.push(" ");
        } else if (isDigit(token[0])) {
          out.push(" ");
        }
      }
    }
    out.push(token);
    last = token;
  };
  const skipSep = () => {
    while (
      i < d.length &&
      (d[i] === " " || d[i] === "," || d[i] === "\n" || d[i] === "\t" || d[i] === "\r")
    )
      i++;
  };
  const readNumber = () => {
    skipSep();
    const start = i;
    if (d[i] === "+" || d[i] === "-") i++;
    while (i < d.length && isDigit(d[i])) i++;
    if (d[i] === ".") {
      i++;
      while (i < d.length && isDigit(d[i])) i++;
    }
    if (d[i] === "e" || d[i] === "E") return null;
    return d.slice(start, i);
  };
  const round = (token) => {
    const n = Number(token);
    if (!Number.isFinite(n)) return token;
    let t = String(Math.round(n * 10) / 10);
    if (t.startsWith("0.")) t = t.slice(1);
    else if (t.startsWith("-0.")) t = `-${t.slice(2)}`;
    return t;
  };

  while (i < d.length) {
    const c = d[i];
    if (/[a-zA-Z]/.test(c)) {
      cmd = c;
      push(c);
      i++;
      continue;
    }
    if (c === " " || c === "," || c === "\n" || c === "\t" || c === "\r") {
      i++;
      continue;
    }
    if (cmd === "a" || cmd === "A") {
      // rx ry x-axis-rotation large-arc-flag sweep-flag x y
      const rx = readNumber();
      const ry = rx === null ? null : readNumber();
      const rot = ry === null ? null : readNumber();
      if (rx === null || ry === null || rot === null) return null;
      push(round(rx));
      push(round(ry));
      push(round(rot));
      for (let f = 0; f < 2; f++) {
        skipSep();
        const flag = d[i];
        if (flag !== "0" && flag !== "1") return null;
        push(flag);
        i++;
      }
      const x = readNumber();
      const y = x === null ? null : readNumber();
      if (x === null || y === null) return null;
      push(round(x));
      push(round(y));
      continue;
    }
    const token = readNumber();
    if (token === null || token === "") return null;
    push(round(token));
  }
  return out.join("");
}

function catalogSlugs() {
  const src = readFileSync("./yantra-src/yantra.js", "utf8");
  const start = src.indexOf("let CATALOG = [");
  if (start < 0) throw new Error("CATALOG not found in yantra-src/yantra.js");
  const endMatch = src.slice(start).match(/\n\s*\];/);
  if (!endMatch || endMatch.index === undefined)
    throw new Error("end of CATALOG not found in yantra-src/yantra.js");
  const end = start + endMatch.index;
  const slugs = [];
  for (const m of src.slice(start, end).matchAll(/slug:\s*['"]([^'"]+)['"]/g)) slugs.push(m[1]);
  return slugs;
}

function simpleIconSlugFor(catalogSlug, bySlug) {
  const base = catalogSlug.replace(/-mcp-bridge$|-bridge$|-mcp$/, "");
  const first = base.split("-")[0];
  const candidates = [base, base.replace(/-/g, ""), first, ICON_ALIASES[base], ICON_ALIASES[first]];
  for (const c of candidates) if (c && bySlug.has(c)) return c;
  return "";
}

function generateBundledIcons() {
  const simpleIcons = require("simple-icons");
  const icons = Object.values(simpleIcons).filter(
    (i) => i && typeof i.slug === "string" && typeof i.path === "string" && i.path.length > 0,
  );
  const bySlug = new Map(icons.map((i) => [i.slug, i]));

  const slugs = catalogSlugs();
  const mapping = {};
  const paths = new Map();
  for (const slug of slugs) {
    const iconSlug = simpleIconSlugFor(slug, bySlug);
    if (!iconSlug) continue;
    mapping[slug] = iconSlug;
    const raw = bySlug.get(iconSlug).path;
    // Fall back to the original path if a future simple-icons release uses
    // number forms this minifier does not handle (it reports null then).
    paths.set(iconSlug, minifyPath(raw) ?? raw);
  }

  // Sorted output: two builds in a row must produce byte-identical files.
  const sortedPaths = [...paths.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const sortedMapping = Object.entries(mapping).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const indent = "    ";
  const out = [
    `${indent}// GENERATED FILE - do not edit by hand.`,
    `${indent}// Written by scripts/build-yantra.mjs from the simple-icons devDependency:`,
    `${indent}// path data for ${paths.size} brand marks covering ${sortedMapping.length} of the ${slugs.length}`,
    `${indent}// CATALOG slugs. Only these path strings ship; the package itself does not.`,
    `${indent}// simple-icons is single-colour artwork on a 24x24 viewBox, drawn here in`,
    `${indent}// currentColor so it inherits the tile's ink in both themes.`,
    `${indent}const BUNDLED_ICON_PATHS = {`,
    ...sortedPaths.map(([k, v]) => `${indent}  ${JSON.stringify(k)}: ${JSON.stringify(v)},`),
    `${indent}};`,
    `${indent}const BUNDLED_ICON_SLUGS = {`,
    ...sortedMapping.map(([k, v]) => `${indent}  ${JSON.stringify(k)}: ${JSON.stringify(v)},`),
    `${indent}};`,
    `${indent}const BUNDLED_ICONS = (() => {`,
    `${indent}  const map = Object.create(null);`,
    `${indent}  for (const slug of Object.keys(BUNDLED_ICON_SLUGS)) {`,
    `${indent}    map[slug] = BUNDLED_ICON_PATHS[BUNDLED_ICON_SLUGS[slug]];`,
    `${indent}  }`,
    `${indent}  return map;`,
    `${indent}})();`,
    "",
  ].join("\n");
  writeFileSync(ICONS_OUT, out);
  console.log(
    `bundled icons: ${sortedMapping.length}/${slugs.length} catalog slugs, ${paths.size} unique simple-icons paths -> ${ICONS_OUT}`,
  );
  return {
    covered: sortedMapping.length,
    total: slugs.length,
    unmatched: slugs.filter((s) => !mapping[s]),
  };
}

// The page CSP is enforced on the page's own inline <script> (theme,
// first-paint route and the image fallback). Its sha256 is the one value that
// has to agree between the HTML and the two places the policy is served from:
// public/_headers for the Cloudflare Pages response and worker/index.js for
// the worker's own responses. Deriving it here means the hash can never go
// stale when that script is edited.
const INLINE_SCRIPT = /<script(?![^>]*\btype=)(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;
const pageCsp = (hash) =>
  [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src 'self' ${hash}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://www.google.com https://*.gstatic.com https://*.googleusercontent.com https://unpkg.com https://raw.githubusercontent.com",
    "font-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
  ].join("; ");

function writeCspHash(html) {
  const scripts = [...html.matchAll(INLINE_SCRIPT)].map((m) => m[1]);
  if (scripts.length !== 1) {
    throw new Error(
      `expected exactly one inline <script> in public/index.html, found ${scripts.length}`,
    );
  }
  // HTML parsers normalize CRLF/CR to LF before computing script CSP hashes.
  const normalizedScript = scripts[0].replace(/\r\n?/g, "\n");
  const hash = `'sha256-${createHash("sha256").update(normalizedScript, "utf8").digest("base64")}'`;
  const csp = pageCsp(hash);

  const headersPath = "./public/_headers";
  const headers = readFileSync(headersPath, "utf8");
  const headersNext = headers.replace(
    /^\s{2}Content-Security-Policy: .*$/m,
    `  Content-Security-Policy: ${csp}`,
  );
  if (headersNext === headers && !headers.includes(csp)) {
    throw new Error("no Content-Security-Policy line found in public/_headers");
  }
  writeFileSync(headersPath, headersNext);

  const workerPath = "./worker/index.js";
  const worker = readFileSync(workerPath, "utf8");
  const workerNext = worker.replace(
    /const YANTRA_PAGE_CSP =\r?\n {2}"[^"]*";/,
    `const YANTRA_PAGE_CSP =\n  "${csp}";`,
  );
  if (workerNext === worker && !worker.includes(csp)) {
    throw new Error("no YANTRA_PAGE_CSP declaration found in worker/index.js");
  }
  writeFileSync(workerPath, workerNext);
  console.log(`page CSP script hash: ${hash}`);
}

const tailwindCli = path.join(
  pkgDir("@tailwindcss/cli"),
  require("@tailwindcss/cli/package.json").bin.tailwindcss,
);
run([tailwindCli, "-i", "./src/yantra-input.css", "-o", "./public/yantra.css", "--minify"]);

if (!cssOnly) {
  generateBundledIcons();

  const terser = path.join(pkgDir("terser"), "bin/terser");
  // The generated map is substituted for the empty BUNDLED_ICONS declaration so
  // that yantra-src/yantra.js stays a readable source with an empty map (it
  // still parses and still falls through to the proxy on its own) and the
  // shipped bundle carries the generated paths. terser reads the assembled
  // source from stdin, so no half-written temp file is left in the repo.
  const source = readFileSync("./yantra-src/yantra.js", "utf8");
  const at = source.indexOf(BUNDLED_ICONS_DECL);
  if (at < 0)
    throw new Error(`no "${BUNDLED_ICONS_DECL}" declaration found in yantra-src/yantra.js`);
  if (source.indexOf(BUNDLED_ICONS_DECL, at + 1) >= 0) {
    throw new Error(`"${BUNDLED_ICONS_DECL}" appears more than once in yantra-src/yantra.js`);
  }
  const lineStart = source.lastIndexOf("\n", at) + 1;
  const lineEnd = source.indexOf("\n", at);
  const generated = readFileSync(ICONS_OUT, "utf8").trimEnd();
  const assembled = source.slice(0, lineStart) + generated + source.slice(lineEnd);
  execFileSync(
    process.execPath,
    [terser, "-c", "-m", "--format", "comments=false", "-o", "./public/yantra.js"],
    {
      input: assembled,
      stdio: ["pipe", "inherit", "inherit"],
    },
  );

  const css = readFileSync("./public/yantra.css", "utf8");
  const jsHash = createHash("sha256")
    .update(readFileSync("./public/yantra.js"))
    .digest("hex")
    .slice(0, 8);
  const html = readFileSync("./public/index.html", "utf8");
  const STYLE = /<style[^>]*>[\s\S]*?<\/style>/;
  if (!STYLE.test(html)) throw new Error("no <style> block found in public/index.html");
  let next = html.replace(STYLE, () => `<style>${css}</style>`);
  const SCRIPT_TAG = /<script src="\/yantra\/yantra\.js(?:\?v=[a-f0-9]+)?" defer><\/script>/;
  if (!SCRIPT_TAG.test(next)) {
    throw new Error('no <script src="/yantra/yantra.js" defer></script> found in public/index.html');
  }
  next = next.replace(SCRIPT_TAG, `<script src="/yantra/yantra.js?v=${jsHash}" defer></script>`);
  writeFileSync("./public/index.html", next);
  console.log(`inlined ${css.length} bytes of CSS into public/index.html`);
  console.log(`versioned yantra.js?v=${jsHash}`);

  writeCspHash(next);
}
