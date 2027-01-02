import assert from "node:assert/strict";
import test from "node:test";
import { describeAuthModes } from "../src/lib/auth-display.ts";
import { MCP_CATALOG } from "../src/lib/catalog.ts";

const DOCUMENTED = [
  "composio-mcp",
  "zapier-mcp",
  "pipedream-mcp",
  "cloudflare-api-mcp",
  "github-remote-mcp",
  "supabase-mcp",
  "sentry-mcp",
  "notion-mcp",
  "linear-mcp",
  "vercel-platform-mcp",
  "neon-mcp",
  "figma-mcp",
  "gitlab-mcp",
  "weir-x-reddit-mcp",
];

test("every documented slug exists in the catalog", () => {
  const slugs = new Set(MCP_CATALOG.map((entry) => entry.slug));
  for (const slug of DOCUMENTED) {
    assert.ok(slugs.has(slug), `catalog has no entry for ${slug}`);
  }
});

test("documented entries carry an https docs link and at least one auth mode", () => {
  for (const slug of DOCUMENTED) {
    const entry = MCP_CATALOG.find((item) => item.slug === slug);
    assert.ok(entry?.docsUrl?.startsWith("https://"), `${slug} has no https docsUrl`);
    assert.ok((entry?.authModes?.length ?? 0) > 0, `${slug} has no authModes`);
  }
});

test("documented entries explain what to do before connecting", () => {
  for (const slug of DOCUMENTED) {
    const note = MCP_CATALOG.find((item) => item.slug === slug)?.setupNote;
    assert.ok(note && note.length > 40, `${slug} has no usable setupNote`);
    assert.ok(note.length < 260, `${slug} setupNote is too long for the modal`);
  }
});

test("the recommended authType is one of the documented modes", () => {
  for (const slug of DOCUMENTED) {
    const entry = MCP_CATALOG.find((item) => item.slug === slug);
    assert.ok(
      entry?.authModes?.includes(entry.authType),
      `${slug}: authType ${entry?.authType} is not in ${JSON.stringify(entry?.authModes)}`,
    );
  }
});

test("OAuth-primary servers recommend OAuth, not a pasted token", () => {
  for (const slug of [
    "notion-mcp",
    "linear-mcp",
    "sentry-mcp",
    "supabase-mcp",
    "zapier-mcp",
    "weir-x-reddit-mcp",
  ]) {
    assert.equal(MCP_CATALOG.find((item) => item.slug === slug)?.authType, "oauth", slug);
  }
});

test("describeAuthModes reads as a sentence, not a product name", () => {
  assert.equal(describeAuthModes(["oauth", "bearer"], "oauth"), "OAuth or API key");
  assert.equal(describeAuthModes(["oauth"], "oauth"), "OAuth");
  assert.equal(describeAuthModes(undefined, "none"), "No auth");
  assert.equal(describeAuthModes([], "bearer"), "API key");
});

test("entries without docs keep the catalog's own defaults", () => {
  const plain = MCP_CATALOG.find((item) => item.slug === "custom-sse-bridge");
  assert.equal(plain?.docsUrl, undefined);
  assert.equal(plain?.authType, "none");
});
