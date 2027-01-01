import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { MCP_CATALOG } from "../src/lib/catalog.ts";

const tempResultsRoot = process.env.LOCALAPPDATA
  ? join(process.env.LOCALAPPDATA, "Temp")
  : tmpdir();

test("Google Maps Grounding Lite uses its official MCP endpoint and API-key header", async () => {
  const result: {
    test: string;
    status: "running" | "passed" | "failed";
    startedAt: string;
    finishedAt?: string;
    endpoint?: string;
    authType?: string;
    error?: string;
  } = {
    test: "Google Maps Grounding Lite uses its official MCP endpoint and API-key header",
    status: "running",
    startedAt: new Date().toISOString(),
  };

  try {
    const maps = MCP_CATALOG.find((item) => item.slug === "google-maps-grounding-lite-mcp");
    assert.ok(maps, "Google Maps Grounding Lite should be listed in the catalog");
    result.endpoint = maps.defaultUrl;
    result.authType = maps.authType;
    assert.equal(maps.name, "Google Maps Grounding Lite MCP");
    assert.equal(maps.defaultUrl, "https://mapstools.googleapis.com/mcp");
    assert.equal(maps.transport, "streamable-http");
    assert.equal(maps.authType, "custom-headers");
    assert.deepEqual(maps.defaultCustomHeaders, { "X-Goog-Api-Key": "" });
    assert.deepEqual(maps.authModes, ["custom-headers"]);
    assert.equal(
      maps.docsUrl,
      "https://developers.google.com/maps/ai/maps-experience-agent-tools/reference/mcp",
    );
    result.status = "passed";
  } catch (error) {
    result.status = "failed";
    result.error = error instanceof Error ? error.message : String(error);
    throw error;
  } finally {
    result.finishedAt = new Date().toISOString();
    const tempResultDirectory = await mkdtemp(join(tempResultsRoot, "mcp-hub-google-maps-test-"));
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
});
