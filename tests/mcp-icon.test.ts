import assert from "node:assert/strict";
import test from "node:test";
import { iconCandidates, normalizeIconHost } from "../src/lib/mcp-icon.ts";

test("server-published icons come first, and safe formats before svg", () => {
  const out = iconCandidates({
    url: "https://mcp.example.com/mcp",
    serverIcons: [
      { src: "https://mcp.example.com/logo.svg", mimeType: "image/svg+xml" },
      { src: "https://mcp.example.com/logo.png", mimeType: "image/png" },
    ],
  });
  assert.deepEqual(out.slice(0, 2), [
    "https://mcp.example.com/logo.png",
    "https://mcp.example.com/logo.svg",
  ]);
});

test("host icons follow on the normalized root domain, apple-touch-icon before favicon", () => {
  const out = iconCandidates({ url: "https://mcp.notion.com/mcp" });
  assert.deepEqual(out, [
    "https://notion.com/apple-touch-icon.png",
    "https://notion.com/favicon.ico",
  ]);
  assert.deepEqual(iconCandidates({ url: "https://api.weirapp.io/mcp" }), [
    "https://weirapp.io/apple-touch-icon.png",
    "https://weirapp.io/favicon.ico",
  ]);
});

test("normalizeIconHost preserves overrides and avoids stripping down to a bare TLD", () => {
  assert.equal(normalizeIconHost("api.githubcopilot.com"), "github.com");
  assert.equal(normalizeIconHost("calendarmcp.googleapis.com"), "calendar.google.com");
  assert.equal(normalizeIconHost("gmailmcp.googleapis.com"), "mail.google.com");
  assert.equal(normalizeIconHost("mapstools.googleapis.com"), "maps.google.com");
  assert.equal(normalizeIconHost("unknown.googleapis.com"), "google.com");
  assert.equal(normalizeIconHost("mcp.svc.cloud.microsoft"), "microsoft.com");
  assert.equal(normalizeIconHost("browser.mcp.cloudflare.com"), "cloudflare.com");
  assert.equal(normalizeIconHost("netlify-mcp.netlify.app"), "netlify.com");
  assert.equal(normalizeIconHost("api.weirapp.io"), "weirapp.io");
  assert.equal(normalizeIconHost("auth.acme.dev"), "acme.dev");
  assert.equal(normalizeIconHost("app.acme.dev"), "acme.dev");
  assert.equal(normalizeIconHost("api.io"), "api.io");
  assert.equal(normalizeIconHost("your-aws-tunnel.trycloudflare.com"), "");
  assert.equal(normalizeIconHost("abc.ngrok-free.app"), "");
  assert.equal(normalizeIconHost("demo.loca.lt"), "");
  assert.equal(normalizeIconHost("your-tidb-mcp-proxy.example.com"), "");
  assert.equal(normalizeIconHost("your-worker.workers.dev"), "");
  assert.equal(normalizeIconHost("localhost"), "");
  assert.equal(normalizeIconHost("127.0.0.1"), "");
  assert.deepEqual(iconCandidates({ url: "https://your-aws-tunnel.trycloudflare.com/sse" }), []);
});

test("an explicit catalog logo takes priority over server and host icons", () => {
  const out = iconCandidates({
    url: "https://mcp.example.com/mcp",
    catalogIconUrl: "/logos/example.svg",
    serverIcons: [{ src: "https://mcp.example.com/server.png", mimeType: "image/png" }],
  });
  assert.equal(out[0], "/logos/example.svg");
  assert.equal(out[1], "https://mcp.example.com/server.png");
});

test("known MCP subdomains use their product host for fallback icons", () => {
  assert.deepEqual(iconCandidates({ url: "https://api.githubcopilot.com/mcp/" }), [
    "https://github.com/apple-touch-icon.png",
    "https://github.com/favicon.ico",
  ]);
  assert.deepEqual(iconCandidates({ url: "https://calendarmcp.googleapis.com/mcp/v1self" }), [
    "https://calendar.google.com/apple-touch-icon.png",
    "https://calendar.google.com/favicon.ico",
  ]);
});

test("javascript: and html data URIs from a server are dropped", () => {
  const out = iconCandidates({
    url: "https://mcp.example.com/mcp",
    serverIcons: [
      { src: "javascript:alert(1)" },
      { src: "data:text/html;base64,PHNjcmlwdD4=" },
      { src: "data:image/png;base64,iVBORw0KGgo=" },
    ],
  });
  assert.deepEqual(out.slice(0, 1), ["data:image/png;base64,iVBORw0KGgo="]);
  assert.equal(
    out.some((url) => url.startsWith("javascript:")),
    false,
  );
  assert.equal(
    out.some((url) => url.startsWith("data:text/html")),
    false,
  );
});

test("duplicates collapse and a bad URL contributes no host icons", () => {
  const out = iconCandidates({
    url: "not-a-url",
    serverIcons: [
      { src: "https://cdn.example.com/a.png" },
      { src: "https://cdn.example.com/a.png" },
    ],
  });
  assert.deepEqual(out, ["https://cdn.example.com/a.png"]);
});

test("no sources means the monogram (empty list)", () => {
  assert.deepEqual(iconCandidates({}), []);
});
