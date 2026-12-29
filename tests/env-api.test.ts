import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import test from "node:test";
import worker from "../worker/index.js";

// A worker-level test of the /api/env routes, driven through the real
// `fetch` handler with a signed session cookie and a stand-in for TiDB.
//
// There is no fake-TiDB harness in this repo (every existing test is pure
// logic), so this file carries its own: it intercepts the one HTTP call the
// worker makes — POST https://http-<host>/v1beta/sql — and answers the handful
// of statements the env routes issue, from an in-memory table. Everything
// above that (routing, auth, validation, AES-GCM sealing, ownership scoping)
// is the real worker code.

const ENV = {
  YANTRA_SIGNING_KEY: "test-signing-key",
  YANTRA_AES_KEY: "test-aes-key",
  TIDB_HOST: "tidb.test",
  TIDB_USER: "u",
  TIDB_PASSWORD: "p",
  TIDB_DATABASE: "yantra_hub",
};

const b64url = (buf) => Buffer.from(buf).toString("base64url");

// --- the fake TiDB ---------------------------------------------------------

/** Split on a separator that is not inside a single-quoted literal. */
function splitTopLevel(input, sep) {
  const out = [];
  let cur = "";
  let inQuote = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inQuote) {
      cur += ch;
      if (ch === "\\" && i + 1 < input.length) {
        cur += input[i + 1];
        i += 1;
      } else if (ch === "'") {
        inQuote = false;
      }
      continue;
    }
    if (ch === "'") {
      inQuote = true;
      cur += ch;
    } else if (input.startsWith(sep, i)) {
      out.push(cur);
      cur = "";
      i += sep.length - 1;
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) out.push(cur);
  return out.map((s) => s.trim());
}

/** Undo the escaping `sqlVal` applies, for one comma-separated value list. */
function parseValues(segment) {
  return splitTopLevel(segment, ",").map((tok) => {
    if (tok.startsWith("'") && tok.endsWith("'")) {
      return tok
        .slice(1, -1)
        .replace(/\\(.)/g, (_m, c) =>
          c === "n" ? "\n" : c === "r" ? "\r" : c === "0" ? "\0" : c === "Z" ? "\x1a" : c,
        );
    }
    if (/^-?\d+$/.test(tok)) return Number(tok);
    if (/^NULL$/i.test(tok)) return null;
    return tok;
  });
}

const fakeTidb = {
  rows: [],
  lastInsert: null,
  reset() {
    this.rows = [];
  },
  exec(query) {
    const q = query.replace(/\s+/g, " ").trim();
    if (/^CREATE (DATABASE|TABLE)/i.test(q)) return { types: [], rows: [], rowsAffected: 0 };

    if (/^INSERT INTO/i.test(q)) {
      const colsMatch = q.match(/\(([^)]*)\)\s*VALUES\s*\((.*)\)\s*$/i);
      if (!colsMatch) throw new Error(`fake tidb: cannot parse INSERT: ${q}`);
      const cols = colsMatch[1].split(",").map((c) => c.trim());
      const vals = parseValues(colsMatch[2]);
      const row = Object.fromEntries(cols.map((c, i) => [c, vals[i]]));
      this.rows.push(row);
      this.lastInsert = row;
      return { types: [], rows: [], rowsAffected: 1 };
    }

    if (/^UPDATE/i.test(q)) {
      const m = q.match(/^UPDATE .* SET (.*) WHERE (.*)$/i);
      if (!m) throw new Error(`fake tidb: cannot parse UPDATE: ${q}`);
      const sets = splitTopLevel(m[1], ",").map((pair) => {
        const eq = pair.indexOf("=");
        return [pair.slice(0, eq).trim(), parseValues(pair.slice(eq + 1))[0]];
      });
      const where = parseWhere(m[2]);
      let affected = 0;
      for (const row of this.rows) {
        if (where.every(([col, val]) => row[col] === val)) {
          for (const [col, val] of sets) row[col] = val;
          affected += 1;
        }
      }
      return { types: [], rows: [], rowsAffected: affected };
    }

    if (/^DELETE/i.test(q)) {
      const m = q.match(/^DELETE FROM .* WHERE (.*)$/i);
      const where = parseWhere(m ? m[1] : "");
      const before = this.rows.length;
      this.rows = this.rows.filter((row) => !where.every(([col, val]) => row[col] === val));
      return { types: [], rows: [], rowsAffected: before - this.rows.length };
    }

    if (/^SELECT/i.test(q)) {
      const m = q.match(/^SELECT (.*?) FROM .*?user_env_files(?: WHERE (.*?))?(?: ORDER BY .*)?$/i);
      if (!m) throw new Error(`fake tidb: cannot parse SELECT: ${q}`);
      const cols = m[1].split(",").map((c) => c.trim());
      const where = m[2] ? parseWhere(m[2]) : [];
      const matched = this.rows.filter((row) => where.every(([col, val]) => row[col] === val));
      return {
        types: cols.map((name) => ({ name })),
        rows: matched.map((row) => cols.map((c) => row[c] ?? null)),
        rowsAffected: 0,
      };
    }

    throw new Error(`fake tidb: unsupported statement: ${q}`);
  },
};

function parseWhere(clause) {
  return splitTopLevel(clause, " AND ").map((cond) => {
    const eq = cond.indexOf("=");
    const col = cond.slice(0, eq).trim();
    const val = parseValues(cond.slice(eq + 1))[0];
    return [col, val];
  });
}

const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (String(url).includes("/v1beta/sql")) {
    const { query } = JSON.parse(init.body);
    const result = fakeTidb.exec(query);
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
  return realFetch(url, init);
};

// --- the signed session cookie --------------------------------------------

function signingSecret(env) {
  const base = env.YANTRA_SIGNING_KEY;
  return b64url(createHash("sha256").update(`yantra-oauth:${base}`).digest());
}

function sessionCookie(sub) {
  const payload = {
    type: "user_session",
    sub,
    email: `${sub}@example.test`,
    exp: Date.now() + 3600_000,
  };
  const data = b64url(Buffer.from(JSON.stringify(payload)));
  const sig = b64url(createHmac("sha256", signingSecret(ENV)).update(data).digest());
  return `yantra_session=${data}.${sig}`;
}

async function call(path, { method = "GET", sub, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (sub) headers.Cookie = sessionCookie(sub);
  const res = await worker.fetch(
    new Request(`https://vidhak.com${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    ENV,
  );
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

const SECRET_CONTENT = "API_KEY=fixture-value-one\nDB_URL=postgres://db.example/app\n";

test("env routes are closed to a request with no session", async () => {
  fakeTidb.reset();
  const list = await call("/yantra/api/env");
  assert.equal(list.status, 401);
  const one = await call("/yantra/api/env/env_whatever");
  assert.equal(one.status, 401);
  const create = await call("/yantra/api/env", {
    method: "POST",
    body: { project: "my-app", filename: ".env", content: "A=1" },
  });
  assert.equal(create.status, 401);
});

test("create, list, read, update and delete round-trip for the owner", async () => {
  fakeTidb.reset();

  const created = await call("/yantra/api/env", {
    method: "POST",
    sub: "user-a",
    body: { project: "my-app", filename: ".env.local", content: SECRET_CONTENT },
  });
  assert.equal(created.status, 201);
  const id = created.json.file.id;
  assert.match(id, /^env_/);
  assert.equal(created.json.file.project, "my-app");
  assert.equal(created.json.file.filename, ".env.local");

  // At rest: the row holds ciphertext, never the plaintext.
  const row = fakeTidb.rows.find((r) => r.id === id);
  assert.ok(row, "row was inserted");
  assert.equal(String(row.encrypted_content).includes("fixture-value-one"), false);
  assert.equal(String(row.encrypted_content).includes("API_KEY"), false);
  assert.ok(row.iv);
  assert.equal(row.user_sub, "user-a");

  // The list carries metadata only.
  const listed = await call("/yantra/api/env", { sub: "user-a" });
  assert.equal(listed.status, 200);
  assert.equal(listed.json.files.length, 1);
  assert.equal(JSON.stringify(listed.json).includes("fixture-value-one"), false);
  assert.equal(JSON.stringify(listed.json).includes("API_KEY"), false);
  assert.deepEqual(Object.keys(listed.json.files[0]).sort(), [
    "bytes",
    "createdAt",
    "filename",
    "id",
    "project",
    "updatedAt",
  ]);

  // One file, on demand, decrypts.
  const read = await call(`/yantra/api/env/${id}`, { sub: "user-a" });
  assert.equal(read.status, 200);
  assert.equal(read.json.file.content, SECRET_CONTENT);

  // Update the contents.
  const updated = await call(`/yantra/api/env/${id}`, {
    method: "PATCH",
    sub: "user-a",
    body: { content: "API_KEY=value-three\n" },
  });
  assert.equal(updated.status, 200);
  const reread = await call(`/yantra/api/env/${id}`, { sub: "user-a" });
  assert.equal(reread.json.file.content, "API_KEY=value-three\n");
  assert.equal(reread.json.file.bytes, "API_KEY=value-three\n".length);

  // Rename.
  const renamed = await call(`/yantra/api/env/${id}`, {
    method: "PATCH",
    sub: "user-a",
    body: { filename: ".env.prod" },
  });
  assert.equal(renamed.status, 200);
  assert.equal(renamed.json.file.filename, ".env.prod");

  // Delete.
  const removed = await call(`/yantra/api/env/${id}`, { method: "DELETE", sub: "user-a" });
  assert.equal(removed.status, 200);
  const gone = await call(`/yantra/api/env/${id}`, { sub: "user-a" });
  assert.equal(gone.status, 404);
  assert.equal(fakeTidb.rows.length, 0);
});

test("another user's env file is a 404, not a 403", async () => {
  fakeTidb.reset();
  const created = await call("/yantra/api/env", {
    method: "POST",
    sub: "user-a",
    body: { project: "my-app", filename: ".env", content: SECRET_CONTENT },
  });
  const id = created.json.file.id;

  const read = await call(`/yantra/api/env/${id}`, { sub: "user-b" });
  assert.equal(read.status, 404);
  assert.equal(JSON.stringify(read.json).includes("fixture-value-one"), false);

  const patch = await call(`/yantra/api/env/${id}`, {
    method: "PATCH",
    sub: "user-b",
    body: { content: "hijacked" },
  });
  assert.equal(patch.status, 404);

  const del = await call(`/yantra/api/env/${id}`, { method: "DELETE", sub: "user-b" });
  assert.equal(del.status, 404);

  // user-b's list is empty, and user-a's file is untouched.
  const listB = await call("/yantra/api/env", { sub: "user-b" });
  assert.equal(listB.json.files.length, 0);
  const stillThere = await call(`/yantra/api/env/${id}`, { sub: "user-a" });
  assert.equal(stillThere.json.file.content, SECRET_CONTENT);
});

test("bad input is refused before anything is stored", async () => {
  fakeTidb.reset();
  const cases = [
    [{ project: "my-app", filename: "../.env", content: "A=1" }, 400],
    [{ project: "my-app", filename: "a/b.env", content: "A=1" }, 400],
    [{ project: "my-app", filename: ".env", content: "a".repeat(65 * 1024) }, 400],
    [{ project: "my/app", filename: ".env", content: "A=1" }, 400],
    [{ project: "", filename: ".env", content: "A=1" }, 400],
  ];
  for (const [body, expected] of cases) {
    const res = await call("/yantra/api/env", { method: "POST", sub: "user-a", body });
    assert.equal(res.status, expected, JSON.stringify(body).slice(0, 80));
  }
  assert.equal(fakeTidb.rows.length, 0);
});

test("the same project and filename twice is a 409, and a rename into a clash too", async () => {
  fakeTidb.reset();
  const first = await call("/yantra/api/env", {
    method: "POST",
    sub: "user-a",
    body: { project: "my-app", filename: ".env", content: "A=1" },
  });
  assert.equal(first.status, 201);
  const second = await call("/yantra/api/env", {
    method: "POST",
    sub: "user-a",
    body: { project: "my-app", filename: ".env", content: "A=2" },
  });
  assert.equal(second.status, 409);

  const other = await call("/yantra/api/env", {
    method: "POST",
    sub: "user-a",
    body: { project: "my-app", filename: ".env.prod", content: "A=3" },
  });
  assert.equal(other.status, 201);
  const rename = await call(`/yantra/api/env/${other.json.file.id}`, {
    method: "PATCH",
    sub: "user-a",
    body: { filename: ".env" },
  });
  assert.equal(rename.status, 409);
});

test("a different project may reuse the same filename", async () => {
  fakeTidb.reset();
  const a = await call("/yantra/api/env", {
    method: "POST",
    sub: "user-a",
    body: { project: "my-app", filename: ".env", content: "A=1" },
  });
  const b = await call("/yantra/api/env", {
    method: "POST",
    sub: "user-a",
    body: { project: "other-app", filename: ".env", content: "B=2" },
  });
  assert.equal(a.status, 201);
  assert.equal(b.status, 201);
  const list = await call("/yantra/api/env", { sub: "user-a" });
  assert.equal(list.json.files.length, 2);
});
