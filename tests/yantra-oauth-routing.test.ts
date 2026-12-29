import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

// The dashboard client is a single browser IIFE, so the routing helpers cannot
// be imported. They are lifted out of the source and evaluated in isolation,
// which tests the shipped code rather than a copy of it.
const SRC = readFileSync(
  fileURLToPath(new URL("../yantra-src/yantra.js", import.meta.url)),
  "utf8",
);

function sliceBlock(marker: string, open: string, close: string): string {
  const start = SRC.indexOf(marker);
  assert.ok(start >= 0, `yantra-src/yantra.js no longer contains ${marker}`);
  const from = SRC.indexOf(open, start + marker.length - 1);
  let depth = 0;
  for (let i = from; i < SRC.length; i += 1) {
    if (SRC[i] === open) depth += 1;
    else if (SRC[i] === close) {
      depth -= 1;
      if (depth === 0) return SRC.slice(start, i + 1);
    }
  }
  throw new Error(`unbalanced ${open}${close} for ${marker}`);
}

const ROUTES = sliceBlock("const OAUTH_SERVICE_ROUTES = [", "[", "]") + ";";
const URL_HOST = sliceBlock("function urlHost(raw)", "{", "}");
const OAUTH_SERVICE_FOR = sliceBlock("function oauthServiceFor(s)", "{", "}");
const SERVICE_LOGIN = sliceBlock("function serviceLoginRouteFor(s, opts = {})", "{", "}");
const LOGIN_URL = sliceBlock("function oauthLoginUrl(servicePath)", "{", "}");

const routing = new Function(
  `${ROUTES}\n${URL_HOST}\n${OAUTH_SERVICE_FOR}\n${SERVICE_LOGIN}\nconst API_PREFIX = '/yantra/api';\n${LOGIN_URL}\nreturn { oauthServiceFor, serviceLoginRouteFor, oauthLoginUrl };`,
)() as {
  oauthServiceFor: (s: unknown) => { slug: string; path: string } | null;
  serviceLoginRouteFor: (
    s: unknown,
    opts?: { skipOAuthRedirect?: boolean },
  ) => { path: string } | null;
  oauthLoginUrl: (servicePath: string) => string;
};

test("a Google server reaches its login route whatever its slug is", () => {
  const reported = {
    url: "https://sheets.googleapis.com/v4",
    authType: "oauth",
    slug: "google-sheets-mcp",
  };
  assert.equal(routing.oauthServiceFor(reported)?.path, "gsheets");
  assert.equal(routing.oauthServiceFor({ ...reported, slug: undefined })?.path, "gsheets");
  assert.equal(routing.oauthServiceFor({ ...reported, slug: "" })?.path, "gsheets");
  assert.equal(routing.oauthServiceFor({ ...reported, slug: "my-custom-name" })?.path, "gsheets");
});

test("the catalog slug still routes even when the URL is not a Google host", () => {
  assert.equal(
    routing.oauthServiceFor({ slug: "google-sheets-mcp", url: "https://proxy.example.com/sheets" })
      ?.path,
    "gsheets",
  );
  assert.equal(
    routing.oauthServiceFor({ slug: "github-remote-mcp", url: "https://x.example/mcp" })?.path,
    "github",
  );
});

test("the URL is matched by host, not by substring", () => {
  const byUrl = (url: string) => routing.oauthServiceFor({ url, authType: "oauth" })?.path ?? null;
  assert.equal(byUrl("https://sheets.googleapis.com/v4"), "gsheets");
  assert.equal(byUrl("HTTPS://SHEETS.GOOGLEAPIS.COM/v4"), "gsheets");
  assert.equal(byUrl("https://sheets.googleapis.com:443/v4"), "gsheets");
  assert.equal(byUrl("sheets.googleapis.com/v4"), "gsheets");
  assert.equal(byUrl("https://www.sheets.googleapis.com/v4"), "gsheets");
  assert.equal(byUrl("https://gmailmcp.googleapis.com/mcp"), "gmail");
  assert.equal(byUrl("https://api.githubcopilot.com/mcp"), "github");
  // A host that merely contains a Google host is somebody else's server.
  assert.equal(byUrl("https://evil-sheets.googleapis.com/v4"), null);
  assert.equal(byUrl("https://sheets.googleapis.com.attacker.example/v4"), null);
  assert.equal(byUrl("https://example.com/sheets.googleapis.com/v4"), null);
  assert.equal(byUrl(""), null);
});

test("a no-auth server is never handed to a login route", () => {
  const server = { url: "https://sheets.googleapis.com/v4", authType: "none" };
  assert.equal(routing.serviceLoginRouteFor(server), null);
});

test("the return from consent connects quietly instead of bouncing back to login", () => {
  const server = { url: "https://sheets.googleapis.com/v4", authType: "oauth" };
  assert.equal(routing.serviceLoginRouteFor(server)?.path, "gsheets");
  assert.equal(routing.serviceLoginRouteFor(server, { skipOAuthRedirect: true }), null);
});

test("the login URL points at the worker's per-service route", () => {
  assert.equal(
    routing.oauthLoginUrl("gsheets"),
    "/yantra/api/oauth/gsheets/login?return_to=%2Fyantra%2F%23mcp-hub",
  );
});

test("every failure in connectServer falls back to the service login route", () => {
  const connectServer = sliceBlock("async function connectServer(id, opts = {})", "{", "}");
  const calls = connectServer.match(/fallBackToServiceLogin\(\)/g) ?? [];
  // One early redirect plus the generic MCP OAuth branch and the bearer
  // connect branch: three places a Google-backed server can fail today.
  assert.ok(calls.length >= 3, `connectServer only falls back ${calls.length} time(s)`);
  assert.match(connectServer, /startOAuthLogin\(serviceLogin\)/);
  assert.doesNotMatch(connectServer, /startOAuthLogin\(oauthRoute\)/);
});
