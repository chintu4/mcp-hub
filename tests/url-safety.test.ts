import assert from "node:assert/strict";
import test from "node:test";
import { assertSafeRemoteUrl, UnsafeUrlError } from "../src/lib/url-safety.ts";

const blocked = [
  "http://127.0.0.1/mcp",
  "http://localhost/mcp",
  "http://169.254.169.254/latest/meta-data",
  "http://10.1.2.3/mcp",
  "http://192.168.1.10/mcp",
  "http://172.16.0.9/mcp",
  "http://[::1]/mcp",
  "http://[fd00::1]/mcp",
  "http://100.64.0.1/mcp",
];

for (const url of blocked) {
  test(`rejects ${url}`, async () => {
    await assert.rejects(() => assertSafeRemoteUrl(url), UnsafeUrlError);
  });
}

test("allows a public IP literal without a DNS lookup", async () => {
  const parsed = await assertSafeRemoteUrl("https://93.184.216.34/mcp");
  assert.equal(parsed.hostname, "93.184.216.34");
});

test("rejects embedded credentials and non-http schemes", async () => {
  await assert.rejects(() => assertSafeRemoteUrl("https://user:pass@93.184.216.34/mcp"));
  await assert.rejects(() => assertSafeRemoteUrl("file:///etc/passwd"));
});
