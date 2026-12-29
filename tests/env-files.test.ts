import assert from "node:assert/strict";
import test from "node:test";
import {
  listEnvKeys,
  MAX_ENV_CONTENT_BYTES,
  parseEnvFile,
  validateEnvContent,
  validateEnvFilename,
  validateEnvProject,
} from "../worker/env-files.mjs";

test("accepts the env filenames a project actually uses", () => {
  for (const name of [
    ".env",
    ".env.local",
    ".env.prod",
    ".env.production.local",
    "env",
    "app.env",
  ]) {
    assert.equal(validateEnvFilename(name).ok, true, name);
  }
});

test("rejects filenames that are paths or otherwise unsafe", () => {
  const bad = [
    "",
    " ",
    "../.env",
    "a/.env",
    "a\\.env",
    "/etc/passwd",
    "..",
    ".",
    ".env\u0000",
    "my env",
    "key=value",
    "<script>",
    "a".repeat(65),
  ];
  for (const name of bad) {
    const res = validateEnvFilename(name);
    assert.equal(res.ok, false, `expected ${JSON.stringify(name)} to be rejected`);
  }
});

test("a filename is trimmed before it is checked", () => {
  const res = validateEnvFilename("  .env.local  ");
  assert.deepEqual(res, { ok: true, value: ".env.local" });
});

test("project names are short strings without path separators", () => {
  assert.equal(validateEnvProject("my-app").ok, true);
  assert.equal(validateEnvProject("My App").ok, true);
  assert.equal(validateEnvProject("  my   app  ").value, "my app");
  for (const bad of ["", "  ", "a/b", "a\\b", "..", "a".repeat(65)]) {
    assert.equal(validateEnvProject(bad).ok, false, JSON.stringify(bad));
  }
});

test("the content cap is measured in bytes, not characters", () => {
  assert.equal(validateEnvContent("A=1\n").ok, true);
  const atCap = validateEnvContent("a".repeat(MAX_ENV_CONTENT_BYTES));
  assert.equal(atCap.ok, true);
  assert.equal(atCap.bytes, MAX_ENV_CONTENT_BYTES);
  const over = validateEnvContent("a".repeat(MAX_ENV_CONTENT_BYTES + 1));
  assert.equal(over.ok, false);
  // 4-byte characters: 16K of them is 64 KB, one more is over the cap.
  const emoji = validateEnvContent("\u{1F511}".repeat(16385));
  assert.equal(emoji.ok, false);
});

test("parses plain, quoted, exported and commented values", () => {
  const { entries, problems } = parseEnvFile(
    [
      "# a comment",
      "",
      "API_KEY=abc123",
      "export NODE_ENV=production",
      'QUOTED="hello world"',
      "WITH_HASH=value # trailing comment",
      'HASH_IN_QUOTES="keep # this"',
      "SINGLE='literal $notexpanded'",
      'ESCAPED="line1\\nline2"',
      "EMPTY=",
      "TRAILING_SPACE=value   ",
    ].join("\n"),
  );
  assert.deepEqual(problems, []);
  const map = Object.fromEntries(entries.map((e) => [e.key, e.value]));
  assert.equal(map.API_KEY, "abc123");
  assert.equal(map.NODE_ENV, "production");
  assert.equal(map.QUOTED, "hello world");
  assert.equal(map.WITH_HASH, "value");
  assert.equal(map.HASH_IN_QUOTES, "keep # this");
  assert.equal(map.SINGLE, "literal $notexpanded");
  assert.equal(map.ESCAPED, "line1\nline2");
  assert.equal(map.EMPTY, "");
  assert.equal(map.TRAILING_SPACE, "value");
});

test("a value is never executed or expanded", () => {
  const { entries } = parseEnvFile("CMD=$(rm -rf /)\nBACKTICK=`whoami`");
  assert.equal(entries[0].value, "$(rm -rf /)");
  assert.equal(entries[1].value, "`whoami`");
});

test("malformed lines are reported and the rest of the file still parses", () => {
  const { entries, problems } = parseEnvFile(
    ["GOOD=1", "this is not an env line", "1BAD=x", 'BROKEN="unterminated', "ALSO_GOOD=2"].join(
      "\n",
    ),
  );
  assert.deepEqual(
    entries.map((e) => e.key),
    ["GOOD", "ALSO_GOOD"],
  );
  assert.equal(problems.length, 3);
  assert.deepEqual(
    problems.map((p) => p.line),
    [2, 3, 4],
  );
});

test("CRLF files and a missing trailing newline parse the same", () => {
  const { entries } = parseEnvFile("A=1\r\nB=2");
  assert.deepEqual(
    entries.map((e) => [e.key, e.value]),
    [
      ["A", "1"],
      ["B", "2"],
    ],
  );
});

test("listEnvKeys returns names only, de-duplicated, and never values", () => {
  const keys = listEnvKeys("API_KEY=value-two\nDB_URL=postgres://db.example/app\nAPI_KEY=other");
  assert.deepEqual(keys, ["API_KEY", "DB_URL"]);
  assert.equal(JSON.stringify(keys).includes("secret"), false);
});
