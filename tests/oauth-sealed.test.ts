import assert from "node:assert/strict";
import test from "node:test";
import { openSealedPayload, sealPayload } from "../src/lib/oauth.ts";

process.env.OAUTH_SECRET = "unit-test-oauth-secret";

test("sealed payloads round-trip and hide plaintext", () => {
  const token = sealPayload({
    type: "mcp_oauth_credential",
    clientSecret: "super-secret-value",
    exp: Date.now() + 60_000,
  });
  assert.equal(token.includes("super-secret-value"), false);
  const opened = openSealedPayload<{ clientSecret?: string; type?: string }>(token);
  assert.equal(opened?.clientSecret, "super-secret-value");
  assert.equal(opened?.type, "mcp_oauth_credential");
});

test("sealed payloads reject tampering and expiry", () => {
  const token = sealPayload({ value: "abc", exp: Date.now() + 60_000 });
  const parts = token.split(".");
  parts[2] = `${parts[2].slice(0, -2)}AA`;
  assert.equal(openSealedPayload(parts.join(".")), null);

  const expired = sealPayload({ value: "abc", exp: Date.now() - 1 });
  assert.equal(openSealedPayload(expired), null);
});

test("sealed payloads are bound to OAUTH_SECRET", () => {
  const token = sealPayload({ value: "abc", exp: Date.now() + 60_000 });
  process.env.OAUTH_SECRET = "a-different-secret";
  try {
    assert.equal(openSealedPayload(token), null);
  } finally {
    process.env.OAUTH_SECRET = "unit-test-oauth-secret";
  }
});
