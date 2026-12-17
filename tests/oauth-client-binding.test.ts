import assert from "node:assert/strict";
import test from "node:test";
import { issueClientId, verifyClientId } from "../src/lib/oauth.ts";

const REDIRECT = "https://client.example/callback";

function register(redirectUris: string[]) {
  return issueClientId({
    clientName: "Test Client",
    redirectUris,
    tokenEndpointAuthMethod: "none",
  });
}

test("a registered client round-trips with its exact redirect_uris", () => {
  const parsed = verifyClientId(register([REDIRECT]));
  assert.ok(parsed);
  assert.deepEqual(parsed?.redirectUris, [REDIRECT]);
  assert.equal(parsed?.redirectUris.includes("https://evil.example/cb"), false);
});

test("an attacker-supplied redirect_uri is not in the registration", () => {
  const parsed = verifyClientId(register([REDIRECT]));
  assert.equal(parsed?.redirectUris.includes("https://evil.example/cb"), false);
});

test("a forged client_id with a stolen signature is rejected", () => {
  const [, signature] = register([REDIRECT]).split(".");
  const forged = Buffer.from(
    JSON.stringify({
      type: "client_registration",
      clientName: "Evil",
      redirectUris: ["https://evil.example/cb"],
      tokenEndpointAuthMethod: "none",
      iat: 1,
    }),
  ).toString("base64url");
  assert.equal(verifyClientId(`${forged}.${signature}`), null);
});

test("an opaque legacy client_id is rejected", () => {
  assert.equal(verifyClientId("mcp_client_9f2c1d"), null);
});

test("a registration with no redirect_uris is rejected", () => {
  assert.equal(verifyClientId(register([])), null);
});
