import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { describeAuthModes } from "../src/lib/auth-display.ts";
import { MCP_CATALOG } from "../src/lib/catalog.ts";
import {
  isAuthFailureForApiKeyFallback,
  isWeirMcpUrl,
  mergeSavedMcpCredentials,
  refreshWithCrossIsolateLease,
  resolveEffectiveBearerToken,
} from "../worker/index.js";

const YANTRA_SRC = readFileSync(
  fileURLToPath(new URL("../yantra-src/yantra.js", import.meta.url)),
  "utf8",
);
const WORKER_SRC = readFileSync(
  fileURLToPath(new URL("../worker/index.js", import.meta.url)),
  "utf8",
);

function sliceBlock(src: string, marker: string, open: string, close: string): string {
  const start = src.indexOf(marker);
  assert.ok(start >= 0, `missing ${marker}`);
  const from = src.indexOf(open, start + marker.length - 1);
  let depth = 0;
  for (let i = from; i < src.length; i += 1) {
    if (src[i] === open) depth += 1;
    else if (src[i] === close) {
      depth -= 1;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error(`unbalanced ${open}${close} for ${marker}`);
}

test("Weir catalog entry lists public X data only and supports OAuth + API key", () => {
  const weir = MCP_CATALOG.find((item) => item.slug === "weir-x-reddit-mcp");
  assert.ok(weir, "weir-x-reddit-mcp should remain in MCP_CATALOG");
  assert.equal(weir.defaultUrl, "https://api.weirapp.io/mcp");
  assert.equal(weir.transport, "streamable-http");
  assert.equal(weir.authType, "oauth");
  assert.deepEqual(weir.authModes, ["oauth", "bearer"]);
  assert.equal(describeAuthModes(weir.authModes, weir.authType), "OAuth or API key");
  assert.equal(weir.docsUrl, "https://docs.weirapp.io/mcp");
  assert.doesNotMatch(weir.name, /reddit/i);
  assert.doesNotMatch(weir.description, /reddit/i);
  assert.match(weir.setupNote ?? "", /not reddit/i);
  assert.match(weir.setupNote ?? "", /google/i);
  assert.match(weir.setupNote ?? "", /weir_live_/i);
});

test("worker and Yantra catalogs match Weir X-only OAuth + API key metadata", () => {
  const workerStart = WORKER_SRC.indexOf('slug: "weir-x-reddit-mcp"');
  assert.ok(workerStart >= 0, "worker catalog missing weir-x-reddit-mcp");
  const workerEntry = WORKER_SRC.slice(workerStart, workerStart + 700);
  assert.match(workerEntry, /name:\s*"X \(Twitter\) MCP \(Weir\)"/);
  assert.match(workerEntry, /authType:\s*"oauth"/);
  assert.match(workerEntry, /authModes:\s*\["oauth",\s*"bearer"\]/);
  const workerDesc = workerEntry.match(/description:\s*\n?\s*"([^"]+)"/)?.[1] ?? "";
  assert.doesNotMatch(workerDesc, /reddit/i);

  const yantraStart = YANTRA_SRC.indexOf('slug: "weir-x-reddit-mcp"');
  assert.ok(yantraStart >= 0, "yantra catalog missing weir-x-reddit-mcp");
  const yantraEntry = YANTRA_SRC.slice(yantraStart, yantraStart + 700);
  assert.match(yantraEntry, /name:\s*"X \(Twitter\) MCP \(Weir\)"/);
  assert.match(yantraEntry, /authType:\s*"oauth"/);
  assert.match(yantraEntry, /authModes:\s*\["oauth",\s*"bearer"\]/);
  const yantraDesc = yantraEntry.match(/description:\s*\n?\s*"([^"]+)"/)?.[1] ?? "";
  assert.doesNotMatch(yantraDesc, /reddit/i);
});

test("isWeirMcpUrl matches api.weirapp.io strictly by hostname", () => {
  const yantraHelper = sliceBlock(YANTRA_SRC, "function isWeirMcpUrl(rawUrl)", "{", "}");
  const yantraIsWeir = new Function(`${yantraHelper}; return isWeirMcpUrl;`)() as (
    rawUrl: string,
  ) => boolean;

  for (const fn of [isWeirMcpUrl, yantraIsWeir]) {
    assert.equal(fn("https://api.weirapp.io/mcp"), true);
    assert.equal(fn("HTTPS://API.WEIRAPP.IO/mcp"), true);
    assert.equal(fn("https://api.weirapp.io/mcp?foo=bar"), true);
    assert.equal(fn("https://evil-api.weirapp.io/mcp"), false);
    assert.equal(fn("https://api.weirapp.io.attacker.example/mcp"), false);
    assert.equal(fn("https://example.com/api.weirapp.io/mcp"), false);
    assert.equal(fn("not-a-url"), false);
    assert.equal(fn(""), false);
  }
});

test("Yantra authLabel displays dual auth support for OAuth + API key entries", () => {
  const authLabelSrc = sliceBlock(YANTRA_SRC, "function authLabel(s)", "{", "}");
  const authLabel = new Function(`${authLabelSrc}; return authLabel;`)() as (s: {
    authType?: string;
    authModes?: string[];
  }) => string;

  assert.equal(authLabel({ authType: "oauth", authModes: ["oauth", "bearer"] }), "oauth / api key");
  assert.equal(authLabel({ authType: "oauth", hasOAuth: true, hasApiKey: true }), "oauth / api key");
  assert.equal(authLabel({ authType: "oauth" }), "oauth");
  assert.equal(authLabel({ authType: "bearer" }), "api key");
  assert.equal(authLabel({ authType: "none" }), "no auth");
});

test("mergeSavedMcpCredentials preserves saved OAuth tokens when editing with blank token", () => {
  const existing = {
    bearerToken: "weir_oauth_access_1",
    refreshToken: "weir_oauth_refresh_1",
    tokenExpiresAt: 1900000000000,
    clientId: "dcr-client-1",
    clientSecret: "",
    tokenAuthMethod: "none",
    oauthScope: "read:social usage:read monitors:read offline_access",
    authorizationEndpoint: "https://api.weirapp.io/oauth/authorize",
    tokenEndpoint: "https://api.weirapp.io/oauth/token",
    oauthResource: "https://api.weirapp.io/mcp",
    apiKey: "",
    sessionId: "sess-1",
  };
  const merged = mergeSavedMcpCredentials(existing, "oauth", {
    authType: "oauth",
    bearerToken: "",
  });
  assert.equal(merged.bearerToken, "weir_oauth_access_1");
  assert.equal(merged.refreshToken, "weir_oauth_refresh_1");
  assert.equal(merged.tokenExpiresAt, 1900000000000);
  assert.equal(merged.clientId, "dcr-client-1");
  assert.equal(merged.tokenEndpoint, "https://api.weirapp.io/oauth/token");
  assert.equal(merged.oauthResource, "https://api.weirapp.io/mcp");
  assert.equal(merged.sessionId, "sess-1");
});

test("mergeSavedMcpCredentials supports saving both API key and OAuth in either order", () => {
  // API key first -> OAuth callback
  const afterOAuth = mergeSavedMcpCredentials(
    { bearerToken: "weir_live_initial" },
    "bearer",
    {
      authType: "oauth",
      bearerToken: "weir_oauth_access_2",
      refreshToken: "weir_oauth_refresh_2",
      tokenEndpoint: "https://api.weirapp.io/oauth/token",
      clientId: "dcr-client-2",
    },
  );
  assert.equal(afterOAuth.bearerToken, "weir_oauth_access_2");
  assert.equal(afterOAuth.refreshToken, "weir_oauth_refresh_2");
  assert.equal(afterOAuth.apiKey, "weir_live_initial");
  assert.equal(resolveEffectiveBearerToken({ ...afterOAuth, authType: "oauth" }), "weir_oauth_access_2");

  // OAuth first -> add API key
  const afterApiKey = mergeSavedMcpCredentials(afterOAuth, "oauth", {
    authType: "bearer",
    bearerToken: "weir_live_updated",
  });
  assert.equal(afterApiKey.bearerToken, "weir_oauth_access_2");
  assert.equal(afterApiKey.refreshToken, "weir_oauth_refresh_2");
  assert.equal(afterApiKey.tokenEndpoint, "https://api.weirapp.io/oauth/token");
  assert.equal(afterApiKey.apiKey, "weir_live_updated");
  assert.equal(resolveEffectiveBearerToken({ ...afterApiKey, authType: "bearer" }), "weir_live_updated");

  // OAuth fallback when bearerToken is empty
  assert.equal(
    resolveEffectiveBearerToken({ ...afterApiKey, authType: "oauth", bearerToken: "" }),
    "weir_live_updated",
  );
});

test("worker OAuth start route sends unauthenticated requests through Google auth before Weir", () => {
  assert.match(WORKER_SRC, /const resumeUrl = `\/yantra\/api\/oauth\/mcp\/start\?\$\{resumeQs\}`;/);
  assert.match(WORKER_SRC, /googleLoginUrl\.searchParams\.set\("return_to", resumeUrl\);/);
  assert.match(WORKER_SRC, /error:\s*"yantra_signin_required"/);
});

test("Yantra modal wires Reconnect with OAuth action to /oauth/mcp/start", () => {
  const html = readFileSync(
    fileURLToPath(new URL("../public/index.html", import.meta.url)),
    "utf8",
  );
  assert.match(html, /id="fReconnectOAuthBtn"[^>]*data-action="reconnect-oauth"/);
  assert.match(YANTRA_SRC, /async function reconnectServerOAuth\(\)/);
  assert.match(YANTRA_SRC, /action === "reconnect-oauth"\) reconnectServerOAuth\(\)/);
  assert.match(YANTRA_SRC, /promptConsent:\s*true/);
});

test("refreshWithCrossIsolateLease rotates a single-use refresh token only once across concurrent callers", async () => {
  let leaseOwner: string | null = null;
  let storedServer = {
    id: "srv-weir",
    authType: "oauth",
    bearerToken: "expired-at",
    refreshToken: "rt-1",
    tokenExpiresAt: Date.now() - 10_000,
  };
  let refreshCalls = 0;

  const makeRunner = (owner: string) =>
    refreshWithCrossIsolateLease({
      initialServer: { ...storedServer },
      acquireLease: async () => {
        if (leaseOwner !== null) return false;
        leaseOwner = owner;
        return true;
      },
      releaseLease: async () => {
        if (leaseOwner === owner) leaseOwner = null;
      },
      readLatest: async () => ({ ...storedServer }),
      performRefresh: async (_latest, activeRt) => {
        refreshCalls += 1;
        assert.equal(activeRt, "rt-1");
        await new Promise((resolve) => setTimeout(resolve, 25));
        return {
          accessToken: "fresh-at-2",
          refreshToken: "rt-2",
          tokenExpiresAt: Date.now() + 3600_000,
        };
      },
      saveUpdated: async (updated) => {
        storedServer = { ...updated };
      },
      waitDelaysMs: [15, 25, 40],
    });

  const [first, second] = await Promise.all([makeRunner("isolate-a"), makeRunner("isolate-b")]);
  assert.equal(refreshCalls, 1);
  assert.equal(first.bearerToken, "fresh-at-2");
  assert.equal(first.refreshToken, "rt-2");
  assert.equal(second.bearerToken, "fresh-at-2");
  assert.equal(second.refreshToken, "rt-2");
  assert.equal(leaseOwner, null);
});

test("isAuthFailureForApiKeyFallback only allows fallback on auth failures, never 402/429/503", () => {
  assert.equal(isAuthFailureForApiKeyFallback(new Error("HTTP 401 unauthorized")), true);
  assert.equal(isAuthFailureForApiKeyFallback(new Error("OAuth error: invalid_grant")), true);
  assert.equal(isAuthFailureForApiKeyFallback(new Error("Token has been revoked")), true);
  assert.equal(isAuthFailureForApiKeyFallback(new Error("HTTP 402 quota_exceeded")), false);
  assert.equal(isAuthFailureForApiKeyFallback(new Error("402 out of credits")), false);
  assert.equal(isAuthFailureForApiKeyFallback(new Error("HTTP 429 rate_limit_exceeded")), false);
  assert.equal(isAuthFailureForApiKeyFallback(new Error("HTTP 503 source_unavailable")), false);
});
