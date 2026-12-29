/**
 * Validation and parsing for the Env tab: per-user project environment files
 * (.env, .env.local, .env.prod) stored encrypted in TiDB.
 *
 * Kept pure — no TiDB, no Worker env, no crypto — so the rules that decide
 * what may be stored, and what a stored file actually says, can be unit
 * tested in `tests/env-files.test.ts` without a database.
 *
 * The rules exist because these files hold secrets and because the content is
 * handed to a model through the `env_get` agent tool:
 *   * a filename is a name, never a path — no separators, no `..`, no
 *     control characters, so nothing downstream can be tricked into writing
 *     outside a project directory;
 *   * the content is capped, so a paste cannot become an unbounded row;
 *   * the parser is read-only and never evaluates anything — `$(...)` in a
 *     value is text, not a command.
 */

/** Largest env file accepted, in UTF-8 bytes. */
export const MAX_ENV_CONTENT_BYTES = 64 * 1024;
/** Most env files one account may keep. */
export const MAX_ENV_FILES_PER_USER = 100;
export const MAX_ENV_FILENAME_LENGTH = 64;
export const MAX_ENV_PROJECT_LENGTH = 64;

export const ENV_FILENAME_ERROR =
  "Filename must be a plain name like .env, .env.local or .env.prod — letters, digits, dot, dash, underscore; no slashes, no spaces, max 64 characters.";
export const ENV_PROJECT_ERROR =
  "Project must be 1-64 characters: letters, digits, space, dot, dash or underscore; no slashes.";
export const ENV_CONTENT_ERROR = `Env file is too large (max ${Math.round(MAX_ENV_CONTENT_BYTES / 1024)} KB).`;

/** `foo`, `.env`, `.env.local`, `env.prod`, `my-app.env` — and nothing else. */
const FILENAME_RE = /^\.?[A-Za-z0-9][A-Za-z0-9._-]*$/;
const PROJECT_RE = /^[A-Za-z0-9][A-Za-z0-9 ._-]*$/;
const ENV_KEY_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
/** Control characters (C0 and DEL) never belong in a name. */
function hasControlChar(value) {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

/** @typedef {{ ok: true, value: string } | { ok: false, error: string }} EnvCheck */

/**
 * @param {unknown} raw
 * @returns {EnvCheck}
 */
export function validateEnvFilename(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return { ok: false, error: "Filename is required." };
  if (value.length > MAX_ENV_FILENAME_LENGTH) return { ok: false, error: ENV_FILENAME_ERROR };
  if (value.includes("..")) return { ok: false, error: ENV_FILENAME_ERROR };
  if (hasControlChar(value)) return { ok: false, error: ENV_FILENAME_ERROR };
  if (!FILENAME_RE.test(value)) return { ok: false, error: ENV_FILENAME_ERROR };
  return { ok: true, value };
}

/**
 * @param {unknown} raw
 * @returns {EnvCheck}
 */
export function validateEnvProject(raw) {
  const value = String(raw ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (!value) return { ok: false, error: "Project is required." };
  if (value.length > MAX_ENV_PROJECT_LENGTH) return { ok: false, error: ENV_PROJECT_ERROR };
  if (value.includes("..")) return { ok: false, error: ENV_PROJECT_ERROR };
  if (hasControlChar(value)) return { ok: false, error: ENV_PROJECT_ERROR };
  if (!PROJECT_RE.test(value)) return { ok: false, error: ENV_PROJECT_ERROR };
  return { ok: true, value };
}

/**
 * The cap is measured on the encoded bytes, which is what the row holds and
 * what the AES-GCM call encrypts — a 64 KB limit on characters would let a
 * 4-byte-per-character paste store 256 KB.
 *
 * @param {unknown} raw
 * @returns {{ ok: true, value: string, bytes: number } | { ok: false, error: string }}
 */
export function validateEnvContent(raw) {
  const value = String(raw ?? "");
  const bytes = new TextEncoder().encode(value).length;
  if (bytes > MAX_ENV_CONTENT_BYTES) return { ok: false, error: ENV_CONTENT_ERROR };
  return { ok: true, value, bytes };
}

/**
 * Read an env file the way dotenv does, without executing anything.
 *
 * Handles: blank lines, `#` comments (whole-line and trailing on an unquoted
 * value), an optional leading `export `, `KEY=value`, `KEY="quoted value"`
 * with \n \r \t \" \\ escapes, and `KEY='literal value'`.
 *
 * A malformed line is reported in `problems` and skipped — the rest of the
 * file still parses, because a half-broken .env is normal and the reader
 * wants the keys that are there.
 *
 * @param {unknown} content
 * @returns {{ entries: { key: string, value: string, line: number }[], problems: { line: number, message: string }[] }}
 */
export function parseEnvFile(content) {
  const text = String(content ?? "");
  /** @type {{ key: string, value: string, line: number }[]} */
  const entries = [];
  /** @type {{ line: number, message: string }[]} */
  const problems = [];
  const lines = text.split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const lineNo = i + 1;
    let line = lines[i].trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("export ")) line = line.slice("export ".length).trim();
    const eq = line.indexOf("=");
    if (eq < 0) {
      problems.push({ line: lineNo, message: "expected KEY=value" });
      continue;
    }
    const key = line.slice(0, eq).trim();
    if (!ENV_KEY_RE.test(key)) {
      problems.push({ line: lineNo, message: `"${key}" is not a valid variable name` });
      continue;
    }
    const rest = line.slice(eq + 1).trim();
    let value = "";
    if (rest.startsWith('"')) {
      let out = "";
      let closed = false;
      let j = 1;
      for (; j < rest.length; j += 1) {
        const ch = rest[j];
        if (ch === "\\" && j + 1 < rest.length) {
          const next = rest[j + 1];
          out += next === "n" ? "\n" : next === "r" ? "\r" : next === "t" ? "\t" : next;
          j += 1;
        } else if (ch === '"') {
          closed = true;
          break;
        } else {
          out += ch;
        }
      }
      if (!closed) {
        problems.push({ line: lineNo, message: "unterminated double quote" });
        continue;
      }
      const tail = rest.slice(j + 1).trim();
      if (tail && !tail.startsWith("#")) {
        problems.push({ line: lineNo, message: "unexpected text after closing quote" });
        continue;
      }
      value = out;
    } else if (rest.startsWith("'")) {
      const end = rest.indexOf("'", 1);
      if (end < 0) {
        problems.push({ line: lineNo, message: "unterminated single quote" });
        continue;
      }
      const tail = rest.slice(end + 1).trim();
      if (tail && !tail.startsWith("#")) {
        problems.push({ line: lineNo, message: "unexpected text after closing quote" });
        continue;
      }
      value = rest.slice(1, end);
    } else if (rest.startsWith("#")) {
      value = "";
    } else {
      const hash = rest.indexOf(" #");
      value = hash >= 0 ? rest.slice(0, hash).trim() : rest;
    }
    entries.push({ key, value, line: lineNo });
  }

  return { entries, problems };
}

/**
 * Key names only — safe to log or to list, because a key name is not a value.
 * @param {unknown} content
 * @returns {string[]}
 */
export function listEnvKeys(content) {
  const seen = new Set();
  for (const entry of parseEnvFile(content).entries) seen.add(entry.key);
  return [...seen];
}
