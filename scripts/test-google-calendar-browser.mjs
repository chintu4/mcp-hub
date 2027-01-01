import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const result = spawnSync(
  process.execPath,
  ["--test", "--experimental-strip-types", "tests/google-calendar-mcp.browser.test.ts"],
  {
    cwd: repoRoot,
    env: { ...process.env, MCP_HUB_BROWSER_TEST: "1" },
    stdio: "inherit",
  },
);

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
