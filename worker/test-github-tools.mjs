import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const workerPath = path.resolve(import.meta.dirname, "index.js");
const source = fs.readFileSync(workerPath, "utf8");

function loadWorkerHarness({ fetchImpl }) {
  const transformed = source
    .replace(/^export default\s*\{/m, "const workerExport = {")
    + "\nreturn { executeGithubTool, handleMcpServer, workerExport };";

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
        html_url: isTarget ? `https://example.invalid/chintu4/vidhak-private` : `https://example.invalid/other-org/repo-${idx}`,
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
      ""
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
      }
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
      { TIDB_PASSWORD: "pw", GOOGLE_CLIENT_SECRET: "sec" }
    );
    assert.equal(unauthRes.status, 401);
  }

  // 7. github_connect_link returns connect URL when not connected and reports connected=true when token present
  {
    const { executeGithubTool } = loadWorkerHarness({ fetchImpl: async () => { throw new Error("no fetch"); } });
    const disconnected = await executeGithubTool(
      "github_connect_link",
      { returnTo: "/yantra" },
      { GITHUB_OAUTH_CLIENT_ID: "cid", GITHUB_OAUTH_CLIENT_SECRET: "csec" },
      ""
    );
    assert.equal(disconnected.connected, false);
    assert.ok(disconnected.connectUrl.includes("/api/oauth/github/login"));

    const connected = await executeGithubTool(
      "github_connect_link",
      { token: "ghp_existing" },
      {},
      ""
    );
    assert.equal(connected.connected, true);
  }

  // 8. github_upsert_file when disconnected or 403 suggests calling github_connect_link
  {
    const { workerExport: noTokenWorker } = loadWorkerHarness({
      fetchImpl: async () => { throw new Error("no fetch without token"); },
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
            arguments: { owner: "chintu4", repo: "mcp-hub", path: "README.md", content: "hi", message: "test" },
          },
        }),
      }),
      { GITHUB_OAUTH_CLIENT_ID: "cid", GITHUB_OAUTH_CLIENT_SECRET: "csec" }
    );
    assert.equal(unauthUpsertRes.status, 200);
    const unauthUpsertBody = await unauthUpsertRes.json();
    assert.equal(unauthUpsertBody.result?.isError, true);
    assert.match(unauthUpsertBody.result?.content?.[0]?.text || "", /github_connect_link/);

    const { workerExport: forbiddenWorker } = loadWorkerHarness({
      fetchImpl: async () =>
        new Response(JSON.stringify({ message: "Resource not accessible by personal access token" }), {
          status: 403,
          headers: { "Content-Type": "application/json" },
        }),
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
            arguments: { token: "ghp_limited", owner: "chintu4", repo: "mcp-hub", path: "README.md", content: "hi", message: "test" },
          },
        }),
      }),
      { GITHUB_OAUTH_CLIENT_ID: "cid", GITHUB_OAUTH_CLIENT_SECRET: "csec" }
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
      { GITHUB_OAUTH_CLIENT_ID: "cid", GITHUB_OAUTH_CLIENT_SECRET: "csec" }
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
      { GITHUB_OAUTH_CLIENT_ID: "cid", GITHUB_OAUTH_CLIENT_SECRET: "csec" }
    );
    assert.equal(savedNoSession.status, 200);
    const bodySaved = await savedNoSession.json();
    assert.equal(bodySaved.result?.isError, true);
    assert.match(bodySaved.result?.content?.[0]?.text || "", /OAuth user session required/);
  }

  // 10. github_patch_file applies line-anchored multi-hunk edits, preserves $ literals, and commits via PUT
  {
    const initialContent = "header\nreturn `clip(${inDim}\\,0)`;\nmiddle\nrepeat\nrepeat\nfooter\n";
    let putPayload = null;
    const { executeGithubTool } = loadWorkerHarness({
      fetchImpl: async (url, init = {}) => {
        if ((init.method || "GET") === "GET") {
          return new Response(JSON.stringify({
            path: "index.html",
            sha: "sha_orig_123",
            encoding: "base64",
            content: Buffer.from(initialContent, "utf8").toString("base64"),
          }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        putPayload = JSON.parse(init.body);
        return new Response(JSON.stringify({
          content: { path: "index.html", sha: "sha_new_456" },
          commit: { sha: "commit_789", html_url: "https://example.invalid/commit/789" },
        }), { status: 200, headers: { "Content-Type": "application/json" } });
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
          { search: "return `clip(${inDim}\\,0)`;", replace: "return `clip(${inDim}\\\\,0)`;", startLine: 1, endLine: 3 },
          { search: "repeat", replace: "once", startLine: 4, endLine: 5, replaceAll: true },
        ],
      },
      {},
      ""
    );

    assert.equal(res.changed, true);
    assert.equal(res.editsApplied, 2);
    assert.equal(res.sha, "sha_new_456");
    assert.equal(putPayload.sha, "sha_orig_123");
    const decoded = Buffer.from(putPayload.content, "base64").toString("utf8");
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
        return new Response(JSON.stringify({
          path: "app.js",
          sha: "sha_1",
          encoding: "base64",
          content: Buffer.from(sampleContent, "utf8").toString("base64"),
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      },
    });

    await assert.rejects(
      () => executeGithubTool("github_patch_file", {
        token: "ghp_test",
        owner: "chintu4",
        repo: "mcp-hub",
        path: "app.js",
        expectedSha: "sha_1",
        message: "test",
        edits: [{ search: "not_present", replace: "x", startLine: 1, endLine: 4 }],
      }, {}, ""),
      /search string not found.*within lines 1-4/
    );
    await assert.rejects(
      () => executeGithubTool("github_patch_file", {
        token: "ghp_test",
        owner: "chintu4",
        repo: "mcp-hub",
        path: "app.js",
        expectedSha: "sha_1",
        message: "test",
        edits: [{ search: "gamma", replace: "delta", startLine: 1, endLine: 2 }],
      }, {}, ""),
      /search string not found.*within lines 1-2/
    );
    await assert.rejects(
      () => executeGithubTool("github_patch_file", {
        token: "ghp_test",
        owner: "chintu4",
        repo: "mcp-hub",
        path: "app.js",
        expectedSha: "sha_1",
        message: "test",
        edits: [{ search: "beta", replace: "delta", startLine: 1, endLine: 4 }],
      }, {}, ""),
      /matched 2 times.*within lines 1-4/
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
      { GITHUB_OAUTH_CLIENT_ID: "cid", GITHUB_OAUTH_CLIENT_SECRET: "csec" }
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
        return new Response(JSON.stringify({
          path: "app.js",
          sha: "sha_live_999",
          encoding: "base64",
          content: Buffer.from(sampleContent, "utf8").toString("base64"),
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      },
    });

    await assert.rejects(
      () => executeGithubTool("github_patch_file", {
        token: "ghp_test",
        owner: "chintu4",
        repo: "mcp-hub",
        path: "app.js",
        message: "missing sha",
        edits: [{ search: "line1", replace: "x", startLine: 1, endLine: 1 }],
      }, {}, ""),
      /expectedSha/
    );
    await assert.rejects(
      () => executeGithubTool("github_patch_file", {
        token: "ghp_test",
        owner: "chintu4",
        repo: "mcp-hub",
        path: "app.js",
        expectedSha: "sha_stale_111",
        message: "stale sha",
        edits: [{ search: "line1", replace: "x", startLine: 1, endLine: 1 }],
      }, {}, ""),
      /SHA mismatch/
    );
    await assert.rejects(
      () => executeGithubTool("github_patch_file", {
        token: "ghp_test",
        owner: "chintu4",
        repo: "mcp-hub",
        path: "app.js",
        expectedSha: "sha_live_999",
        message: "invalid range",
        edits: [{ search: "line1", replace: "x", startLine: 3, endLine: 2 }],
      }, {}, ""),
      /startLine and endLine must be 1-based integers/
    );
    await assert.rejects(
      () => executeGithubTool("github_patch_file", {
        token: "ghp_test",
        owner: "chintu4",
        repo: "mcp-hub",
        path: "app.js",
        expectedSha: "sha_live_999",
        message: "past EOF",
        edits: [{ search: "line3", replace: "x", startLine: 10, endLine: 12 }],
      }, {}, ""),
      /exceeds file length/
    );
    assert.equal(putCalled, false);
  }

  console.log("All worker/test-github-tools.mjs tests passed.");
}

await runTests();
