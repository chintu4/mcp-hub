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
    const body = await res.json();
    assert.equal(body.id, reqId);
    assert.ok(body.error);
    assert.match(body.error.message, /GitHub API 404/);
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

  console.log("All worker/test-github-tools.mjs tests passed.");
}

await runTests();
