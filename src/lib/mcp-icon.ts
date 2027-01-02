import type { McpIconRef } from "@/types/mcp";

interface McpIconSources {
  /** The MCP endpoint URL; only its origin is used. */
  url?: string;
  /** `serverInfo.icons` from the initialize result. */
  serverIcons?: McpIconRef[];
  /** Explicit product logo from the catalog, e.g. "/logos/github.svg". */
  catalogIconUrl?: string;
}

const ICON_SUBDOMAIN_PREFIX_RE = /^(?:api|mcp|auth|app)\./;

const ICON_HOST_OVERRIDES: Readonly<Record<string, string>> = {
  "agents.cloudflare.com": "cloudflare.com",
  "api.githubcopilot.com": "github.com",
  "blogger.googleapis.com": "blogger.com",
  "calendarmcp.googleapis.com": "calendar.google.com",
  "docs.googleapis.com": "docs.google.com",
  "forms.googleapis.com": "forms.google.com",
  "gmailmcp.googleapis.com": "mail.google.com",
  "mapstools.googleapis.com": "maps.google.com",
  "netlify-mcp.netlify.app": "netlify.com",
  "script.googleapis.com": "script.google.com",
  "sheets.googleapis.com": "sheets.google.com",
  "slides.googleapis.com": "slides.google.com",
};

const ICON_SUFFIX_OVERRIDES: ReadonlyArray<readonly [string, string]> = [
  [".microsoft", "microsoft.com"],
  [".mcp.cloudflare.com", "cloudflare.com"],
  [".googleapis.com", "google.com"],
];

const ICON_SKIP_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

const ICON_SKIP_SUFFIXES: ReadonlyArray<string> = [
  ".trycloudflare.com",
  ".ngrok-free.app",
  ".ngrok.io",
  ".loca.lt",
  ".example.com",
  ".workers.dev",
];

/**
 * Resolves the best host to look up favicons/touch icons for an MCP endpoint:
 * checks explicit host overrides first, skips ephemeral tunnel/local/placeholder
 * hosts (returns ""), maps infrastructure suffixes (such as *.microsoft and
 * *.mcp.cloudflare.com), then strips common technical prefixes (api., mcp.,
 * auth., app.) when at least two domain labels remain.
 */
export function normalizeIconHost(hostname: string): string {
  const host = hostname.trim().toLowerCase();
  if (!host) return "";
  const override = ICON_HOST_OVERRIDES[host];
  if (override) return override;
  if (ICON_SKIP_HOSTS.has(host) || ICON_SKIP_SUFFIXES.some((s) => host.endsWith(s))) {
    return "";
  }
  for (const [suffix, target] of ICON_SUFFIX_OVERRIDES) {
    if (host.endsWith(suffix)) return target;
  }
  const stripped = host.replace(ICON_SUBDOMAIN_PREFIX_RE, "");
  return stripped.split(".").length >= 2 ? stripped : host;
}

/**
 * A remote server supplies these URLs, so only image schemes are allowed:
 * an `icons` entry must never be able to inject javascript: or an HTML data URI.
 */
function safeIconSrc(raw?: string): string | null {
  const value = String(raw ?? "").trim();
  if (!value) return null;
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml)[;,]/i.test(value)) return value;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function originOf(raw?: string): string | null {
  try {
    const parsed = new URL(String(raw ?? "").trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const normalizedHost = normalizeIconHost(parsed.hostname);
    if (!normalizedHost) return null;
    if (normalizedHost !== parsed.hostname.toLowerCase()) {
      parsed.hostname = normalizedHost;
      parsed.port = "";
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Ordered logo candidates for one MCP server:
 *   1. the product logo explicitly selected by the catalog
 *   2. icons the server publishes (png/jpeg/webp before svg — the spec's safer set)
 *   3. /apple-touch-icon.png then /favicon.ico on the endpoint origin (a 16px
 *      favicon looks soft on a tile, a 180px touch icon does not)
 * The caller renders them in order and falls through on error; an empty list
 * means "show the monogram".
 */
export function iconCandidates(sources: McpIconSources): string[] {
  const out: string[] = [];
  const push = (value: string | null) => {
    if (value && !out.includes(value)) out.push(value);
  };

  const catalogIcon = String(sources.catalogIconUrl ?? "").trim();
  push(catalogIcon.startsWith("/") ? catalogIcon : safeIconSrc(catalogIcon));

  const icons = (sources.serverIcons ?? []).filter((icon) => typeof icon?.src === "string");
  const isSvg = (icon: McpIconRef) =>
    /svg/i.test(String(icon.mimeType ?? "")) || /\.svg($|\?)/i.test(String(icon.src ?? ""));
  for (const icon of [...icons.filter((i) => !isSvg(i)), ...icons.filter(isSvg)]) {
    push(safeIconSrc(icon.src));
  }

  const origin = originOf(sources.url);
  if (origin) {
    push(`${origin}/apple-touch-icon.png`);
    push(`${origin}/favicon.ico`);
  }

  return out;
}
