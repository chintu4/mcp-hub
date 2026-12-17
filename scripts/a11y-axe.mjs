#!/usr/bin/env node
/**
 * Accessibility gate: runs axe-core against a running build in headless Chrome.
 *
 *   npm run build && npx next start -p 3111 &
 *   npm run a11y                       # defaults to http://127.0.0.1:3111/
 *   A11Y_URL=https://example.com npm run a11y
 *
 * Exits non-zero when axe reports a serious or critical violation, so it can
 * gate CI. Needs a Chrome/Chromium: PUPPETEER_EXECUTABLE_PATH, or one of
 * chromium / google-chrome / chrome on PATH.
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import axe from "axe-core";
import puppeteer from "puppeteer-core";

const TARGET = process.env.A11Y_URL || "http://127.0.0.1:3111/";
const REPORT = process.env.A11Y_REPORT || "a11y-report.json";
const BLOCKING = new Set(["serious", "critical"]);

function resolveBrowser() {
  if (process.env.PUPPETEER_EXECUTABLE_PATH) return process.env.PUPPETEER_EXECUTABLE_PATH;
  for (const candidate of ["chromium", "chromium-browser", "google-chrome", "chrome"]) {
    try {
      return execFileSync("which", [candidate], { encoding: "utf8" }).trim();
    } catch {
      // try the next binary
    }
  }
  throw new Error("No Chrome found. Set PUPPETEER_EXECUTABLE_PATH or install chromium.");
}

const browser = await puppeteer.launch({
  executablePath: resolveBrowser(),
  protocolTimeout: 60_000,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });

const consoleErrors = [];
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text());
});
page.on("pageerror", (error) => consoleErrors.push(`pageerror: ${String(error)}`));

async function audit(label) {
  await page.evaluate(axe.source);
  const violations = await page.evaluate(async () => {
    const results = await globalThis.axe.run(document, { resultTypes: ["violations"] });
    return results.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes.length,
      target: violation.nodes[0]?.target?.join(" ") ?? "",
    }));
  });
  console.log(`\n=== axe: ${label} — ${violations.length} violation type(s)`);
  for (const violation of violations) {
    console.log(
      `  [${violation.impact}] ${violation.id} x${violation.nodes} — ${violation.help} (${violation.target})`,
    );
  }
  return violations;
}

await page.goto(TARGET, { waitUntil: "networkidle2", timeout: 45_000 });

const report = { target: TARGET, pages: {} };
report.pages.dashboard = await audit("dashboard");

const opened = await page.evaluate(() => {
  const button = Array.from(document.querySelectorAll("button")).find((candidate) =>
    /add/i.test(candidate.textContent || ""),
  );
  if (!button) return false;
  button.click();
  return true;
});
if (opened) {
  await new Promise((resolve) => setTimeout(resolve, 700));
  report.pages["add-server-modal"] = await audit("add-server modal");
}

report.consoleErrors = consoleErrors;
writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);

const blocking = Object.entries(report.pages)
  .flatMap(([page_, violations]) => violations.map((violation) => ({ page: page_, ...violation })))
  .filter((violation) => BLOCKING.has(violation.impact ?? ""));

console.log(`\nreport: ${REPORT}`);
console.log(`console errors: ${consoleErrors.length}`);
console.log(
  blocking.length === 0
    ? "a11y: no serious or critical violations"
    : `a11y: ${blocking.length} blocking violation(s)`,
);

await browser.close();
process.exit(blocking.length === 0 ? 0 : 1);
