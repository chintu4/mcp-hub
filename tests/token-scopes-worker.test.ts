import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import worker from "../worker/index.js";

/**
 * Exercises the real worker entrypoint with a fake TiDB HTTP endpoint and a
 * fake upstream MCP server. No live TiDB is involved: the fake answers the
 * handful of SQL shapes the token path issues and records every upstream call
 * so a refused tools/call can be proven to never reach a server.
 */

const ENV = {
  TIDB_HOST: "tidb.test",
  TIDB_USER: "tester",
  TIDB_PASSWORD: "test-password",
  TIDB_DATABASE: "yantra_hub",
  YANTRA_SIGNING_KEY: "test-signing-key",
};

const SUB = "google-sub-1";

function sha256Hex(value) {
  return createHash("sha256").update(value).digest("hex");
}

function tidbResponse(columns, rows) {
  return new Response(
    JSON.stringify({
      types: columns.map((name) => ({ name })),
      rows,
      rowsAffected: 0,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

/**
 * @param {{ tokenHash: string, tokenId: string, expiresAt: number|null, scopes: Array<{key: string, see: number, call: number}>, servers: Array<{id: string, slug: string, name: string, url: string}> }} state
 */
function installFakeNetwork(state) {
  const upstreamCalls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input.url;
    if (url.startsWith("https://http-tidb.test/")) {
      const query = JSON.parse(String(init.body || "{}")).query || "";
      if (/CREATE TABLE|ALTER TABLE/i.test(query)) {
        return tidbResponse([], []);
      }
      if (/FROM `yantra_hub`\.user_access_tokens/.test(query)) {
        const empty = tidbResponse(["id", "user_sub", "expires_at"], []);
        if (!query.includes(state.tokenHash)) return empty;
        // Model the SQL predicates rather than trusting the worker to have them:
        // a revoked row is excluded by `revoked_at IS NULL`, an expired row by
        // `expires_at > <now>`.
        if (state.revokedAt && query.includes("revoked_at IS NULL")) return empty;
        const expiryClause = query.match(/expires_at > (\d+)/);
        if (
          state.expiresAt !== null &&
          expiryClause &&
          !(state.expiresAt > Number(expiryClause[1]))
        ) {
          return empty;
        }
        return tidbResponse(
          ["id", "user_sub", "expires_at"],
          [[state.tokenId, SUB, state.expiresAt]],
        );
      }
      if (/FROM `yantra_hub`\.user_access_token_scopes/.test(query)) {
        return tidbResponse(
          ["server_key", "can_see", "can_call"],
          state.scopes.map((s) => [s.key, s.see, s.call]),
        );
      }
      if (/FROM `yantra_hub`\.user_mcp_connections/.test(query)) {
        return tidbResponse(
          [
            "id",
            "mcp_slug",
            "display_name",
            "server_url",
            "transport",
            "auth_type",
            "encrypted_secret",
            "iv",
            "created_at",
            "updated_at",
          ],
          state.servers.map((s) => [
            s.id,
            s.slug,
            s.name,
            s.url,
            "streamable-http",
            "none",
            "",
            "",
            1,
            1,
          ]),
        );
      }
      if (/FROM `yantra_hub`\.user_mcp_tools/.test(query)) {
        return tidbResponse(
          [
            "server_id",
            "server_name",
            "tool_name",
            "description",
            "input_schema_json",
            "updated_at",
          ],
          [],
        );
      }
      return tidbResponse([], []);
    }
    // Anything else is an upstream call (MCP server or provider API).
    upstreamCalls.push({ url, init });
    const authHeader = new Headers(init.headers || {}).get("authorization") || "";
    return new Response(
      JSON.stringify({
        error: "unauthorized",
        message: `Bad credentials. You sent Authorization: ${authHeader}`,
      }),
      { status: 401, headers: { "Content-Type": "application/json" } },
    );
  };
  return {
    upstreamCalls,
    restore: () => {
      globalThis.fetch = realFetch;
    },
  };
}

async function mcpCall(token, method, params) {
  const request = new Request("https://yantra.test/yantra/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, ...(params ? { params } : {}) }),
  });
  const response = await worker.fetch(request, ENV);
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // keep raw text
  }
  return { status: response.status, json, text };
}

test("worker: scoped token sees only server A and server B is refused before upstream", async () => {
  const token = "yantra_pat_scoped_to_github_only";
  const state = {
    tokenHash: sha256Hex(token),
    tokenId: "tok-scoped",
    expiresAt: null,
    scopes: [{ key: "github-mcp", see: 1, call: 1 }],
    servers: [
      { id: "srv-a", slug: "github-mcp", name: "GitHub", url: "https://mcp.example/github" },
      { id: "srv-b", slug: "notion-mcp", name: "Notion", url: "https://mcp.example/notion" },
    ],
  };
  const net = installFakeNetwork(state);
  try {
    const listed = await mcpCall(token, "tools/list");
    assert.equal(listed.status, 200);
    const names = listed.json.result.tools.map((t) => t.name);
    assert.equal(names.includes("github_list_repos"), true);
    assert.equal(names.includes("telegram_send_message"), false);

    const refused = await mcpCall(token, "tools/call", {
      name: "telegram_send_message",
      arguments: { chatId: "1", text: "hi" },
    });
    assert.equal(refused.status, 403);
    assert.equal(refused.json.error.code, -32003);
    assert.match(refused.json.error.message, /not scoped/i);

    const refusedSaved = await mcpCall(token, "tools/call", {
      name: "hub_call_saved_tool",
      arguments: { serverId: "srv-b", toolName: "notion_search" },
    });
    assert.equal(refusedSaved.status, 403);
    assert.equal(refusedSaved.json.error.code, -32003);
    assert.equal(net.upstreamCalls.length, 0, "no upstream request may be made for a refused call");

    const listedServers = await mcpCall(token, "tools/call", {
      name: "hub_list_saved_servers",
      arguments: {},
    });
    const serverText = listedServers.json.result.content[0].text;
    assert.equal(serverText.includes("srv-a"), true);
    assert.equal(serverText.includes("srv-b"), false);
  } finally {
    net.restore();
  }
});

test("worker: an existing token with no scope rows still has full access", async () => {
  const token = "yantra_pat_legacy_no_scope_rows";
  const state = {
    tokenHash: sha256Hex(token),
    tokenId: "tok-legacy",
    expiresAt: null,
    scopes: [],
    servers: [
      { id: "srv-a", slug: "github-mcp", name: "GitHub", url: "https://mcp.example/github" },
      { id: "srv-b", slug: "notion-mcp", name: "Notion", url: "https://mcp.example/notion" },
    ],
  };
  const net = installFakeNetwork(state);
  try {
    const listed = await mcpCall(token, "tools/list");
    assert.equal(listed.status, 200);
    const names = listed.json.result.tools.map((t) => t.name);
    assert.equal(names.includes("github_list_repos"), true);
    assert.equal(names.includes("telegram_send_message"), true);

    const listedServers = await mcpCall(token, "tools/call", {
      name: "hub_list_saved_servers",
      arguments: {},
    });
    const serverText = listedServers.json.result.content[0].text;
    assert.equal(serverText.includes("srv-a"), true);
    assert.equal(serverText.includes("srv-b"), true);
  } finally {
    net.restore();
  }
});

test("worker: a revoked token and an expired token both get 401 on the next request", async () => {
  const token = "yantra_pat_will_be_rejected";
  const base = {
    tokenHash: sha256Hex(token),
    tokenId: "tok-revoked",
    scopes: [],
    servers: [],
  };

  // Revoked: the SELECT filters on revoked_at IS NULL, so no row comes back.
  let net = installFakeNetwork({ ...base, expiresAt: null, revokedAt: Date.now() - 1000 });
  try {
    const revoked = await mcpCall(token, "tools/list");
    assert.equal(revoked.status, 401);
    assert.equal(revoked.json.error, "unauthorized");
  } finally {
    net.restore();
  }

  // Expired: the same SELECT carries expires_at > now, so the row is not matched.
  const expiredToken = "yantra_pat_already_expired";
  net = installFakeNetwork({
    ...base,
    tokenHash: sha256Hex(expiredToken),
    tokenId: "tok-expired",
    expiresAt: Date.now() - 1000,
    revokedAt: null,
  });
  try {
    const expired = await mcpCall(expiredToken, "tools/list");
    assert.equal(expired.status, 401);
    assert.equal(expired.json.error, "unauthorized");
  } finally {
    net.restore();
  }
});

test("worker: a failed upstream connect never leaks the Authorization value in the response", async () => {
  const token = "yantra_pat_scoped_to_github_only";
  const upstreamSecret = "TEST-UPSTREAM-VALUE-abcdef123456";
  const state = {
    tokenHash: sha256Hex(token),
    tokenId: "tok-scoped",
    expiresAt: null,
    scopes: [{ key: "github-mcp", see: 1, call: 1 }],
    servers: [
      { id: "srv-a", slug: "github-mcp", name: "GitHub", url: "https://mcp.example/github" },
    ],
  };
  const net = installFakeNetwork(state);
  const logged = [];
  const realError = console.error;
  console.error = (...args) => logged.push(args.map(String).join(" "));
  try {
    const result = await mcpCall(token, "tools/call", {
      name: "github_list_repos",
      arguments: { token: upstreamSecret },
    });
    assert.equal(result.status, 200);
    assert.equal(result.text.includes(upstreamSecret), false);
    assert.equal(result.text.includes(`Bearer ${upstreamSecret}`), false);
    assert.equal(result.text.includes("[REDACTED]"), true);
    assert.equal(logged.join("\n").includes(upstreamSecret), false);
  } finally {
    console.error = realError;
    net.restore();
  }
});
