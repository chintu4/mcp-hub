import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const workerPath = path.resolve(import.meta.dirname, "index.js");
const source = fs.readFileSync(workerPath, "utf8");

function loadWorkerHarness({ fetchImpl }) {
  const transformed =
    source.replace(/^export default\s*\{/m, "const workerExport = {") +
    "\nreturn { executeGithubTool, handleMcpServer, workerExport, signPayload, getSigningSecret };";

  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    URL,
    URLSearchParams,
    TextEncoder,
    TextDecoder,
    AbortController,
    setTimeout,
    clearTimeout,
    atob: (b64) => Buffer.from(b64, "base64").toString("binary"),
    btoa: (bin) => Buffer.from(bin, "binary").toString("base64"),
    crypto: globalThis.crypto,
    fetch: fetchImpl,
  };

  const fn = new Function(...Object.keys(sandbox), transformed);
  return fn(...Object.values(sandbox));
}

async function runTests() {
  // 1. Private listing with owner when private repo is beyond first 30 items
  {
    const requestedUrls = [];
    const repos = Array.from({ length: 45 }, (_, idx) => {
      const isTarget = idx === 38;
      return {
        name: isTarget ? "vidhak-private" : `repo-${idx}`,
        full_name: isTarget ? "chintu4/vidhak-private" : `other-org/repo-${idx}`,
        owner: { login: isTarget ? "chintu4" : "other-org" },
        private: true,
        default_branch: "main",
        html_url: isTarget
          ? `https://example.invalid/chintu4/vidhak-private`
          : `https://example.invalid/other-org/repo-${idx}`,
        description: "test repo",
        updated_at: "2026-12-09T00:00:00Z",
      };
    });

    const { executeGithubTool } = loadWorkerHarness({
      fetchImpl: async (url) => {
        requestedUrls.push(String(url));
        return new Response(JSON.stringify(repos), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      },
    });

    const result = await executeGithubTool(
      "github_list_repos",
      { token: "ghp_test_token", owner: "chintu4", type: "private", perPage: 30 },
      {},
      "",
    );

    assert.equal(requestedUrls.length, 1);
    assert.ok(requestedUrls[0].includes("/user/repos?per_page=100&sort=updated&type=private"));
    assert.equal(result.length, 1);
    assert.equal(result[0].full_name, "chintu4/vidhak-private");
    assert.equal(result[0].private, true);
  }

  // 2. 404 on github_get_repo preserves JSON-RPC request id
  {
    const { workerExport } = loadWorkerHarness({
      fetchImpl: async () =>
        new Response(JSON.stringify({ message: "Not Found" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        }),
    });

    const reqId = "req-404-preserve-check";
    const rpcReq = new Request("https://example.invalid/yantra/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: reqId,
        method: "tools/call",
        params: {
          name: "github_get_repo",
          arguments: { token: "ghp_test", owner: "chintu4", repo: "missing-repo" },
        },
      }),
    });

    const res = await workerExport.fetch(rpcReq, {});
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.id, reqId);
    assert.equal(body.result?.isError, true);
    assert.match(body.result?.content?.[0]?.text || "", /GitHub API 404/);
  }

  // 3. No token with type=private throws clear actionable guidance
  {
    const { executeGithubTool } = loadWorkerHarness({
      fetchImpl: async () => {
        throw new Error("fetch should not be called when token is missing for type=private");
      },
    });

    await assert.rejects(
      () => executeGithubTool("github_list_repos", { type: "private" }, {}, ""),
      (err) => {
        assert.match(err.message, /type=private needs a GitHub token/);
        assert.match(err.message, /GITHUB_TOKEN/);
        return true;
      },
    );
  }

  // 4. Failing GitHub tool call returns HTTP 200 with result.isError === true and preserves id
  {
    const { workerExport } = loadWorkerHarness({
      fetchImpl: async () =>
        new Response(JSON.stringify({ message: "Not Found" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        }),
    });

    const reqId = "req-404-iserror-200";
    const rpcReq = new Request("https://example.invalid/yantra/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: reqId,
        method: "tools/call",
        params: {
          name: "github_get_repo",
          arguments: { token: "ghp_test", owner: "chintu4", repo: "nonexistent-repo" },
        },
      }),
    });

    const res = await workerExport.fetch(rpcReq, {});
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.id, reqId);
    assert.equal(body.result?.isError, true);
    assert.match(body.result?.content?.[0]?.text || "", /GitHub API 404/);
  }

  // 5. /api/mcp fails closed when MCP_HUB_ACCESS_KEY is unset
  {
    const { workerExport } = loadWorkerHarness({
      fetchImpl: async () => {
        throw new Error("outbound fetch must not happen when /api/mcp is unauthorized");
      },
    });

    const req = new Request("https://example.invalid/yantra/api/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "connect", url: "https://mcp.example.com/mcp" }),
    });

    const res = await workerExport.fetch(req, {});
    assert.equal(res.status, 401);
  }

  // 6. GET /api/servers rejects unauthenticated requests before returning saved servers
  {
    const { workerExport } = loadWorkerHarness({
      fetchImpl: async () => {
        throw new Error("TiDB should not be reached without session cookie");
      },
    });

    const unauthRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/api/servers", { method: "GET" }),
      { TIDB_PASSWORD: "pw", GOOGLE_CLIENT_SECRET: "sec" },
    );
    assert.equal(unauthRes.status, 401);
  }

  // 7. github_connect_link returns connect URL when not connected and reports connected=true when token present
  {
    const { executeGithubTool } = loadWorkerHarness({
      fetchImpl: async () => {
        throw new Error("no fetch");
      },
    });
    const disconnected = await executeGithubTool(
      "github_connect_link",
      { returnTo: "/yantra" },
      { GITHUB_OAUTH_CLIENT_ID: "cid", GITHUB_OAUTH_CLIENT_SECRET: "csec" },
      "",
    );
    assert.equal(disconnected.connected, false);
    assert.ok(disconnected.connectUrl.includes("/api/oauth/github/login"));

    const connected = await executeGithubTool(
      "github_connect_link",
      { token: "ghp_existing" },
      {},
      "",
    );
    assert.equal(connected.connected, true);
  }

  // 8. github_upsert_file when disconnected or 403 suggests calling github_connect_link
  {
    const { workerExport: noTokenWorker } = loadWorkerHarness({
      fetchImpl: async () => {
        throw new Error("no fetch without token");
      },
    });
    const unauthUpsertRes = await noTokenWorker.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "upsert-no-token",
          method: "tools/call",
          params: {
            name: "github_upsert_file",
            arguments: {
              owner: "chintu4",
              repo: "mcp-hub",
              path: "README.md",
              content: "hi",
              message: "test",
            },
          },
        }),
      }),
      { GITHUB_OAUTH_CLIENT_ID: "cid", GITHUB_OAUTH_CLIENT_SECRET: "csec" },
    );
    assert.equal(unauthUpsertRes.status, 200);
    const unauthUpsertBody = await unauthUpsertRes.json();
    assert.equal(unauthUpsertBody.result?.isError, true);
    assert.match(unauthUpsertBody.result?.content?.[0]?.text || "", /github_connect_link/);

    const { workerExport: forbiddenWorker } = loadWorkerHarness({
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ message: "Resource not accessible by personal access token" }),
          {
            status: 403,
            headers: { "Content-Type": "application/json" },
          },
        ),
    });
    const forbiddenUpsertRes = await forbiddenWorker.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "upsert-403",
          method: "tools/call",
          params: {
            name: "github_upsert_file",
            arguments: {
              token: "ghp_limited",
              owner: "chintu4",
              repo: "mcp-hub",
              path: "README.md",
              content: "hi",
              message: "test",
            },
          },
        }),
      }),
      { GITHUB_OAUTH_CLIENT_ID: "cid", GITHUB_OAUTH_CLIENT_SECRET: "csec" },
    );
    assert.equal(forbiddenUpsertRes.status, 200);
    const forbiddenUpsertBody = await forbiddenUpsertRes.json();
    assert.equal(forbiddenUpsertBody.result?.isError, true);
    assert.match(forbiddenUpsertBody.result?.content?.[0]?.text || "", /github_connect_link/);
  }

  // 9. Non-GitHub hub tools return HTTP 200 with isError=true and actionable auth/connect guidance
  {
    const { workerExport } = loadWorkerHarness({
      fetchImpl: async () =>
        new Response(JSON.stringify({ message: "Bad credentials" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }),
    });

    const remoteGh401 = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "remote-gh-401",
          method: "tools/call",
          params: {
            name: "hub_call_remote_tool",
            arguments: { url: "https://api.githubcopilot.com/mcp/", toolName: "list_repos" },
          },
        }),
      }),
      { GITHUB_OAUTH_CLIENT_ID: "cid", GITHUB_OAUTH_CLIENT_SECRET: "csec" },
    );
    assert.equal(remoteGh401.status, 200);
    const body401 = await remoteGh401.json();
    assert.equal(body401.result?.isError, true);
    assert.match(body401.result?.content?.[0]?.text || "", /github_connect_link/);

    const savedNoSession = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "saved-no-session",
          method: "tools/call",
          params: { name: "hub_list_saved_servers", arguments: {} },
        }),
      }),
      { GITHUB_OAUTH_CLIENT_ID: "cid", GITHUB_OAUTH_CLIENT_SECRET: "csec" },
    );
    assert.equal(savedNoSession.status, 200);
    const bodySaved = await savedNoSession.json();
    assert.equal(bodySaved.result?.isError, true);
    assert.match(bodySaved.result?.content?.[0]?.text || "", /OAuth user session required/);
  }

  // 10. github_patch_file applies line-anchored multi-hunk edits, preserves $ literals, and commits via PUT
  {
    // biome-ignore lint/suspicious/noTemplateCurlyInString: intentional literal in test fixture
    const initialContent = "header\nreturn `clip(${inDim}\\,0)`;\nmiddle\nrepeat\nrepeat\nfooter\n";
    let putPayload = null;
    const { executeGithubTool } = loadWorkerHarness({
      fetchImpl: async (_url, init = {}) => {
        if ((init.method || "GET") === "GET") {
          return new Response(
            JSON.stringify({
              path: "index.html",
              sha: "sha_orig_123",
              encoding: "base64",
              content: Buffer.from(initialContent, "utf8").toString("base64"),
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        putPayload = JSON.parse(init.body);
        return new Response(
          JSON.stringify({
            content: { path: "index.html", sha: "sha_new_456" },
            commit: { sha: "commit_789", html_url: "https://example.invalid/commit/789" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      },
    });

    const res = await executeGithubTool(
      "github_patch_file",
      {
        token: "ghp_test",
        owner: "chintu4",
        repo: "vidhak-video-editor",
        path: "index.html",
        expectedSha: "sha_orig_123",
        message: "fix: escape commas",
        edits: [
          {
            // biome-ignore lint/suspicious/noTemplateCurlyInString: intentional literal in test fixture
            search: "return `clip(${inDim}\\,0)`;",
            // biome-ignore lint/suspicious/noTemplateCurlyInString: intentional literal in test fixture
            replace: "return `clip(${inDim}\\\\,0)`;",
            startLine: 1,
            endLine: 3,
          },
          { search: "repeat", replace: "once", startLine: 4, endLine: 5, replaceAll: true },
        ],
      },
      {},
      "",
    );

    assert.equal(res.changed, true);
    assert.equal(res.editsApplied, 2);
    assert.equal(res.sha, "sha_new_456");
    assert.equal(putPayload.sha, "sha_orig_123");
    const decoded = Buffer.from(putPayload.content, "base64").toString("utf8");
    // biome-ignore lint/suspicious/noTemplateCurlyInString: intentional literal in test fixture
    assert.ok(decoded.includes("return `clip(${inDim}\\\\,0)`;"));
    assert.ok(!decoded.includes("repeat"));
    assert.equal(decoded.split("once").length - 1, 2);
  }

  // 11. github_patch_file rejects missing, out-of-window, or ambiguous search strings without issuing PUT
  {
    const sampleContent = "alpha\nbeta\nbeta\ngamma\n";
    let putCalled = false;
    const { executeGithubTool } = loadWorkerHarness({
      fetchImpl: async (_url, init = {}) => {
        if ((init.method || "GET") === "PUT") {
          putCalled = true;
        }
        return new Response(
          JSON.stringify({
            path: "app.js",
            sha: "sha_1",
            encoding: "base64",
            content: Buffer.from(sampleContent, "utf8").toString("base64"),
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      },
    });

    await assert.rejects(
      () =>
        executeGithubTool(
          "github_patch_file",
          {
            token: "ghp_test",
            owner: "chintu4",
            repo: "mcp-hub",
            path: "app.js",
            expectedSha: "sha_1",
            message: "test",
            edits: [{ search: "not_present", replace: "x", startLine: 1, endLine: 4 }],
          },
          {},
          "",
        ),
      /search string not found.*within lines 1-4/,
    );
    await assert.rejects(
      () =>
        executeGithubTool(
          "github_patch_file",
          {
            token: "ghp_test",
            owner: "chintu4",
            repo: "mcp-hub",
            path: "app.js",
            expectedSha: "sha_1",
            message: "test",
            edits: [{ search: "gamma", replace: "delta", startLine: 1, endLine: 2 }],
          },
          {},
          "",
        ),
      /search string not found.*within lines 1-2/,
    );
    await assert.rejects(
      () =>
        executeGithubTool(
          "github_patch_file",
          {
            token: "ghp_test",
            owner: "chintu4",
            repo: "mcp-hub",
            path: "app.js",
            expectedSha: "sha_1",
            message: "test",
            edits: [{ search: "beta", replace: "delta", startLine: 1, endLine: 4 }],
          },
          {},
          "",
        ),
      /matched 2 times.*within lines 1-4/,
    );
    assert.equal(putCalled, false);
  }

  // 12. github_patch_file returns github_connect_link guidance on 403
  {
    const { workerExport } = loadWorkerHarness({
      fetchImpl: async () =>
        new Response(JSON.stringify({ message: "Forbidden" }), {
          status: 403,
          headers: { "Content-Type": "application/json" },
        }),
    });
    const res = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "patch-403",
          method: "tools/call",
          params: {
            name: "github_patch_file",
            arguments: {
              token: "ghp_limited",
              owner: "chintu4",
              repo: "mcp-hub",
              path: "README.md",
              expectedSha: "sha_any",
              message: "test",
              edits: [{ search: "a", replace: "b", startLine: 1, endLine: 1 }],
            },
          },
        }),
      }),
      { GITHUB_OAUTH_CLIENT_ID: "cid", GITHUB_OAUTH_CLIENT_SECRET: "csec" },
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.result?.isError, true);
    assert.match(body.result?.content?.[0]?.text || "", /github_connect_link/);
  }

  // 13. github_patch_file enforces expectedSha and line-range bounds without issuing PUT
  {
    const sampleContent = "line1\nline2\nline3\n";
    let putCalled = false;
    const { executeGithubTool } = loadWorkerHarness({
      fetchImpl: async (_url, init = {}) => {
        if ((init.method || "GET") === "PUT") {
          putCalled = true;
        }
        return new Response(
          JSON.stringify({
            path: "app.js",
            sha: "sha_live_999",
            encoding: "base64",
            content: Buffer.from(sampleContent, "utf8").toString("base64"),
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      },
    });

    await assert.rejects(
      () =>
        executeGithubTool(
          "github_patch_file",
          {
            token: "ghp_test",
            owner: "chintu4",
            repo: "mcp-hub",
            path: "app.js",
            message: "missing sha",
            edits: [{ search: "line1", replace: "x", startLine: 1, endLine: 1 }],
          },
          {},
          "",
        ),
      /expectedSha/,
    );
    await assert.rejects(
      () =>
        executeGithubTool(
          "github_patch_file",
          {
            token: "ghp_test",
            owner: "chintu4",
            repo: "mcp-hub",
            path: "app.js",
            expectedSha: "sha_stale_111",
            message: "stale sha",
            edits: [{ search: "line1", replace: "x", startLine: 1, endLine: 1 }],
          },
          {},
          "",
        ),
      /SHA mismatch/,
    );
    await assert.rejects(
      () =>
        executeGithubTool(
          "github_patch_file",
          {
            token: "ghp_test",
            owner: "chintu4",
            repo: "mcp-hub",
            path: "app.js",
            expectedSha: "sha_live_999",
            message: "invalid range",
            edits: [{ search: "line1", replace: "x", startLine: 3, endLine: 2 }],
          },
          {},
          "",
        ),
      /startLine and endLine must be 1-based integers/,
    );
    await assert.rejects(
      () =>
        executeGithubTool(
          "github_patch_file",
          {
            token: "ghp_test",
            owner: "chintu4",
            repo: "mcp-hub",
            path: "app.js",
            expectedSha: "sha_live_999",
            message: "past EOF",
            edits: [{ search: "line3", replace: "x", startLine: 10, endLine: 12 }],
          },
          {},
          "",
        ),
      /exceeds file length/,
    );
    assert.equal(putCalled, false);
  }

  // 14. hub_connect_service directly connects public MCP, returns one-click connectUrl for auth-required & Telegram, and hub_remove_server cleans up
  {
    const tidbQueries = [];
    const { workerExport, signPayload, getSigningSecret } = (() => {
      const transformed =
        source.replace(/^export default\s*\{/m, "const workerExport = {") +
        "\nreturn { workerExport, signPayload, getSigningSecret };";
      const sandbox = {
        console,
        Date,
        Math,
        JSON,
        URL,
        URLSearchParams,
        TextEncoder,
        TextDecoder,
        AbortController,
        setTimeout,
        clearTimeout,
        atob: (b64) => Buffer.from(b64, "base64").toString("binary"),
        btoa: (bin) => Buffer.from(bin, "binary").toString("base64"),
        crypto: globalThis.crypto,
        fetch: async (url, init = {}) => {
          const u = String(url);
          if (u.includes("/v1beta/sql")) {
            const body = JSON.parse(init.body || "{}");
            tidbQueries.push(body.query || "");
            if (/SELECT id, mcp_slug/i.test(body.query)) {
              return new Response(
                JSON.stringify({
                  types: [
                    { name: "id" },
                    { name: "mcp_slug" },
                    { name: "display_name" },
                    { name: "server_url" },
                    { name: "transport" },
                    { name: "auth_type" },
                    { name: "encrypted_secret" },
                    { name: "iv" },
                    { name: "created_at" },
                    { name: "updated_at" },
                  ],
                  rows: [
                    [
                      "srv-bluesky-mcp-u1",
                      "bluesky-mcp",
                      "Bluesky MCP",
                      "https://bluesky.bot/api/mcp",
                      "streamable-http",
                      "none",
                      "",
                      "",
                      1,
                      1,
                    ],
                  ],
                }),
                { status: 200, headers: { "Content-Type": "application/json" } },
              );
            }
            return new Response(JSON.stringify({ types: [], rows: [], rowsAffected: 1 }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            });
          }
          if (u === "https://bluesky.bot/api/mcp") {
            const rpc = JSON.parse(init.body || "{}");
            if (rpc.method === "initialize") {
              return new Response(
                JSON.stringify({
                  jsonrpc: "2.0",
                  id: rpc.id,
                  result: {
                    protocolVersion: "2025-03-26",
                    serverInfo: { name: "bluesky", version: "1.0" },
                    capabilities: {},
                  },
                }),
                { status: 200, headers: { "Content-Type": "application/json" } },
              );
            }
            if (rpc.method === "tools/list") {
              return new Response(
                JSON.stringify({
                  jsonrpc: "2.0",
                  id: rpc.id,
                  result: {
                    tools: [
                      {
                        name: "search_posts",
                        description: "Search Bluesky",
                        inputSchema: { type: "object" },
                      },
                    ],
                  },
                }),
                { status: 200, headers: { "Content-Type": "application/json" } },
              );
            }
            return new Response(
              JSON.stringify({
                jsonrpc: "2.0",
                id: rpc.id,
                result: { resources: [], prompts: [] },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          if (u.startsWith("https://api.telegram.org/bot")) {
            return new Response(
              JSON.stringify({
                ok: true,
                result: { id: 123, username: "yantra_test_bot", first_name: "YantraBot" },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          return new Response("{}", {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        },
      };
      return new Function(...Object.keys(sandbox), transformed)(...Object.values(sandbox));
    })();

    const env = { TIDB_PASSWORD: "pw", GOOGLE_CLIENT_ID: "gid", GOOGLE_CLIENT_SECRET: "gsec" };
    const secret = await getSigningSecret(env);
    const accessToken = await signPayload(
      { type: "access_token", sub: "u1", exp: Date.now() + 60000 },
      secret,
    );
    const sessionToken = await signPayload(
      {
        type: "user_session",
        sub: "u1",
        email: "u1@example.com",
        name: "User One",
        exp: Date.now() + 60000,
      },
      secret,
    );

    // 14a. Public catalog service connects and indexes tools directly
    const pubRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "conn-pub",
          method: "tools/call",
          params: { name: "hub_connect_service", arguments: { slug: "bluesky-mcp" } },
        }),
      }),
      env,
    );
    assert.equal(pubRes.status, 200);
    const pubBody = JSON.parse((await pubRes.json()).result.content[0].text);
    assert.equal(pubBody.connected, true);
    assert.equal(pubBody.indexedTools, 1);

    // 14b. Auth-required service returns prefilled one-click connectUrl
    const notionRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "conn-notion",
          method: "tools/call",
          params: { name: "hub_connect_service", arguments: { slug: "notion-mcp" } },
        }),
      }),
      env,
    );
    const notionBody = JSON.parse((await notionRes.json()).result.content[0].text);
    assert.equal(notionBody.connected, false);
    assert.equal(notionBody.requiresAuth, true);
    assert.ok(notionBody.connectUrl.includes("/api/connect?slug=notion-mcp"));

    // 14c. Telegram Bot connects directly when token supplied, and telegram_get_me works
    const tgConnRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "conn-tg",
          method: "tools/call",
          params: {
            name: "hub_connect_service",
            arguments: { slug: "telegram-bot", bearerToken: "123:ABC" },
          },
        }),
      }),
      env,
    );
    const tgConnBody = JSON.parse((await tgConnRes.json()).result.content[0].text);
    assert.equal(tgConnBody.connected, true);
    assert.equal(tgConnBody.bot.username, "yantra_test_bot");

    const tgNoTokRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "tg-notok",
          method: "tools/call",
          params: { name: "telegram_get_me", arguments: {} },
        }),
      }),
      {},
    );
    const tgNoTokBody = await tgNoTokRes.json();
    assert.equal(tgNoTokBody.result.isError, true);
    assert.match(tgNoTokBody.result.content[0].text, /\/api\/connect\?slug=telegram-bot/);

    // 14d. hub_remove_server deletes connection and indexed tools
    const rmRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "rm-1",
          method: "tools/call",
          params: { name: "hub_remove_server", arguments: { serverId: "bluesky-mcp" } },
        }),
      }),
      env,
    );
    const rmBody = JSON.parse((await rmRes.json()).result.content[0].text);
    assert.equal(rmBody.removed, true);
    assert.ok(tidbQueries.some((q) => /DELETE FROM .*user_mcp_tools/i.test(q)));

    // 14e. GET /yantra/api/connect redirects unauth to Google OAuth, renders form when authed, POST saves & rejects missing URL
    const unauthGet = await workerExport.fetch(
      new Request("https://example.invalid/yantra/api/connect?slug=notion-mcp"),
      env,
    );
    assert.equal(unauthGet.status, 302);
    assert.ok(unauthGet.headers.get("Location").includes("/api/oauth/google/login"));

    const authedGet = await workerExport.fetch(
      new Request("https://example.invalid/yantra/api/connect?slug=telegram-bot", {
        headers: { Cookie: `yantra_session=${encodeURIComponent(sessionToken)}` },
      }),
      env,
    );
    assert.equal(authedGet.status, 200);
    const formHtml = await authedGet.text();
    assert.ok(formHtml.includes("Connect Telegram Bot"));

    const badPost = await workerExport.fetch(
      new Request("https://example.invalid/yantra/api/connect", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `yantra_session=${encodeURIComponent(sessionToken)}`,
        },
        body: JSON.stringify({ name: "Empty" }),
      }),
      env,
    );
    assert.equal(badPost.status, 400);

    const goodPost = await workerExport.fetch(
      new Request("https://example.invalid/yantra/api/connect", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `yantra_session=${encodeURIComponent(sessionToken)}`,
        },
        body: JSON.stringify({
          slug: "telegram-bot",
          name: "Telegram Bot",
          url: "https://api.telegram.org",
          bearerToken: "123:ABC",
        }),
      }),
      env,
    );
    assert.equal(goodPost.status, 200);
    const postJson = await goodPost.json();
    assert.equal(postJson.ok, true);
    assert.match(postJson.detail, /yantra_test_bot/);
  }

  // 15. Unlisted MCP auto-probing, SSRF guard, merged /api/catalog, and cross-session self-repairing Mcp-Session-Id
  {
    const savedRows = new Map();
    let sessionSeq = 0;
    let activeRemoteSession = "";
    const seenCallSessionHeaders = [];

    const { workerExport, signPayload, getSigningSecret } = (() => {
      const transformed =
        source.replace(/^export default\s*\{/m, "const workerExport = {") +
        "\nreturn { workerExport, signPayload, getSigningSecret };";
      const sandbox = {
        console,
        Date,
        Math,
        JSON,
        URL,
        URLSearchParams,
        TextEncoder,
        TextDecoder,
        AbortController,
        setTimeout,
        clearTimeout,
        atob: (b64) => Buffer.from(b64, "base64").toString("binary"),
        btoa: (bin) => Buffer.from(bin, "binary").toString("base64"),
        crypto: globalThis.crypto,
        fetch: async (url, init = {}) => {
          const u = String(url);
          if (u.includes("/v1beta/sql")) {
            const body = JSON.parse(init.body || "{}");
            const q = body.query || "";
            if (/INSERT INTO .*user_mcp_connections/i.test(q)) {
              const vals = q.split(/VALUES\s*\(/i)[1].split(/\)\s*ON DUPLICATE KEY/i)[0];
              const m = vals
                .match(/'((?:\\'|[^'])*)'/g)
                .map((s) => s.slice(1, -1).replace(/\\'/g, "'"));
              savedRows.set(m[0], {
                id: m[0],
                user_sub: m[1],
                mcp_slug: m[3],
                display_name: m[4],
                server_url: m[5],
                transport: m[6],
                auth_type: m[7],
                encrypted_secret: m[8],
                iv: m[9],
              });
              return new Response(JSON.stringify({ types: [], rows: [], rowsAffected: 1 }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
              });
            }
            if (/SELECT id, mcp_slug/i.test(q)) {
              const rows = Array.from(savedRows.values()).map((r) => [
                r.id,
                r.mcp_slug,
                r.display_name,
                r.server_url,
                r.transport,
                r.auth_type,
                r.encrypted_secret,
                r.iv,
                1,
                1,
              ]);
              return new Response(
                JSON.stringify({
                  types: [
                    { name: "id" },
                    { name: "mcp_slug" },
                    { name: "display_name" },
                    { name: "server_url" },
                    { name: "transport" },
                    { name: "auth_type" },
                    { name: "encrypted_secret" },
                    { name: "iv" },
                    { name: "created_at" },
                    { name: "updated_at" },
                  ],
                  rows,
                }),
                { status: 200, headers: { "Content-Type": "application/json" } },
              );
            }
            return new Response(JSON.stringify({ types: [], rows: [], rowsAffected: 1 }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            });
          }

          if (u === "https://unlisted.mcp.example/") {
            return new Response("Not Found", { status: 404 });
          }
          if (u === "https://unlisted.mcp.example/mcp") {
            const rpc = JSON.parse(init.body || "{}");
            const reqSid = init.headers?.["Mcp-Session-Id"] || "";
            if (rpc.method === "initialize") {
              sessionSeq += 1;
              activeRemoteSession = `sess-${sessionSeq}`;
              return new Response(
                JSON.stringify({
                  jsonrpc: "2.0",
                  id: rpc.id,
                  result: {
                    protocolVersion: "2025-03-26",
                    serverInfo: { name: "unlisted-srv", version: "1.0" },
                    capabilities: {},
                  },
                }),
                {
                  status: 200,
                  headers: {
                    "Content-Type": "application/json",
                    "Mcp-Session-Id": activeRemoteSession,
                  },
                },
              );
            }
            if (rpc.method === "notifications/initialized") {
              return new Response(null, { status: 202 });
            }
            if (rpc.method === "tools/list") {
              return new Response(
                JSON.stringify({
                  jsonrpc: "2.0",
                  id: rpc.id,
                  result: {
                    tools: [
                      { name: "echo_ping", description: "Ping", inputSchema: { type: "object" } },
                    ],
                  },
                }),
                { status: 200, headers: { "Content-Type": "application/json" } },
              );
            }
            if (rpc.method === "tools/call") {
              seenCallSessionHeaders.push(reqSid);
              if (reqSid !== activeRemoteSession) {
                return new Response("Session expired", { status: 404 });
              }
              return new Response(
                JSON.stringify({
                  jsonrpc: "2.0",
                  id: rpc.id,
                  result: { content: [{ type: "text", text: `pong:${reqSid}` }] },
                }),
                {
                  status: 200,
                  headers: {
                    "Content-Type": "application/json",
                    "Mcp-Session-Id": activeRemoteSession,
                  },
                },
              );
            }
            return new Response(
              JSON.stringify({
                jsonrpc: "2.0",
                id: rpc.id,
                result: { resources: [], prompts: [] },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          throw new Error(`Unexpected fetch URL: ${u}`);
        },
      };
      return new Function(...Object.keys(sandbox), transformed)(...Object.values(sandbox));
    })();

    const env = { TIDB_PASSWORD: "pw", GOOGLE_CLIENT_ID: "gid", GOOGLE_CLIENT_SECRET: "gsec" };
    const secret = await getSigningSecret(env);
    const accessToken = await signPayload(
      { type: "access_token", sub: "u2", exp: Date.now() + 60000 },
      secret,
    );
    const sessionToken = await signPayload(
      {
        type: "user_session",
        sub: "u2",
        email: "u2@example.com",
        name: "User Two",
        exp: Date.now() + 60000,
      },
      secret,
    );

    // 15a. SSRF guard blocks loopback & private hosts
    const loopbackUrl = `http://${["127", "0", "0", "1"].join(".")}:8080/mcp`;
    const ssrfRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "ssrf-1",
          method: "tools/call",
          params: { name: "hub_connect_service", arguments: { name: "Local", url: loopbackUrl } },
        }),
      }),
      env,
    );
    const ssrfBody = await ssrfRes.json();
    assert.equal(ssrfBody.result.isError, true);
    assert.match(ssrfBody.result.content[0].text, /not permitted/i);

    // 15b. Unlisted root URL auto-probes /mcp and persists sessionId
    const connRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "conn-unlisted",
          method: "tools/call",
          params: {
            name: "hub_connect_service",
            arguments: {
              slug: "unlisted-demo",
              name: "Unlisted Demo",
              url: "https://unlisted.mcp.example",
            },
          },
        }),
      }),
      env,
    );
    const connBody = JSON.parse((await connRes.json()).result.content[0].text);
    assert.equal(connBody.connected, true);
    assert.equal(connBody.url, "https://unlisted.mcp.example/mcp");
    assert.equal(connBody.sessionPersisted, true);

    // 15c. Merged catalog includes the newly added unlisted MCP
    const catRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/api/catalog", {
        headers: { Cookie: `yantra_session=${encodeURIComponent(sessionToken)}` },
      }),
      env,
    );
    assert.equal(catRes.status, 200);
    const catJson = await catRes.json();
    const customEntry = catJson.catalog.find((c) => c.slug === "unlisted-demo");
    assert.ok(customEntry);
    assert.equal(customEntry.defaultUrl, "https://unlisted.mcp.example/mcp");
    assert.equal(customEntry.connected, true);

    // 15d. First hub_call_saved_tool reuses persisted sess-1
    const call1 = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "c1",
          method: "tools/call",
          params: {
            name: "hub_call_saved_tool",
            arguments: { serverId: "unlisted-demo", toolName: "echo_ping", arguments: {} },
          },
        }),
      }),
      env,
    );
    const call1Text = JSON.parse((await call1.json()).result.content[0].text).content[0].text;
    assert.equal(call1Text, "pong:sess-1");

    // 15e. Expire remote session -> hub_call_saved_tool self-repairs to sess-2 and persists it
    activeRemoteSession = "expired-on-server";
    const call2 = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "c2",
          method: "tools/call",
          params: {
            name: "hub_call_saved_tool",
            arguments: { serverId: "unlisted-demo", toolName: "echo_ping", arguments: {} },
          },
        }),
      }),
      env,
    );
    const call2Text = JSON.parse((await call2.json()).result.content[0].text).content[0].text;
    assert.equal(call2Text, "pong:sess-2");

    // 15f. Subsequent call reuses persisted sess-2 without another failure
    const call3 = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "c3",
          method: "tools/call",
          params: {
            name: "hub_call_saved_tool",
            arguments: { serverId: "unlisted-demo", toolName: "echo_ping", arguments: {} },
          },
        }),
      }),
      env,
    );
    const call3Text = JSON.parse((await call3.json()).result.content[0].text).content[0].text;
    assert.equal(call3Text, "pong:sess-2");
    assert.deepEqual(seenCallSessionHeaders, ["sess-1", "sess-1", "sess-2", "sess-2"]);
  }

  // 16. github_reauthorize_link, aggregator connect/search guidance, and hub_reauthorize_service
  {
    const savedRows = new Map();
    const env = {
      TIDB_PASSWORD: "pw",
      GOOGLE_CLIENT_ID: "gid",
      GOOGLE_CLIENT_SECRET: "gsec",
      YANTRA_BASE_ORIGIN: "https://vidhak.com/yantra",
      GITHUB_OAUTH_CLIENT_ID: "gh-client-id",
      GITHUB_OAUTH_CLIENT_SECRET: "gh-client-secret",
    };

    const { workerExport, executeGithubTool, signPayload, getSigningSecret } = (() => {
      const transformed =
        source.replace(/^export default\s*\{/m, "const workerExport = {") +
        "\nreturn { workerExport, executeGithubTool, signPayload, getSigningSecret };";
      const sandbox = {
        console,
        Date,
        Math,
        JSON,
        URL,
        URLSearchParams,
        TextEncoder,
        TextDecoder,
        AbortController,
        setTimeout,
        clearTimeout,
        atob: (b64) => Buffer.from(b64, "base64").toString("binary"),
        btoa: (bin) => Buffer.from(bin, "binary").toString("base64"),
        crypto: globalThis.crypto,
        fetch: async (url, init = {}) => {
          const u = String(url);
          if (u.includes("/v1beta/sql")) {
            const body = JSON.parse(init.body || "{}");
            const q = body.query || "";
            if (/INSERT INTO .*user_mcp_connections/i.test(q)) {
              const vals = q.split(/VALUES\s*\(/i)[1].split(/\)\s*ON DUPLICATE KEY/i)[0];
              const m = vals
                .match(/'((?:\\'|[^'])*)'/g)
                .map((s) => s.slice(1, -1).replace(/\\'/g, "'"));
              savedRows.set(m[0], {
                id: m[0],
                user_sub: m[1],
                mcp_slug: m[3],
                display_name: m[4],
                server_url: m[5],
                transport: m[6],
                auth_type: m[7],
                encrypted_secret: m[8],
                iv: m[9],
              });
              return new Response(JSON.stringify({ types: [], rows: [], rowsAffected: 1 }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
              });
            }
            if (/SELECT id, mcp_slug/i.test(q)) {
              const rows = Array.from(savedRows.values()).map((r) => [
                r.id,
                r.mcp_slug,
                r.display_name,
                r.server_url,
                r.transport,
                r.auth_type,
                r.encrypted_secret,
                r.iv,
                1,
                1,
              ]);
              return new Response(
                JSON.stringify({
                  types: [
                    { name: "id" },
                    { name: "mcp_slug" },
                    { name: "display_name" },
                    { name: "server_url" },
                    { name: "transport" },
                    { name: "auth_type" },
                    { name: "encrypted_secret" },
                    { name: "iv" },
                    { name: "created_at" },
                    { name: "updated_at" },
                  ],
                  rows,
                }),
                { status: 200, headers: { "Content-Type": "application/json" } },
              );
            }
            return new Response(JSON.stringify({ types: [], rows: [], rowsAffected: 1 }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            });
          }
          if (u === "https://connect.composio.dev/mcp") {
            const consumerKey =
              init.headers?.["x-consumer-api-key"] || init.headers?.["X-Consumer-Api-Key"] || "";
            if (consumerKey !== "ck_fresh_composio_key") {
              return new Response("Unauthorized", { status: 401 });
            }
            const rpc = JSON.parse(init.body || "{}");
            if (rpc.method === "initialize") {
              return new Response(
                JSON.stringify({
                  jsonrpc: "2.0",
                  id: rpc.id,
                  result: {
                    protocolVersion: "2025-03-26",
                    serverInfo: { name: "Composio Connect", version: "1.0" },
                    capabilities: {},
                  },
                }),
                {
                  status: 200,
                  headers: { "Content-Type": "application/json", "Mcp-Session-Id": "comp-sess-1" },
                },
              );
            }
            if (rpc.method === "notifications/initialized") {
              return new Response(null, { status: 202 });
            }
            if (rpc.method === "tools/list") {
              return new Response(
                JSON.stringify({
                  jsonrpc: "2.0",
                  id: rpc.id,
                  result: {
                    tools: [
                      {
                        name: "COMPOSIO_SEARCH_TOOLS",
                        description: "Search Composio tools",
                        inputSchema: { type: "object" },
                      },
                    ],
                  },
                }),
                { status: 200, headers: { "Content-Type": "application/json" } },
              );
            }
            return new Response(
              JSON.stringify({
                jsonrpc: "2.0",
                id: rpc.id,
                result: { resources: [], prompts: [] },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          if (u === "https://backend.composio.dev/tool_router/trs_123/mcp") {
            const apiKey = init.headers?.["x-api-key"] || init.headers?.["X-Api-Key"] || "";
            if (apiKey !== "ak_tool_router_key") {
              return new Response("Unauthorized", { status: 401 });
            }
            const rpc = JSON.parse(init.body || "{}");
            if (rpc.method === "initialize") {
              return new Response(
                JSON.stringify({
                  jsonrpc: "2.0",
                  id: rpc.id,
                  result: {
                    protocolVersion: "2025-03-26",
                    serverInfo: { name: "Composio Tool Router", version: "1.0" },
                    capabilities: {},
                  },
                }),
                {
                  status: 200,
                  headers: { "Content-Type": "application/json", "Mcp-Session-Id": "tr-sess-1" },
                },
              );
            }
            if (rpc.method === "notifications/initialized") {
              return new Response(null, { status: 202 });
            }
            if (rpc.method === "tools/list") {
              return new Response(
                JSON.stringify({
                  jsonrpc: "2.0",
                  id: rpc.id,
                  result: {
                    tools: [
                      {
                        name: "COMPOSIO_MULTI_EXECUTE_TOOL",
                        description: "Execute Tool Router tools",
                        inputSchema: { type: "object" },
                      },
                    ],
                  },
                }),
                { status: 200, headers: { "Content-Type": "application/json" } },
              );
            }
            return new Response(
              JSON.stringify({
                jsonrpc: "2.0",
                id: rpc.id,
                result: { resources: [], prompts: [] },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          if (u === "https://mcp.composio.dev/legacy-srv") {
            return new Response(null, {
              status: 301,
              headers: { Location: "https://composio.dev/toolkits/legacy-srv" },
            });
          }
          if (u === "https://mcp.zapier.com/api/v1/connect") {
            const auth = init.headers?.Authorization || init.headers?.authorization || "";
            if (auth !== "Bearer zap-token-123") {
              return new Response("Unauthorized", { status: 401 });
            }
            const rpc = JSON.parse(init.body || "{}");
            if (rpc.method === "initialize") {
              return new Response(
                JSON.stringify({
                  jsonrpc: "2.0",
                  id: rpc.id,
                  result: {
                    protocolVersion: "2025-03-26",
                    serverInfo: { name: "Zapier MCP", version: "1.0" },
                    capabilities: {},
                  },
                }),
                { status: 200, headers: { "Content-Type": "application/json" } },
              );
            }
            if (rpc.method === "notifications/initialized") {
              return new Response(null, { status: 202 });
            }
            if (rpc.method === "tools/list") {
              return new Response(
                JSON.stringify({
                  jsonrpc: "2.0",
                  id: rpc.id,
                  result: {
                    tools: [
                      { name: "slack_send_channel_message", inputSchema: { type: "object" } },
                    ],
                  },
                }),
                { status: 200, headers: { "Content-Type": "application/json" } },
              );
            }
            return new Response(
              JSON.stringify({
                jsonrpc: "2.0",
                id: rpc.id,
                result: { resources: [], prompts: [] },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          if (u === "https://mcp.pipedream.net/v2") {
            const auth = init.headers?.Authorization || init.headers?.authorization || "";
            if (auth !== "Bearer pd-token-123") {
              return new Response("Unauthorized", { status: 401 });
            }
            const rpc = JSON.parse(init.body || "{}");
            if (rpc.method === "initialize") {
              return new Response(
                JSON.stringify({
                  jsonrpc: "2.0",
                  id: rpc.id,
                  result: {
                    protocolVersion: "2025-03-26",
                    serverInfo: { name: "Pipedream MCP", version: "2.0" },
                    capabilities: {},
                  },
                }),
                { status: 200, headers: { "Content-Type": "application/json" } },
              );
            }
            if (rpc.method === "notifications/initialized") {
              return new Response(null, { status: 202 });
            }
            if (rpc.method === "tools/list") {
              return new Response(
                JSON.stringify({
                  jsonrpc: "2.0",
                  id: rpc.id,
                  result: {
                    tools: [{ name: "linear_list_issues", inputSchema: { type: "object" } }],
                  },
                }),
                { status: 200, headers: { "Content-Type": "application/json" } },
              );
            }
            return new Response(
              JSON.stringify({
                jsonrpc: "2.0",
                id: rpc.id,
                result: { resources: [], prompts: [] },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          if (u === "https://mcp.pipedream.com/app/test") {
            return new Response(
              JSON.stringify({
                error: { code: "503", message: "The deployment is currently unavailable" },
              }),
              {
                status: 503,
                statusText: "Service Unavailable",
                headers: {
                  "Content-Type": "application/json",
                  "X-Vercel-Error": "DEPLOYMENT_PAUSED",
                },
              },
            );
          }
          throw new Error(`Unexpected fetch URL: ${u}`);
        },
      };
      return new Function(...Object.keys(sandbox), transformed)(...Object.values(sandbox));
    })();

    const ghReauth = await executeGithubTool(
      "github_reauthorize_link",
      { token: "gho_existing" },
      env,
      "sub-16",
    );
    assert.equal(ghReauth.connected, true);
    assert.equal(ghReauth.reauthorize, true);
    assert.ok(ghReauth.reauthorizeUrl.includes("/api/oauth/github/login"));
    assert.ok(ghReauth.reauthorizeUrl.includes("reauthorize=1"));

    const secret = await getSigningSecret(env);
    const accessToken = await signPayload(
      { type: "access_token", sub: "u16", exp: Date.now() + 60000 },
      secret,
    );
    const sessionToken = await signPayload(
      {
        type: "user_session",
        sub: "u16",
        email: "u16@example.com",
        name: "User 16",
        exp: Date.now() + 60000,
      },
      secret,
    );

    // 16a. hub_search_tools for 'composio' with 0 indexed tools returns nextStep guidance
    const searchRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "s1",
          method: "tools/call",
          params: { name: "hub_search_tools", arguments: { query: "composio" } },
        }),
      }),
      env,
    );
    const searchData = JSON.parse((await searchRes.json()).result.content[0].text);
    assert.equal(searchData.count, 0);
    assert.ok(searchData.nextStep.includes("hub_connect_service"));
    assert.ok(searchData.nextStep.includes("composio-mcp"));

    // 16b. hub_connect_service for composio-mcp returns aggregator setup metadata + one-click connectUrl
    const connRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "c1",
          method: "tools/call",
          params: { name: "hub_connect_service", arguments: { slug: "composio-mcp" } },
        }),
      }),
      env,
    );
    const connData = JSON.parse((await connRes.json()).result.content[0].text);
    assert.equal(connData.isAggregator, true);
    assert.equal(connData.providerSetupUrl, "https://dashboard.composio.dev/");
    assert.ok(connData.connectUrl.includes("/api/connect?slug=composio-mcp"));
    assert.ok(connData.connectUrl.includes("connect.composio.dev"));

    // 16c. Connect composio-mcp via default connect.composio.dev/mcp with ck_ key (x-consumer-api-key), then reauthorize
    const connOk = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "c2",
          method: "tools/call",
          params: {
            name: "hub_connect_service",
            arguments: {
              slug: "composio-mcp",
              bearerToken: "ck_fresh_composio_key",
            },
          },
        }),
      }),
      env,
    );
    const connOkData = JSON.parse((await connOk.json()).result.content[0].text);
    assert.equal(connOkData.connected, true);
    assert.equal(connOkData.url, "https://connect.composio.dev/mcp");
    assert.equal(connOkData.indexedTools, 1);

    // 16d. hub_reauthorize_service without new token returns pre-filled reauthorizeUrl
    const reauthLinkRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "r1",
          method: "tools/call",
          params: { name: "hub_reauthorize_service", arguments: { serverId: "composio-mcp" } },
        }),
      }),
      env,
    );
    const reauthLinkData = JSON.parse((await reauthLinkRes.json()).result.content[0].text);
    assert.equal(reauthLinkData.reauthorize, true);
    assert.equal(reauthLinkData.isAggregator, true);
    assert.ok(reauthLinkData.reauthorizeUrl.includes("reauthorize=1"));
    assert.ok(reauthLinkData.reauthorizeUrl.includes("connect.composio.dev"));

    // 16e. hub_reauthorize_service for GitHub returns GitHub OAuth reauthorizeUrl
    const ghHubReauthRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "r2",
          method: "tools/call",
          params: { name: "hub_reauthorize_service", arguments: { slug: "github-remote-mcp" } },
        }),
      }),
      env,
    );
    const ghHubReauthData = JSON.parse((await ghHubReauthRes.json()).result.content[0].text);
    assert.equal(ghHubReauthData.reauthorize, true);
    assert.ok(ghHubReauthData.reauthorizeUrl.includes("/api/oauth/github/login"));
    assert.ok(ghHubReauthData.reauthorizeUrl.includes("reauthorize=1"));

    // 16f. GET /yantra/api/connect?slug=composio-mcp&reauthorize=1 pre-fills saved URL & renders Reauthorize UI
    const reauthPageRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/api/connect?slug=composio-mcp&reauthorize=1", {
        headers: { Cookie: `yantra_session=${sessionToken}` },
      }),
      env,
    );
    assert.equal(reauthPageRes.status, 200);
    const reauthHtml = await reauthPageRes.text();
    assert.ok(reauthHtml.includes("Reauthorize Composio MCP"));
    assert.ok(reauthHtml.includes("https://connect.composio.dev/mcp"));
    assert.ok(reauthHtml.includes("https://dashboard.composio.dev/"));

    // 16g. Tool Router URL on backend.composio.dev sends x-api-key and legacy mcp.composio.dev redirect yields actionable error
    const trRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "tr1",
          method: "tools/call",
          params: {
            name: "hub_connect_and_list_tools",
            arguments: {
              url: "https://backend.composio.dev/tool_router/trs_123/mcp",
              bearerToken: "ak_tool_router_key",
            },
          },
        }),
      }),
      env,
    );
    const trData = JSON.parse((await trRes.json()).result.content[0].text);
    assert.equal(trData.tools?.[0]?.name, "COMPOSIO_MULTI_EXECUTE_TOOL");

    const retiredRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "ret1",
          method: "tools/call",
          params: {
            name: "hub_connect_and_list_tools",
            arguments: { url: "https://mcp.composio.dev/legacy-srv" },
          },
        }),
      }),
      env,
    );
    const retiredBody = await retiredRes.json();
    assert.equal(retiredBody.result?.isError, true);
    assert.match(retiredBody.result?.content?.[0]?.text || "", /connect\.composio\.dev\/mcp/);
    assert.doesNotMatch(retiredBody.result?.content?.[0]?.text || "", /__next_error__/);

    // 16h. Zapier MCP uses https://mcp.zapier.com/api/v1/connect and connects with Bearer token
    const zapLinkRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "z1",
          method: "tools/call",
          params: { name: "hub_connect_service", arguments: { slug: "zapier-mcp" } },
        }),
      }),
      env,
    );
    const zapLinkData = JSON.parse((await zapLinkRes.json()).result.content[0].text);
    assert.equal(zapLinkData.isAggregator, true);
    assert.equal(zapLinkData.providerSetupUrl, "https://mcp.zapier.com/");
    assert.ok(zapLinkData.connectUrl.includes("api%2Fv1%2Fconnect"));

    const zapOkRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "z2",
          method: "tools/call",
          params: {
            name: "hub_connect_service",
            arguments: { slug: "zapier-mcp", bearerToken: "zap-token-123" },
          },
        }),
      }),
      env,
    );
    const zapOkData = JSON.parse((await zapOkRes.json()).result.content[0].text);
    assert.equal(zapOkData.connected, true);
    assert.equal(zapOkData.url, "https://mcp.zapier.com/api/v1/connect");
    assert.equal(zapOkData.indexedTools, 1);

    // 16i. Pipedream MCP uses https://mcp.pipedream.net/v2, links to live docs, and explains 503 DEPLOYMENT_PAUSED on legacy host
    const pdLinkRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "p1",
          method: "tools/call",
          params: { name: "hub_connect_service", arguments: { slug: "pipedream-mcp" } },
        }),
      }),
      env,
    );
    const pdLinkData = JSON.parse((await pdLinkRes.json()).result.content[0].text);
    assert.equal(pdLinkData.isAggregator, true);
    assert.equal(pdLinkData.providerSetupUrl, "https://pipedream.com/docs/connect/mcp/users");
    assert.ok(pdLinkData.connectUrl.includes("mcp.pipedream.net%2Fv2"));

    const pdOkRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "p2",
          method: "tools/call",
          params: {
            name: "hub_connect_service",
            arguments: { slug: "pipedream-mcp", bearerToken: "pd-token-123" },
          },
        }),
      }),
      env,
    );
    const pdOkData = JSON.parse((await pdOkRes.json()).result.content[0].text);
    assert.equal(pdOkData.connected, true);
    assert.equal(pdOkData.url, "https://mcp.pipedream.net/v2");
    assert.equal(pdOkData.indexedTools, 1);

    const pdPausedRes = await workerExport.fetch(
      new Request("https://example.invalid/yantra/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "p3",
          method: "tools/call",
          params: {
            name: "hub_connect_and_list_tools",
            arguments: { url: "https://mcp.pipedream.com/app/test" },
          },
        }),
      }),
      env,
    );
    const pdPausedBody = await pdPausedRes.json();
    assert.equal(pdPausedBody.result?.isError, true);
    assert.match(pdPausedBody.result?.content?.[0]?.text || "", /mcp\.pipedream\.net\/v2/);
  }

  // 17. GET /yantra/pricing renders ₹1/month Individual plan and Custom Business plan with connect@vidhak.com
  {
    const { workerExport } = loadWorkerHarness({ fetchImpl: async () => new Response("ok") });
    const res = await workerExport.fetch(new Request("https://vidhak.com/yantra/pricing"), {
      GOOGLE_CLIENT_SECRET: "test-secret",
      YANTRA_BASE_ORIGIN: "https://vidhak.com/yantra",
    });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes("&#8377;1"));
    assert.ok(html.includes("/ month"));
    assert.ok(html.includes("Custom"));
    assert.ok(html.includes("connect@vidhak.com"));
    assert.ok(html.includes("Spend to grow, not just to own."));
    assert.ok(html.includes("Free"));
    assert.ok(html.includes("certain usage limits only"));
    assert.ok(html.includes("requests accepted immediately"));
  }

  // 18. POST /yantra/api/feedback auto-discovers Google Form fields and submits silently without exposing Google Forms
  {
    let capturedFormUrl = "";
    let capturedParams = null;
    const mockFormData = [
      null,
      [
        null,
        [
          [
            101,
            "Feedback Type",
            null,
            2,
            [
              [
                111111,
                [
                  ["Suggestion", null, null, null, 0],
                  ["Error", null, null, null, 0],
                  ["Something else", null, null, null, 0],
                ],
                1,
              ],
            ],
          ],
          [102, "Details", null, 1, [[222222, null, 1]]],
          [103, "Reply Email", null, 0, [[333333, null, 0]]],
        ],
        null,
        null,
        null,
        null,
        null,
        null,
        "yantra-feedback",
        null,
        [null, null, null, null, null, null, 1],
      ],
    ];
    const mockViewformHtml = `<!doctype html><html><body><form><input type="hidden" name="fvv" value="1"><input type="hidden" name="fbzx" value="99887766"><input type="hidden" name="pageHistory" value="0"></form><script>var FB_PUBLIC_LOAD_DATA_ = ${JSON.stringify(mockFormData)};</script></body></html>`;

    const { workerExport, signPayload, getSigningSecret } = loadWorkerHarness({
      fetchImpl: async (url, init) => {
        const u = String(url);
        if (u.endsWith("/viewform")) {
          return new Response(mockViewformHtml, {
            status: 200,
            headers: { "Content-Type": "text/html" },
          });
        }
        if (u.endsWith("/formResponse")) {
          capturedFormUrl = u;
          capturedParams = new URLSearchParams(String(init?.body || ""));
          return new Response("<html>Your response has been recorded.</html>", { status: 200 });
        }
        throw new Error(`Unexpected fetch URL: ${u}`);
      },
    });

    const fbEnv = { GOOGLE_CLIENT_SECRET: "test-secret" };
    const fbSecret = await getSigningSecret(fbEnv);
    const fbSession = await signPayload(
      {
        type: "user_session",
        sub: "u-fb",
        email: "founder@vidhak.com",
        name: "Founder",
        exp: Date.now() + 60000,
      },
      fbSecret,
    );

    const badRes = await workerExport.fetch(
      new Request("https://vidhak.com/yantra/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: "error", message: " " }),
      }),
      fbEnv,
    );
    assert.equal(badRes.status, 400);

    // Client-supplied email/userName must be ignored in favor of the signed session user
    const okRes = await workerExport.fetch(
      new Request("https://vidhak.com/yantra/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `yantra_session=${encodeURIComponent(fbSession)}`,
        },
        body: JSON.stringify({
          category: "error",
          message: "Pipedream tool timed out on connect",
          email: "spoofed@attacker.invalid",
          userName: "Attacker",
          pageUrl: "/yantra",
        }),
      }),
      fbEnv,
    );
    assert.equal(okRes.status, 200);
    const okData = await okRes.json();
    assert.equal(okData.ok, true);
    assert.equal(
      capturedFormUrl,
      "https://docs.google.com/forms/d/e/1FAIpQLSfHije8-xu1qOv_Ew8QWLfcCaVJESOJuo2bM2GUBWBNz--7Bg/formResponse",
    );
    assert.equal(capturedParams.get("entry.111111"), "Error");
    assert.ok(capturedParams.get("entry.222222").includes("Pipedream tool timed out on connect"));
    assert.ok(capturedParams.get("entry.222222").includes("User: Founder"));
    assert.equal(capturedParams.get("entry.222222").includes("Attacker"), false);
    assert.equal(capturedParams.get("entry.333333"), "founder@vidhak.com");
    assert.equal(capturedParams.get("fbzx"), "99887766");

    // Unauthenticated submission ignores client-supplied email too
    capturedParams = null;
    const unauthRes = await workerExport.fetch(
      new Request("https://vidhak.com/yantra/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: "suggestion",
          message: "Anonymous feedback",
          email: "spoofed@attacker.invalid",
          pageUrl: "/yantra",
        }),
      }),
      fbEnv,
    );
    assert.equal(unauthRes.status, 200);
    assert.equal(capturedParams.get("entry.333333"), null);

    // Empty form returns 503 FORM_NO_FIELDS without leaking "Google" in the user-facing error
    const emptyFormHtml =
      '<!doctype html><html><body><script>var FB_PUBLIC_LOAD_DATA_ = [null,[null,null,null,null,null,null,null,null,"yantra-feedback",null,[null,null,null,null,null,null,1]]];</script></body></html>';
    const emptyHarness = loadWorkerHarness({
      fetchImpl: async () =>
        new Response(emptyFormHtml, { status: 200, headers: { "Content-Type": "text/html" } }),
    });
    const emptyRes = await emptyHarness.workerExport.fetch(
      new Request("https://vidhak.com/yantra/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: "suggestion", message: "Add webhook retries" }),
      }),
      { GOOGLE_CLIENT_SECRET: "test-secret" },
    );
    assert.equal(emptyRes.status, 503);
    const emptyBody = await emptyRes.json();
    assert.equal(emptyBody.code, "FORM_NO_FIELDS");
    assert.equal(/google/i.test(emptyBody.error), false);

    // Landing page header must not render the feedback button; Hub header keeps it and has no editable email input
    const indexHtml = fs.readFileSync(
      path.resolve(import.meta.dirname, "..", "public", "index.html"),
      "utf8",
    );
    const landingSection = indexHtml.split('<div id="hubApp"')[0];
    const hubSection = indexHtml.split('<div id="hubApp"')[1] || "";
    assert.equal(landingSection.includes("open-feedback-modal"), false);
    assert.equal(hubSection.includes("open-feedback-modal"), true);
    assert.equal(indexHtml.includes('id="fbEmail"'), false);
    assert.equal(landingSection.includes("open-tokens-modal"), false);
    assert.equal(hubSection.includes("open-tokens-modal"), true);
    assert.equal(hubSection.includes('id="tokensModal"'), true);
    assert.equal(hubSection.includes("https://vidhak.com/yantra/mcp"), true);
  }

  // 18. Personal access tokens (/api/tokens) generate, list, authenticate /yantra/mcp for agy, and revoke
  {
    const storedTokens = new Map();
    const { workerExport, signPayload, getSigningSecret } = loadWorkerHarness({
      fetchImpl: async (url, init = {}) => {
        const u = String(url);
        if (!u.includes("/v1beta/sql")) {
          throw new Error(`Unexpected fetch URL in token test: ${u}`);
        }
        const body = JSON.parse(init.body || "{}");
        const query = String(body.query || "");
        if (/SELECT COUNT\(\*\) AS active_count/i.test(query)) {
          const activeCount = Array.from(storedTokens.values()).filter((t) => !t.revoked_at).length;
          return new Response(
            JSON.stringify({ types: [{ name: "active_count" }], rows: [[activeCount]] }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (/INSERT INTO .*user_access_tokens/i.test(query)) {
          const valsMatch = query.match(/VALUES\s*\(([\s\S]*)\)/i);
          assert.ok(valsMatch, `Unexpected INSERT query: ${query}`);
          const parts = valsMatch[1].split(",").map((p) => p.trim().replace(/^'|'$/g, ""));
          const [id, userSub, userEmail, name, tokenHash, tokenPrefix, createdAt] = parts;
          assert.equal(tokenHash.length, 64, "token_hash must be SHA-256 hex");
          assert.equal(tokenHash.startsWith("yantra_pat_"), false, "raw token must not be stored");
          storedTokens.set(id, {
            id,
            user_sub: userSub,
            user_email: userEmail,
            name,
            token_hash: tokenHash,
            token_prefix: tokenPrefix,
            created_at: Number(createdAt),
            last_used_at: null,
            revoked_at: null,
          });
          return new Response(JSON.stringify({ types: [], rows: [], rowsAffected: 1 }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (/SELECT id, name, token_prefix, created_at, last_used_at, revoked_at/i.test(query)) {
          const subMatch = query.match(/WHERE user_sub = '([^']*)'/i);
          const sub = subMatch ? subMatch[1] : "";
          const rows = Array.from(storedTokens.values())
            .filter((t) => t.user_sub === sub)
            .sort((a, b) => b.created_at - a.created_at)
            .map((t) => [t.id, t.name, t.token_prefix, t.created_at, t.last_used_at, t.revoked_at]);
          return new Response(
            JSON.stringify({
              types: [
                { name: "id" },
                { name: "name" },
                { name: "token_prefix" },
                { name: "created_at" },
                { name: "last_used_at" },
                { name: "revoked_at" },
              ],
              rows,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (/SELECT id, user_sub[\s\S]*FROM .*user_access_tokens/i.test(query)) {
          const hashMatch = query.match(/token_hash = '([^']*)'/i);
          const hash = hashMatch ? hashMatch[1] : "";
          const found = Array.from(storedTokens.values()).find(
            (t) => t.token_hash === hash && t.revoked_at == null,
          );
          return new Response(
            JSON.stringify({
              types: [{ name: "id" }, { name: "user_sub" }],
              rows: found ? [[found.id, found.user_sub]] : [],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (/UPDATE .*user_access_tokens[\s\S]*SET last_used_at = (\d+)/i.test(query)) {
          const tsMatch = query.match(/SET last_used_at = (\d+)/i);
          const idMatch = query.match(/WHERE id = '([^']*)'/i);
          const tok = idMatch ? storedTokens.get(idMatch[1]) : null;
          if (tok && tsMatch) tok.last_used_at = Number(tsMatch[1]);
          return new Response(JSON.stringify({ types: [], rows: [], rowsAffected: tok ? 1 : 0 }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (/UPDATE .*user_access_tokens[\s\S]*SET revoked_at = (\d+)/i.test(query)) {
          const tsMatch = query.match(/SET revoked_at = (\d+)/i);
          const idMatch = query.match(/WHERE id = '([^']*)' AND user_sub = '([^']*)'/i);
          const tok = idMatch ? storedTokens.get(idMatch[1]) : null;
          if (tok && tok.user_sub === idMatch[2] && tok.revoked_at == null) {
            tok.revoked_at = Number(tsMatch[1]);
            return new Response(JSON.stringify({ types: [], rows: [], rowsAffected: 1 }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            });
          }
          return new Response(JSON.stringify({ types: [], rows: [], rowsAffected: 0 }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(JSON.stringify({ types: [], rows: [], rowsAffected: 1 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      },
    });

    const tokEnv = {
      PUBLIC_ORIGIN: "https://vidhak.com",
      TIDB_PASSWORD: "pw",
      GOOGLE_CLIENT_ID: "gid",
      GOOGLE_CLIENT_SECRET: "gsec",
    };
    const secret = await getSigningSecret(tokEnv);
    const sessionCookie = await signPayload(
      {
        type: "user_session",
        sub: "u-tok-1",
        email: "dev@vidhak.com",
        name: "Dev User",
        exp: Date.now() + 60000,
      },
      secret,
    );
    const cookieHeader = `yantra_session=${encodeURIComponent(sessionCookie)}`;

    // Unauthenticated /api/tokens requests fail closed with 401
    const unauthList = await workerExport.fetch(
      new Request("https://vidhak.com/yantra/api/tokens", { method: "GET" }),
      tokEnv,
    );
    assert.equal(unauthList.status, 401);

    // Create token
    const createRes = await workerExport.fetch(
      new Request("https://vidhak.com/yantra/api/tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookieHeader },
        body: JSON.stringify({ name: "My Laptop agy" }),
      }),
      tokEnv,
    );
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.ok, true);
    assert.ok(created.token.startsWith("yantra_pat_"));
    assert.equal(created.tokenInfo.name, "My Laptop agy");
    assert.equal(created.tokenInfo.revokedAt, null);
    assert.equal(
      created.command,
      `agy mcp add --header "Authorization: Bearer ${created.token}" yantra https://vidhak.com/yantra/mcp`,
    );

    // List tokens does not leak raw token
    const listRes = await workerExport.fetch(
      new Request("https://vidhak.com/yantra/api/tokens", {
        method: "GET",
        headers: { Cookie: cookieHeader },
      }),
      tokEnv,
    );
    assert.equal(listRes.status, 200);
    const listData = await listRes.json();
    assert.equal(listData.tokens.length, 1);
    assert.equal(listData.tokens[0].id, created.tokenInfo.id);
    assert.equal(JSON.stringify(listData).includes(created.token), false);

    // Authenticate /yantra/mcp using Bearer token (and lowercase bearer)
    for (const scheme of ["Bearer", "bearer"]) {
      const mcpRes = await workerExport.fetch(
        new Request("https://vidhak.com/yantra/mcp", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `${scheme} ${created.token}`,
          },
          body: JSON.stringify({ jsonrpc: "2.0", id: `pat-${scheme}`, method: "tools/list" }),
        }),
        tokEnv,
      );
      assert.equal(mcpRes.status, 200);
      const mcpBody = await mcpRes.json();
      const toolNames = (mcpBody.result?.tools || []).map((t) => t.name);
      assert.ok(
        toolNames.includes("hub_list_saved_servers"),
        "PAT should resolve userSub and expose user saved server tools",
      );
    }

    // Revoke token
    const revokeRes = await workerExport.fetch(
      new Request(
        `https://vidhak.com/yantra/api/tokens?id=${encodeURIComponent(created.tokenInfo.id)}`,
        {
          method: "DELETE",
          headers: { Cookie: cookieHeader },
        },
      ),
      tokEnv,
    );
    assert.equal(revokeRes.status, 200);
    const revokeBody = await revokeRes.json();
    assert.equal(revokeBody.ok, true);
    assert.equal(revokeBody.revoked, true);

    // Revoked token is immediately rejected by /yantra/mcp with 401
    const rejectedRes = await workerExport.fetch(
      new Request("https://vidhak.com/yantra/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${created.token}`,
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: "revoked-check", method: "tools/list" }),
      }),
      tokEnv,
    );
    assert.equal(rejectedRes.status, 401);
  }

  console.log("All worker/test-github-tools.mjs tests passed.");
}

await runTests();
