import assert from "node:assert/strict";
import test from "node:test";
import {
  describeServerStatus,
  describeTokenExpiry,
  isDestructiveTool,
} from "../src/lib/server-health.ts";

const NOW = 1_700_000_000_000;
const MIN = 60_000;
const HOUR = 60 * MIN;

test("no expiry published means no badge", () => {
  assert.equal(describeTokenExpiry(undefined, NOW), null);
  assert.equal(describeTokenExpiry(null, NOW), null);
  assert.equal(describeTokenExpiry(0, NOW), null);
  assert.equal(describeTokenExpiry(Number.NaN, NOW), null);
});

test("an expired token says so instead of waiting for a 401", () => {
  const note = describeTokenExpiry(NOW - 1000, NOW);
  assert.equal(note?.label, "Token expired");
  assert.equal(note?.tone, "error");
});

test("a token expiring within ten minutes warns", () => {
  const note = describeTokenExpiry(NOW + 5 * MIN, NOW);
  assert.equal(note?.label, "Token expires in 5m");
  assert.equal(note?.tone, "warning");
});

test("longer-lived tokens read in hours and days", () => {
  assert.equal(describeTokenExpiry(NOW + 3 * HOUR, NOW)?.label, "Token expires in 3h");
  assert.equal(describeTokenExpiry(NOW + 50 * HOUR, NOW)?.label, "Token expires in 2d");
  assert.equal(describeTokenExpiry(NOW + 3 * HOUR, NOW)?.tone, "neutral");
});

test("status reads as a sentence, not a machine value", () => {
  assert.equal(describeServerStatus("connected").label, "Connected");
  assert.equal(describeServerStatus("connecting").label, "Connecting");
  assert.equal(describeServerStatus("error").label, "Needs attention");
  assert.equal(describeServerStatus("disconnected").label, "Not connected");
});

test("undecryptable credentials outrank the stored status", () => {
  const note = describeServerStatus("disconnected", true);
  assert.equal(note.label, "Credentials unreadable");
  assert.equal(note.tone, "error");
});

test("destructive tools are flagged in every naming style", () => {
  for (const name of [
    "delete_repo",
    "repo_delete",
    "drop_table",
    "revoke_token",
    "reset_password",
    "transfer_funds",
    "delete-file",
    "gmail.delete",
  ]) {
    assert.equal(isDestructiveTool(name), true, name);
  }
});

test("read-only and neutral tools are not flagged", () => {
  for (const name of [
    "list_issues",
    "search_repos",
    "get_file_contents",
    "update_issue",
    "create_pull_request",
    "refresh_token",
    "refreshOAuth",
  ]) {
    assert.equal(isDestructiveTool(name), false, name);
  }
});
