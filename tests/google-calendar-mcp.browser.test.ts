import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const workerOrigin = process.env.MCP_HUB_E2E_URL || "http://127.0.0.1:8787";
const catalogUrl = new URL("/yantra/api/catalog", workerOrigin).toString();
const dashboardUrl = new URL("/yantra/", workerOrigin).toString();
const tempResultsRoot = process.env.LOCALAPPDATA
  ? join(process.env.LOCALAPPDATA, "Temp")
  : tmpdir();
const chromePath = [
  process.env.CHROME_PATH,
  process.env.PROGRAMFILES
    ? join(process.env.PROGRAMFILES, "Google", "Chrome", "Application", "chrome.exe")
    : undefined,
  process.env["PROGRAMFILES(X86)"]
    ? join(process.env["PROGRAMFILES(X86)"], "Google", "Chrome", "Application", "chrome.exe")
    : undefined,
  process.env.LOCALAPPDATA
    ? join(process.env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe")
    : undefined,
].find((candidate) => candidate && existsSync(candidate));

interface CatalogItem {
  slug: string;
  name: string;
  category: string;
  publisherType?: string;
  defaultUrl: string;
  transport: string;
  authType: string;
  authHint?: string;
  iconUrl?: string;
  defaultCustomHeaders?: Record<string, string>;
}

interface CatalogResponse {
  ok?: boolean;
  catalog?: CatalogItem[];
}

test(
  "Google Calendar and Maps MCP entries are listed by the local Wrangler catalog endpoint",
  { skip: process.env.MCP_HUB_BROWSER_TEST !== "1" },
  async () => {
    const result: {
      test: string;
      status: "running" | "passed" | "failed";
      startedAt: string;
      finishedAt?: string;
      url: string;
      browserUrl: string;
      httpStatus?: number;
      browserOpened?: boolean;
      calendar?: CatalogItem;
      github?: CatalogItem;
      maps?: CatalogItem;
      error?: string;
    } = {
      test: "Google Calendar and Maps MCP entries are listed by the local Wrangler catalog endpoint",
      status: "running",
      startedAt: new Date().toISOString(),
      url: catalogUrl,
      browserUrl: dashboardUrl,
    };

    try {
      const response = await fetch(catalogUrl, { signal: AbortSignal.timeout(20_000) });
      result.httpStatus = response.status;
      assert.equal(response.status, 200, `Wrangler catalog returned HTTP ${response.status}`);

      const payload = (await response.json()) as CatalogResponse;
      assert.equal(payload.ok, true, "catalog response should be marked ok");
      assert.ok(Array.isArray(payload.catalog), "catalog response should include a catalog array");

      const calendar = payload.catalog.find((item) => item.slug === "google-calendar-mcp");
      assert.ok(calendar, "Google Calendar MCP should be present in the Wrangler catalog");
      result.calendar = calendar;
      assert.equal(calendar.name, "Google Calendar MCP");
      assert.equal(calendar.category, "Productivity");
      assert.equal(calendar.publisherType, "official");
      assert.equal(calendar.defaultUrl, "https://calendarmcp.googleapis.com/mcp/v1self");
      assert.equal(calendar.transport, "streamable-http");
      assert.equal(calendar.authType, "oauth");
      assert.equal(
        calendar.iconUrl,
        "https://www.gstatic.com/calendar/images/dynamiclogo_2020q4/calendar_31_2x.png",
      );

      const github = payload.catalog.find((item) => item.slug === "github-remote-mcp");
      assert.ok(github, "GitHub MCP should be present in the Wrangler catalog");
      result.github = github;
      assert.equal(github.iconUrl, "https://www.google.com/s2/favicons?domain=github.com&sz=128");

      const dashboardScript = await readFile(new URL("../public/yantra.js", import.meta.url), "utf8");
      assert.ok(
        dashboardScript.includes('"google-calendar-mcp":"googlecalendar"'),
        "Yantra dashboard should bundle the Google Calendar brand icon for this catalog slug",
      );
      assert.ok(
        dashboardScript.includes("calendar_31_2x.png") &&
          dashboardScript.includes("domain=github.com&sz=128"),
        "Yantra dashboard bundle should include the explicit Calendar and GitHub logo overrides",
      );

      const dashboardHtml = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
      const statusIndex = dashboardHtml.indexOf('id="hubStatusStrip"');
      const discoveryIndex = dashboardHtml.indexOf('id="discovery-section"');
      const endpointIndex = dashboardHtml.indexOf('id="endpointSection"');
      assert.ok(statusIndex >= 0, "Hub status strip should be present in the dashboard markup");
      assert.ok(endpointIndex > discoveryIndex, "Unified endpoint should be below Discovery");
      assert.equal((dashboardHtml.match(/data-stat-action=/g) ?? []).length, 4);

      const maps = payload.catalog.find((item) => item.slug === "google-maps-grounding-lite-mcp");
      assert.ok(maps, "Google Maps Grounding Lite MCP should be present in the Wrangler catalog");
      result.maps = maps;
      assert.equal(maps.defaultUrl, "https://mapstools.googleapis.com/mcp");
      assert.equal(maps.transport, "streamable-http");
      assert.equal(maps.authType, "custom-headers");
      assert.deepEqual(maps.defaultCustomHeaders, { "X-Goog-Api-Key": "" });

      assert.ok(chromePath, "Chrome was not found. Set CHROME_PATH to the installed chrome.exe.");
      await new Promise<void>((resolve, reject) => {
        const chrome = spawn(chromePath, ["--incognito", "--new-window", dashboardUrl], {
          stdio: "ignore",
          windowsHide: false,
        });
        chrome.once("error", reject);
        chrome.once("spawn", () => {
          chrome.unref();
          resolve();
        });
      });
      result.browserOpened = true;
      result.status = "passed";
    } catch (error) {
      result.status = "failed";
      result.error = error instanceof Error ? error.message : String(error);
      throw error;
    } finally {
      result.finishedAt = new Date().toISOString();
      const tempResultDirectory = await mkdtemp(join(tempResultsRoot, "mcp-hub-browser-test-"));
      try {
        await writeFile(
          join(tempResultDirectory, "result.json"),
          JSON.stringify(result, null, 2),
          "utf8",
        );
      } finally {
        await rm(tempResultDirectory, { recursive: true, force: true });
      }
    }
  },
);
