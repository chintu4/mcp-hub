import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { timingSafeEqualStr, verifyPkceS256 } from "../src/lib/oauth.ts";

const verifier = crypto.randomBytes(32).toString("base64url");
const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");

test("accepts the matching S256 verifier", () => {
  assert.equal(verifyPkceS256(verifier, challenge), true);
});

test("rejects a different verifier", () => {
  assert.equal(verifyPkceS256(crypto.randomBytes(32).toString("base64url"), challenge), false);
});

test("timingSafeEqualStr compares without throwing on length mismatch", () => {
  assert.equal(timingSafeEqualStr("abc", "abc"), true);
  assert.equal(timingSafeEqualStr("abc", "abcd"), false);
  assert.equal(timingSafeEqualStr("", ""), true);
});
