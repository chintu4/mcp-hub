import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import test from "node:test";
import worker from "../worker/index.js";

const BASE_ENV = {
  YANTRA_SIGNING_KEY: "signing-secret-v1",
  MCP_HUB_ACCESS_KEY: "test-hub-key",
  TIDB_HOST: "tidb.test",
  TIDB_USER: "u",
  TIDB_PASSWORD: "p",
  TIDB_DATABASE: "yantra_hub",
  PUBLIC_ORIGIN: "https://vidhak.com",
};

const REDIRECT_URI = "https://client.example/callback";
const CODE_CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

function b64url(buf: Buffer | string) {
  return Buffer.from(buf).toString("base64url");
}

function signLegacyHmacClientId(rawSecret: string, redirectUris: string[]) {
  const secret = b64url(createHash("sha256").update(`yantra-oauth:${rawSecret}`).digest());
  const payload = b64url(
    JSON.stringify({
      type: "client_registration",
      clientName: "Legacy HMAC Client",
      redirectUris,
      tokenEndpointAuthMethod: "none",
      iat: Date.now(),
    }),
  );
  const sig = b64url(createHmac("sha256", secret).update(payload).digest());
  return `${payload}.${sig}`;
}

function splitTopLevel(input: string, sep: string) {
  const out: string[] = [];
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

function parseValues(segment: string) {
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

function createFakeTidb() {
  const rows: Record<string, unknown>[] = [];
  return {
    rows,
    exec(query: string) {
      const q = query.replace(/\s+/g, " ").trim();
      if (/^CREATE (DATABASE|TABLE)/i.test(q)) {
        return { types: [], rows: [], rowsAffected: 0 };
      }
      if (/^INSERT INTO .*oauth_clients/i.test(q)) {
        const m = q.match(/\(([^)]*)\)\s*VALUES\s*\((.*)\)\s*$/i);
        if (!m) throw new Error(`fake tidb: cannot parse INSERT: ${q}`);
        const cols = m[1].split(",").map((c) => c.trim());
        const vals = parseValues(m[2]);
        rows.push(Object.fromEntries(cols.map((c, i) => [c, vals[i]])));
        return { types: [], rows: [], rowsAffected: 1 };
      }
      if (/^SELECT .* FROM .*oauth_clients/i.test(q)) {
        const m = q.match(/WHERE\s+client_id\s*=\s*('(?:\\.|[^'])*')/i);
        const target = m ? parseValues(m[1])[0] : null;
        const matched = rows.filter((r) => r.client_id === target);
        return {
          types: [
            { name: "client_id" },
            { name: "client_name" },
            { name: "redirect_uris" },
            { name: "token_endpoint_auth_method" },
            { name: "created_at" },
            { name: "last_used_at" },
          ],
          rows: matched.map((r) => [
            r.client_id,
            r.client_name,
            r.redirect_uris,
            r.token_endpoint_auth_method,
            r.created_at,
            r.last_used_at,
          ]),
          rowsAffected: 0,
        };
      }
      if (/^UPDATE .*oauth_clients SET last_used_at = /i.test(q)) {
        const m = q.match(/SET last_used_at = (\d+) WHERE client_id = ('(?:\\.|[^'])*')/i);
        if (m) {
          const ts = Number(m[1]);
          const target = parseValues(m[2])[0];
          for (const r of rows) {
            if (r.client_id === target) r.last_used_at = ts;
          }
        }
        return { types: [], rows: [], rowsAffected: 1 };
      }
      throw new Error(`fake tidb: unexpected query: ${q}`);
    },
  };
}

function withFakeTidb(run: (db: ReturnType<typeof createFakeTidb>) => Promise<void>) {
  return async () => {
    const db = createFakeTidb();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url.startsWith("https://http-tidb.test/v1beta/sql")) {
        const body = JSON.parse(String(init?.body || "{}"));
        const result = db.exec(body.query);
        return new Response(JSON.stringify(result), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      throw new Error(`Unexpected fetch in test: ${url}`);
    }) as typeof fetch;
    try {
      await run(db);
    } finally {
      globalThis.fetch = originalFetch;
    }
  };
}

async function registerClient(env = BASE_ENV) {
  const res = await worker.fetch(
    new Request("https://vidhak.com/yantra/api/oauth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_name: "Persistent MCP Client",
        redirect_uris: [REDIRECT_URI],
        token_endpoint_auth_method: "none",
      }),
    }),
    env,
  );
  assert.equal(res.status, 201);
  return (await res.json()) as {
    client_id: string;
    client_id_issued_at: number;
    client_name: string;
    redirect_uris: string[];
    grant_types: string[];
    response_types: string[];
    token_endpoint_auth_method: string;
  };
}

function authorizeRequest(clientId: string, accept = "application/json") {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    response_type: "code",
    code_challenge: CODE_CHALLENGE,
    code_challenge_method: "S256",
    state: "test-state",
  });
  return new Request(`https://vidhak.com/yantra/api/oauth/authorize?${params.toString()}`, {
    method: "GET",
    headers: { Accept: accept },
  });
}

test(
  "a client_id issued by register still authorizes after the signing secret changes",
  withFakeTidb(async (db) => {
    const reg = await registerClient(BASE_ENV);
    assert.ok(reg.client_id);
    assert.equal(reg.client_id.includes("."), false, "client_id must be opaque, not signed");
    assert.equal(typeof reg.client_id_issued_at, "number");
    assert.equal(reg.client_name, "Persistent MCP Client");
    assert.deepEqual(reg.redirect_uris, [REDIRECT_URI]);
    assert.deepEqual(reg.grant_types, ["authorization_code", "refresh_token"]);
    assert.deepEqual(reg.response_types, ["code"]);
    assert.equal(reg.token_endpoint_auth_method, "none");
    assert.equal(db.rows.length, 1);

    const rotatedEnv = {
      ...BASE_ENV,
      YANTRA_SIGNING_KEY: "signing-secret-v2-rotated",
    };
    const res = await worker.fetch(authorizeRequest(reg.client_id, "text/html"), rotatedEnv);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /Connect to Yantra MCP Hub/);
    assert.match(html, /Persistent MCP Client/);
    assert.ok(typeof db.rows[0].last_used_at === "number");
  }),
);

test(
  "a random/garbage client_id still returns invalid_client",
  withFakeTidb(async () => {
    const res = await worker.fetch(
      authorizeRequest("garbage-unknown-client-id", "application/json"),
      BASE_ENV,
    );
    assert.equal(res.status, 400);
    assert.match(res.headers.get("content-type") || "", /application\/json/);
    const body = (await res.json()) as { error: string; error_description: string };
    assert.equal(body.error, "invalid_client");
    assert.equal(
      body.error_description,
      "Unknown client_id. Register with /api/oauth/register and pass the returned client_id.",
    );
  }),
);

test(
  "an old HMAC client_id still authorizes while the signing secret is unchanged",
  withFakeTidb(async () => {
    const legacyId = signLegacyHmacClientId(BASE_ENV.YANTRA_SIGNING_KEY, [REDIRECT_URI]);
    const res = await worker.fetch(authorizeRequest(legacyId, "text/html"), BASE_ENV);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /Connect to Yantra MCP Hub/);
    assert.match(html, /Legacy HMAC Client/);
  }),
);

test(
  "browser invalid_client returns HTML while API invalid_client returns JSON",
  withFakeTidb(async () => {
    const htmlRes = await worker.fetch(
      authorizeRequest("does-not-exist", "text/html,application/xhtml+xml"),
      BASE_ENV,
    );
    assert.equal(htmlRes.status, 400);
    assert.match(htmlRes.headers.get("content-type") || "", /text\/html/);
    const html = await htmlRes.text();
    assert.match(html, /no longer valid/i);
    assert.match(html, /reconnect/i);

    const jsonRes = await worker.fetch(
      authorizeRequest("does-not-exist", "application/json"),
      BASE_ENV,
    );
    assert.equal(jsonRes.status, 400);
    assert.match(jsonRes.headers.get("content-type") || "", /application\/json/);
    const body = (await jsonRes.json()) as { error: string; error_description: string };
    assert.equal(body.error, "invalid_client");
  }),
);

test(
  "token endpoint rejects an unknown client_id via the same lookup",
  withFakeTidb(async () => {
    const res = await worker.fetch(
      new Request("https://vidhak.com/yantra/api/oauth/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: "not-a-valid-token",
          client_id: "unknown-client-id",
        }),
      }),
      BASE_ENV,
    );
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, "invalid_client");
  }),
);
