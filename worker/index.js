import {
  MAX_ENV_FILES_PER_USER,
  validateEnvContent,
  validateEnvFilename,
  validateEnvProject,
} from "./env-files.mjs";
import {
  authTypeRequiresCredentials,
  CREDENTIALS_UNREADABLE_ERROR,
  resolveStoredCredentials,
  sanitizeCredentialError,
} from "./stored-credentials.mjs";

const PROTOCOL_VERSION = "2025-03-26";
const DEFAULT_PAGES_ORIGIN = "https://vidhak-yantra.pages.dev";
const GOOGLE_CALENDAR_MCP_DEFAULT_SCOPE = [
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  "https://www.googleapis.com/auth/calendar.events.freebusy",
  "https://www.googleapis.com/auth/calendar.events.readonly",
  "https://www.googleapis.com/auth/calendar.events",
].join(" ");

export function isWeirMcpUrl(rawUrl) {
  try {
    return new URL(String(rawUrl || "").trim()).hostname.toLowerCase() === "api.weirapp.io";
  } catch {
    return false;
  }
}

export function buildWorkerMcpOAuthAuthorizationUrl(opts) {
  const authUrl = new URL(opts.authorizationEndpoint);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", opts.clientId);
  authUrl.searchParams.set("redirect_uri", opts.redirectUri);
  authUrl.searchParams.set("state", opts.state);
  authUrl.searchParams.set("code_challenge", opts.codeChallenge);
  authUrl.searchParams.set("code_challenge_method", "S256");
  if (opts.scope) authUrl.searchParams.set("scope", opts.scope);
  if (opts.resource) authUrl.searchParams.set("resource", opts.resource);
  if (authUrl.hostname.toLowerCase() === "accounts.google.com") {
    authUrl.searchParams.set("access_type", "offline");
    if (opts.promptConsent) authUrl.searchParams.set("prompt", "consent");
  }
  return authUrl.toString();
}

export function preserveWorkerOAuthRefreshToken(nextRefreshToken, existingRefreshToken) {
  return String(nextRefreshToken || "").trim() || String(existingRefreshToken || "").trim();
}

// Content-Security-Policy for the static Yantra page (public/index.html).
// script-src carries the sha256 of the page's one inline script; the build
// (scripts/build-yantra.mjs) rewrites the YANTRA_PAGE_CSP line so the hash
// always matches the HTML that ships with it. public/_headers carries the
// same policy for the Cloudflare Pages response.
const YANTRA_PAGE_CSP =
  "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'sha256-4SHLUd0fRdib5dXn3BDYa0GozRH8edjQJ/xUqsl66No='; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://www.google.com https://*.gstatic.com https://*.googleusercontent.com https://unpkg.com https://raw.githubusercontent.com; font-src 'self'; connect-src 'self'; manifest-src 'self'";
// The pricing page the worker renders itself: inline <style> only, no script
// (its JSON-LD block is data, not executable).
const YANTRA_PRICING_CSP =
  "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Mcp-Session-Id, MCP-Protocol-Version, X-Hub-Access-Key",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

const MCP_DIRECTORIES = [
  {
    name: "GitHub MCP Registry",
    url: "https://github.com/mcp",
    apiUrl: "https://registry.modelcontextprotocol.io/v0.1/servers",
    description:
      "Official MCP Registry with 1,140+ listed servers. Searchable directly via hub_search_registry.",
  },
  {
    name: "MCPwell",
    url: "https://mcpwell.com/",
    description:
      "Large searchable directory including Cloudflare, GitHub, Supabase, and hosted MCP servers.",
  },
  {
    name: "MCP Catalog",
    url: "https://mcpcatalog.dev/servers",
    description: "Browse MCP servers by category including social, cloud, databases, and DevOps.",
  },
  {
    name: "Official-first MCP Index",
    url: "https://github.com/alainchen/awesome-mcp-skills",
    description: "Curated index focused on official vendor-maintained MCP integrations.",
  },
];

const MCP_CATALOG = [
  {
    slug: "composio-mcp",
    name: "Composio MCP",
    category: "Aggregator",
    publisherType: "official",
    description:
      "[Official Aggregator] Connect to Composio Connect (connect.composio.dev/mcp) or your Composio Tool Router endpoint (GitHub, Gmail, Google Drive, Slack, Notion, Linear, X, Reddit, and 1,500+ apps).",
    defaultUrl: "https://connect.composio.dev/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint:
      "Composio Consumer API key (ck_...), OAuth Bearer token, or Tool Router x-api-key from dashboard.composio.dev",
  },
  {
    slug: "zapier-mcp",
    name: "Zapier MCP",
    category: "Aggregator",
    publisherType: "official",
    description:
      "[Official Aggregator] Access 7,000+ app actions (Gmail, Slack, Notion, Google Drive, X, LinkedIn, CRM) via Zapier MCP (Streamable HTTP at mcp.zapier.com/api/v1/connect).",
    defaultUrl: "https://mcp.zapier.com/api/v1/connect",
    transport: "streamable-http",
    authType: "bearer",
    authHint:
      "Zapier MCP Connection Token (Bearer token from mcp.zapier.com → Settings → API token), or paste a custom /api/mcp/s/... URL",
  },
  {
    slug: "pipedream-mcp",
    name: "Pipedream MCP",
    category: "Aggregator",
    publisherType: "official",
    description:
      "[Official Aggregator] Access 3,000+ APIs and 10,000+ tools via Pipedream MCP (mcp.pipedream.net/v2 for end users or remote.mcp.pipedream.net/v3 for developer Connect projects).",
    defaultUrl: "https://mcp.pipedream.net/v2",
    transport: "streamable-http",
    authType: "bearer",
    authHint:
      "Pipedream OAuth Bearer token (for mcp.pipedream.net/v2), or Custom Headers with Authorization + x-pd-project-id / x-pd-environment / x-pd-external-user-id / x-pd-app-slug (for remote.mcp.pipedream.net/v3)",
  },
  {
    slug: "bluesky-mcp",
    name: "Bluesky MCP",
    category: "Social",
    publisherType: "community",
    description:
      "[Community] Search Bluesky posts, read feeds, and inspect profiles via AT Protocol / Bluesky MCP.",
    defaultUrl: "https://bluesky.bot/api/mcp",
    transport: "streamable-http",
    authType: "none",
    authHint: "Public read-only Bluesky MCP (no auth required)",
  },
  {
    slug: "postlake-social-mcp",
    name: "PostLake Social MCP (X, LinkedIn, YouTube)",
    category: "Social",
    publisherType: "community",
    description:
      "[Hosted] Publish, schedule, and read analytics across X, LinkedIn, Instagram, TikTok, Threads, Bluesky, and YouTube from one MCP endpoint.",
    defaultUrl: "https://api.postlake.dev/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "PostLake OAuth or Bearer token (verify permissions before connecting)",
  },
  {
    slug: "weir-x-reddit-mcp",
    name: "X (Twitter) MCP (Weir)",
    category: "Social",
    publisherType: "community",
    description:
      "[Community] Read-only search and public data access for X (Twitter) posts, threads, replies, quotes, profiles, lists, spaces, and monitors.",
    defaultUrl: "https://api.weirapp.io/mcp",
    transport: "streamable-http",
    authType: "oauth",
    authModes: ["oauth", "bearer"],
    docsUrl: "https://docs.weirapp.io/mcp",
    authNote:
      "34 X/monitor/account tools (Reddit paused since 3 Nov 2026, 503 uncharged). OAuth 2.1 (1h access, 30d rotating refresh) or Bearer API key (weir_live_.../weir_test_...).",
    setupNote:
      "Public X data only (not Reddit; paused since 3 Nov 2026). Use OAuth 2.1 (Google sign-in first in Yantra) or Bearer weir_live_.../weir_test_.... Test with free get_usage; start searches at limit: 10 and never retry 402.",
    authHint:
      "Weir OAuth 2.1 (Google sign-in in Yantra, then Weir approval) or Bearer API key (weir_live_.../weir_test_...)",
  },
  {
    slug: "x-twitter-bridge",
    name: "X (Twitter) MCP (Bridge)",
    category: "Social",
    publisherType: "community",
    description:
      "[Community / Bridge] Connect a self-hosted X/Twitter MCP server via supergateway + Cloudflare Tunnel. Verify publisher before granting account access.",
    defaultUrl: "https://your-x-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },
  {
    slug: "reddit-bridge",
    name: "Reddit MCP (Bridge)",
    category: "Social",
    publisherType: "community",
    description:
      "[Community / Bridge] Browse subreddits, posts, and comments via a self-hosted Reddit MCP tunnel.",
    defaultUrl: "https://your-reddit-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },
  {
    slug: "linkedin-bridge",
    name: "LinkedIn MCP (Bridge)",
    category: "Social",
    publisherType: "community",
    description:
      "[Community / Bridge] Access LinkedIn profiles, posts, and job search via local/tunnel MCP or Composio.",
    defaultUrl: "https://your-linkedin-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },
  {
    slug: "discord-bridge",
    name: "Discord MCP (Bridge)",
    category: "Social",
    publisherType: "community",
    description:
      "[Community / Bridge] Read and send Discord messages, manage channels, and inspect servers via Discord Bot MCP.",
    defaultUrl: "https://your-discord-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },
  {
    slug: "telegram-bridge",
    name: "Telegram MCP (Bridge)",
    category: "Social",
    publisherType: "community",
    description:
      "[Community / Bridge] Read chats and send messages via Telegram Bot API / MTProto MCP tunnel.",
    defaultUrl: "https://your-telegram-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },
  {
    slug: "cloudflare-api-mcp",
    name: "Cloudflare API MCP",
    category: "Cloud",
    publisherType: "official",
    description:
      "[Official] Full Cloudflare API (2,500+ endpoints across Workers, Pages, R2, DNS, Zero Trust) via Search & Execute.",
    defaultUrl: "https://mcp.cloudflare.com/mcp",
    transport: "streamable-http",
    authType: "oauth",
    authHint:
      "One-click Cloudflare OAuth 2.1 (recommended) or switch to Bearer with a scoped API token",
  },
  {
    slug: "cloudflare-docs-mcp",
    name: "Cloudflare Docs MCP",
    category: "Cloud",
    publisherType: "official",
    description:
      "[Official] Search Cloudflare developer documentation, Workers guides, and API references.",
    defaultUrl: "https://docs.mcp.cloudflare.com/mcp",
    transport: "streamable-http",
    authType: "none",
    authHint: "Public endpoint (no auth required)",
  },
  {
    slug: "cloudflare-browser-mcp",
    name: "Cloudflare Browser Run MCP",
    category: "Cloud",
    publisherType: "official",
    description:
      "[Official] Fetch live web pages, convert HTML to Markdown, and capture screenshots via Cloudflare Browser Rendering.",
    defaultUrl: "https://browser.mcp.cloudflare.com/mcp",
    transport: "streamable-http",
    authType: "oauth",
    authHint:
      "One-click Cloudflare OAuth 2.1 or scoped API token with Browser Rendering permission",
  },
  {
    slug: "cloudflare-observability-mcp",
    name: "Cloudflare Observability MCP",
    category: "Cloud",
    publisherType: "official",
    description: "[Official] Query Cloudflare Workers logs, invocations, and analytics telemetry.",
    defaultUrl: "https://observability.mcp.cloudflare.com/mcp",
    transport: "streamable-http",
    authType: "oauth",
    authHint:
      "One-click Cloudflare OAuth 2.1 or scoped API token with Workers Observability permission",
  },
  {
    slug: "cloudflare-builds-mcp",
    name: "Cloudflare Workers Builds MCP",
    category: "Cloud",
    publisherType: "official",
    description: "[Official] Inspect and manage Cloudflare Workers CI builds and build logs.",
    defaultUrl: "https://builds.mcp.cloudflare.com/mcp",
    transport: "streamable-http",
    authType: "oauth",
    authHint: "One-click Cloudflare OAuth 2.1 or scoped API token with Workers Builds permission",
  },
  {
    slug: "cloudflare-radar-mcp",
    name: "Cloudflare Radar MCP",
    category: "Cloud",
    publisherType: "official",
    description:
      "[Official] Explore global internet traffic, routing, ASN, and security trends from Cloudflare Radar.",
    defaultUrl: "https://radar.mcp.cloudflare.com/mcp",
    transport: "streamable-http",
    authType: "oauth",
    authHint: "One-click Cloudflare OAuth 2.1 or Radar API token",
  },
  {
    slug: "cloudflare-containers-mcp",
    name: "Cloudflare Containers MCP",
    category: "Cloud",
    publisherType: "official",
    description:
      "[Official] Spin up sandbox development environments and run commands via Cloudflare Containers.",
    defaultUrl: "https://containers.mcp.cloudflare.com/mcp",
    transport: "streamable-http",
    authType: "oauth",
    authHint: "One-click Cloudflare OAuth 2.1 or scoped API token with Containers permission",
  },
  {
    slug: "cloudflare-dex-mcp",
    name: "Cloudflare DEX MCP",
    category: "Cloud",
    publisherType: "official",
    description:
      "[Official] Get quick insight into critical applications and digital experience for your organization.",
    defaultUrl: "https://dex.mcp.cloudflare.com/mcp",
    transport: "streamable-http",
    authType: "oauth",
    authHint:
      "One-click Cloudflare OAuth 2.1 or scoped API token with Digital Experience Monitoring permission",
  },
  {
    slug: "cloudflare-casb-mcp",
    name: "Cloudflare One CASB MCP",
    category: "Cloud",
    publisherType: "official",
    description:
      "[Official] Identify SaaS security misconfigurations and safeguard users and data with Cloudflare One CASB.",
    defaultUrl: "https://casb.mcp.cloudflare.com/mcp",
    transport: "streamable-http",
    authType: "oauth",
    authHint:
      "One-click Cloudflare OAuth 2.1 or scoped API token with Cloudflare One CASB permission",
  },
  {
    slug: "cloudflare-agents-sdk-mcp",
    name: "Cloudflare Agents SDK Docs MCP",
    category: "Cloud",
    publisherType: "official",
    description: "[Official] Token-efficient search of the Cloudflare Agents SDK documentation.",
    defaultUrl: "https://agents.cloudflare.com/mcp",
    transport: "streamable-http",
    authType: "none",
    authHint: "Public endpoint (no auth required)",
  },
  {
    slug: "vercel-platform-mcp",
    name: "Vercel Official MCP",
    category: "Cloud",
    publisherType: "official",
    description: "[Official] Manage Vercel projects, deployments, domains, and build logs.",
    defaultUrl: "https://mcp.vercel.com",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Vercel OAuth or Access Token",
  },
  {
    slug: "netlify-mcp",
    name: "Netlify MCP",
    category: "Cloud",
    publisherType: "official",
    description:
      "[Official] Create, deploy, and manage Netlify sites, builds, and environment variables.",
    defaultUrl: "https://netlify-mcp.netlify.app/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Netlify OAuth or Personal Access Token",
  },
  {
    slug: "render-mcp",
    name: "Render MCP",
    category: "Cloud",
    publisherType: "official",
    description: "[Official] Deploy and inspect Render web services, databases, and logs.",
    defaultUrl: "https://mcp.render.com/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Render OAuth or API key",
  },
  {
    slug: "heroku-mcp",
    name: "Heroku MCP",
    category: "Cloud",
    publisherType: "official",
    description: "[Official] Manage Heroku apps, dynos, add-ons, and release logs.",
    defaultUrl: "https://mcp.heroku.com/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Heroku OAuth or API key",
  },
  {
    slug: "microsoft-entra-mcp",
    name: "Microsoft Enterprise MCP",
    category: "Cloud",
    publisherType: "official",
    description:
      "[Official] Query Microsoft Entra security posture, access governance, and audit telemetry via Graph API.",
    defaultUrl: "https://mcp.svc.cloud.microsoft/enterprise",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Microsoft Entra OAuth 2.1 Bearer token",
  },
  {
    slug: "aws-mcp-bridge",
    name: "AWS MCP (Bridge)",
    category: "Cloud",
    publisherType: "official",
    description:
      "[Official / Bridge] Expose awslabs.aws-api-mcp-server or Bedrock KB Retrieval over HTTPS via supergateway.",
    defaultUrl: "https://your-aws-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Scope IAM credentials on the host and protect tunnel",
  },
  {
    slug: "azure-mcp-bridge",
    name: "Azure MCP (Bridge)",
    category: "Cloud",
    publisherType: "official",
    description:
      "[Official / Bridge] Expose Microsoft @azure/mcp (Storage, Cosmos DB, AKS, Azure CLI) over HTTPS via supergateway.",
    defaultUrl: "https://your-azure-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },
  {
    slug: "gcp-mcp-bridge",
    name: "Google Cloud MCP (Bridge)",
    category: "Cloud",
    publisherType: "official",
    description:
      "[Official / Bridge] Manage Compute Engine, GKE, BigQuery, and Cloud Run via Google Cloud MCP tunnel.",
    defaultUrl: "https://your-gcp-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },
  {
    slug: "koyeb-mcp",
    name: "Koyeb MCP",
    category: "Cloud",
    publisherType: "community",
    description:
      "[Community] Manage Koyeb apps, services, deployments, and logs via the UsefulAPI-hosted Koyeb MCP (third-party host, not affiliated with Koyeb).",
    defaultUrl: "https://koyeb.usefulapi.io/mcp",
    transport: "streamable-http",
    authType: "oauth",
    authHint:
      "Sign in with your Koyeb API key through OAuth at koyeb.usefulapi.io (this endpoint rejects an Authorization header with 401, so do not paste a key into the Bearer field). Prefer an API key? The official @koyeb/mcp-server is self-hosted over stdio with KOYEB_TOKEN: switch this entry to Bearer Token and point the URL at your own HTTPS bridge.",
  },
  {
    slug: "github-remote-mcp",
    name: "GitHub MCP",
    category: "Developer",
    publisherType: "official",
    description:
      "[Official] Manage repositories, pull requests, issues, Actions, and code search via remote GitHub MCP.",
    defaultUrl: "https://api.githubcopilot.com/mcp/",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "GitHub Personal Access Token (PAT) or OAuth",
    iconUrl: "https://www.google.com/s2/favicons?domain=github.com&sz=128",
  },
  {
    slug: "gitlab-mcp",
    name: "GitLab MCP",
    category: "Developer",
    publisherType: "official",
    description: "[Official] Manage GitLab projects, issues, merge requests, and CI/CD pipelines.",
    defaultUrl: "https://gitlab.com/api/v4/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "GitLab Personal Access Token or OAuth Bearer token",
  },
  {
    slug: "sentry-mcp",
    name: "Sentry MCP",
    category: "Developer",
    publisherType: "official",
    description:
      "[Official] Inspect Sentry issues, stack traces, and releases across your projects.",
    defaultUrl: "https://mcp.sentry.dev/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Sentry OAuth or auth token",
  },
  {
    slug: "rootly-mcp",
    name: "Rootly MCP",
    category: "Developer",
    publisherType: "official",
    description: "[Official] Manage Rootly incidents, alerts, postmortems, and on-call schedules.",
    defaultUrl: "https://mcp.rootly.com/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Rootly OAuth or API token",
  },
  {
    slug: "figma-mcp",
    name: "Figma MCP",
    category: "Developer",
    publisherType: "official",
    description:
      "[Official] Read Figma design files, inspect frames/tokens, and convert components into code.",
    defaultUrl: "https://mcp.figma.com/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Figma OAuth or Personal Access Token",
  },
  {
    slug: "deepwiki-mcp",
    name: "DeepWiki MCP",
    category: "Developer",
    publisherType: "official",
    description:
      "[Official] Ask questions and explore architecture docs for any public GitHub repository.",
    defaultUrl: "https://mcp.deepwiki.com/mcp",
    transport: "streamable-http",
    authType: "none",
    authHint: "Public endpoint (no auth required)",
  },
  {
    slug: "context7-mcp",
    name: "Context7 MCP",
    category: "Developer",
    publisherType: "official",
    description:
      "[Official] Fetch up-to-date, version-specific documentation and code examples for libraries.",
    defaultUrl: "https://mcp.context7.com/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Optional Context7 API key as Bearer token",
  },
  {
    slug: "docker-mcp-bridge",
    name: "Docker MCP (Bridge)",
    category: "Developer",
    publisherType: "official",
    description:
      "[Official / Bridge] Manage Docker containers, images, compose stacks, and volumes via Docker MCP Toolkit tunnel.",
    defaultUrl: "https://your-docker-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },
  {
    slug: "kubernetes-mcp-bridge",
    name: "Kubernetes MCP (Bridge)",
    category: "Developer",
    publisherType: "community",
    description:
      "[Community / Bridge] Inspect Kubernetes pods, logs, deployments, and namespaces via tunnel bridge.",
    defaultUrl: "https://your-k8s-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Use read-only kubeconfig and protect tunnel",
  },
  {
    slug: "supabase-mcp",
    name: "Supabase MCP",
    category: "Databases",
    publisherType: "official",
    description:
      "[Official] Run SQL, inspect schemas, manage migrations, Edge Functions, Auth, and Storage on Supabase.",
    defaultUrl: "https://mcp.supabase.com/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Supabase OAuth or Personal Access Token",
  },
  {
    slug: "neon-mcp",
    name: "Neon Postgres MCP",
    category: "Databases",
    publisherType: "official",
    description:
      "[Official] Provision and query Neon serverless Postgres projects, branches, and databases.",
    defaultUrl: "https://mcp.neon.tech/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Neon OAuth or API key",
  },
  {
    slug: "prisma-mcp",
    name: "Prisma MCP",
    category: "Databases",
    publisherType: "official",
    description: "[Official] Manage Prisma Postgres databases, schemas, and migrations.",
    defaultUrl: "https://mcp.prisma.io/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Prisma OAuth or Console token",
  },
  {
    slug: "mongodb-atlas-mcp",
    name: "MongoDB Atlas MCP",
    category: "Databases",
    publisherType: "official",
    description:
      "[Official] Query MongoDB Atlas clusters and manage collections and indexes remotely.",
    defaultUrl: "https://mcp.mongodb.com/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "MongoDB Atlas OAuth or API key",
  },
  {
    slug: "postgres-mcp-bridge",
    name: "PostgreSQL MCP (Bridge)",
    category: "Databases",
    publisherType: "official",
    description:
      "[Official / Bridge] Schema inspection and guarded SQL queries against PostgreSQL via supergateway.",
    defaultUrl: "https://your-postgres-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Use read-only DB role and protect tunnel",
  },
  {
    slug: "mongodb-mcp-bridge",
    name: "MongoDB MCP (Bridge)",
    category: "Databases",
    publisherType: "official",
    description:
      "[Official / Bridge] Query local/self-hosted MongoDB collections, infer schemas, and run aggregation pipelines.",
    defaultUrl: "https://your-mongodb-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },
  {
    slug: "redis-mcp-bridge",
    name: "Redis MCP (Bridge)",
    category: "Databases",
    publisherType: "official",
    description:
      "[Official / Bridge] Read/write Redis keys, hashes, streams, and inspect server stats via tunnel bridge.",
    defaultUrl: "https://your-redis-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },
  {
    slug: "notion-mcp",
    name: "Notion MCP",
    category: "Productivity",
    publisherType: "official",
    description: "[Official] Search pages, update databases, and manage Notion workspace content.",
    defaultUrl: "https://mcp.notion.com/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Notion Integration / OAuth Bearer token",
  },
  {
    slug: "linear-mcp",
    name: "Linear MCP",
    category: "Productivity",
    publisherType: "official",
    description:
      "[Official] Create and update Linear issues, projects, cycles, and team workflows.",
    defaultUrl: "https://mcp.linear.app/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Linear API key or OAuth Bearer token",
  },
  {
    slug: "atlassian-mcp",
    name: "Atlassian (Jira & Confluence) MCP",
    category: "Productivity",
    publisherType: "official",
    description:
      "[Official] Search and update Jira issues, Confluence pages, and Compass components.",
    defaultUrl: "https://mcp.atlassian.com/v2/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Atlassian OAuth 2.1 or API token",
  },
  {
    slug: "asana-mcp",
    name: "Asana MCP",
    category: "Productivity",
    publisherType: "official",
    description: "[Official] Manage Asana tasks, projects, goals, and team portfolios.",
    defaultUrl: "https://mcp.asana.com/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Asana OAuth or Personal Access Token",
  },
  {
    slug: "clickup-mcp",
    name: "ClickUp MCP",
    category: "Productivity",
    publisherType: "official",
    description: "[Official] Manage ClickUp tasks, docs, lists, and spaces.",
    defaultUrl: "https://mcp.clickup.com/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "ClickUp OAuth or API token",
  },
  {
    slug: "monday-mcp",
    name: "monday.com MCP",
    category: "Productivity",
    publisherType: "official",
    description: "[Official] Manage monday.com boards, items, columns, and updates.",
    defaultUrl: "https://mcp.monday.com/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "monday.com OAuth or API token",
  },
  {
    slug: "zoho-mail-mcp",
    name: "Zoho Mail MCP",
    category: "Productivity",
    publisherType: "official",
    description:
      "[Official] Read, search, draft, and send Zoho Mail from your own Zoho MCP server endpoint (the URL embeds a per-account API key).",
    defaultUrl: "https://mcp.zoho.com/mcp/your-server-key",
    transport: "streamable-http",
    authType: "none",
    authHint:
      "Paste the MCP Server URL from Zoho MCP (mcp.zoho.com) — the URL itself is the secret",
  },
  {
    slug: "zoho-cliq-mcp",
    name: "Zoho Cliq MCP",
    category: "Productivity",
    publisherType: "official",
    description:
      "[Official] Send messages, create channels, and read conversations in Zoho Cliq through your own Zoho MCP server endpoint.",
    defaultUrl: "https://mcp.zoho.com/mcp/your-server-key",
    transport: "streamable-http",
    authType: "none",
    authHint:
      "Paste the MCP Server URL from Zoho MCP (mcp.zoho.com) — the URL itself is the secret",
  },
  {
    slug: "slack-mcp-bridge",
    name: "Slack MCP (Bridge)",
    category: "Productivity",
    publisherType: "community",
    description:
      "[Community / Bridge] Read channels, post messages, and search threads (or use Composio MCP).",
    defaultUrl: "https://your-slack-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },
  {
    slug: "gmail-mcp-bridge",
    name: "Gmail MCP (Bridge)",
    category: "Productivity",
    publisherType: "community",
    description:
      "[Community / Bridge] Search threads, read messages, and create drafts (or use Composio MCP).",
    defaultUrl: "https://your-gmail-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },
  {
    slug: "gmail-mcp",
    name: "Gmail MCP",
    category: "Productivity",
    publisherType: "official",
    description:
      "[Official] Search, read, draft, send, reply, forward, and label Gmail messages via the Google-hosted Gmail MCP (gmailmcp.googleapis.com) with Google OAuth in Yantra.",
    defaultUrl: "https://gmailmcp.googleapis.com/mcp/v1",
    transport: "streamable-http",
    authType: "bearer",
    authHint:
      "Connect via Google OAuth in Yantra (/yantra/api/oauth/gmail/login) or paste a Google access token with Gmail scopes",
  },
  {
    slug: "gdrive-mcp-bridge",
    name: "Google Drive MCP (Bridge)",
    category: "Productivity",
    publisherType: "community",
    description:
      "[Community / Bridge] Search and read Google Drive files and Docs (or use Composio MCP).",
    defaultUrl: "https://your-gdrive-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },
  {
    slug: "blogger-mcp",
    name: "Google Blogger MCP",
    category: "Productivity",
    publisherType: "official",
    description:
      "[Official / Built-in] Manage Google Blogger blogs and posts (list, create, update, publish) via one-click Google OAuth in Yantra.",
    defaultUrl: "https://blogger.googleapis.com/v3",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Connect via Google OAuth in Yantra (/yantra/api/oauth/blogger/login)",
  },
  {
    slug: "google-forms-mcp",
    name: "Google Forms MCP",
    category: "Productivity",
    publisherType: "official",
    description:
      "[Official / Built-in] Create Google Forms, add questions, manage quiz/publish settings, and read responses via forms.googleapis.com/v1 and one-click Google OAuth in Yantra.",
    defaultUrl: "https://forms.googleapis.com/v1",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Connect via Google OAuth in Yantra (/yantra/api/oauth/gforms/login)",
  },
  {
    slug: "google-docs-mcp",
    name: "Google Docs MCP",
    category: "Productivity",
    publisherType: "official",
    description:
      "[Official / Built-in] Create, read, and edit Google Docs documents via docs.googleapis.com/v1 and one-click Google OAuth in Yantra.",
    defaultUrl: "https://docs.googleapis.com/v1",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Connect via Google OAuth in Yantra (/yantra/api/oauth/gdocs/login)",
  },
  {
    slug: "google-apps-script-mcp",
    name: "Google Apps Script MCP",
    category: "Productivity",
    publisherType: "official",
    description:
      "[Official / Built-in] Create, read, update, and run Google Apps Script projects and deployments via script.googleapis.com/v1 and one-click Google OAuth in Yantra.",
    defaultUrl: "https://script.googleapis.com/v1",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Connect via Google OAuth in Yantra (/yantra/api/oauth/gappsscript/login)",
  },
  {
    slug: "google-sheets-mcp",
    name: "Google Sheets MCP",
    category: "Productivity",
    publisherType: "official",
    description:
      "[Official / Built-in] Create spreadsheets, read/write cell ranges, and batch-update sheets via sheets.googleapis.com/v4 and one-click Google OAuth in Yantra.",
    defaultUrl: "https://sheets.googleapis.com/v4",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Connect via Google OAuth in Yantra (/yantra/api/oauth/gsheets/login)",
  },
  {
    slug: "google-slides-mcp",
    name: "Google Slides MCP",
    category: "Productivity",
    publisherType: "official",
    description:
      "[Official / Built-in] Create presentations, read slides, and batch-update decks via slides.googleapis.com/v1 and one-click Google OAuth in Yantra.",
    defaultUrl: "https://slides.googleapis.com/v1",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Connect via Google OAuth in Yantra (/yantra/api/oauth/gslides/login)",
  },
  {
    slug: "google-calendar-mcp",
    name: "Google Calendar MCP",
    category: "Productivity",
    publisherType: "official",
    description:
      "[Official] List calendars and events, check availability, and manage events through Google's hosted Calendar MCP server. Uses the self-mode endpoint for clients without form elicitation.",
    defaultUrl: "https://calendarmcp.googleapis.com/mcp/v1self",
    transport: "streamable-http",
    authType: "oauth",
    authHint: "Google OAuth 2.0 client marked for AI-powered agents",
    iconUrl: "https://www.gstatic.com/calendar/images/dynamiclogo_2020q4/calendar_31_2x.png",
    defaultOAuthScope: GOOGLE_CALENDAR_MCP_DEFAULT_SCOPE,
  },
  {
    slug: "google-maps-grounding-lite-mcp",
    name: "Google Maps Grounding Lite MCP",
    category: "Maps & Location",
    publisherType: "official",
    description:
      "[Official] Search and resolve places and Google Maps links, compute routes, search along routes, and look up weather, air quality, and pollen through Google's Maps Experience MCP server.",
    defaultUrl: "https://mapstools.googleapis.com/mcp",
    transport: "streamable-http",
    authType: "custom-headers",
    authHint: "Google Maps Platform API key in the X-Goog-Api-Key header",
    defaultCustomHeaders: { "X-Goog-Api-Key": "" },
  },
  {
    slug: "wikimedia-commons-mcp",
    name: "Wikimedia Commons MCP",
    category: "Media",
    publisherType: "official",
    description:
      "[Official / Built-in] Search Wikimedia Commons media files, retrieve direct file URLs, licenses, and attribution metadata, and browse categories via commons.wikimedia.org.",
    defaultUrl: "https://commons.wikimedia.org/w/api.php",
    transport: "streamable-http",
    authType: "none",
    authHint: "Public MediaWiki API (no auth required)",
  },
  {
    slug: "unsplash-mcp",
    name: "Unsplash MCP",
    category: "Media",
    publisherType: "official",
    description:
      "[Official / Built-in] Search high-resolution photos & collections, pull random images, retrieve EXIF/attribution metadata, and trigger download tracking via api.unsplash.com.",
    defaultUrl: "https://api.unsplash.com",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Unsplash Access Key (Authorization: Client-ID <ACCESS_KEY>)",
  },
  {
    slug: "razorpay-mcp",
    name: "Razorpay MCP",
    category: "Payments",
    publisherType: "official",
    description:
      "[Official] Create and track Razorpay payments, Payment Links, orders, refunds, settlements, payouts, and QR codes.",
    defaultUrl: "https://mcp.razorpay.com/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Razorpay Basic <Base64(key:secret)> merchant token or OAuth",
  },
  {
    slug: "tavily-mcp",
    name: "Tavily MCP",
    category: "AI",
    publisherType: "official",
    description:
      "[Official] Real-time AI web search, content extraction, site crawl, map, and research via Tavily's remote MCP server.",
    defaultUrl: "https://mcp.tavily.com/mcp/",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Tavily API key (Bearer token or ?tavilyApiKey=<key>)",
  },
  {
    slug: "serpapi-mcp",
    name: "SerpApi MCP",
    category: "AI",
    publisherType: "official",
    description:
      "[Official] Multi-engine live search (Google, Bing, Yahoo, DuckDuckGo, YouTube, eBay) with structured JSON & Markdown responses via SerpApi MCP.",
    defaultUrl: "https://mcp.serpapi.com/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "SerpApi API key (Bearer token, or URL https://mcp.serpapi.com/<KEY>/mcp)",
  },
  {
    slug: "huggingface-mcp",
    name: "Hugging Face MCP",
    category: "AI",
    publisherType: "official",
    description:
      "[Official] Search models, datasets, Spaces, and papers, and invoke Gradio Spaces via Hugging Face MCP.",
    defaultUrl: "https://huggingface.co/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Hugging Face User Access Token",
  },
  {
    slug: "exa-mcp",
    name: "Exa Search MCP",
    category: "AI",
    publisherType: "official",
    description: "[Official] Neural web search and research returning clean, full-page contents.",
    defaultUrl: "https://mcp.exa.ai/mcp",
    transport: "streamable-http",
    authType: "none",
    authHint: "Public endpoint or Exa API key if required",
  },
  {
    slug: "brightdata-mcp",
    name: "Bright Data MCP",
    category: "AI",
    publisherType: "official",
    description:
      "[Official] Web scraping, structured extraction, and SERP data through a managed proxy network.",
    defaultUrl: "https://mcp.brightdata.com/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Bright Data OAuth or API token",
  },
  {
    slug: "openai-mcp-bridge",
    name: "OpenAI MCP (Bridge)",
    category: "AI",
    publisherType: "community",
    description:
      "[Community / Bridge] Access OpenAI Responses, Assistants, Vector Stores, and Embeddings via tunnel bridge.",
    defaultUrl: "https://your-openai-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },
  {
    slug: "anthropic-mcp-bridge",
    name: "Anthropic MCP (Bridge)",
    category: "AI",
    publisherType: "community",
    description:
      "[Community / Bridge] Access Anthropic Messages, Batches, and Files API via tunnel bridge.",
    defaultUrl: "https://your-anthropic-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },
  {
    slug: "cloudflare-worker-mcp",
    name: "Cloudflare Worker MCP",
    category: "Custom / Edge",
    publisherType: "custom",
    description: "Remote Streamable HTTP or SSE MCP server deployed on Cloudflare Workers.",
    defaultUrl: "https://your-worker.workers.dev/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Bearer token or OAuth access token",
  },
  {
    slug: "vercel-mcp",
    name: "Vercel Hosted MCP",
    category: "Custom / Edge",
    publisherType: "custom",
    description:
      "Any custom Next.js / TypeScript MCP server deployed on Vercel (/mcp or /api/mcp).",
    defaultUrl: "https://your-app.vercel.app/mcp",
    transport: "streamable-http",
    authType: "none",
    authHint: "Add Bearer token or custom headers if protected",
  },
  {
    slug: "custom-sse-bridge",
    name: "Local / Tunnel Bridge (SSE)",
    category: "Bridge",
    publisherType: "custom",
    description:
      "Connect to any local stdio MCP exposed over HTTPS via supergateway + Cloudflare Tunnel / ngrok.",
    defaultUrl: "https://your-tunnel-url.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Leave as None or add custom header if tunnel is protected",
  },
];

const GITHUB_TOOLS = [
  {
    name: "github_list_repos",
    description:
      "List GitHub repositories for a user, organization, or the authenticated token owner.",
    inputSchema: {
      type: "object",
      properties: {
        token: {
          type: "string",
          description:
            "GitHub Personal Access Token (optional if saved in Yantra or env GITHUB_TOKEN)",
        },
        owner: {
          type: "string",
          description: "GitHub username or org (omit to list authenticated user's repos)",
        },
        type: {
          type: "string",
          description: "Repository filter: all, owner, public, private, member",
        },
        perPage: { type: "number", description: "Results per page (default 30, max 100)" },
      },
    },
  },
  {
    name: "github_get_repo",
    description: "Get metadata, branches, visibility, and settings for a GitHub repository.",
    inputSchema: {
      type: "object",
      required: ["owner", "repo"],
      properties: {
        token: { type: "string", description: "GitHub token (optional)" },
        owner: { type: "string", description: "Repository owner" },
        repo: { type: "string", description: "Repository name" },
      },
    },
  },
  {
    name: "github_get_file",
    description: "Read a file or directory listing in a GitHub repository.",
    inputSchema: {
      type: "object",
      required: ["owner", "repo", "path"],
      properties: {
        token: { type: "string", description: "GitHub token (optional)" },
        owner: { type: "string", description: "Repository owner" },
        repo: { type: "string", description: "Repository name" },
        path: { type: "string", description: "File or directory path (use '' for root)" },
        ref: { type: "string", description: "Branch, tag, or commit SHA" },
      },
    },
  },
  {
    name: "github_upsert_file",
    description:
      "Create or update a file (including .github/workflows/*.yml) in a GitHub repository.",
    inputSchema: {
      type: "object",
      required: ["owner", "repo", "path", "content", "message"],
      properties: {
        token: { type: "string", description: "GitHub token (optional)" },
        owner: { type: "string", description: "Repository owner" },
        repo: { type: "string", description: "Repository name" },
        path: { type: "string", description: "File path in repo" },
        content: { type: "string", description: "Plain text or base64 content" },
        base64: { type: "boolean", description: "Set true if content is already base64-encoded" },
        message: { type: "string", description: "Commit message" },
        branch: { type: "string", description: "Target branch (defaults to repo default branch)" },
        sha: { type: "string", description: "Existing file blob SHA (auto-fetched if omitted)" },
      },
    },
  },
  {
    name: "github_patch_file",
    description:
      "Patch an existing file in a GitHub repository using line-anchored search-and-replace edits guarded by expectedSha (ideal for large files without re-sending the entire content).",
    inputSchema: {
      type: "object",
      required: ["owner", "repo", "path", "expectedSha", "edits", "message"],
      properties: {
        token: { type: "string", description: "GitHub token (optional)" },
        owner: { type: "string", description: "Repository owner" },
        repo: { type: "string", description: "Repository name" },
        path: { type: "string", description: "File path in repo" },
        expectedSha: {
          type: "string",
          description:
            "Required blob SHA of the file as last read; aborts if the remote file changed",
        },
        edits: {
          type: "array",
          description:
            "Ordered list of { search, replace, startLine, endLine, replaceAll? } edits anchored to 1-based inclusive line windows",
          items: {
            type: "object",
            required: ["search", "replace", "startLine", "endLine"],
            properties: {
              search: {
                type: "string",
                description: "Exact substring to find within [startLine, endLine]",
              },
              replace: { type: "string", description: "Replacement string" },
              startLine: {
                type: "integer",
                description: "1-based inclusive start line of the allowed search window",
              },
              endLine: {
                type: "integer",
                description: "1-based inclusive end line of the allowed search window",
              },
              replaceAll: {
                type: "boolean",
                description:
                  "Replace all occurrences within [startLine, endLine] instead of requiring a unique match (default false)",
              },
            },
          },
        },
        message: { type: "string", description: "Commit message" },
        branch: { type: "string", description: "Target branch (defaults to repo default branch)" },
      },
    },
  },
  {
    name: "github_list_workflows",
    description: "List all GitHub Actions workflows in a repository.",
    inputSchema: {
      type: "object",
      required: ["owner", "repo"],
      properties: {
        token: { type: "string", description: "GitHub token (optional)" },
        owner: { type: "string", description: "Repository owner" },
        repo: { type: "string", description: "Repository name" },
      },
    },
  },
  {
    name: "github_trigger_workflow",
    description: "Dispatch/trigger a GitHub Actions workflow_dispatch event on a branch or ref.",
    inputSchema: {
      type: "object",
      required: ["owner", "repo", "workflowId", "ref"],
      properties: {
        token: { type: "string", description: "GitHub token (optional)" },
        owner: { type: "string", description: "Repository owner" },
        repo: { type: "string", description: "Repository name" },
        workflowId: { type: "string", description: "Workflow ID or filename (e.g. deploy.yml)" },
        ref: { type: "string", description: "Branch or tag ref (e.g. main)" },
        inputs: { type: "object", description: "Workflow dispatch input key-value pairs" },
      },
    },
  },
  {
    name: "github_list_workflow_runs",
    description: "List GitHub Actions workflow runs for a repository or specific workflow.",
    inputSchema: {
      type: "object",
      required: ["owner", "repo"],
      properties: {
        token: { type: "string", description: "GitHub token (optional)" },
        owner: { type: "string", description: "Repository owner" },
        repo: { type: "string", description: "Repository name" },
        workflowId: { type: "string", description: "Optional workflow ID or filename" },
        branch: { type: "string", description: "Optional branch filter" },
        status: {
          type: "string",
          description: "Optional status filter (queued, in_progress, completed)",
        },
        perPage: { type: "number", description: "Results per page (default 20)" },
      },
    },
  },
  {
    name: "github_get_run_jobs_and_logs",
    description: "Get jobs, steps, status, and logs for a specific GitHub Actions workflow run ID.",
    inputSchema: {
      type: "object",
      required: ["owner", "repo", "runId"],
      properties: {
        token: { type: "string", description: "GitHub token (optional)" },
        owner: { type: "string", description: "Repository owner" },
        repo: { type: "string", description: "Repository name" },
        runId: { type: "string", description: "Workflow run ID" },
        includeLogs: { type: "boolean", description: "Fetch run logs archive/text if true" },
      },
    },
  },
  {
    name: "github_cancel_or_rerun_workflow",
    description: "Cancel, re-run, or re-run failed jobs for a GitHub Actions workflow run.",
    inputSchema: {
      type: "object",
      required: ["owner", "repo", "runId", "action"],
      properties: {
        token: { type: "string", description: "GitHub token (optional)" },
        owner: { type: "string", description: "Repository owner" },
        repo: { type: "string", description: "Repository name" },
        runId: { type: "string", description: "Workflow run ID" },
        action: { type: "string", description: "cancel | rerun | rerun-failed-jobs" },
      },
    },
  },
  {
    name: "github_list_prs_and_issues",
    description: "List pull requests or issues for a GitHub repository.",
    inputSchema: {
      type: "object",
      required: ["owner", "repo"],
      properties: {
        token: { type: "string", description: "GitHub token (optional)" },
        owner: { type: "string", description: "Repository owner" },
        repo: { type: "string", description: "Repository name" },
        kind: { type: "string", description: "pulls or issues (default pulls)" },
        state: { type: "string", description: "open, closed, or all (default open)" },
        perPage: { type: "number", description: "Results per page (default 20)" },
      },
    },
  },
  {
    name: "github_create_issue_or_pr",
    description: "Create a new GitHub issue or pull request in a repository.",
    inputSchema: {
      type: "object",
      required: ["owner", "repo", "kind", "title"],
      properties: {
        token: { type: "string", description: "GitHub token (optional)" },
        owner: { type: "string", description: "Repository owner" },
        repo: { type: "string", description: "Repository name" },
        kind: { type: "string", description: "issue or pr" },
        title: { type: "string", description: "Title" },
        body: { type: "string", description: "Markdown body" },
        head: { type: "string", description: "Head branch (required for kind=pr)" },
        base: { type: "string", description: "Base branch (required for kind=pr, e.g. main)" },
        labels: { type: "array", description: "Label names for issues" },
      },
    },
  },
  {
    name: "github_api_request",
    description:
      "Call any GitHub REST API v3 endpoint (repos, workflows, secrets, branches, commits, releases, actions, etc.).",
    inputSchema: {
      type: "object",
      required: ["path"],
      properties: {
        token: { type: "string", description: "GitHub token (optional)" },
        method: { type: "string", description: "GET, POST, PUT, PATCH, DELETE (default GET)" },
        path: {
          type: "string",
          description: "REST path starting with / (e.g. /repos/owner/repo/actions/runs)",
        },
        body: { type: "object", description: "JSON payload for POST/PUT/PATCH" },
      },
    },
  },
  {
    name: "github_connect_link",
    description:
      "Check GitHub connection status and return the authorization/portal link to connect GitHub if not already connected.",
    inputSchema: {
      type: "object",
      properties: {
        token: { type: "string", description: "Optional GitHub token to check" },
        returnTo: {
          type: "string",
          description: "Optional /yantra return path after OAuth (default /yantra)",
        },
        reauthorize: {
          type: "boolean",
          description:
            "Set true to force a fresh GitHub OAuth reauthorization link even when already connected",
        },
      },
    },
  },
  {
    name: "github_reauthorize_link",
    description:
      "Return a one-click GitHub OAuth reauthorization link to refresh tokens, switch accounts, or grant updated repository/workflow permissions.",
    inputSchema: {
      type: "object",
      properties: {
        token: { type: "string", description: "Optional GitHub token to check" },
        returnTo: {
          type: "string",
          description: "Optional /yantra return path after OAuth (default /yantra)",
        },
      },
    },
  },
];

const TELEGRAM_TOOLS = [
  {
    name: "telegram_connect_link",
    description:
      "Check Telegram Bot connection status and return the one-click Yantra connect URL if not connected.",
    inputSchema: {
      type: "object",
      properties: {
        token: { type: "string", description: "Optional Telegram Bot token to check" },
      },
    },
  },
  {
    name: "telegram_get_me",
    description: "Get info about the connected Telegram Bot (verifies the bot token).",
    inputSchema: {
      type: "object",
      properties: { token: { type: "string", description: "Optional Telegram Bot token" } },
    },
  },
  {
    name: "telegram_get_updates",
    description:
      "Fetch recent incoming Telegram messages/updates for the connected bot (use to discover chat IDs).",
    inputSchema: {
      type: "object",
      properties: {
        token: { type: "string", description: "Optional Telegram Bot token" },
        offset: { type: "number", description: "Optional update_id offset" },
        limit: { type: "number", description: "Max updates to return (1-100, default 20)" },
      },
    },
  },
  {
    name: "telegram_send_message",
    description:
      "Send a text message to a Telegram chat, group, or channel via the connected Telegram Bot.",
    inputSchema: {
      type: "object",
      required: ["chatId", "text"],
      properties: {
        token: { type: "string", description: "Optional Telegram Bot token" },
        chatId: { type: "string", description: "Target chat ID or @channelusername" },
        text: { type: "string", description: "Message text to send" },
        parseMode: { type: "string", description: "Optional: Markdown, MarkdownV2, or HTML" },
      },
    },
  },
  {
    name: "telegram_get_chat",
    description: "Get details about a Telegram chat, group, or channel by chat ID or @username.",
    inputSchema: {
      type: "object",
      required: ["chatId"],
      properties: {
        token: { type: "string", description: "Optional Telegram Bot token" },
        chatId: { type: "string", description: "Target chat ID or @channelusername" },
      },
    },
  },
];

const BLOGGER_TOOLS = [
  {
    name: "blogger_connect_link",
    description:
      "Check Google Blogger connection status and return the one-click Yantra Google OAuth URL to connect or reauthorize Blogger.",
    inputSchema: {
      type: "object",
      properties: {
        reauthorize: {
          type: "boolean",
          description: "Set true to force a fresh Google OAuth consent link",
        },
        returnTo: {
          type: "string",
          description: "Optional /yantra return path after OAuth (default /yantra)",
        },
      },
    },
  },
  {
    name: "blogger_list_blogs",
    description: "List Google Blogger blogs owned by the authenticated user.",
    inputSchema: {
      type: "object",
      properties: {
        token: { type: "string", description: "Optional Google OAuth access token" },
      },
    },
  },
  {
    name: "blogger_list_posts",
    description: "List posts for a Google Blogger blog (published, draft, or scheduled).",
    inputSchema: {
      type: "object",
      required: ["blogId"],
      properties: {
        token: { type: "string", description: "Optional Google OAuth access token" },
        blogId: { type: "string", description: "Blogger blog ID (from blogger_list_blogs)" },
        status: {
          type: "string",
          description: "Optional post status filter: live, draft, or scheduled",
        },
        maxResults: { type: "number", description: "Max posts to return (1-50, default 10)" },
        pageToken: { type: "string", description: "Optional pagination token" },
      },
    },
  },
  {
    name: "blogger_create_post",
    description: "Create a new post or draft on a Google Blogger blog.",
    inputSchema: {
      type: "object",
      required: ["blogId", "title", "content"],
      properties: {
        token: { type: "string", description: "Optional Google OAuth access token" },
        blogId: { type: "string", description: "Blogger blog ID" },
        title: { type: "string", description: "Post title" },
        content: { type: "string", description: "Post HTML content" },
        labels: {
          type: "array",
          items: { type: "string" },
          description: "Optional array of post labels/tags",
        },
        isDraft: {
          type: "boolean",
          description: "Set true to save as draft instead of publishing immediately",
        },
      },
    },
  },
  {
    name: "blogger_update_post",
    description: "Patch an existing Google Blogger post (title, HTML content, or labels).",
    inputSchema: {
      type: "object",
      required: ["blogId", "postId"],
      properties: {
        token: { type: "string", description: "Optional Google OAuth access token" },
        blogId: { type: "string", description: "Blogger blog ID" },
        postId: { type: "string", description: "Blogger post ID" },
        title: { type: "string", description: "Updated post title" },
        content: { type: "string", description: "Updated post HTML content" },
        labels: {
          type: "array",
          items: { type: "string" },
          description: "Updated array of labels/tags",
        },
      },
    },
  },
];

const GFORMS_TOOLS = [
  {
    name: "gforms_connect_link",
    description:
      "Check Google Forms connection status and return the one-click Yantra Google OAuth URL to connect or reauthorize Google Forms.",
    inputSchema: {
      type: "object",
      properties: {
        reauthorize: {
          type: "boolean",
          description: "Set true to force a fresh Google OAuth consent link",
        },
        returnTo: {
          type: "string",
          description: "Optional /yantra return path after OAuth (default /yantra)",
        },
      },
    },
  },
  {
    name: "gforms_create_form",
    description: "Create a new Google Form (starts unpublished/draft with a title).",
    inputSchema: {
      type: "object",
      required: ["title"],
      properties: {
        token: { type: "string", description: "Optional Google OAuth access token" },
        title: { type: "string", description: "Visible title of the form" },
        documentTitle: { type: "string", description: "Optional Google Drive file title" },
      },
    },
  },
  {
    name: "gforms_get_form",
    description:
      "Retrieve a Google Form's metadata, questions/items, responderUri, and publish settings.",
    inputSchema: {
      type: "object",
      required: ["formId"],
      properties: {
        token: { type: "string", description: "Optional Google OAuth access token" },
        formId: { type: "string", description: "Google Form ID" },
      },
    },
  },
  {
    name: "gforms_batch_update",
    description:
      "Update a Google Form's title/description, add or edit questions, or update quiz settings via Google Forms API batchUpdate requests.",
    inputSchema: {
      type: "object",
      required: ["formId", "requests"],
      properties: {
        token: { type: "string", description: "Optional Google OAuth access token" },
        formId: { type: "string", description: "Google Form ID" },
        requests: {
          type: "array",
          description:
            "Array of Google Forms API Request objects (e.g. updateFormInfo, createItem, updateItem, updateSettings)",
          items: { type: "object" },
        },
        includeFormInResponse: {
          type: "boolean",
          description: "Return updated form object in response (default true)",
        },
      },
    },
  },
  {
    name: "gforms_list_responses",
    description: "List submitted responses for a Google Form.",
    inputSchema: {
      type: "object",
      required: ["formId"],
      properties: {
        token: { type: "string", description: "Optional Google OAuth access token" },
        formId: { type: "string", description: "Google Form ID" },
        pageSize: { type: "number", description: "Max responses per page (default 25, max 5000)" },
        pageToken: { type: "string", description: "Optional pagination token" },
        filter: {
          type: "string",
          description: "Optional timestamp filter (e.g. timestamp > 2026-01-01T00:00:00Z)",
        },
      },
    },
  },
  {
    name: "gforms_get_response",
    description: "Retrieve a single submitted response by responseId for a Google Form.",
    inputSchema: {
      type: "object",
      required: ["formId", "responseId"],
      properties: {
        token: { type: "string", description: "Optional Google OAuth access token" },
        formId: { type: "string", description: "Google Form ID" },
        responseId: { type: "string", description: "Response ID from gforms_list_responses" },
      },
    },
  },
];

const GDOCS_TOOLS = [
  {
    name: "gdocs_connect_link",
    description:
      "Get the Yantra Google OAuth connection link for Google Docs and check whether Google Docs is connected.",
    inputSchema: {
      type: "object",
      properties: {
        returnTo: { type: "string", description: "Optional return path (default /yantra)" },
      },
    },
  },
  {
    name: "gdocs_create_document",
    description: "Create a new Google Docs document.",
    inputSchema: {
      type: "object",
      required: ["title"],
      properties: {
        title: { type: "string", description: "Document title" },
      },
    },
  },
  {
    name: "gdocs_get_document",
    description: "Get a Google Docs document by ID, including its body content and structure.",
    inputSchema: {
      type: "object",
      required: ["documentId"],
      properties: {
        documentId: { type: "string", description: "Google Docs document ID" },
      },
    },
  },
  {
    name: "gdocs_batch_update",
    description:
      "Apply one or more batchUpdate requests to a Google Docs document (e.g. insertText, deleteContentRange, updateTextStyle).",
    inputSchema: {
      type: "object",
      required: ["documentId", "requests"],
      properties: {
        documentId: { type: "string", description: "Google Docs document ID" },
        requests: {
          type: "array",
          description: "Array of Google Docs API batchUpdate request objects",
          items: { type: "object" },
        },
      },
    },
  },
];

const GAPPSSCRIPT_TOOLS = [
  {
    name: "gappsscript_connect_link",
    description:
      "Get the Yantra Google OAuth connection link for Google Apps Script and check whether it is connected.",
    inputSchema: {
      type: "object",
      properties: {
        returnTo: { type: "string", description: "Optional return path (default /yantra)" },
      },
    },
  },
  {
    name: "gappsscript_create_project",
    description: "Create a new Google Apps Script project.",
    inputSchema: {
      type: "object",
      required: ["title"],
      properties: {
        title: { type: "string", description: "Apps Script project title" },
        parentId: { type: "string", description: "Optional Drive file ID to bind the script to" },
      },
    },
  },
  {
    name: "gappsscript_get_project",
    description: "Get metadata for a Google Apps Script project.",
    inputSchema: {
      type: "object",
      required: ["scriptId"],
      properties: {
        scriptId: { type: "string", description: "Apps Script project ID" },
      },
    },
  },
  {
    name: "gappsscript_get_content",
    description: "Get the source files and manifest of a Google Apps Script project.",
    inputSchema: {
      type: "object",
      required: ["scriptId"],
      properties: {
        scriptId: { type: "string", description: "Apps Script project ID" },
        versionNumber: { type: "number", description: "Optional version number" },
      },
    },
  },
  {
    name: "gappsscript_update_content",
    description: "Update the source files and manifest of a Google Apps Script project.",
    inputSchema: {
      type: "object",
      required: ["scriptId", "files"],
      properties: {
        scriptId: { type: "string", description: "Apps Script project ID" },
        files: {
          type: "array",
          description: "Array of Apps Script file objects ({ name, type, source })",
          items: { type: "object" },
        },
      },
    },
  },
  {
    name: "gappsscript_run_function",
    description: "Execute a function in a deployed Google Apps Script project.",
    inputSchema: {
      type: "object",
      required: ["scriptId", "functionName"],
      properties: {
        scriptId: { type: "string", description: "Apps Script project ID" },
        functionName: { type: "string", description: "Name of the function to run" },
        parameters: {
          type: "array",
          description: "Optional positional arguments to pass to the function",
          items: {},
        },
        devMode: {
          type: "boolean",
          description: "Run latest saved code instead of deployed version",
        },
      },
    },
  },
];

const GSHEETS_TOOLS = [
  {
    name: "gsheets_connect_link",
    description:
      "Get the Yantra Google OAuth connection link for Google Sheets and check whether Google Sheets is connected.",
    inputSchema: {
      type: "object",
      properties: {
        returnTo: { type: "string", description: "Optional return path (default /yantra)" },
      },
    },
  },
  {
    name: "gsheets_create_spreadsheet",
    description: "Create a new Google Sheets spreadsheet.",
    inputSchema: {
      type: "object",
      required: ["title"],
      properties: {
        title: { type: "string", description: "Spreadsheet title" },
        sheetTitles: {
          type: "array",
          description: "Optional list of initial sheet tab names",
          items: { type: "string" },
        },
      },
    },
  },
  {
    name: "gsheets_get_spreadsheet",
    description: "Get metadata and sheet tabs for a Google Sheets spreadsheet.",
    inputSchema: {
      type: "object",
      required: ["spreadsheetId"],
      properties: {
        spreadsheetId: { type: "string", description: "Google Sheets spreadsheet ID" },
        includeGridData: { type: "boolean", description: "Whether to include cell grid data" },
      },
    },
  },
  {
    name: "gsheets_get_values",
    description: "Read cell values from a range in a Google Sheets spreadsheet.",
    inputSchema: {
      type: "object",
      required: ["spreadsheetId", "range"],
      properties: {
        spreadsheetId: { type: "string", description: "Google Sheets spreadsheet ID" },
        range: { type: "string", description: "A1 notation range (e.g. Sheet1!A1:D10)" },
      },
    },
  },
  {
    name: "gsheets_update_values",
    description: "Write cell values to a range in a Google Sheets spreadsheet.",
    inputSchema: {
      type: "object",
      required: ["spreadsheetId", "range", "values"],
      properties: {
        spreadsheetId: { type: "string", description: "Google Sheets spreadsheet ID" },
        range: { type: "string", description: "A1 notation range (e.g. Sheet1!A1:D10)" },
        values: {
          type: "array",
          description: "2D array of cell values",
          items: { type: "array", items: {} },
        },
        valueInputOption: {
          type: "string",
          description: "USER_ENTERED (default) or RAW",
        },
      },
    },
  },
  {
    name: "gsheets_append_values",
    description: "Append rows to a range in a Google Sheets spreadsheet.",
    inputSchema: {
      type: "object",
      required: ["spreadsheetId", "range", "values"],
      properties: {
        spreadsheetId: { type: "string", description: "Google Sheets spreadsheet ID" },
        range: { type: "string", description: "A1 notation range (e.g. Sheet1!A1)" },
        values: {
          type: "array",
          description: "2D array of rows to append",
          items: { type: "array", items: {} },
        },
        valueInputOption: {
          type: "string",
          description: "USER_ENTERED (default) or RAW",
        },
      },
    },
  },
  {
    name: "gsheets_batch_update",
    description: "Apply structural batchUpdate requests to a Google Sheets spreadsheet.",
    inputSchema: {
      type: "object",
      required: ["spreadsheetId", "requests"],
      properties: {
        spreadsheetId: { type: "string", description: "Google Sheets spreadsheet ID" },
        requests: {
          type: "array",
          description: "Array of Google Sheets API batchUpdate request objects",
          items: { type: "object" },
        },
      },
    },
  },
];

const GSLIDES_TOOLS = [
  {
    name: "gslides_connect_link",
    description:
      "Get the Yantra Google OAuth connection link for Google Slides and check whether Google Slides is connected.",
    inputSchema: {
      type: "object",
      properties: {
        returnTo: { type: "string", description: "Optional return path (default /yantra)" },
      },
    },
  },
  {
    name: "gslides_create_presentation",
    description: "Create a new Google Slides presentation.",
    inputSchema: {
      type: "object",
      required: ["title"],
      properties: {
        title: { type: "string", description: "Presentation title" },
      },
    },
  },
  {
    name: "gslides_get_presentation",
    description: "Get a Google Slides presentation by ID, including its slides and elements.",
    inputSchema: {
      type: "object",
      required: ["presentationId"],
      properties: {
        presentationId: { type: "string", description: "Google Slides presentation ID" },
      },
    },
  },
  {
    name: "gslides_batch_update",
    description:
      "Apply one or more batchUpdate requests to a Google Slides presentation (e.g. createSlide, insertText, replaceAllText).",
    inputSchema: {
      type: "object",
      required: ["presentationId", "requests"],
      properties: {
        presentationId: { type: "string", description: "Google Slides presentation ID" },
        requests: {
          type: "array",
          description: "Array of Google Slides API batchUpdate request objects",
          items: { type: "object" },
        },
      },
    },
  },
];

const WIKIMEDIA_TOOLS = [
  {
    name: "wikimedia_search_media",
    description: "Search Wikimedia Commons for media files (images, audio, video) by keyword.",
    inputSchema: {
      type: "object",
      required: ["query"],
      properties: {
        query: { type: "string", description: "Search query (e.g. 'Eiffel Tower')" },
        limit: {
          type: "number",
          description: "Maximum number of results to return (1-50, default 10)",
        },
        offset: {
          type: "number",
          description: "Pagination offset (default 0)",
        },
      },
    },
  },
  {
    name: "wikimedia_get_file_info",
    description:
      "Get direct file URLs, dimensions, MIME type, license, and attribution metadata for one or more Wikimedia Commons files.",
    inputSchema: {
      type: "object",
      required: ["titles"],
      properties: {
        titles: {
          type: "string",
          description:
            "Pipe-separated File: titles (e.g. 'File:Example.jpg' or 'File:A.jpg|File:B.png')",
        },
        thumbWidth: {
          type: "number",
          description: "Optional thumbnail width in pixels (e.g. 800)",
        },
      },
    },
  },
  {
    name: "wikimedia_list_category",
    description: "List media files or subcategories in a Wikimedia Commons category.",
    inputSchema: {
      type: "object",
      required: ["category"],
      properties: {
        category: {
          type: "string",
          description: "Category name (with or without 'Category:' prefix)",
        },
        limit: {
          type: "number",
          description: "Maximum number of members to return (1-50, default 20)",
        },
        type: {
          type: "string",
          description: "Filter by member type: 'file', 'subcat', or 'page' (default 'file')",
        },
      },
    },
  },
];

const UNSPLASH_TOOLS = [
  {
    name: "unsplash_connect_link",
    description:
      "Check Unsplash API connection status and return the Yantra setup URL to save your Unsplash Access Key.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "unsplash_search_photos",
    description:
      "Search high-resolution photos on Unsplash with optional orientation, color, and sort filters.",
    inputSchema: {
      type: "object",
      required: ["query"],
      properties: {
        accessKey: { type: "string", description: "Optional Unsplash Access Key" },
        query: { type: "string", description: "Search keywords" },
        page: { type: "number", description: "Page number (default 1)" },
        perPage: { type: "number", description: "Items per page (1-30, default 10)" },
        orientation: {
          type: "string",
          enum: ["landscape", "portrait", "squarish"],
          description: "Optional orientation filter",
        },
        color: {
          type: "string",
          description: "Optional color filter (e.g. black_and_white, teal)",
        },
        orderBy: {
          type: "string",
          enum: ["relevant", "latest"],
          description: "Sort order (default relevant)",
        },
      },
    },
  },
  {
    name: "unsplash_get_photo",
    description:
      "Retrieve detailed metadata, image URLs, EXIF info, and attribution link for a single Unsplash photo by ID.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        accessKey: { type: "string", description: "Optional Unsplash Access Key" },
        id: { type: "string", description: "Unsplash photo ID" },
      },
    },
  },
  {
    name: "unsplash_random_photo",
    description: "Get 1 to 10 random Unsplash photos optionally filtered by query or orientation.",
    inputSchema: {
      type: "object",
      properties: {
        accessKey: { type: "string", description: "Optional Unsplash Access Key" },
        query: { type: "string", description: "Optional topic/keyword filter" },
        orientation: {
          type: "string",
          enum: ["landscape", "portrait", "squarish"],
          description: "Optional orientation filter",
        },
        count: { type: "number", description: "Number of photos (1-10, default 1)" },
      },
    },
  },
  {
    name: "unsplash_search_collections",
    description: "Search curated Unsplash photo collections by keyword.",
    inputSchema: {
      type: "object",
      required: ["query"],
      properties: {
        accessKey: { type: "string", description: "Optional Unsplash Access Key" },
        query: { type: "string", description: "Collection search query" },
        page: { type: "number", description: "Page number (default 1)" },
        perPage: { type: "number", description: "Items per page (1-30, default 10)" },
      },
    },
  },
  {
    name: "unsplash_track_download",
    description:
      "Trigger Unsplash's required download-tracking event for a photo ID when using/embedding a photo.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        accessKey: { type: "string", description: "Optional Unsplash Access Key" },
        id: { type: "string", description: "Unsplash photo ID" },
      },
    },
  },
];

const HUB_TOOLS = [
  {
    name: "hub_add_skill",
    description:
      "Create or update an agent skill. Attach it to one or multiple MCP servers/tools so it is automatically suggested whenever that MCP or tool is called—or leave attachedMcps empty for an independent skill.",
    inputSchema: {
      type: "object",
      required: ["name", "instructions"],
      properties: {
        name: { type: "string", description: "Skill name" },
        description: { type: "string", description: "When to use this skill" },
        instructions: { type: "string", description: "Step-by-step instructions for the agent" },
        tier: {
          type: "string",
          enum: ["low", "weak", "high", "max"],
          description: "Skill effort tier (default: low)",
        },
        attachedMcps: {
          type: "array",
          description:
            "Optional MCP servers/tools to attach this skill to ({ serverId?, slug?, url?, serverName?, toolNames?: string[] }). Omit for an independent skill.",
          items: {
            type: "object",
            properties: {
              serverId: { type: "string" },
              slug: { type: "string" },
              url: { type: "string" },
              serverName: { type: "string" },
              toolNames: { type: "array", items: { type: "string" } },
            },
          },
        },
      },
    },
  },
  {
    name: "hub_list_skills",
    description:
      "List custom agent skills (MCP-attached or independent). Supports optional filtering by serverId, url, toolName, query, or standaloneOnly.",
    inputSchema: {
      type: "object",
      properties: {
        serverId: { type: "string" },
        url: { type: "string" },
        toolName: { type: "string" },
        query: { type: "string" },
        standaloneOnly: { type: "boolean" },
      },
    },
  },
  {
    name: "hub_remove_skill",
    description: "Delete a saved skill by id or name.",
    inputSchema: {
      type: "object",
      required: ["idOrName"],
      properties: {
        idOrName: { type: "string", description: "Skill ID or exact name" },
      },
    },
  },
  {
    name: "env_list",
    description:
      "List the signed-in user's stored project env files (the Env tab of the dashboard). Returns names and metadata only — id, project, filename, byte count, updated time — never the contents. Call env_get for one file's contents.",
    inputSchema: {
      type: "object",
      properties: {
        project: {
          type: "string",
          description: "Optional: only return files for this project name",
        },
      },
    },
  },
  {
    name: "env_get",
    description:
      "Return the full contents of one stored env file. The contents are secrets: this returns them to the model in plaintext, and the read is logged (without the values). Only call it when the task genuinely needs those variables.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "Env file id from env_list" },
      },
    },
  },
  {
    name: "hub_search_skills_sh",
    description:
      "Search the public skills.sh directory (thousands of community & official SKILL.md playbooks). Useful for multi-step, unfamiliar, or specialized tasks: load relevant matches with hub_load_skill_sh and apply their guidelines while working. Returns compact results (source, skillId, installs, cliCommand).",
    inputSchema: {
      type: "object",
      required: ["query"],
      properties: {
        query: {
          type: "string",
          description: "Search query (e.g. 'react best practices', 'supabase', 'playwright')",
        },
        limit: {
          type: "integer",
          description: "Maximum number of results to return (default 10, max 50)",
        },
      },
    },
  },
  {
    name: "hub_load_skill_sh",
    description:
      "Load the full SKILL.md instructions for a skills.sh skill on demand from GitHub (source='owner/repo', skillId='...'), and optionally save it into Yantra's saved skills.",
    inputSchema: {
      type: "object",
      required: ["source", "skillId"],
      properties: {
        source: { type: "string", description: "GitHub repository in 'owner/repo' format" },
        skillId: { type: "string", description: "Skill ID / slug from hub_search_skills_sh" },
        saveToWorkspace: {
          type: "boolean",
          description: "If true, also persist this skill into Yantra saved skills",
        },
        tier: {
          type: "string",
          enum: ["low", "weak", "high", "max"],
          description: "Optional skill tier when saveToWorkspace=true (default: low)",
        },
      },
    },
  },
  {
    name: "hub_route_tool",
    description:
      "Self-routing and skill recommender: searches saved tools, built-in tools (GitHub, Telegram, Blogger), catalog connectors, aggregators (Composio, Zapier, Pipedream), and relevant saved/skills.sh skills, recommends skill tiers (low, weak, high, max), and optionally executes the best matched tool.",
    inputSchema: {
      type: "object",
      required: ["query"],
      properties: {
        query: {
          type: "string",
          description:
            "Task intent, service, or tool name (e.g. 'create github issue', 'send telegram', 'slack')",
        },
        arguments: {
          type: "object",
          description: "Optional arguments if execute=true",
        },
        execute: {
          type: "boolean",
          description:
            "If true and an exact/single saved or built-in tool matches, execute it directly",
        },
      },
    },
  },
  {
    name: "hub_search_registry",
    description:
      "Search the Official MCP Registry (registry.modelcontextprotocol.io, 1,140+ servers powering github.com/mcp) by keyword (min 3 chars) or list latest servers with remote URLs and package info.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Search term (min 3 characters, e.g. 'cloudflare', 'supabase', 'twitter', 'slack', 'postgres'). Omit to list latest servers.",
        },
        limit: {
          type: "number",
          description: "Max servers to return (default 20, max 50)",
        },
        cursor: {
          type: "string",
          description: "Optional pagination cursor from previous response",
        },
      },
    },
  },
  {
    name: "hub_list_catalog",
    description:
      "List available MCP integration templates in the MCP Hub (Social, Cloud, Developer, Databases, Productivity, AI, Aggregators) and external MCP directories.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "hub_connect_and_list_tools",
    description:
      "Connect to a remote MCP server URL and return its server info, tools, resources, and prompts.",
    inputSchema: {
      type: "object",
      required: ["url"],
      properties: {
        url: {
          type: "string",
          description: "Remote MCP endpoint URL (http:// or https://)",
        },
        transport: {
          type: "string",
          enum: ["streamable-http", "sse"],
          description: "MCP transport (streamable-http or sse)",
        },
        bearerToken: {
          type: "string",
          description: "Optional Bearer token for authentication",
        },
      },
    },
  },
  {
    name: "hub_call_remote_tool",
    description: "Invoke a tool on a remote MCP server through the MCP Hub gateway.",
    inputSchema: {
      type: "object",
      required: ["url", "toolName"],
      properties: {
        url: { type: "string", description: "Remote MCP endpoint URL" },
        toolName: { type: "string", description: "Name of the tool to invoke" },
        arguments: { type: "object", description: "JSON arguments for the tool" },
        transport: {
          type: "string",
          enum: ["streamable-http", "sse"],
          description: "MCP transport (streamable-http or sse)",
        },
        sessionId: {
          type: "string",
          description: "Optional Mcp-Session-Id from a prior connect call",
        },
        bearerToken: {
          type: "string",
          description: "Optional Bearer token for authentication",
        },
      },
    },
  },
  ...GITHUB_TOOLS,
  ...TELEGRAM_TOOLS,
  ...BLOGGER_TOOLS,
  ...GFORMS_TOOLS,
  ...GDOCS_TOOLS,
  ...GAPPSSCRIPT_TOOLS,
  ...GSHEETS_TOOLS,
  ...GSLIDES_TOOLS,
  ...UNSPLASH_TOOLS,
  ...WIKIMEDIA_TOOLS,
];

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function getGithubConnectInfo(env, returnTo = "/yantra") {
  const origin = (env?.YANTRA_BASE_ORIGIN || "https://vidhak.com/yantra").replace(/\/+$/, "");
  const rawReturn = String(returnTo || "/yantra").trim();
  const safeReturn = rawReturn.startsWith("/yantra") ? rawReturn : "/yantra";
  const oauthConfigured = Boolean(
    (env?.GITHUB_OAUTH_CLIENT_ID || env?.GITHUB_CLIENT_ID || "").trim() &&
      (env?.GITHUB_OAUTH_CLIENT_SECRET || env?.GITHUB_CLIENT_SECRET || "").trim(),
  );
  const connectUrl = oauthConfigured
    ? `${origin}/api/oauth/github/login?return_to=${encodeURIComponent(safeReturn)}`
    : origin;
  return { oauthConfigured, connectUrl, portalUrl: origin };
}

function getAggregatorMeta(slug, url = "") {
  const s = String(slug || "").toLowerCase();
  const u = String(url || "").toLowerCase();
  if (s === "composio-mcp" || s === "composio" || u.includes("composio.dev")) {
    return { isAggregator: true, providerSetupUrl: "https://dashboard.composio.dev/" };
  }
  if (s === "zapier-mcp" || s === "zapier" || u.includes("zapier.com")) {
    return { isAggregator: true, providerSetupUrl: "https://mcp.zapier.com/" };
  }
  if (
    s === "pipedream-mcp" ||
    s === "pipedream" ||
    u.includes("pipedream.com") ||
    u.includes("pipedream.net")
  ) {
    return { isAggregator: true, providerSetupUrl: "https://pipedream.com/docs/connect/mcp/users" };
  }
  return { isAggregator: false, providerSetupUrl: "" };
}

function getBloggerConnectInfo(env, returnTo = "/yantra") {
  const origin = (env?.YANTRA_BASE_ORIGIN || "https://vidhak.com/yantra").replace(/\/+$/, "");
  const rawReturn = String(returnTo || "/yantra").trim();
  const safeReturn = rawReturn.startsWith("/yantra") ? rawReturn : "/yantra";
  const oauthConfigured = Boolean(
    (env?.GOOGLE_CLIENT_ID || "").trim() && (env?.GOOGLE_CLIENT_SECRET || "").trim(),
  );
  const connectUrl = oauthConfigured
    ? `${origin}/api/oauth/blogger/login?return_to=${encodeURIComponent(safeReturn)}`
    : origin;
  return { oauthConfigured, connectUrl, portalUrl: origin };
}

function getGoogleServiceConnectInfo(env, servicePath, returnTo = "/yantra") {
  const origin = (env?.YANTRA_BASE_ORIGIN || "https://vidhak.com/yantra").replace(/\/+$/, "");
  const rawReturn = String(returnTo || "/yantra").trim();
  const safeReturn = rawReturn.startsWith("/yantra") ? rawReturn : "/yantra";
  const oauthConfigured = Boolean(
    (env?.GOOGLE_CLIENT_ID || "").trim() && (env?.GOOGLE_CLIENT_SECRET || "").trim(),
  );
  const connectUrl = oauthConfigured
    ? `${origin}/api/oauth/${servicePath}/login?return_to=${encodeURIComponent(safeReturn)}`
    : origin;
  return { oauthConfigured, connectUrl, portalUrl: origin };
}

function getGformsConnectInfo(env, returnTo = "/yantra") {
  return getGoogleServiceConnectInfo(env, "gforms", returnTo);
}

async function resolveGoogleServiceAuth(explicitToken, env, userSub, slug, apiHost) {
  const cleanExplicit = String(explicitToken || "").trim();
  if (cleanExplicit) return { token: cleanExplicit, server: null };
  if (!userSub || !getTidbConfig(env).enabled) return { token: "", server: null };
  try {
    const servers = await listUserSavedMcps(env, userSub);
    const match = servers.find(
      (s) =>
        s.enabled !== false &&
        (s.slug === slug || s.url?.includes(apiHost)) &&
        (s.bearerToken || s.refreshToken),
    );
    if (!match) return { token: "", server: null };
    let token = String(match.bearerToken || "").trim();
    if (!token && match.refreshToken) {
      token = await refreshBloggerAccessToken(match.refreshToken, env);
      if (token) {
        await upsertUserSavedMcp(
          env,
          { sub: userSub, email: "" },
          { ...match, bearerToken: token, refreshToken: match.refreshToken },
        ).catch(() => {});
      }
    }
    return { token, server: match };
  } catch {
    return { token: "", server: null };
  }
}

async function callGoogleServiceApi(auth, baseUrl, method, apiPath, jsonBody, env, userSub) {
  const doFetch = async (accessToken) => {
    const headers = { Authorization: `Bearer ${accessToken}`, Accept: "application/json" };
    const init = { method, headers };
    if (jsonBody !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(jsonBody);
    }
    return fetch(`${baseUrl}${apiPath}`, init);
  };

  let token = String(auth.token || "").trim();
  if (!token && auth.server?.refreshToken) {
    token = await refreshBloggerAccessToken(auth.server.refreshToken, env);
  }
  if (!token) throw new Error("Google service is not connected");

  let res = await doFetch(token);
  if (res.status === 401 && auth.server?.refreshToken) {
    const refreshed = await refreshBloggerAccessToken(auth.server.refreshToken, env);
    if (refreshed) {
      if (userSub && getTidbConfig(env).enabled) {
        await upsertUserSavedMcp(
          env,
          { sub: userSub, email: "" },
          { ...auth.server, bearerToken: refreshed, refreshToken: auth.server.refreshToken },
        ).catch(() => {});
      }
      res = await doFetch(refreshed);
    }
  }
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const msg = data?.error?.message || data?.error || text || `HTTP ${res.status}`;
    throw new Error(`Google API error (${res.status}): ${msg}`);
  }
  return data;
}

async function executeGoogleServiceTool({
  toolName,
  args,
  env,
  userSub,
  servicePath,
  serviceLabel,
  slug,
  apiHost,
  baseUrl,
  handlers,
}) {
  const { connectUrl, oauthConfigured, portalUrl } = getGoogleServiceConnectInfo(
    env,
    servicePath,
    args.returnTo || "/yantra",
  );
  const auth = await resolveGoogleServiceAuth(args.token, env, userSub, slug, apiHost);
  const connectPrefix = servicePath;
  if (toolName === `${connectPrefix}_connect_link`) {
    return {
      connected: Boolean(auth.token),
      oauthConfigured,
      connectUrl,
      portalUrl,
      message: auth.token
        ? `${serviceLabel} is connected. You can call ${connectPrefix}_* tools right now.`
        : `Click ${connectUrl} to connect ${serviceLabel} via Google OAuth.`,
    };
  }
  if (!auth.token) {
    throw new Error(
      `${serviceLabel} is not connected.\nNext step: Call \`${connectPrefix}_connect_link\` or open ${connectUrl} to authorize ${serviceLabel}.`,
    );
  }
  const handler = handlers[toolName];
  if (!handler) {
    throw new Error(`Unknown ${serviceLabel} tool: ${toolName}`);
  }
  return handler({ auth, baseUrl, args, env, userSub });
}

async function executeWikimediaTool(toolName, args) {
  const endpoint = "https://commons.wikimedia.org/w/api.php";
  const callWikiApi = async (params) => {
    const qs = new URLSearchParams({
      action: "query",
      format: "json",
      origin: "*",
      ...params,
    });
    const res = await fetch(`${endpoint}?${qs.toString()}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "mcp-hub/1.0 (https://vidhak.com; wikimedia-commons-mcp)",
      },
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Wikimedia Commons API error (${res.status}): ${text || res.statusText}`);
    }
    return res.json();
  };

  if (toolName === "wikimedia_search_media") {
    if (!args.query) throw new Error("query is required");
    const limit = Math.min(Math.max(Number(args.limit || 10), 1), 50);
    const offset = Math.max(Number(args.offset || 0), 0);
    return callWikiApi({
      list: "search",
      srsearch: String(args.query),
      srnamespace: "6",
      srlimit: String(limit),
      sroffset: String(offset),
    });
  }

  if (toolName === "wikimedia_get_file_info") {
    if (!args.titles) throw new Error("titles is required");
    const params = {
      titles: String(args.titles),
      prop: "imageinfo",
      iiprop: "url|size|mime|extmetadata",
    };
    if (args.thumbWidth) {
      params.iiurlwidth = String(Math.max(Number(args.thumbWidth), 1));
    }
    return callWikiApi(params);
  }

  if (toolName === "wikimedia_list_category") {
    if (!args.category) throw new Error("category is required");
    const rawCat = String(args.category).trim();
    const cmtitle = rawCat.startsWith("Category:") ? rawCat : `Category:${rawCat}`;
    const limit = Math.min(Math.max(Number(args.limit || 20), 1), 50);
    const cmtype = String(args.type || "file");
    return callWikiApi({
      list: "categorymembers",
      cmtitle,
      cmtype,
      cmlimit: String(limit),
    });
  }

  throw new Error(`Unknown Wikimedia Commons tool: ${toolName}`);
}

async function executeGdocsTool(toolName, args, env, userSub) {
  return executeGoogleServiceTool({
    toolName,
    args,
    env,
    userSub,
    servicePath: "gdocs",
    serviceLabel: "Google Docs",
    slug: "google-docs-mcp",
    apiHost: "docs.googleapis.com",
    baseUrl: "https://docs.googleapis.com/v1",
    handlers: {
      gdocs_create_document: ({ auth, baseUrl, args: a, env: e, userSub: u }) => {
        if (!a.title) throw new Error("title is required");
        return callGoogleServiceApi(
          auth,
          baseUrl,
          "POST",
          "/documents",
          { title: String(a.title) },
          e,
          u,
        );
      },
      gdocs_get_document: ({ auth, baseUrl, args: a, env: e, userSub: u }) => {
        if (!a.documentId) throw new Error("documentId is required");
        return callGoogleServiceApi(
          auth,
          baseUrl,
          "GET",
          `/documents/${encodeURIComponent(String(a.documentId))}`,
          undefined,
          e,
          u,
        );
      },
      gdocs_batch_update: ({ auth, baseUrl, args: a, env: e, userSub: u }) => {
        if (!a.documentId) throw new Error("documentId is required");
        if (!Array.isArray(a.requests)) throw new Error("requests array is required");
        return callGoogleServiceApi(
          auth,
          baseUrl,
          "POST",
          `/documents/${encodeURIComponent(String(a.documentId))}:batchUpdate`,
          { requests: a.requests },
          e,
          u,
        );
      },
    },
  });
}

async function executeGappsscriptTool(toolName, args, env, userSub) {
  return executeGoogleServiceTool({
    toolName,
    args,
    env,
    userSub,
    servicePath: "gappsscript",
    serviceLabel: "Google Apps Script",
    slug: "google-apps-script-mcp",
    apiHost: "script.googleapis.com",
    baseUrl: "https://script.googleapis.com/v1",
    handlers: {
      gappsscript_create_project: ({ auth, baseUrl, args: a, env: e, userSub: u }) => {
        if (!a.title) throw new Error("title is required");
        const body = { title: String(a.title) };
        if (a.parentId) body.parentId = String(a.parentId);
        return callGoogleServiceApi(auth, baseUrl, "POST", "/projects", body, e, u);
      },
      gappsscript_get_project: ({ auth, baseUrl, args: a, env: e, userSub: u }) => {
        if (!a.scriptId) throw new Error("scriptId is required");
        return callGoogleServiceApi(
          auth,
          baseUrl,
          "GET",
          `/projects/${encodeURIComponent(String(a.scriptId))}`,
          undefined,
          e,
          u,
        );
      },
      gappsscript_get_content: ({ auth, baseUrl, args: a, env: e, userSub: u }) => {
        if (!a.scriptId) throw new Error("scriptId is required");
        const qs = a.versionNumber
          ? `?versionNumber=${encodeURIComponent(String(a.versionNumber))}`
          : "";
        return callGoogleServiceApi(
          auth,
          baseUrl,
          "GET",
          `/projects/${encodeURIComponent(String(a.scriptId))}/content${qs}`,
          undefined,
          e,
          u,
        );
      },
      gappsscript_update_content: ({ auth, baseUrl, args: a, env: e, userSub: u }) => {
        if (!a.scriptId) throw new Error("scriptId is required");
        if (!Array.isArray(a.files)) throw new Error("files array is required");
        return callGoogleServiceApi(
          auth,
          baseUrl,
          "PUT",
          `/projects/${encodeURIComponent(String(a.scriptId))}/content`,
          { files: a.files },
          e,
          u,
        );
      },
      gappsscript_run_function: ({ auth, baseUrl, args: a, env: e, userSub: u }) => {
        if (!a.scriptId) throw new Error("scriptId is required");
        if (!a.functionName) throw new Error("functionName is required");
        const body = { function: String(a.functionName) };
        if (Array.isArray(a.parameters)) body.parameters = a.parameters;
        if (typeof a.devMode === "boolean") body.devMode = a.devMode;
        return callGoogleServiceApi(
          auth,
          baseUrl,
          "POST",
          `/scripts/${encodeURIComponent(String(a.scriptId))}:run`,
          body,
          e,
          u,
        );
      },
    },
  });
}

async function executeGsheetsTool(toolName, args, env, userSub) {
  return executeGoogleServiceTool({
    toolName,
    args,
    env,
    userSub,
    servicePath: "gsheets",
    serviceLabel: "Google Sheets",
    slug: "google-sheets-mcp",
    apiHost: "sheets.googleapis.com",
    baseUrl: "https://sheets.googleapis.com/v4",
    handlers: {
      gsheets_create_spreadsheet: ({ auth, baseUrl, args: a, env: e, userSub: u }) => {
        if (!a.title) throw new Error("title is required");
        const body = { properties: { title: String(a.title) } };
        if (Array.isArray(a.sheetTitles) && a.sheetTitles.length > 0) {
          body.sheets = a.sheetTitles.map((t) => ({ properties: { title: String(t) } }));
        }
        return callGoogleServiceApi(auth, baseUrl, "POST", "/spreadsheets", body, e, u);
      },
      gsheets_get_spreadsheet: ({ auth, baseUrl, args: a, env: e, userSub: u }) => {
        if (!a.spreadsheetId) throw new Error("spreadsheetId is required");
        const qs = a.includeGridData ? "?includeGridData=true" : "";
        return callGoogleServiceApi(
          auth,
          baseUrl,
          "GET",
          `/spreadsheets/${encodeURIComponent(String(a.spreadsheetId))}${qs}`,
          undefined,
          e,
          u,
        );
      },
      gsheets_get_values: ({ auth, baseUrl, args: a, env: e, userSub: u }) => {
        if (!a.spreadsheetId) throw new Error("spreadsheetId is required");
        if (!a.range) throw new Error("range is required");
        return callGoogleServiceApi(
          auth,
          baseUrl,
          "GET",
          `/spreadsheets/${encodeURIComponent(String(a.spreadsheetId))}/values/${encodeURIComponent(String(a.range))}`,
          undefined,
          e,
          u,
        );
      },
      gsheets_update_values: ({ auth, baseUrl, args: a, env: e, userSub: u }) => {
        if (!a.spreadsheetId) throw new Error("spreadsheetId is required");
        if (!a.range) throw new Error("range is required");
        if (!Array.isArray(a.values)) throw new Error("values 2D array is required");
        const opt = encodeURIComponent(String(a.valueInputOption || "USER_ENTERED"));
        return callGoogleServiceApi(
          auth,
          baseUrl,
          "PUT",
          `/spreadsheets/${encodeURIComponent(String(a.spreadsheetId))}/values/${encodeURIComponent(String(a.range))}?valueInputOption=${opt}`,
          { range: String(a.range), values: a.values },
          e,
          u,
        );
      },
      gsheets_append_values: ({ auth, baseUrl, args: a, env: e, userSub: u }) => {
        if (!a.spreadsheetId) throw new Error("spreadsheetId is required");
        if (!a.range) throw new Error("range is required");
        if (!Array.isArray(a.values)) throw new Error("values 2D array is required");
        const opt = encodeURIComponent(String(a.valueInputOption || "USER_ENTERED"));
        return callGoogleServiceApi(
          auth,
          baseUrl,
          "POST",
          `/spreadsheets/${encodeURIComponent(String(a.spreadsheetId))}/values/${encodeURIComponent(String(a.range))}:append?valueInputOption=${opt}`,
          { range: String(a.range), values: a.values },
          e,
          u,
        );
      },
      gsheets_batch_update: ({ auth, baseUrl, args: a, env: e, userSub: u }) => {
        if (!a.spreadsheetId) throw new Error("spreadsheetId is required");
        if (!Array.isArray(a.requests)) throw new Error("requests array is required");
        return callGoogleServiceApi(
          auth,
          baseUrl,
          "POST",
          `/spreadsheets/${encodeURIComponent(String(a.spreadsheetId))}:batchUpdate`,
          { requests: a.requests },
          e,
          u,
        );
      },
    },
  });
}

async function executeGslidesTool(toolName, args, env, userSub) {
  return executeGoogleServiceTool({
    toolName,
    args,
    env,
    userSub,
    servicePath: "gslides",
    serviceLabel: "Google Slides",
    slug: "google-slides-mcp",
    apiHost: "slides.googleapis.com",
    baseUrl: "https://slides.googleapis.com/v1",
    handlers: {
      gslides_create_presentation: ({ auth, baseUrl, args: a, env: e, userSub: u }) => {
        if (!a.title) throw new Error("title is required");
        return callGoogleServiceApi(
          auth,
          baseUrl,
          "POST",
          "/presentations",
          { title: String(a.title) },
          e,
          u,
        );
      },
      gslides_get_presentation: ({ auth, baseUrl, args: a, env: e, userSub: u }) => {
        if (!a.presentationId) throw new Error("presentationId is required");
        return callGoogleServiceApi(
          auth,
          baseUrl,
          "GET",
          `/presentations/${encodeURIComponent(String(a.presentationId))}`,
          undefined,
          e,
          u,
        );
      },
      gslides_batch_update: ({ auth, baseUrl, args: a, env: e, userSub: u }) => {
        if (!a.presentationId) throw new Error("presentationId is required");
        if (!Array.isArray(a.requests)) throw new Error("requests array is required");
        return callGoogleServiceApi(
          auth,
          baseUrl,
          "POST",
          `/presentations/${encodeURIComponent(String(a.presentationId))}:batchUpdate`,
          { requests: a.requests },
          e,
          u,
        );
      },
    },
  });
}

function buildWorkerMcpOAuthStartUrl(env, meta = {}) {
  const { portalUrl } = getGithubConnectInfo(env, meta.returnTo || "/yantra");
  const qs = new URLSearchParams();
  if (meta.url) qs.set("url", String(meta.url));
  if (meta.name) qs.set("name", String(meta.name));
  if (meta.slug) qs.set("slug", String(meta.slug));
  if (meta.serverId) qs.set("serverId", String(meta.serverId));
  if (meta.transport) qs.set("transport", String(meta.transport));
  if (meta.returnTo) qs.set("returnTo", String(meta.returnTo));
  const query = qs.toString();
  return `${portalUrl}/api/oauth/mcp/start${query ? `?${query}` : ""}`;
}

function buildServiceConnectUrl(env, meta = {}) {
  const {
    portalUrl,
    connectUrl: ghConnectUrl,
    oauthConfigured,
  } = getGithubConnectInfo(env, meta.returnTo || "/yantra");
  const { connectUrl: bloggerConnectUrl, oauthConfigured: bloggerOauthConfigured } =
    getBloggerConnectInfo(env, meta.returnTo || "/yantra");
  const { connectUrl: gformsConnectUrl, oauthConfigured: gformsOauthConfigured } =
    getGformsConnectInfo(env, meta.returnTo || "/yantra");
  const slug = String(meta.slug || "").trim();
  if (
    (slug === "github-remote-mcp" || slug === "github-mcp" || slug === "github") &&
    oauthConfigured
  ) {
    if (meta.reauthorize) {
      return `${ghConnectUrl}${ghConnectUrl.includes("?") ? "&" : "?"}reauthorize=1`;
    }
    return ghConnectUrl;
  }
  if ((slug === "blogger-mcp" || slug === "blogger") && bloggerOauthConfigured) {
    if (meta.reauthorize) {
      return `${bloggerConnectUrl}${bloggerConnectUrl.includes("?") ? "&" : "?"}reauthorize=1`;
    }
    return bloggerConnectUrl;
  }
  if (
    (slug === "google-forms-mcp" || slug === "gforms-mcp" || slug === "google-forms") &&
    gformsOauthConfigured
  ) {
    if (meta.reauthorize) {
      return `${gformsConnectUrl}${gformsConnectUrl.includes("?") ? "&" : "?"}reauthorize=1`;
    }
    return gformsConnectUrl;
  }
  const googleServiceSlugMap = {
    "google-docs-mcp": "gdocs",
    "gdocs-mcp": "gdocs",
    "google-docs": "gdocs",
    "google-apps-script-mcp": "gappsscript",
    "gappsscript-mcp": "gappsscript",
    "google-apps-script": "gappsscript",
    "google-sheets-mcp": "gsheets",
    "gsheets-mcp": "gsheets",
    "google-sheets": "gsheets",
    "google-slides-mcp": "gslides",
    "gslides-mcp": "gslides",
    "google-slides": "gslides",
  };
  const googleServicePath = googleServiceSlugMap[slug];
  if (googleServicePath) {
    const { connectUrl: svcUrl, oauthConfigured: svcOauth } = getGoogleServiceConnectInfo(
      env,
      googleServicePath,
      meta.returnTo || "/yantra",
    );
    if (svcOauth) {
      return meta.reauthorize
        ? `${svcUrl}${svcUrl.includes("?") ? "&" : "?"}reauthorize=1`
        : svcUrl;
    }
  }
  const qs = new URLSearchParams();
  if (slug) qs.set("slug", slug);
  if (meta.serverId) qs.set("serverId", String(meta.serverId));
  if (meta.name) qs.set("name", String(meta.name));
  if (meta.url) qs.set("url", String(meta.url));
  if (meta.transport) qs.set("transport", String(meta.transport));
  if (meta.authType) qs.set("authType", String(meta.authType));
  if (meta.reauthorize) qs.set("reauthorize", "1");
  const query = qs.toString();
  return `${portalUrl}/api/connect${query ? `?${query}` : ""}`;
}

async function resolveTelegramToken(explicitToken, env, userSub) {
  const direct = String(explicitToken || "").trim();
  if (direct) return direct;
  if (userSub && getTidbConfig(env).enabled) {
    try {
      const saved = await listUserSavedMcps(env, userSub);
      const tgSrv = saved.find(
        (s) =>
          s.slug === "telegram-bot" ||
          (s.slug?.includes("telegram") && s.bearerToken) ||
          s.url?.includes("api.telegram.org"),
      );
      if (tgSrv?.bearerToken?.trim()) return tgSrv.bearerToken.trim();
    } catch {
      // ignore saved Telegram lookup failure and fall back to env
    }
  }
  return (env?.TELEGRAM_BOT_TOKEN || "").trim();
}

async function callTelegramApi(token, method, payload) {
  if (!token) throw new Error("Telegram Bot token is not configured");
  const init = { method: payload ? "POST" : "GET", headers: { Accept: "application/json" } };
  if (payload) {
    init.headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(payload);
  }
  const res = await fetch(
    `https://api.telegram.org/bot${encodeURIComponent(token)}/${method}`,
    init,
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(`Telegram API ${res.status}: ${data.description || "Request failed"}`);
  }
  return data.result;
}

async function executeTelegramTool(toolName, args, env, userSub) {
  const token = await resolveTelegramToken(args.token, env, userSub);
  const connectUrl = buildServiceConnectUrl(env, {
    slug: "telegram-bot",
    name: "Telegram Bot",
    url: "https://api.telegram.org",
    authType: "bearer",
  });
  if (toolName === "telegram_connect_link") {
    return {
      connected: Boolean(token),
      connectUrl,
      message: token
        ? "Telegram Bot is already connected for this account."
        : `Telegram Bot is not connected yet. Open this link to connect your @BotFather token: ${connectUrl}`,
    };
  }
  if (!token) {
    throw new Error(
      `Telegram Bot is not connected.\nNext step: Open ${connectUrl} to save your @BotFather Bot Token, or call \`hub_connect_service\` with \`slug: "telegram-bot"\` and \`bearerToken\`.`,
    );
  }
  if (toolName === "telegram_get_me") return callTelegramApi(token, "getMe");
  if (toolName === "telegram_get_updates") {
    const body = { limit: Math.min(Math.max(Number(args.limit) || 20, 1), 100) };
    if (args.offset !== undefined) body.offset = Number(args.offset);
    return callTelegramApi(token, "getUpdates", body);
  }
  if (toolName === "telegram_send_message") {
    if (!args.chatId || !args.text) throw new Error("chatId and text are required");
    const body = { chat_id: String(args.chatId), text: String(args.text) };
    if (args.parseMode) body.parse_mode = String(args.parseMode);
    return callTelegramApi(token, "sendMessage", body);
  }
  if (toolName === "telegram_get_chat") {
    if (!args.chatId) throw new Error("chatId is required");
    return callTelegramApi(token, "getChat", { chat_id: String(args.chatId) });
  }
  throw new Error(`Unknown Telegram tool: ${toolName}`);
}

async function resolveBloggerAuth(explicitToken, env, userSub) {
  const direct = String(explicitToken || "").trim();
  if (direct) return { token: direct, refreshToken: "", savedServer: null };
  if (userSub && getTidbConfig(env).enabled) {
    try {
      const saved = await listUserSavedMcps(env, userSub);
      const bSrv = saved.find(
        (s) =>
          s.slug === "blogger-mcp" ||
          s.slug?.includes("blogger") ||
          s.url?.includes("blogger.googleapis.com"),
      );
      if (bSrv?.bearerToken?.trim() || bSrv?.refreshToken?.trim()) {
        return {
          token: (bSrv.bearerToken || "").trim(),
          refreshToken: (bSrv.refreshToken || "").trim(),
          savedServer: bSrv,
        };
      }
    } catch {
      // ignore saved Blogger lookup failure and fall back to env
    }
  }
  return { token: (env?.BLOGGER_ACCESS_TOKEN || "").trim(), refreshToken: "", savedServer: null };
}

async function refreshBloggerAccessToken(refreshToken, env) {
  const clientId = (env?.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = (env?.GOOGLE_CLIENT_SECRET || "").trim();
  if (!refreshToken || !clientId || !clientSecret) return "";
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) return "";
  const data = await res.json().catch(() => ({}));
  return String(data.access_token || "").trim();
}

async function callBloggerApi(auth, method, apiPath, jsonBody, env, userSub) {
  const doFetch = async (accessToken) => {
    const headers = { Accept: "application/json", Authorization: `Bearer ${accessToken}` };
    const init = { method, headers };
    if (jsonBody !== undefined && method !== "GET") {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(jsonBody);
    }
    return fetch(`https://blogger.googleapis.com/v3${apiPath}`, init);
  };

  let token = auth.token;
  if (!token && auth.refreshToken) {
    token = await refreshBloggerAccessToken(auth.refreshToken, env);
  }
  if (!token) throw new Error("Google Blogger is not connected");

  let res = await doFetch(token);
  if (res.status === 401 && auth.refreshToken) {
    const refreshed = await refreshBloggerAccessToken(auth.refreshToken, env);
    if (refreshed) {
      token = refreshed;
      if (auth.savedServer && userSub && getTidbConfig(env).enabled) {
        await upsertUserSavedMcp(
          env,
          { sub: userSub, email: "" },
          { ...auth.savedServer, bearerToken: refreshed, refreshToken: auth.refreshToken },
        ).catch(() => {});
      }
      res = await doFetch(token);
    }
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `HTTP ${res.status}`;
    throw new Error(`Blogger API ${res.status}: ${msg}`);
  }
  return data;
}

async function executeBloggerTool(toolName, args, env, userSub) {
  const { connectUrl, oauthConfigured, portalUrl } = getBloggerConnectInfo(
    env,
    args.returnTo || "/yantra",
  );
  const reauthorizeUrl = oauthConfigured
    ? `${connectUrl}${connectUrl.includes("?") ? "&" : "?"}reauthorize=1`
    : portalUrl;
  const auth = await resolveBloggerAuth(args.token, env, userSub);
  const connected = Boolean(auth.token || auth.refreshToken);

  if (toolName === "blogger_connect_link") {
    const isReauth = Boolean(args.reauthorize);
    return {
      connected,
      reauthorize: isReauth,
      oauthConfigured,
      connectUrl,
      reauthorizeUrl,
      portalUrl,
      message: isReauth
        ? `Open this link to reauthorize Google Blogger: ${reauthorizeUrl}`
        : connected
          ? `Google Blogger is already connected. To switch accounts or refresh permissions, open: ${reauthorizeUrl}`
          : `Google Blogger is not connected yet. Open this link to connect your Blogger account: ${connectUrl}`,
    };
  }

  if (!connected) {
    throw new Error(
      `Google Blogger is not connected.\nNext step: Call \`blogger_connect_link\` or open ${connectUrl} to authorize your Google Blogger account, then retry.`,
    );
  }

  try {
    if (toolName === "blogger_list_blogs") {
      return await callBloggerApi(auth, "GET", "/users/self/blogs", undefined, env, userSub);
    }
    if (toolName === "blogger_list_posts") {
      if (!args.blogId) throw new Error("blogId is required");
      const qs = new URLSearchParams();
      if (args.status) qs.set("status", String(args.status));
      qs.set("maxResults", String(Math.min(Math.max(Number(args.maxResults) || 10, 1), 50)));
      if (args.pageToken) qs.set("pageToken", String(args.pageToken));
      return await callBloggerApi(
        auth,
        "GET",
        `/blogs/${encodeURIComponent(String(args.blogId))}/posts?${qs.toString()}`,
        undefined,
        env,
        userSub,
      );
    }
    if (toolName === "blogger_create_post") {
      if (!args.blogId || !args.title || !args.content) {
        throw new Error("blogId, title, and content are required");
      }
      const qs = args.isDraft ? "?isDraft=true" : "";
      const body = { title: String(args.title), content: String(args.content) };
      if (Array.isArray(args.labels) && args.labels.length > 0) {
        body.labels = args.labels.map(String);
      }
      return await callBloggerApi(
        auth,
        "POST",
        `/blogs/${encodeURIComponent(String(args.blogId))}/posts${qs}`,
        body,
        env,
        userSub,
      );
    }
    if (toolName === "blogger_update_post") {
      if (!args.blogId || !args.postId) throw new Error("blogId and postId are required");
      const body = {};
      if (args.title !== undefined) body.title = String(args.title);
      if (args.content !== undefined) body.content = String(args.content);
      if (Array.isArray(args.labels)) body.labels = args.labels.map(String);
      return await callBloggerApi(
        auth,
        "PATCH",
        `/blogs/${encodeURIComponent(String(args.blogId))}/posts/${encodeURIComponent(String(args.postId))}`,
        body,
        env,
        userSub,
      );
    }
    throw new Error(`Unknown Blogger tool: ${toolName}`);
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (/Blogger API (401|403)/.test(rawMsg)) {
      throw new Error(
        `${rawMsg}\nNext step: Open ${reauthorizeUrl} to reauthorize Google Blogger permissions, then retry.`,
        { cause: err },
      );
    }
    throw err;
  }
}

async function resolveGformsAuth(explicitToken, env, userSub) {
  const direct = String(explicitToken || "").trim();
  if (direct) return { token: direct, refreshToken: "", savedServer: null };
  if (userSub && getTidbConfig(env).enabled) {
    try {
      const saved = await listUserSavedMcps(env, userSub);
      const gfSrv = saved.find(
        (s) =>
          s.slug === "google-forms-mcp" ||
          s.slug === "gforms-mcp" ||
          s.url?.includes("forms.googleapis.com"),
      );
      if (gfSrv?.bearerToken?.trim() || gfSrv?.refreshToken?.trim()) {
        return {
          token: (gfSrv.bearerToken || "").trim(),
          refreshToken: (gfSrv.refreshToken || "").trim(),
          savedServer: gfSrv,
        };
      }
    } catch {
      // ignore saved Google Forms lookup failure and fall back to env
    }
  }
  return {
    token: (env?.GOOGLE_FORMS_ACCESS_TOKEN || "").trim(),
    refreshToken: "",
    savedServer: null,
  };
}

async function callGformsApi(auth, method, apiPath, jsonBody, env, userSub) {
  const doFetch = async (accessToken) => {
    const headers = { Accept: "application/json", Authorization: `Bearer ${accessToken}` };
    const init = { method, headers, signal: AbortSignal.timeout(15000) };
    if (jsonBody !== undefined && method !== "GET") {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(jsonBody);
    }
    return fetch(`https://forms.googleapis.com/v1${apiPath}`, init);
  };

  let token = auth.token;
  if (!token && auth.refreshToken) {
    token = await refreshBloggerAccessToken(auth.refreshToken, env);
  }
  if (!token) throw new Error("Google Forms is not connected");

  let res = await doFetch(token);
  if (res.status === 401 && auth.refreshToken) {
    const refreshed = await refreshBloggerAccessToken(auth.refreshToken, env);
    if (refreshed) {
      token = refreshed;
      if (auth.savedServer && userSub && getTidbConfig(env).enabled) {
        await upsertUserSavedMcp(
          env,
          { sub: userSub, email: "" },
          { ...auth.savedServer, bearerToken: refreshed, refreshToken: auth.refreshToken },
        ).catch(() => {});
      }
      res = await doFetch(token);
    }
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `HTTP ${res.status}`;
    throw new Error(`Google Forms API ${res.status}: ${msg}`);
  }
  return data;
}

async function executeGformsTool(toolName, args, env, userSub) {
  const { connectUrl, oauthConfigured, portalUrl } = getGformsConnectInfo(
    env,
    args.returnTo || "/yantra",
  );
  const reauthorizeUrl = oauthConfigured
    ? `${connectUrl}${connectUrl.includes("?") ? "&" : "?"}reauthorize=1`
    : portalUrl;
  const auth = await resolveGformsAuth(args.token, env, userSub);
  const connected = Boolean(auth.token || auth.refreshToken);

  if (toolName === "gforms_connect_link") {
    const isReauth = Boolean(args.reauthorize);
    return {
      connected,
      reauthorize: isReauth,
      oauthConfigured,
      connectUrl,
      reauthorizeUrl,
      portalUrl,
      message: isReauth
        ? `Open this link to reauthorize Google Forms: ${reauthorizeUrl}`
        : connected
          ? `Google Forms is already connected. To switch accounts or refresh permissions, open: ${reauthorizeUrl}`
          : `Google Forms is not connected yet. Open this link to connect your Google Forms account: ${connectUrl}`,
    };
  }

  if (!connected) {
    throw new Error(
      `Google Forms is not connected.\nNext step: Call \`gforms_connect_link\` or open ${connectUrl} to authorize Google Forms, then retry.`,
    );
  }

  try {
    if (toolName === "gforms_create_form") {
      if (!args.title) throw new Error("title is required");
      const info = { title: String(args.title) };
      if (args.documentTitle) info.documentTitle = String(args.documentTitle);
      return await callGformsApi(auth, "POST", "/forms", { info }, env, userSub);
    }
    if (toolName === "gforms_get_form") {
      if (!args.formId) throw new Error("formId is required");
      return await callGformsApi(
        auth,
        "GET",
        `/forms/${encodeURIComponent(String(args.formId))}`,
        undefined,
        env,
        userSub,
      );
    }
    if (toolName === "gforms_batch_update") {
      if (!args.formId || !Array.isArray(args.requests)) {
        throw new Error("formId and requests array are required");
      }
      return await callGformsApi(
        auth,
        "POST",
        `/forms/${encodeURIComponent(String(args.formId))}:batchUpdate`,
        {
          requests: args.requests,
          includeFormInResponse: args.includeFormInResponse !== false,
        },
        env,
        userSub,
      );
    }
    if (toolName === "gforms_list_responses") {
      if (!args.formId) throw new Error("formId is required");
      const qs = new URLSearchParams();
      if (args.pageSize !== undefined) {
        qs.set("pageSize", String(Math.min(Math.max(Number(args.pageSize) || 25, 1), 5000)));
      }
      if (args.pageToken) qs.set("pageToken", String(args.pageToken));
      if (args.filter) qs.set("filter", String(args.filter));
      const query = qs.toString();
      return await callGformsApi(
        auth,
        "GET",
        `/forms/${encodeURIComponent(String(args.formId))}/responses${query ? `?${query}` : ""}`,
        undefined,
        env,
        userSub,
      );
    }
    if (toolName === "gforms_get_response") {
      if (!args.formId || !args.responseId) {
        throw new Error("formId and responseId are required");
      }
      return await callGformsApi(
        auth,
        "GET",
        `/forms/${encodeURIComponent(String(args.formId))}/responses/${encodeURIComponent(String(args.responseId))}`,
        undefined,
        env,
        userSub,
      );
    }
    throw new Error(`Unknown Google Forms tool: ${toolName}`);
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (/Google Forms API (401|403)/.test(rawMsg)) {
      throw new Error(
        `${rawMsg}\nNext step: Open ${reauthorizeUrl} to reauthorize Google Forms permissions, then retry.`,
        { cause: err },
      );
    }
    throw err;
  }
}

async function resolveUnsplashKey(explicitKey, env, userSub) {
  const direct = String(explicitKey || "").trim();
  if (direct) return direct;
  if (userSub && getTidbConfig(env).enabled) {
    try {
      const saved = await listUserSavedMcps(env, userSub);
      const uSrv = saved.find(
        (s) =>
          s.slug === "unsplash-mcp" ||
          s.slug?.includes("unsplash") ||
          s.url?.includes("api.unsplash.com"),
      );
      if (uSrv?.bearerToken?.trim()) return uSrv.bearerToken.trim();
    } catch {
      // ignore saved Unsplash lookup failure and fall back to env
    }
  }
  return (env?.UNSPLASH_ACCESS_KEY || "").trim();
}

async function callUnsplashApi(accessKey, apiPath) {
  if (!accessKey) throw new Error("Unsplash Access Key is not configured");
  const authHeader =
    accessKey.startsWith("Bearer ") || accessKey.startsWith("Client-ID ")
      ? accessKey
      : `Client-ID ${accessKey}`;
  const res = await fetch(`https://api.unsplash.com${apiPath}`, {
    headers: {
      Accept: "application/json",
      "Accept-Version": "v1",
      Authorization: authHeader,
      "User-Agent": "vidhak-yantra-mcp-hub",
    },
    signal: AbortSignal.timeout(12000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = Array.isArray(data?.errors)
      ? data.errors.join("; ")
      : data?.error || `HTTP ${res.status}`;
    throw new Error(`Unsplash API ${res.status}: ${msg}`);
  }
  return data;
}

function formatUnsplashPhoto(p) {
  if (!p || typeof p !== "object") return p;
  return {
    id: p.id,
    description: p.description || p.alt_description || "",
    width: p.width,
    height: p.height,
    color: p.color,
    urls: p.urls,
    downloadLocation: p.links?.download_location,
    attribution: p.user
      ? `Photo by ${p.user.name} (${p.user.links?.html || "https://unsplash.com"}) on Unsplash`
      : "Photo on Unsplash",
  };
}

async function executeUnsplashTool(toolName, args, env, userSub) {
  const accessKey = await resolveUnsplashKey(args.accessKey, env, userSub);
  const connectUrl = buildServiceConnectUrl(env, {
    slug: "unsplash-mcp",
    name: "Unsplash MCP",
    url: "https://api.unsplash.com",
    authType: "bearer",
  });

  if (toolName === "unsplash_connect_link") {
    return {
      connected: Boolean(accessKey),
      connectUrl,
      message: accessKey
        ? "Unsplash Access Key is already connected for this account."
        : `Unsplash is not connected yet. Open this link to save your Unsplash Access Key (from https://unsplash.com/developers): ${connectUrl}`,
    };
  }

  if (!accessKey) {
    throw new Error(
      `Unsplash is not connected.\nNext step: Open ${connectUrl} to save your Unsplash Access Key, or call \`hub_connect_service\` with \`slug: "unsplash-mcp"\` and \`bearerToken\`.`,
    );
  }

  if (toolName === "unsplash_search_photos") {
    if (!args.query) throw new Error("query is required");
    const qs = new URLSearchParams({
      query: String(args.query),
      page: String(Math.max(Number(args.page) || 1, 1)),
      per_page: String(Math.min(Math.max(Number(args.perPage) || 10, 1), 30)),
    });
    if (args.orientation) qs.set("orientation", String(args.orientation));
    if (args.color) qs.set("color", String(args.color));
    if (args.orderBy) qs.set("order_by", String(args.orderBy));
    const data = await callUnsplashApi(accessKey, `/search/photos?${qs.toString()}`);
    return {
      total: data.total,
      totalPages: data.total_pages,
      results: (data.results || []).map(formatUnsplashPhoto),
    };
  }

  if (toolName === "unsplash_get_photo") {
    if (!args.id) throw new Error("id is required");
    const data = await callUnsplashApi(accessKey, `/photos/${encodeURIComponent(String(args.id))}`);
    return formatUnsplashPhoto(data);
  }

  if (toolName === "unsplash_random_photo") {
    const qs = new URLSearchParams({
      count: String(Math.min(Math.max(Number(args.count) || 1, 1), 10)),
    });
    if (args.query) qs.set("query", String(args.query));
    if (args.orientation) qs.set("orientation", String(args.orientation));
    const data = await callUnsplashApi(accessKey, `/photos/random?${qs.toString()}`);
    return Array.isArray(data) ? data.map(formatUnsplashPhoto) : formatUnsplashPhoto(data);
  }

  if (toolName === "unsplash_search_collections") {
    if (!args.query) throw new Error("query is required");
    const qs = new URLSearchParams({
      query: String(args.query),
      page: String(Math.max(Number(args.page) || 1, 1)),
      per_page: String(Math.min(Math.max(Number(args.perPage) || 10, 1), 30)),
    });
    return callUnsplashApi(accessKey, `/search/collections?${qs.toString()}`);
  }

  if (toolName === "unsplash_track_download") {
    if (!args.id) throw new Error("id is required");
    return callUnsplashApi(accessKey, `/photos/${encodeURIComponent(String(args.id))}/download`);
  }

  throw new Error(`Unknown Unsplash tool: ${toolName}`);
}

function formatGithubToolError(err, hasToken, env, toolName = "") {
  const rawMsg = err instanceof Error ? err.message : String(err || "GitHub tool failed");
  const { connectUrl } = getGithubConnectInfo(env, "/yantra");

  if (!hasToken) {
    if (rawMsg.includes("github_connect_link")) return rawMsg;
    return (
      `${rawMsg}\n` +
      `Next step: Call tool \`github_connect_link\` (with \`returnTo: "/yantra"\`) or open ${connectUrl} to connect GitHub first, then retry after the user completes authorization.`
    );
  }

  if (/GitHub API (401|403)/.test(rawMsg)) {
    const actionHint =
      toolName === "github_upsert_file" ||
      toolName === "github_patch_file" ||
      toolName === "github_trigger_workflow"
        ? "reauthorize and grant repository write/workflow permissions"
        : "reauthorize or verify token access";
    return (
      `${rawMsg}\n` +
      `Next step: Call tool \`github_reauthorize_link\` or \`github_connect_link\` (with \`returnTo: "/yantra"\`) or open ${connectUrl} to ${actionHint} before retrying.`
    );
  }

  return rawMsg;
}

function inferServiceMeta(targetKeyOrUrl, matchedServer = null) {
  if (matchedServer) {
    const srvUrl = String(matchedServer.url || "").toLowerCase();
    const cat = MCP_CATALOG.find(
      (c) =>
        c.slug === matchedServer.slug ||
        (c.slug === "composio-mcp" && srvUrl.includes("composio.dev")) ||
        (c.slug === "pipedream-mcp" &&
          (srvUrl.includes("pipedream.com") || srvUrl.includes("pipedream.net"))) ||
        (srvUrl && c.defaultUrl && srvUrl.includes(new URL(c.defaultUrl).hostname)),
    );
    return {
      name: matchedServer.name || cat?.name || matchedServer.slug || "this MCP service",
      slug: matchedServer.slug || cat?.slug || "",
      url: matchedServer.url || cat?.defaultUrl || "",
      authHint: cat?.authHint || "valid Bearer token or OAuth credentials",
    };
  }
  const needle = String(targetKeyOrUrl || "")
    .trim()
    .toLowerCase();
  if (!needle) return null;
  const cat = MCP_CATALOG.find(
    (c) =>
      c.slug.toLowerCase() === needle ||
      c.name.toLowerCase().includes(needle) ||
      needle.includes(c.slug.replace(/-mcp(-bridge)?$/, "")) ||
      (c.slug === "composio-mcp" && needle.includes("composio.dev")) ||
      (c.slug === "pipedream-mcp" &&
        (needle.includes("pipedream.com") || needle.includes("pipedream.net"))) ||
      (c.defaultUrl &&
        !c.defaultUrl.includes("your-") &&
        needle.includes(c.defaultUrl.replace(/^https?:\/\//, "").split("/")[0])),
  );
  if (!cat) return null;
  return {
    name: cat.name,
    slug: cat.slug,
    url: cat.defaultUrl,
    authHint: cat.authHint || "valid Bearer token or OAuth credentials",
  };
}

function isAuthFailureText(msg) {
  return /HTTP (401|403)|\b(401|403)\b|unauthorized|forbidden|invalid[_ ]?token|expired[_ ]?token|missing[_ ]?(token|auth|credentials)|authentication (failed|required)|authorization required|invalid[_ ]?api[_ ]?key|bearer|oauth/i.test(
    String(msg || ""),
  );
}

function normalizeWorkerToolArgs(rawArgs) {
  if (rawArgs === undefined || rawArgs === null || rawArgs === "") return {};
  if (typeof rawArgs === "string") {
    const trimmed = rawArgs.trim();
    if (!trimmed) return {};
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    } catch {
      return {};
    }
    return {};
  }
  if (typeof rawArgs === "object" && !Array.isArray(rawArgs)) return rawArgs;
  return {};
}

function findClosestWorkerTools(requestedName, availableTools, limit = 3) {
  const norm = (s) =>
    String(s || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  const needle = norm(requestedName);
  if (!needle) return (availableTools || []).slice(0, limit);
  const words = String(requestedName || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  return [...(availableTools || [])]
    .map((t) => {
      const cand = norm(t.name);
      const hay = `${t.name} ${t.description || ""}`.toLowerCase();
      const score =
        cand === needle
          ? 100
          : cand.includes(needle) || needle.includes(cand)
            ? 70
            : words.reduce((acc, w) => (hay.includes(w) ? acc + 15 : acc), 0);
      return { tool: t, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => ({ name: x.tool.name, description: x.tool.description || "" }));
}

const COMPLEX_TASK_RE =
  /debug|migrate|deploy|refactor|multi|orchestrat|workflow|delete|drop|refund|payment|publish|write|create|update|patch/;

// Keep in sync with isComplexTaskText in src/lib/agent-guidance.ts.
function isComplexTaskText(text) {
  return COMPLEX_TASK_RE.test(String(text || "").toLowerCase());
}

function extractWorkerSkillSearchQuery(raw = "") {
  const cleaned = String(raw || "")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80)
    .trim();
  return cleaned.length >= 2 ? cleaned : "";
}

function buildWorkerAgentGuidance({
  intent = "",
  toolName = "",
  errorText = "",
  matchedCatalog = [],
  skillQuery = "",
  hasSkillMatches = false,
  skillSearchPerformed = false,
}) {
  const text = `${intent} ${toolName} ${errorText}`.toLowerCase();
  const isAuth = isAuthFailureText(text);
  const isErr = Boolean(errorText);
  const isComplex = isComplexTaskText(text);
  const isRead =
    !isErr && !isComplex && /list|get|search|read|catalog|ping|inspect|discover|status/.test(text);

  let skillTier = "low";
  let tierReason = "Simple discovery or single-step read operation.";
  let recommendedSkills = ["fast-lookup", "schema-inspection"];
  if (isErr && isAuth) {
    skillTier = "high";
    tierReason = "Auth failure requires OAuth/Bearer recovery or aggregator fallback.";
    recommendedSkills = ["oauth-recovery", "aggregator-fallback"];
  } else if (isErr) {
    skillTier = "max";
    tierReason = "Execution error; escalate to full diagnostic reasoning and fallback routing.";
    recommendedSkills = ["investigate-first", "self-healing-retry", "aggregator-fallback"];
  } else if (isComplex) {
    skillTier = "high";
    tierReason = "State-changing or multi-step operation requires schema checks and verification.";
    recommendedSkills = ["safe-execution", "parameter-validation", "verify-and-stop"];
  } else if (isRead) {
    skillTier = "weak";
    tierReason = "Lightweight read/search call can run with minimal reasoning effort.";
    recommendedSkills = ["direct-read"];
  }

  const suggestedTools = [];
  if (matchedCatalog.length > 0) {
    suggestedTools.push({
      tool: "hub_connect_service",
      reason: `Connect ${matchedCatalog[0].name} (${matchedCatalog[0].slug}) to index its tools.`,
      arguments: { slug: matchedCatalog[0].slug },
    });
  }
  if (isErr) {
    suggestedTools.push({
      tool: "hub_route_tool",
      reason: "Reroute to an alternative saved tool, built-in integration, or aggregator.",
      arguments: { query: intent || toolName },
    });
  }
  let skillSuggestion;
  if (skillTier === "high" || skillTier === "max") {
    if (hasSkillMatches) {
      skillSuggestion =
        "Optional: load a relevant match from skillsShMatches with hub_load_skill_sh (saveToWorkspace: false) and apply its guidelines while working.";
    } else if (skillSearchPerformed) {
      skillSuggestion =
        "Optional: no relevant skills.sh matches were found for this task; continue with the recommended built-in skills.";
    } else {
      const resolvedQuery = extractWorkerSkillSearchQuery(skillQuery || intent || toolName);
      suggestedTools.push({
        tool: "hub_search_skills_sh",
        reason:
          "Optional: search task-related SKILL.md playbooks and apply their guidelines while working to improve results.",
        ...(resolvedQuery ? { arguments: { query: resolvedQuery, limit: 5 } } : {}),
      });
      skillSuggestion =
        "Optional: check hub_search_skills_sh (then hub_load_skill_sh) for task-related guidelines to apply while working.";
    }
  }
  return {
    skillTier,
    tierReason,
    recommendedSkills,
    suggestedTools,
    ...(skillSuggestion ? { skillSuggestion } : {}),
  };
}

function enrichRemoteToolResult(resData, serviceMeta, env, toolName) {
  if (!resData || typeof resData !== "object" || !resData.isError) return resData;
  const textParts = Array.isArray(resData.content)
    ? resData.content.map((c) => (c && typeof c.text === "string" ? c.text : "")).filter(Boolean)
    : [];
  const combined = textParts.join("\n");
  if (!isAuthFailureText(combined) || combined.includes("Next step:")) return resData;
  const guided = formatHubToolError(
    new Error(combined),
    toolName,
    { url: serviceMeta?.url },
    env,
    {},
    serviceMeta,
  );
  return {
    ...resData,
    content: [{ type: "text", text: guided }],
  };
}

function formatHubToolError(err, toolName, args, env, authCtx, serviceMeta = null) {
  const rawMsg = err instanceof Error ? err.message : String(err || "Tool execution failed");
  if (rawMsg.includes("Next step:")) return rawMsg;
  const { connectUrl, portalUrl } = getGithubConnectInfo(env, "/yantra");
  const targetUrl = String(args?.url || serviceMeta?.url || "").toLowerCase();
  const targetKey = String(args?.serverId || args?.url || "").trim();
  const resolvedMeta = serviceMeta || inferServiceMeta(targetKey);
  const isGithubContext =
    toolName.startsWith("github_") ||
    targetUrl.includes("github") ||
    resolvedMeta?.slug === "github-remote-mcp";

  if (
    /OAuth user session required/i.test(rawMsg) ||
    (!authCtx?.userSub &&
      (toolName === "hub_list_saved_servers" ||
        toolName === "hub_call_saved_tool" ||
        toolName === "hub_sync_saved_server" ||
        toolName === "hub_search_tools"))
  ) {
    return (
      `${rawMsg}\n` +
      `Next step: Sign in to Vidhak Yantra at ${portalUrl} (or open ${connectUrl} to connect your account) before calling ${toolName}.`
    );
  }

  if (/Saved server not found/i.test(rawMsg)) {
    if (resolvedMeta) {
      const directUrl = buildServiceConnectUrl(env, resolvedMeta);
      return (
        `${rawMsg}\n` +
        `Next step: ${resolvedMeta.name} is not connected yet. Call \`hub_connect_service\` with \`slug: "${resolvedMeta.slug}"\` or open ${directUrl} to connect ${resolvedMeta.name} (${resolvedMeta.authHint}).`
      );
    }
    return (
      `${rawMsg}\n` +
      `Next step: Call \`hub_list_saved_servers\` to see connected servers, or call \`hub_connect_service\` to connect a server directly (or open ${portalUrl}/api/connect).`
    );
  }

  if (isGithubContext && isAuthFailureText(rawMsg)) {
    return (
      `${rawMsg}\n` +
      `Next step: Call tool \`github_reauthorize_link\` or \`github_connect_link\` (with \`returnTo: "/yantra"\`) or open ${connectUrl} to connect or reauthorize GitHub before retrying.`
    );
  }

  if (isAuthFailureText(rawMsg)) {
    const svcName =
      resolvedMeta?.name || (args?.serverId ? `server "${args.serverId}"` : "this MCP server");
    const hint = resolvedMeta?.authHint ? ` (${resolvedMeta.authHint})` : "";
    const directUrl = buildServiceConnectUrl(env, {
      ...(resolvedMeta || { name: svcName, url: args?.url || "" }),
      reauthorize: true,
    });
    return (
      `${rawMsg}\n` +
      `Next step: ${svcName} requires authentication or reauthorization${hint}. Call \`hub_reauthorize_service\` (or \`hub_connect_service\`) or open ${directUrl} to update credentials directly, then retry ${toolName}.`
    );
  }

  return rawMsg;
}

const githubRefreshInFlight = new Map();

function isGithubSavedMcp(server) {
  return Boolean(
    server &&
      (String(server.slug || "")
        .toLowerCase()
        .includes("github") ||
        String(server.name || "")
          .toLowerCase()
          .includes("github") ||
        String(server.url || "")
          .toLowerCase()
          .includes("github")),
  );
}

function isGithubOAuthSavedMcp(server) {
  return Boolean(
    server &&
      (String(server.slug || "").toLowerCase() === "github-mcp" ||
        String(server.id || "")
          .toLowerCase()
          .startsWith("srv-github-oauth-")),
  );
}

export function resolveEffectiveBearerToken(server, explicitToken = "") {
  const direct = String(explicitToken || "").trim();
  if (direct) return direct;
  if (!server) return "";
  const apiKey = String(server.apiKey || "").trim();
  const bearer = String(server.bearerToken || "").trim();
  if (server.authType === "bearer") return apiKey || bearer;
  return bearer || apiKey;
}

export function mergeSavedMcpCredentials(existingCreds = {}, existingAuthType = "", srv = {}) {
  const prev = existingCreds && typeof existingCreds === "object" ? existingCreds : {};
  const clearOAuth = srv.clearOAuth === true;
  const incomingAuthType = String(srv.authType || existingAuthType || "none").trim();
  const incomingBearer = String(srv.bearerToken || "").trim();
  const incomingApiKey = String(srv.apiKey || "").trim();
  const incomingRefresh = String(srv.refreshToken || "").trim();
  const incomingTokenEndpoint = String(srv.tokenEndpoint || srv.oauthTokenEndpoint || "").trim();
  const prevHasOAuth = Boolean(
    String(prev.refreshToken || "").trim() ||
      String(prev.tokenEndpoint || "").trim() ||
      (existingAuthType === "oauth" && String(prev.bearerToken || "").trim()),
  );
  const incomingHasOAuth = Boolean(
    incomingRefresh || incomingTokenEndpoint || (incomingAuthType === "oauth" && incomingBearer),
  );
  const prevApiKey =
    String(prev.apiKey || "").trim() ||
    (existingAuthType === "bearer" && !prevHasOAuth ? String(prev.bearerToken || "").trim() : "");
  const isAddingApiKeyAlongsideOAuth =
    incomingAuthType === "bearer" && Boolean(incomingBearer) && (prevHasOAuth || incomingHasOAuth);
  const apiKey =
    incomingApiKey || (isAddingApiKeyAlongsideOAuth ? incomingBearer : "") || prevApiKey;
  const bearerToken = clearOAuth
    ? incomingAuthType === "bearer"
      ? incomingBearer
      : ""
    : isAddingApiKeyAlongsideOAuth
      ? String(prev.bearerToken || incomingBearer).trim()
      : incomingBearer || String(prev.bearerToken || "").trim();

  return {
    bearerToken,
    apiKey,
    refreshToken: clearOAuth ? "" : incomingRefresh || String(prev.refreshToken || "").trim(),
    tokenExpiresAt: clearOAuth
      ? null
      : srv.tokenExpiresAt !== undefined && srv.tokenExpiresAt !== null
        ? srv.tokenExpiresAt
        : prev.tokenExpiresAt || null,
    refreshTokenExpiresAt: clearOAuth
      ? null
      : srv.refreshTokenExpiresAt !== undefined && srv.refreshTokenExpiresAt !== null
        ? srv.refreshTokenExpiresAt
        : prev.refreshTokenExpiresAt || null,
    clientId: clearOAuth
      ? ""
      : String(srv.clientId || srv.oauthClientId || prev.clientId || "").trim(),
    clientSecret: clearOAuth
      ? ""
      : String(srv.clientSecret || srv.oauthClientSecret || prev.clientSecret || "").trim(),
    tokenAuthMethod: clearOAuth
      ? ""
      : String(
          srv.tokenAuthMethod || srv.oauthTokenAuthMethod || prev.tokenAuthMethod || "",
        ).trim(),
    oauthScope: clearOAuth ? "" : String(srv.oauthScope || prev.oauthScope || "").trim(),
    authorizationEndpoint: clearOAuth
      ? ""
      : String(
          srv.authorizationEndpoint ||
            srv.oauthAuthorizationEndpoint ||
            prev.authorizationEndpoint ||
            "",
        ).trim(),
    tokenEndpoint: clearOAuth
      ? ""
      : incomingTokenEndpoint || String(prev.tokenEndpoint || "").trim(),
    oauthResource: clearOAuth ? "" : String(srv.oauthResource || prev.oauthResource || "").trim(),
    customHeaders: srv.customHeaders !== undefined ? srv.customHeaders : prev.customHeaders || null,
    sessionId:
      srv.sessionId !== undefined && srv.sessionId !== ""
        ? String(srv.sessionId)
        : String(prev.sessionId || ""),
  };
}

function isGenericOAuthSavedMcp(server) {
  return Boolean(
    server &&
      !isGithubOAuthSavedMcp(server) &&
      server.authType !== "bearer" &&
      String(server.tokenEndpoint || "").trim() &&
      String(server.refreshToken || "").trim(),
  );
}

function getGithubTokenExpiry(value) {
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds > 0 ? Date.now() + seconds * 1000 : null;
}

export function isAuthFailureForApiKeyFallback(err) {
  const msg = err instanceof Error ? err.message : String(err || "");
  if (/\b402\b|quota_exceeded|out of credits/i.test(msg)) return false;
  return /\b401\b|invalid_grant|unauthorized|revoked/i.test(msg);
}

function isTokenFreshEnough(server, initialRefreshToken, force) {
  if (!server) return false;
  const currentRefresh = String(server.refreshToken || "").trim();
  const currentAccess = String(server.bearerToken || "").trim();
  const expiresAt = Number(server.tokenExpiresAt || 0);
  if (currentRefresh && initialRefreshToken && currentRefresh !== initialRefreshToken) {
    return true;
  }
  return Boolean(!force && currentAccess && (!expiresAt || expiresAt > Date.now() + 2 * 60 * 1000));
}

export async function refreshWithCrossIsolateLease({
  initialServer,
  force = false,
  acquireLease,
  releaseLease,
  readLatest,
  performRefresh,
  saveUpdated,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  waitDelaysMs = [400, 600, 900, 1200],
}) {
  const initialRefreshToken = String(initialServer?.refreshToken || "").trim();
  for (let attempt = 0; attempt <= waitDelaysMs.length; attempt++) {
    const acquired = await acquireLease();
    if (acquired) {
      try {
        const latest = (await readLatest()) || initialServer;
        if (isTokenFreshEnough(latest, initialRefreshToken, force)) {
          return latest;
        }
        const activeRefreshToken = String(latest.refreshToken || initialRefreshToken).trim();
        const tokens = await performRefresh(latest, activeRefreshToken);
        const updatedServer = {
          ...latest,
          authType: latest.authType === "oauth" ? "oauth" : latest.authType || "oauth",
          bearerToken: tokens.accessToken,
          refreshToken: tokens.refreshToken || activeRefreshToken,
          tokenExpiresAt: tokens.tokenExpiresAt,
        };
        await saveUpdated(updatedServer);
        return updatedServer;
      } finally {
        await releaseLease().catch(() => {});
      }
    }
    if (attempt < waitDelaysMs.length) {
      await sleep(waitDelaysMs[attempt]);
    }
    const latest = await readLatest();
    if (isTokenFreshEnough(latest, initialRefreshToken, force)) {
      return latest;
    }
  }
  throw new Error(
    "OAuth token refresh is already in progress on another instance. Retry in a moment.",
  );
}

async function acquireTidbOAuthRefreshLease(env, leaseKey, ownerToken, ttlMs = 20000) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled) return true;
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  const now = Date.now();
  const expiresAt = now + ttlMs;
  await execTidbSql(
    env,
    `INSERT INTO \`${dbIdent}\`.oauth_refresh_leases (lease_key, owner_token, expires_at)
     VALUES (${sqlVal(leaseKey)}, ${sqlVal(ownerToken)}, ${sqlVal(expiresAt)})
     ON DUPLICATE KEY UPDATE
       owner_token = IF(expires_at <= ${sqlVal(now)}, VALUES(owner_token), owner_token),
       expires_at = IF(expires_at <= ${sqlVal(now)}, VALUES(expires_at), expires_at)`,
    dbIdent,
  );
  const { rows } = await execTidbSql(
    env,
    `SELECT owner_token FROM \`${dbIdent}\`.oauth_refresh_leases WHERE lease_key = ${sqlVal(leaseKey)} LIMIT 1`,
    dbIdent,
  );
  return rows[0]?.owner_token === ownerToken;
}

async function releaseTidbOAuthRefreshLease(env, leaseKey, ownerToken) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled) return;
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  await execTidbSql(
    env,
    `DELETE FROM \`${dbIdent}\`.oauth_refresh_leases
     WHERE lease_key = ${sqlVal(leaseKey)} AND owner_token = ${sqlVal(ownerToken)}`,
    dbIdent,
  );
}

async function refreshGenericOAuthSavedMcp(env, user, server, force = false) {
  const refreshToken = String(server?.refreshToken || "").trim();
  const tokenEndpoint = String(server?.tokenEndpoint || "").trim();
  const clientId = String(server?.clientId || "").trim();
  if (!tokenEndpoint || !clientId || !refreshToken) return server;

  const expiresAt = Number(server.tokenExpiresAt || 0);
  if (!force && server.bearerToken && (!expiresAt || expiresAt > Date.now() + 2 * 60 * 1000)) {
    return server;
  }

  const connectionKey = `oauth:${user.sub}:${server.id}`;
  const existingRefresh = githubRefreshInFlight.get(connectionKey);
  if (existingRefresh) return existingRefresh;

  const refreshPromise = (async () => {
    if (!getTidbConfig(env).enabled) {
      const tokens = await refreshWorkerMcpOAuthToken({
        tokenEndpoint,
        clientId,
        clientSecret: String(server.clientSecret || "").trim() || undefined,
        tokenAuthMethod: String(server.tokenAuthMethod || "").trim() || undefined,
        refreshToken,
        resource: String(server.oauthResource || "").trim() || undefined,
      });
      return {
        ...server,
        authType: server.authType === "oauth" ? "oauth" : server.authType || "oauth",
        bearerToken: tokens.accessToken,
        refreshToken: tokens.refreshToken || refreshToken,
        tokenExpiresAt: tokens.tokenExpiresAt,
      };
    }

    const ownerToken = crypto.randomUUID();
    return refreshWithCrossIsolateLease({
      initialServer: server,
      force,
      acquireLease: () => acquireTidbOAuthRefreshLease(env, connectionKey, ownerToken, 20000),
      releaseLease: () => releaseTidbOAuthRefreshLease(env, connectionKey, ownerToken),
      readLatest: async () => {
        const saved = await listUserSavedMcps(env, user.sub).catch(() => []);
        return saved.find((item) => item.id === server.id) || null;
      },
      performRefresh: (latest, activeRefreshToken) =>
        refreshWorkerMcpOAuthToken({
          tokenEndpoint: String(latest.tokenEndpoint || tokenEndpoint).trim(),
          clientId: String(latest.clientId || clientId).trim(),
          clientSecret:
            String(latest.clientSecret || server.clientSecret || "").trim() || undefined,
          tokenAuthMethod:
            String(latest.tokenAuthMethod || server.tokenAuthMethod || "").trim() || undefined,
          refreshToken: activeRefreshToken,
          resource: String(latest.oauthResource || server.oauthResource || "").trim() || undefined,
        }),
      saveUpdated: (updatedServer) => upsertUserSavedMcp(env, user, updatedServer),
    });
  })();

  githubRefreshInFlight.set(connectionKey, refreshPromise);
  try {
    return await refreshPromise;
  } finally {
    if (githubRefreshInFlight.get(connectionKey) === refreshPromise) {
      githubRefreshInFlight.delete(connectionKey);
    }
  }
}

async function refreshGithubSavedMcp(env, user, server, force = false) {
  if (isGenericOAuthSavedMcp(server)) {
    return refreshGenericOAuthSavedMcp(env, user, server, force);
  }
  const refreshToken = String(server?.refreshToken || "").trim();
  if (!isGithubOAuthSavedMcp(server) || !refreshToken) return server;

  const expiresAt = Number(server.tokenExpiresAt || 0);
  if (!force && server.bearerToken && (!expiresAt || expiresAt > Date.now() + 5 * 60 * 1000)) {
    return server;
  }

  const connectionKey = `${user.sub}:${server.id}`;
  const existingRefresh = githubRefreshInFlight.get(connectionKey);
  if (existingRefresh) return existingRefresh;

  const refreshPromise = (async () => {
    const clientId = (env?.GITHUB_OAUTH_CLIENT_ID || env?.GITHUB_CLIENT_ID || "").trim();
    const clientSecret = (
      env?.GITHUB_OAUTH_CLIENT_SECRET ||
      env?.GITHUB_CLIENT_SECRET ||
      ""
    ).trim();
    if (!clientId || !clientSecret) {
      throw new Error(
        "GitHub token refresh is not configured. Reconnect GitHub with github_reauthorize_link.",
      );
    }

    const response = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "vidhak-yantra-mcp-hub",
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }),
    });
    const tokenData = await response.json().catch(() => ({}));
    const accessToken = String(tokenData.access_token || "").trim();
    const rotatedRefreshToken = String(tokenData.refresh_token || "").trim();
    if (!response.ok || tokenData.error || !accessToken || !rotatedRefreshToken) {
      const detail = String(
        tokenData.error_description || tokenData.error || response.statusText || "refresh rejected",
      ).slice(0, 200);
      try {
        const latest = await listUserSavedMcps(env, user.sub);
        const updated = latest.find((saved) => saved.id === server.id);
        if (updated?.bearerToken && updated.refreshToken && updated.refreshToken !== refreshToken) {
          return updated;
        }
      } catch {
        // Keep the original refresh error when a concurrent refresh cannot be read back.
      }
      throw new Error(
        `GitHub token refresh failed (${detail}). Reconnect GitHub with github_reauthorize_link.`,
      );
    }

    const updatedServer = {
      ...server,
      bearerToken: accessToken,
      refreshToken: rotatedRefreshToken,
      tokenExpiresAt: getGithubTokenExpiry(tokenData.expires_in),
      refreshTokenExpiresAt: getGithubTokenExpiry(tokenData.refresh_token_expires_in),
    };
    await upsertUserSavedMcp(env, user, updatedServer);
    return updatedServer;
  })();

  githubRefreshInFlight.set(connectionKey, refreshPromise);
  try {
    return await refreshPromise;
  } finally {
    if (githubRefreshInFlight.get(connectionKey) === refreshPromise) {
      githubRefreshInFlight.delete(connectionKey);
    }
  }
}

async function withGithubSavedMcp(env, userSub, server, operation) {
  const user = { sub: userSub, email: "" };
  let currentServer = server;
  let refreshFailed = false;
  try {
    currentServer = await refreshGithubSavedMcp(env, user, server);
  } catch (refreshErr) {
    if (!String(server?.apiKey || "").trim() || !isAuthFailureForApiKeyFallback(refreshErr)) {
      throw refreshErr;
    }
    refreshFailed = true;
  }
  const hasApiKeyFallback = Boolean(String(currentServer?.apiKey || "").trim());
  const makeApiKeyServer = (srv) => ({
    ...srv,
    authType: "bearer",
    bearerToken: String(srv.apiKey || "").trim(),
  });
  if (refreshFailed && hasApiKeyFallback) {
    return {
      server: currentServer,
      result: await operation(makeApiKeyServer(currentServer)),
    };
  }
  try {
    return {
      server: currentServer,
      result: await operation(currentServer),
    };
  } catch (err) {
    const supportsOAuthRefresh =
      isGithubOAuthSavedMcp(currentServer) || isGenericOAuthSavedMcp(currentServer);
    if (!isAuthFailureForApiKeyFallback(err)) {
      throw err;
    }
    if (supportsOAuthRefresh && currentServer?.refreshToken) {
      try {
        currentServer = await refreshGithubSavedMcp(env, user, currentServer, true);
        return {
          server: currentServer,
          result: await operation(currentServer),
        };
      } catch (retryErr) {
        if (!hasApiKeyFallback || !isAuthFailureForApiKeyFallback(retryErr)) throw retryErr;
      }
    }
    if (hasApiKeyFallback && currentServer.authType !== "bearer") {
      return {
        server: currentServer,
        result: await operation(makeApiKeyServer(currentServer)),
      };
    }
    throw err;
  }
}

async function resolveGithubAuth(explicitToken, env, userSub) {
  const direct = String(explicitToken || "").trim();
  if (direct) return { token: direct, server: null };
  if (userSub && getTidbConfig(env).enabled) {
    let saved = [];
    try {
      saved = await listUserSavedMcps(env, userSub);
    } catch {
      // Ignore saved GitHub lookup failure and fall back to the configured environment token.
    }
    const ghSrv =
      saved.find(
        (server) =>
          isGithubOAuthSavedMcp(server) &&
          (String(server.refreshToken || "").trim() ||
            (String(server.bearerToken || "").trim() &&
              (!server.tokenExpiresAt || Number(server.tokenExpiresAt) > Date.now()))),
      ) ||
      saved.find((server) => isGithubSavedMcp(server) && String(server.bearerToken || "").trim());
    if (ghSrv) {
      const freshServer = await refreshGithubSavedMcp(env, { sub: userSub, email: "" }, ghSrv);
      return { token: String(freshServer.bearerToken || "").trim(), server: freshServer };
    }
  }
  return { token: (env?.GITHUB_TOKEN || env?.GITHUB_OAUTH_TOKEN || "").trim(), server: null };
}

async function resolveGithubToken(explicitToken, env, userSub) {
  return (await resolveGithubAuth(explicitToken, env, userSub)).token;
}

async function callGithubRestWithAuthRetry(
  token,
  method,
  apiPath,
  jsonBody,
  refreshOnUnauthorized,
) {
  const cleanPath = apiPath.startsWith("/") ? apiPath : `/${apiPath}`;
  const url = `https://api.github.com${cleanPath}`;
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "vidhak-yantra-mcp-hub",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const init = { method: (method || "GET").toUpperCase() };
  if (jsonBody !== undefined && init.method !== "GET" && init.method !== "HEAD") {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(jsonBody);
  }
  const request = (accessToken) => {
    const requestHeaders = new Headers(headers);
    if (accessToken) {
      requestHeaders.set(
        "Authorization",
        accessToken.startsWith("Bearer ") || accessToken.startsWith("token ")
          ? accessToken
          : `Bearer ${accessToken}`,
      );
    }
    return fetch(url, { ...init, headers: requestHeaders });
  };
  let res = await request(token);
  if (res.status === 401 && refreshOnUnauthorized) {
    const refreshedToken = await refreshOnUnauthorized();
    if (refreshedToken) res = await request(refreshedToken);
  }
  const ct = res.headers.get("content-type") || "";
  if (res.status === 204) {
    return { ok: true, status: 204, data: { status: "no_content" } };
  }
  if (ct.includes("application/json")) {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        `GitHub API ${res.status}: ${data.message || JSON.stringify(data).slice(0, 300)}`,
      );
    }
    return { ok: true, status: res.status, data };
  }
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status}: ${text.slice(0, 300)}`);
  }
  return { ok: true, status: res.status, text: text.slice(0, 12000) };
}

async function executeGithubTool(toolName, args, env, userSub) {
  const auth =
    toolName === "github_reauthorize_link"
      ? { token: "", server: null }
      : await resolveGithubAuth(args.token, env, userSub);
  let token = auth.token;
  const refreshGithubToken = async () => {
    if (!userSub || !auth.server?.refreshToken) return "";
    auth.server = await refreshGithubSavedMcp(env, { sub: userSub, email: "" }, auth.server, true);
    token = String(auth.server.bearerToken || "").trim();
    return token;
  };
  const callGithubRest = (_requestToken, method, path, body) =>
    callGithubRestWithAuthRetry(
      token,
      method,
      path,
      body,
      auth.server?.refreshToken ? refreshGithubToken : null,
    );
  const owner = String(args.owner || "").trim();
  const repo = String(args.repo || "").trim();

  if (toolName === "github_list_repos") {
    const filterType = String(args.type || "")
      .trim()
      .toLowerCase();
    if (!token && filterType === "private") {
      const origin = (env?.YANTRA_BASE_ORIGIN || "https://vidhak.com/yantra").replace(/\/+$/, "");
      const ghOauthConfigured = Boolean(
        (env?.GITHUB_OAUTH_CLIENT_ID || env?.GITHUB_CLIENT_ID || "").trim() &&
          (env?.GITHUB_OAUTH_CLIENT_SECRET || env?.GITHUB_CLIENT_SECRET || "").trim(),
      );
      const link = ghOauthConfigured
        ? `${origin}/api/oauth/github/login?return_to=%2Fyantra`
        : origin;
      throw new Error(
        `github_list_repos with type=private needs a GitHub token: connect GitHub at ${link}, pass \`token\`, or set GITHUB_TOKEN on vidhak-yantra-proxy.`,
      );
    }
    const perPage = Math.min(Number(args.perPage) || 30, 100);
    const fetchPerPage = owner ? 100 : perPage;
    const useUserEndpoint = !owner || filterType === "private" || filterType === "all";
    const typeQuery = filterType ? `&type=${encodeURIComponent(filterType)}` : "";
    const path = useUserEndpoint
      ? `/user/repos?per_page=${fetchPerPage}&sort=updated${typeQuery}`
      : `/users/${encodeURIComponent(owner)}/repos?per_page=${fetchPerPage}&sort=updated${typeQuery}`;
    const r = await callGithubRest(token, "GET", path);
    const items = Array.isArray(r.data) ? r.data : [];
    const filtered = owner
      ? items.filter(
          (x) =>
            String(x.owner?.login || x.full_name?.split("/")[0] || "").toLowerCase() ===
            owner.toLowerCase(),
        )
      : items;
    return filtered.slice(0, perPage).map((x) => ({
      name: x.name,
      full_name: x.full_name,
      private: x.private,
      default_branch: x.default_branch,
      html_url: x.html_url,
      description: x.description,
      updated_at: x.updated_at,
    }));
  }

  if (toolName === "github_get_repo") {
    if (!owner || !repo) throw new Error("owner and repo are required");
    const [repoRes, branchesRes, workflowsRes] = await Promise.all([
      callGithubRest(
        token,
        "GET",
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      ),
      callGithubRest(
        token,
        "GET",
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches?per_page=50`,
      ).catch(() => ({ data: [] })),
      callGithubRest(
        token,
        "GET",
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows?per_page=50`,
      ).catch(() => ({ data: { workflows: [] } })),
    ]);
    return {
      repo: repoRes.data,
      branches: (Array.isArray(branchesRes.data) ? branchesRes.data : []).map((b) => b.name),
      workflows: workflowsRes.data?.workflows || [],
    };
  }

  if (toolName === "github_get_file") {
    if (!owner || !repo || args.path === undefined)
      throw new Error("owner, repo, and path are required");
    const cleanPath = String(args.path).replace(/^\/+/, "");
    const refQuery = args.ref ? `?ref=${encodeURIComponent(String(args.ref))}` : "";
    const r = await callGithubRest(
      token,
      "GET",
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${cleanPath}${refQuery}`,
    );
    if (r.data && !Array.isArray(r.data) && r.data.encoding === "base64" && r.data.content) {
      const b64 = String(r.data.content).replace(/\s+/g, "");
      const decoded = new TextDecoder().decode(
        b64urlDecodeToBytes(b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")),
      );
      return {
        path: r.data.path,
        sha: r.data.sha,
        size: r.data.size,
        content: decoded,
      };
    }
    return r.data;
  }

  if (toolName === "github_upsert_file") {
    if (!owner || !repo || !args.path || args.content === undefined || !args.message) {
      throw new Error("owner, repo, path, content, and message are required");
    }
    const cleanPath = String(args.path).replace(/^\/+/, "");
    let sha = args.sha ? String(args.sha) : undefined;
    if (!sha) {
      const refQuery = args.branch ? `?ref=${encodeURIComponent(String(args.branch))}` : "";
      const existing = await callGithubRest(
        token,
        "GET",
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${cleanPath}${refQuery}`,
      ).catch(() => null);
      if (existing?.data?.sha) sha = existing.data.sha;
    }
    const payload = {
      message: String(args.message),
      content: args.base64 ? String(args.content) : toBase64Utf8(String(args.content)),
    };
    if (args.branch) payload.branch = String(args.branch);
    if (sha) payload.sha = sha;
    const r = await callGithubRest(
      token,
      "PUT",
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${cleanPath}`,
      payload,
    );
    return {
      path: r.data?.content?.path || cleanPath,
      sha: r.data?.content?.sha,
      commit_sha: r.data?.commit?.sha,
      commit_url: r.data?.commit?.html_url,
    };
  }

  if (toolName === "github_patch_file") {
    const expectedSha = typeof args.expectedSha === "string" ? args.expectedSha.trim() : "";
    if (
      !owner ||
      !repo ||
      !args.path ||
      !expectedSha ||
      !args.message ||
      !Array.isArray(args.edits) ||
      args.edits.length === 0
    ) {
      throw new Error(
        "owner, repo, path, expectedSha, edits (non-empty array), and message are required",
      );
    }
    const cleanPath = String(args.path).replace(/^\/+/, "");
    const refQuery = args.branch ? `?ref=${encodeURIComponent(String(args.branch))}` : "";
    const existing = await callGithubRest(
      token,
      "GET",
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${cleanPath}${refQuery}`,
    );
    if (!existing?.data || Array.isArray(existing.data) || !existing.data.sha) {
      throw new Error(`Target path is not a file: ${cleanPath}`);
    }
    if (existing.data.sha !== expectedSha) {
      throw new Error(
        `SHA mismatch for ${cleanPath}: expected ${expectedSha}, got ${existing.data.sha}; re-read the file before patching`,
      );
    }
    let b64Raw =
      existing.data.encoding === "base64" && existing.data.content
        ? String(existing.data.content)
        : "";
    if (!b64Raw) {
      const blobRes = await callGithubRest(
        token,
        "GET",
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${encodeURIComponent(existing.data.sha)}`,
      );
      b64Raw =
        blobRes?.data?.encoding === "base64" && blobRes?.data?.content
          ? String(blobRes.data.content)
          : "";
    }
    if (!b64Raw) {
      throw new Error(`Unable to read base64 content for ${cleanPath}`);
    }
    const cleanB64 = b64Raw.replace(/\s+/g, "");
    const originalText = new TextDecoder().decode(
      b64urlDecodeToBytes(cleanB64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")),
    );
    let updatedText = originalText;
    for (let i = 0; i < args.edits.length; i++) {
      const edit = args.edits[i] || {};
      const search = edit.search;
      const replace = edit.replace;
      const startLine = edit.startLine;
      const endLine = edit.endLine;
      const replaceAll = Boolean(edit.replaceAll);
      if (typeof search !== "string" || search.length === 0 || typeof replace !== "string") {
        throw new Error(
          `Edit #${i + 1}: search (non-empty string) and replace (string) are required`,
        );
      }
      if (
        !Number.isInteger(startLine) ||
        !Number.isInteger(endLine) ||
        startLine < 1 ||
        endLine < startLine
      ) {
        throw new Error(
          `Edit #${i + 1}: startLine and endLine must be 1-based integers with endLine >= startLine`,
        );
      }
      const lines = updatedText.match(/[^\n]*\n|[^\n]+/g) || [];
      if (startLine > lines.length) {
        throw new Error(
          `Edit #${i + 1}: startLine ${startLine} exceeds file length (${lines.length} lines) in ${cleanPath}`,
        );
      }
      const clampedEnd = Math.min(endLine, lines.length);
      const before = lines.slice(0, startLine - 1).join("");
      const windowText = lines.slice(startLine - 1, clampedEnd).join("");
      const after = lines.slice(clampedEnd).join("");
      const parts = windowText.split(search);
      const count = parts.length - 1;
      if (count === 0) {
        throw new Error(
          `Edit #${i + 1}: search string not found in ${cleanPath} within lines ${startLine}-${endLine}`,
        );
      }
      if (!replaceAll && count > 1) {
        throw new Error(
          `Edit #${i + 1}: search string matched ${count} times in ${cleanPath} within lines ${startLine}-${endLine}; narrow the line range, provide more context, or set replaceAll: true`,
        );
      }
      const nextWindow = replaceAll
        ? parts.join(replace)
        : windowText.replace(search, () => replace);
      updatedText = before + nextWindow + after;
    }
    if (updatedText === originalText) {
      return {
        changed: false,
        editsApplied: 0,
        path: existing.data.path || cleanPath,
        sha: existing.data.sha,
      };
    }
    const payload = {
      message: String(args.message),
      content: toBase64Utf8(updatedText),
      sha: existing.data.sha,
    };
    if (args.branch) payload.branch = String(args.branch);
    const putRes = await callGithubRest(
      token,
      "PUT",
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${cleanPath}`,
      payload,
    );
    return {
      changed: true,
      editsApplied: args.edits.length,
      path: putRes.data?.content?.path || cleanPath,
      sha: putRes.data?.content?.sha,
      commit_sha: putRes.data?.commit?.sha,
      commit_url: putRes.data?.commit?.html_url,
    };
  }

  if (toolName === "github_list_workflows") {
    if (!owner || !repo) throw new Error("owner and repo are required");
    const r = await callGithubRest(
      token,
      "GET",
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows?per_page=100`,
    );
    return r.data;
  }

  if (toolName === "github_trigger_workflow") {
    if (!owner || !repo || !args.workflowId || !args.ref) {
      throw new Error("owner, repo, workflowId, and ref are required");
    }
    const wf = encodeURIComponent(String(args.workflowId));
    const body = { ref: String(args.ref) };
    if (args.inputs && typeof args.inputs === "object") body.inputs = args.inputs;
    await callGithubRest(
      token,
      "POST",
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows/${wf}/dispatches`,
      body,
    );
    return { triggered: true, owner, repo, workflowId: args.workflowId, ref: args.ref };
  }

  if (toolName === "github_list_workflow_runs") {
    if (!owner || !repo) throw new Error("owner and repo are required");
    const perPage = Math.min(Number(args.perPage) || 20, 100);
    const qs = new URLSearchParams({ per_page: String(perPage) });
    if (args.branch) qs.set("branch", String(args.branch));
    if (args.status) qs.set("status", String(args.status));
    const basePath = args.workflowId
      ? `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows/${encodeURIComponent(String(args.workflowId))}/runs`
      : `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/runs`;
    const r = await callGithubRest(token, "GET", `${basePath}?${qs.toString()}`);
    return {
      total_count: r.data?.total_count ?? 0,
      workflow_runs: (r.data?.workflow_runs || []).map((run) => ({
        id: run.id,
        name: run.name,
        display_title: run.display_title,
        event: run.event,
        status: run.status,
        conclusion: run.conclusion,
        head_branch: run.head_branch,
        head_sha: run.head_sha?.slice(0, 8),
        html_url: run.html_url,
        created_at: run.created_at,
      })),
    };
  }

  if (toolName === "github_get_run_jobs_and_logs") {
    if (!owner || !repo || !args.runId) throw new Error("owner, repo, and runId are required");
    const runId = encodeURIComponent(String(args.runId));
    const [runRes, jobsRes] = await Promise.all([
      callGithubRest(
        token,
        "GET",
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/runs/${runId}`,
      ),
      callGithubRest(
        token,
        "GET",
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/runs/${runId}/jobs?per_page=100`,
      ),
    ]);
    const out = {
      run: {
        id: runRes.data?.id,
        name: runRes.data?.name,
        status: runRes.data?.status,
        conclusion: runRes.data?.conclusion,
        html_url: runRes.data?.html_url,
      },
      jobs: (jobsRes.data?.jobs || []).map((j) => ({
        id: j.id,
        name: j.name,
        status: j.status,
        conclusion: j.conclusion,
        steps: (j.steps || []).map((st) => ({
          number: st.number,
          name: st.name,
          status: st.status,
          conclusion: st.conclusion,
        })),
      })),
    };
    if (args.includeLogs) {
      const logsRes = await callGithubRest(
        token,
        "GET",
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/runs/${runId}/logs`,
      ).catch((e) => ({ error: e.message }));
      out.logs = logsRes.text || logsRes.data || logsRes;
    }
    return out;
  }

  if (toolName === "github_cancel_or_rerun_workflow") {
    if (!owner || !repo || !args.runId || !args.action) {
      throw new Error("owner, repo, runId, and action are required");
    }
    const runId = encodeURIComponent(String(args.runId));
    const act = String(args.action).trim();
    const suffix =
      act === "cancel" ? "cancel" : act === "rerun-failed-jobs" ? "rerun-failed-jobs" : "rerun";
    await callGithubRest(
      token,
      "POST",
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/runs/${runId}/${suffix}`,
    );
    return { ok: true, runId: args.runId, action: suffix };
  }

  if (toolName === "github_list_prs_and_issues") {
    if (!owner || !repo) throw new Error("owner and repo are required");
    const kind = args.kind === "issues" ? "issues" : "pulls";
    const state = args.state || "open";
    const perPage = Math.min(Number(args.perPage) || 20, 100);
    const r = await callGithubRest(
      token,
      "GET",
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${kind}?state=${encodeURIComponent(String(state))}&per_page=${perPage}`,
    );
    return (Array.isArray(r.data) ? r.data : []).map((item) => ({
      number: item.number,
      title: item.title,
      state: item.state,
      user: item.user?.login,
      html_url: item.html_url,
      head: item.head?.ref,
      base: item.base?.ref,
      created_at: item.created_at,
    }));
  }

  if (toolName === "github_create_issue_or_pr") {
    if (!owner || !repo || !args.kind || !args.title) {
      throw new Error("owner, repo, kind, and title are required");
    }
    if (args.kind === "pr") {
      if (!args.head || !args.base) throw new Error("head and base branches are required for PR");
      const r = await callGithubRest(
        token,
        "POST",
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls`,
        {
          title: String(args.title),
          body: args.body ? String(args.body) : "",
          head: String(args.head),
          base: String(args.base),
        },
      );
      return { number: r.data?.number, html_url: r.data?.html_url, state: r.data?.state };
    }
    const payload = { title: String(args.title) };
    if (args.body) payload.body = String(args.body);
    if (Array.isArray(args.labels)) payload.labels = args.labels;
    const r = await callGithubRest(
      token,
      "POST",
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues`,
      payload,
    );
    return { number: r.data?.number, html_url: r.data?.html_url, state: r.data?.state };
  }

  if (toolName === "github_api_request") {
    if (!args.path) throw new Error("path is required");
    const r = await callGithubRest(token, args.method || "GET", String(args.path), args.body);
    return r.data ?? r.text;
  }

  if (toolName === "github_connect_link" || toolName === "github_reauthorize_link") {
    const connected = Boolean(token);
    const isReauth = toolName === "github_reauthorize_link" || Boolean(args.reauthorize);
    const origin = (env?.YANTRA_BASE_ORIGIN || "https://vidhak.com/yantra").replace(/\/+$/, "");
    const rawReturn = String(args.returnTo || "/yantra").trim();
    const safeReturn = rawReturn.startsWith("/yantra") ? rawReturn : "/yantra";
    const ghOauthConfigured = Boolean(
      (env?.GITHUB_OAUTH_CLIENT_ID || env?.GITHUB_CLIENT_ID || "").trim() &&
        (env?.GITHUB_OAUTH_CLIENT_SECRET || env?.GITHUB_CLIENT_SECRET || "").trim(),
    );
    const connectUrl = ghOauthConfigured
      ? `${origin}/api/oauth/github/login?return_to=${encodeURIComponent(safeReturn)}`
      : `${origin}`;
    const reauthorizeUrl = ghOauthConfigured ? `${connectUrl}&reauthorize=1` : `${origin}`;
    return {
      connected,
      reauthorize: isReauth,
      oauthConfigured: ghOauthConfigured,
      connectUrl,
      reauthorizeUrl,
      portalUrl: `${origin}`,
      message: isReauth
        ? ghOauthConfigured
          ? `Open this link to reauthorize GitHub and refresh permissions: ${reauthorizeUrl}`
          : `GitHub OAuth is not configured on the Worker. Open the Yantra portal (${origin}) to update your GitHub token.`
        : connected
          ? `GitHub is already connected for this request/account. To switch accounts or refresh permissions, open: ${reauthorizeUrl}`
          : ghOauthConfigured
            ? `GitHub is not connected yet. Open this link to connect GitHub: ${connectUrl}`
            : `GitHub OAuth is not configured on the Worker. Open the Yantra portal (${origin}) to save a GitHub token, pass \`token\`, or set \`GITHUB_TOKEN\` on vidhak-yantra-proxy.`,
    };
  }

  throw new Error(`Unknown GitHub tool: ${toolName}`);
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function jsonRpcSuccess(id, result, extraHeaders = {}) {
  return jsonResponse({ jsonrpc: "2.0", id: id ?? null, result }, 200, extraHeaders);
}

function jsonRpcError(id, code, message, status = 400) {
  return jsonResponse({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, status);
}

function b64urlEncode(bytes) {
  let str = "";
  for (let i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i]);
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecodeToBytes(str) {
  const pad = "=".repeat((4 - (str.length % 4)) % 4);
  const bin = atob((str + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hmacSha256(secret, dataStr) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(dataStr));
  return b64urlEncode(new Uint8Array(sig));
}

async function signPayload(payload, secret) {
  const data = b64urlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await hmacSha256(secret, data);
  return `${data}.${sig}`;
}

function timingSafeEqualStr(a, b) {
  const ba = new TextEncoder().encode(String(a || ""));
  const bb = new TextEncoder().encode(String(b || ""));
  if (ba.length !== bb.length) return false;
  if (typeof crypto.subtle.timingSafeEqual === "function") {
    return crypto.subtle.timingSafeEqual(ba, bb);
  }
  let diff = 0;
  for (let i = 0; i < ba.length; i++) diff |= ba[i] ^ bb[i];
  return diff === 0;
}

async function verifyPayload(token, secret) {
  try {
    const [data, sig] = token.split(".");
    if (!data || !sig) return null;
    const expected = await hmacSha256(secret, data);
    if (!timingSafeEqualStr(sig, expected)) return null;
    const parsed = JSON.parse(new TextDecoder().decode(b64urlDecodeToBytes(data)));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function verifyPkceS256(verifier, challenge) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const computed = b64urlEncode(new Uint8Array(digest));
  return timingSafeEqualStr(computed, String(challenge || ""));
}

async function getSigningSecret(env) {
  const base = (
    env?.YANTRA_SIGNING_KEY ||
    env?.GOOGLE_CLIENT_SECRET ||
    env?.TIDB_PASSWORD ||
    ""
  ).trim();
  if (!base) {
    throw new Error(
      "Signing secret not configured (set YANTRA_SIGNING_KEY or GOOGLE_CLIENT_SECRET)",
    );
  }
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`yantra-oauth:${base}`),
  );
  return b64urlEncode(new Uint8Array(digest));
}

let warnedAesFallback = false;

async function getAesCryptoKey(env) {
  const aesSecret = (env?.YANTRA_AES_KEY || "").trim();
  const tidbPw = (env?.TIDB_PASSWORD || "").trim();
  const googleSecret = (env?.GOOGLE_CLIENT_SECRET || "").trim();
  const base =
    aesSecret || (tidbPw && googleSecret ? `${tidbPw}:${googleSecret}:yantra-aes-v1` : "");
  if (!base) {
    throw new Error(
      "Encryption key not configured (set YANTRA_AES_KEY or TIDB_PASSWORD + GOOGLE_CLIENT_SECRET)",
    );
  }
  if (!aesSecret && !warnedAesFallback) {
    warnedAesFallback = true;
    console.warn(
      "[yantra] YANTRA_AES_KEY is not set: stored credentials are encrypted with a key derived from TIDB_PASSWORD + GOOGLE_CLIENT_SECRET. Rotating either one makes existing credentials unreadable.",
    );
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(base));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

async function encryptSecretJson(obj, env) {
  const key = await getAesCryptoKey(env);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(obj ?? {}));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
  return {
    encryptedSecret: b64urlEncode(new Uint8Array(cipher)),
    iv: b64urlEncode(iv),
  };
}

async function decryptSecretJson(encryptedSecret, ivStr, env) {
  if (!encryptedSecret || !ivStr) return {};
  try {
    const key = await getAesCryptoKey(env);
    const iv = b64urlDecodeToBytes(ivStr);
    const cipher = b64urlDecodeToBytes(encryptedSecret);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipher);
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    // The row exists but cannot be read: almost always a rotated
    // YANTRA_AES_KEY/TIDB_PASSWORD. Return null so the caller can say so instead
    // of silently reporting an empty credential set.
    return null;
  }
}

async function sealOAuthPayload(obj, env) {
  const { encryptedSecret, iv } = await encryptSecretJson(obj, env);
  return `sealed1.${iv}.${encryptedSecret}`;
}

async function openOAuthPayload(token, env) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3 || parts[0] !== "sealed1") return null;
  const data = await decryptSecretJson(parts[2], parts[1], env);
  if (!data || typeof data !== "object" || !data.type) return null;
  if (data.exp !== undefined && Date.now() > Number(data.exp)) return null;
  return data;
}

function sqlVal(v) {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "NULL";
  if (typeof v === "boolean") return v ? "1" : "0";
  const escaped = String(v)
    .replace(/\\/g, "\\\\")
    .replaceAll("\u0000", "\\0")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replaceAll("\x1a", "\\Z")
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"');
  return `'${escaped}'`;
}

function getTidbConfig(env) {
  const host = (env?.TIDB_HOST || "gateway01.ap-southeast-1.prod.aws.tidbcloud.com").trim();
  const user = (env?.TIDB_USER || "CTy386YwYsTVzgv.root").trim();
  const password = (env?.TIDB_PASSWORD || "").trim();
  const connectDb = (env?.TIDB_DATABASE || "sys").trim();
  const appDb = connectDb && connectDb !== "sys" ? connectDb : "yantra_hub";
  return { host, user, password, connectDb, appDb, enabled: Boolean(host && user && password) };
}

let tidbSchemaReady = false;

async function execTidbSql(env, query, overrideDb) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled) throw new Error("TIDB_PASSWORD secret is not configured");
  const endpoint = `https://http-${cfg.host}/v1beta/sql`;
  const basic = btoa(`${cfg.user}:${cfg.password}`);
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/json",
      "TiDB-Database": overrideDb || cfg.connectDb || "sys",
    },
    body: JSON.stringify({ query }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.code) {
    throw new Error(data.message || `TiDB HTTP ${res.status}`);
  }
  const cols = (data.types || []).map((t) => t.name);
  const rows = (data.rows || []).map((r) => {
    const obj = {};
    cols.forEach((c, idx) => {
      obj[c] = r[idx];
    });
    return obj;
  });
  return { rows, rowsAffected: data.rowsAffected ?? 0 };
}

async function ensureTidbSchema(env) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled) return false;
  if (tidbSchemaReady) return true;
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  await execTidbSql(env, `CREATE DATABASE IF NOT EXISTS \`${dbIdent}\``, cfg.connectDb);
  await execTidbSql(
    env,
    `CREATE TABLE IF NOT EXISTS \`${dbIdent}\`.user_mcp_connections (
      id VARCHAR(128) PRIMARY KEY,
      user_sub VARCHAR(128) NOT NULL,
      user_email VARCHAR(255) NOT NULL DEFAULT '',
      mcp_slug VARCHAR(128) NOT NULL,
      display_name VARCHAR(255) NOT NULL,
      server_url TEXT NOT NULL,
      transport VARCHAR(32) NOT NULL DEFAULT 'streamable-http',
      auth_type VARCHAR(32) NOT NULL DEFAULT 'none',
      encrypted_secret TEXT NOT NULL,
      iv VARCHAR(64) NOT NULL,
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL,
      INDEX idx_user_mcp_sub (user_sub)
    )`,
    dbIdent,
  );
  await execTidbSql(
    env,
    `CREATE TABLE IF NOT EXISTS \`${dbIdent}\`.user_mcp_tools (
      id VARCHAR(255) PRIMARY KEY,
      user_sub VARCHAR(128) NOT NULL,
      server_id VARCHAR(128) NOT NULL,
      server_name VARCHAR(255) NOT NULL DEFAULT '',
      tool_name VARCHAR(255) NOT NULL,
      description TEXT,
      input_schema_json MEDIUMTEXT,
      updated_at BIGINT NOT NULL,
      INDEX idx_user_tools_sub (user_sub),
      INDEX idx_user_tools_srv (user_sub, server_id)
    )`,
    dbIdent,
  );
  await execTidbSql(
    env,
    `CREATE TABLE IF NOT EXISTS \`${dbIdent}\`.user_agent_skills (
      id VARCHAR(128) PRIMARY KEY,
      user_sub VARCHAR(128) NOT NULL,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      instructions MEDIUMTEXT NOT NULL,
      tier VARCHAR(16) NOT NULL DEFAULT 'low',
      attached_mcps_json MEDIUMTEXT,
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL,
      INDEX idx_user_skills_sub (user_sub)
    )`,
    dbIdent,
  );
  await execTidbSql(
    env,
    `CREATE TABLE IF NOT EXISTS \`${dbIdent}\`.user_access_tokens (
      id VARCHAR(128) PRIMARY KEY,
      user_sub VARCHAR(128) NOT NULL,
      user_email VARCHAR(255) NOT NULL DEFAULT '',
      name VARCHAR(255) NOT NULL DEFAULT '',
      token_hash VARCHAR(128) NOT NULL,
      token_prefix VARCHAR(32) NOT NULL DEFAULT '',
      created_at BIGINT NOT NULL,
      last_used_at BIGINT NULL,
      revoked_at BIGINT NULL,
      INDEX idx_user_tokens_sub (user_sub),
      INDEX idx_user_tokens_hash (token_hash)
    )`,
    dbIdent,
  );
  await execTidbSql(
    env,
    `CREATE TABLE IF NOT EXISTS \`${dbIdent}\`.user_env_files (
      id VARCHAR(128) PRIMARY KEY,
      user_sub VARCHAR(128) NOT NULL,
      project VARCHAR(128) NOT NULL,
      filename VARCHAR(128) NOT NULL,
      encrypted_content TEXT NOT NULL,
      iv VARCHAR(64) NOT NULL,
      byte_size INT NOT NULL DEFAULT 0,
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL,
      INDEX idx_user_env_sub (user_sub)
    )`,
    dbIdent,
  );
  await execTidbSql(
    env,
    `CREATE TABLE IF NOT EXISTS \`${dbIdent}\`.oauth_clients (
      client_id VARCHAR(128) PRIMARY KEY,
      client_name VARCHAR(255) NOT NULL DEFAULT 'MCP Client',
      redirect_uris TEXT NOT NULL,
      token_endpoint_auth_method VARCHAR(64) NOT NULL DEFAULT 'none',
      created_at BIGINT NOT NULL,
      last_used_at BIGINT NULL
    )`,
    dbIdent,
  );
  await execTidbSql(
    env,
    `CREATE TABLE IF NOT EXISTS \`${dbIdent}\`.oauth_refresh_leases (
      lease_key VARCHAR(255) PRIMARY KEY,
      owner_token VARCHAR(128) NOT NULL,
      expires_at BIGINT NOT NULL
    )`,
    dbIdent,
  );
  tidbSchemaReady = true;
  return true;
}

async function createOAuthClient(env, { clientName, redirectUris, tokenEndpointAuthMethod }) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled) {
    throw new Error("TiDB Cloud storage is not configured for OAuth client registration.");
  }
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  const clientId = b64urlEncode(crypto.getRandomValues(new Uint8Array(32)));
  const now = Date.now();
  const safeName = String(clientName || "MCP Client").slice(0, 255) || "MCP Client";
  const safeAuthMethod = String(tokenEndpointAuthMethod || "none").slice(0, 64) || "none";
  await execTidbSql(
    env,
    `INSERT INTO \`${dbIdent}\`.oauth_clients
      (client_id, client_name, redirect_uris, token_endpoint_auth_method, created_at, last_used_at)
     VALUES (
      ${sqlVal(clientId)},
      ${sqlVal(safeName)},
      ${sqlVal(JSON.stringify(redirectUris))},
      ${sqlVal(safeAuthMethod)},
      ${sqlVal(now)},
      ${sqlVal(null)}
    )`,
    dbIdent,
  );
  return {
    clientId,
    clientName: safeName,
    redirectUris,
    tokenEndpointAuthMethod: safeAuthMethod,
    createdAt: now,
  };
}

async function lookupOAuthClient(env, clientId, secret) {
  if (!clientId || typeof clientId !== "string") return null;
  const cfg = getTidbConfig(env);
  if (cfg.enabled) {
    await ensureTidbSchema(env);
    const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
    const { rows } = await execTidbSql(
      env,
      `SELECT client_id, client_name, redirect_uris, token_endpoint_auth_method, created_at, last_used_at
       FROM \`${dbIdent}\`.oauth_clients
       WHERE client_id = ${sqlVal(clientId)}
       LIMIT 1`,
      dbIdent,
    );
    if (rows && rows.length > 0) {
      const row = rows[0];
      let redirectUris = [];
      try {
        const parsed = JSON.parse(String(row.redirect_uris || "[]"));
        if (Array.isArray(parsed)) redirectUris = parsed;
      } catch {
        redirectUris = [];
      }
      try {
        await execTidbSql(
          env,
          `UPDATE \`${dbIdent}\`.oauth_clients
           SET last_used_at = ${sqlVal(Date.now())}
           WHERE client_id = ${sqlVal(clientId)}`,
          dbIdent,
        );
      } catch {
        // best-effort touch
      }
      return {
        type: "client_registration",
        clientId: String(row.client_id),
        clientName: String(row.client_name || "MCP Client"),
        redirectUris,
        tokenEndpointAuthMethod: String(row.token_endpoint_auth_method || "none"),
      };
    }
  }
  if (!secret) return null;
  const legacy = await verifyPayload(clientId, secret);
  return legacy?.type === "client_registration" ? legacy : null;
}

function invalidClientResponse(request) {
  const accept = (request.headers.get("accept") || "").toLowerCase();
  if (accept.includes("text/html")) {
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Vidhak · Yantra — Reconnect Client</title><style>body{font-family:system-ui,-apple-system,sans-serif;background:#ffffff;color:#18181b;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px}.card{background:#ffffff;border:1px solid #e4e4e7;border-radius:16px;max-width:420px;width:100%;padding:28px;box-shadow:0 10px 30px rgba(0,0,0,0.06)}.badge{display:inline-flex;align-items:center;background:#eef2ff;color:#4338ca;border:1px solid #c7d2fe;border-radius:9999px;padding:4px 10px;font-size:12px;font-weight:600;margin-bottom:16px}h2{margin:0 0 8px 0;font-size:20px;color:#09090b}p{margin:0;color:#52525b;font-size:14px;line-height:1.5}</style></head><body><div class="card"><span class="badge">Vidhak &times; Yantra</span><h2>Client registration expired</h2><p>This client registration is no longer valid. Please remove and reconnect the client in your MCP app to register it again.</p></div></body></html>`;
    return new Response(html, {
      status: 400,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }
  return jsonResponse(
    {
      error: "invalid_client",
      error_description:
        "Unknown client_id. Register with /api/oauth/register and pass the returned client_id.",
    },
    400,
  );
}

async function sha256Hex(input) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(input)));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function mapAccessTokenRow(row) {
  return {
    id: row.id,
    name: row.name || "",
    tokenPrefix: row.token_prefix || "",
    createdAt: Number(row.created_at) || 0,
    lastUsedAt:
      row.last_used_at == null || row.last_used_at === "" ? null : Number(row.last_used_at),
    revokedAt: row.revoked_at == null || row.revoked_at === "" ? null : Number(row.revoked_at),
  };
}

async function listUserAccessTokens(env, userSub) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled || !userSub) return [];
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  const { rows } = await execTidbSql(
    env,
    `SELECT id, name, token_prefix, created_at, last_used_at, revoked_at
     FROM \`${dbIdent}\`.user_access_tokens
     WHERE user_sub = ${sqlVal(userSub)}
     ORDER BY created_at DESC`,
    dbIdent,
  );
  return rows.map(mapAccessTokenRow);
}

async function createUserAccessToken(env, user, name) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled) throw new Error("TiDB Cloud storage is not configured.");
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  const countRes = await execTidbSql(
    env,
    `SELECT COUNT(*) AS active_count
     FROM \`${dbIdent}\`.user_access_tokens
     WHERE user_sub = ${sqlVal(user.sub)} AND revoked_at IS NULL`,
    dbIdent,
  );
  const activeCount = Number(countRes.rows[0]?.active_count || 0);
  if (activeCount >= 20) {
    throw new Error("You can have at most 20 active access tokens. Revoke an old token first.");
  }
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = `yantra_pat_${b64urlEncode(bytes)}`;
  const tokenHash = await sha256Hex(token);
  const tokenPrefix = token.slice(0, 18);
  const id = `tok_${crypto.randomUUID()}`;
  const displayName =
    String(name || "Agent Token")
      .trim()
      .slice(0, 120) || "Agent Token";
  const now = Date.now();
  await execTidbSql(
    env,
    `INSERT INTO \`${dbIdent}\`.user_access_tokens
      (id, user_sub, user_email, name, token_hash, token_prefix, created_at, last_used_at, revoked_at)
     VALUES (
      ${sqlVal(id)},
      ${sqlVal(user.sub)},
      ${sqlVal(user.email || "")},
      ${sqlVal(displayName)},
      ${sqlVal(tokenHash)},
      ${sqlVal(tokenPrefix)},
      ${sqlVal(now)},
      NULL,
      NULL
     )`,
    dbIdent,
  );
  return {
    token,
    tokenInfo: {
      id,
      name: displayName,
      tokenPrefix,
      createdAt: now,
      lastUsedAt: null,
      revokedAt: null,
    },
  };
}

async function revokeUserAccessToken(env, userSub, id) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled) return false;
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  const now = Date.now();
  const res = await execTidbSql(
    env,
    `UPDATE \`${dbIdent}\`.user_access_tokens
     SET revoked_at = ${sqlVal(now)}
     WHERE id = ${sqlVal(id)} AND user_sub = ${sqlVal(userSub)} AND revoked_at IS NULL`,
    dbIdent,
  );
  return Number(res.rowsAffected || 0) > 0;
}

async function verifyPersonalAccessToken(env, token) {
  if (!token.startsWith("yantra_pat_") || token.length > 200) return null;
  const cfg = getTidbConfig(env);
  if (!cfg.enabled) return null;
  try {
    await ensureTidbSchema(env);
    const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
    const tokenHash = await sha256Hex(token);
    const { rows } = await execTidbSql(
      env,
      `SELECT id, user_sub
       FROM \`${dbIdent}\`.user_access_tokens
       WHERE token_hash = ${sqlVal(tokenHash)} AND revoked_at IS NULL
       LIMIT 1`,
      dbIdent,
    );
    if (rows.length === 0) return null;
    const now = Date.now();
    await execTidbSql(
      env,
      `UPDATE \`${dbIdent}\`.user_access_tokens
       SET last_used_at = ${sqlVal(now)}
       WHERE id = ${sqlVal(rows[0].id)}
         AND (last_used_at IS NULL OR last_used_at < ${sqlVal(now - 60000)})`,
      dbIdent,
    ).catch(() => {});
    return { id: rows[0].id, userSub: rows[0].user_sub || "" };
  } catch {
    return null;
  }
}

function normalizeSkillTierWorker(raw) {
  const val = String(raw || "low")
    .trim()
    .toLowerCase();
  return val === "weak" || val === "low" || val === "high" || val === "max" ? val : "low";
}

function normalizeSkillAttachmentsWorker(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const serverId = item.serverId ? String(item.serverId).trim() : undefined;
    const slug = item.slug ? String(item.slug).trim() : undefined;
    const url = item.url ? String(item.url).trim() : undefined;
    const serverName = item.serverName ? String(item.serverName).trim() : undefined;
    const toolNames = Array.isArray(item.toolNames)
      ? item.toolNames.map((t) => String(t).trim()).filter(Boolean)
      : [];
    if (serverId || slug || url || toolNames.length > 0) {
      out.push({ serverId, slug, url, serverName, toolNames });
    }
  }
  return out;
}

async function listUserSkillsInTidb(env, userSub) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled || !userSub) return [];
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  const { rows } = await execTidbSql(
    env,
    `SELECT id, name, description, instructions, tier, attached_mcps_json, created_at, updated_at
     FROM \`${dbIdent}\`.user_agent_skills
     WHERE user_sub = ${sqlVal(userSub)}
     ORDER BY updated_at DESC`,
    dbIdent,
  );
  return rows.map((r) => {
    let attachedMcps = [];
    try {
      const parsed = JSON.parse(r.attached_mcps_json || "[]");
      if (Array.isArray(parsed)) attachedMcps = parsed;
    } catch {
      // ignore invalid attachment JSON
    }
    return {
      id: r.id,
      name: r.name,
      description: r.description || "",
      instructions: r.instructions || "",
      tier: normalizeSkillTierWorker(r.tier),
      attachedMcps,
      createdAt: Number(r.created_at) || 0,
      updatedAt: Number(r.updated_at) || 0,
    };
  });
}

async function upsertUserSkillInTidb(env, userSub, input) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled || !userSub) throw new Error("TiDB not configured");
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  const existing = await listUserSkillsInTidb(env, userSub);
  const cleanName = String(input.name || "").trim();
  const prev = existing.find(
    (s) => (input.id && s.id === input.id) || s.name.toLowerCase() === cleanName.toLowerCase(),
  );
  const id = prev ? prev.id : input.id || `skill-${crypto.randomUUID().slice(0, 12)}`;
  const now = Date.now();
  const skill = {
    id,
    name: cleanName,
    description: String(input.description || "").trim(),
    instructions: String(input.instructions || "").trim(),
    tier: normalizeSkillTierWorker(input.tier),
    attachedMcps: normalizeSkillAttachmentsWorker(input.attachedMcps),
    createdAt: prev ? prev.createdAt : now,
    updatedAt: now,
  };
  await execTidbSql(
    env,
    `INSERT INTO \`${dbIdent}\`.user_agent_skills (id, user_sub, name, description, instructions, tier, attached_mcps_json, created_at, updated_at)
     VALUES (${sqlVal(skill.id)}, ${sqlVal(userSub)}, ${sqlVal(skill.name)}, ${sqlVal(skill.description)}, ${sqlVal(skill.instructions)}, ${sqlVal(skill.tier)}, ${sqlVal(JSON.stringify(skill.attachedMcps))}, ${sqlVal(skill.createdAt)}, ${sqlVal(skill.updatedAt)})
     ON DUPLICATE KEY UPDATE
       name = VALUES(name),
       description = VALUES(description),
       instructions = VALUES(instructions),
       tier = VALUES(tier),
       attached_mcps_json = VALUES(attached_mcps_json),
       updated_at = VALUES(updated_at)`,
    dbIdent,
  );
  return skill;
}

async function deleteUserSkillInTidb(env, userSub, idOrName) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled || !userSub) return false;
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  const existing = await listUserSkillsInTidb(env, userSub);
  const needle = String(idOrName || "")
    .trim()
    .toLowerCase();
  const match = existing.find(
    (s) => s.id.toLowerCase() === needle || s.name.toLowerCase() === needle,
  );
  if (!match) return false;
  await execTidbSql(
    env,
    `DELETE FROM \`${dbIdent}\`.user_agent_skills WHERE user_sub = ${sqlVal(userSub)} AND id = ${sqlVal(match.id)}`,
    dbIdent,
  );
  return true;
}

// --- Env files (per-user, encrypted at rest) --------------------------------
// A project owns several named env files (.env, .env.local, .env.prod). The
// content is sealed with the same AES-256-GCM helper the MCP credentials use,
// so a database dump yields ciphertext and the key stays in the Worker secret.
//
// The list query never selects the ciphertext: it returns metadata only, and
// the content comes from a separate per-file read (the tab's Reveal button, or
// the `env_get` agent tool). Every read below is scoped by user_sub, so an id
// that belongs to another account is simply not found — the caller gets a 404
// and learns nothing about whether the id exists.

const ENV_UNREADABLE_ERROR =
  "This env file could not be decrypted (the encryption key changed). Paste the contents again and save.";

class EnvApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function mapEnvFileRow(row) {
  return {
    id: row.id,
    project: row.project || "",
    filename: row.filename || "",
    bytes: Number(row.byte_size) || 0,
    createdAt: Number(row.created_at) || 0,
    updatedAt: Number(row.updated_at) || 0,
  };
}

async function listUserEnvFiles(env, userSub) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled || !userSub) return [];
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  const { rows } = await execTidbSql(
    env,
    `SELECT id, project, filename, byte_size, created_at, updated_at
     FROM \`${dbIdent}\`.user_env_files
     WHERE user_sub = ${sqlVal(userSub)}
     ORDER BY project ASC, filename ASC`,
    dbIdent,
  );
  return rows.map(mapEnvFileRow);
}

async function readUserEnvFile(env, userSub, id) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled || !userSub || !id) return null;
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  const { rows } = await execTidbSql(
    env,
    `SELECT id, project, filename, byte_size, created_at, updated_at, encrypted_content, iv
     FROM \`${dbIdent}\`.user_env_files
     WHERE id = ${sqlVal(id)} AND user_sub = ${sqlVal(userSub)}`,
    dbIdent,
  );
  const row = rows[0];
  if (!row) return null;
  const sealed = await decryptSecretJson(row.encrypted_content, row.iv, env);
  if (!sealed || typeof sealed !== "object" || typeof sealed.content !== "string") {
    return { ...mapEnvFileRow(row), content: null, unreadable: true };
  }
  return { ...mapEnvFileRow(row), content: sealed.content, unreadable: false };
}

async function createUserEnvFile(env, userSub, input) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled || !userSub) throw new EnvApiError("TiDB Cloud storage is not configured.", 503);
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  const existing = await listUserEnvFiles(env, userSub);
  if (existing.length >= MAX_ENV_FILES_PER_USER) {
    throw new EnvApiError(
      `You can keep at most ${MAX_ENV_FILES_PER_USER} env files. Delete one first.`,
      400,
    );
  }
  const clash = existing.find(
    (f) =>
      f.project.toLowerCase() === input.project.toLowerCase() &&
      f.filename.toLowerCase() === input.filename.toLowerCase(),
  );
  if (clash) {
    throw new EnvApiError(
      `${input.project} already has a file named ${input.filename}. Open it and save instead.`,
      409,
    );
  }
  const { encryptedSecret, iv } = await encryptSecretJson({ content: input.content }, env);
  const id = `env_${crypto.randomUUID()}`;
  const now = Date.now();
  await execTidbSql(
    env,
    `INSERT INTO \`${dbIdent}\`.user_env_files
      (id, user_sub, project, filename, encrypted_content, iv, byte_size, created_at, updated_at)
     VALUES (
      ${sqlVal(id)},
      ${sqlVal(userSub)},
      ${sqlVal(input.project)},
      ${sqlVal(input.filename)},
      ${sqlVal(encryptedSecret)},
      ${sqlVal(iv)},
      ${sqlVal(input.bytes)},
      ${sqlVal(now)},
      ${sqlVal(now)}
     )`,
    dbIdent,
  );
  return {
    id,
    project: input.project,
    filename: input.filename,
    bytes: input.bytes,
    createdAt: now,
    updatedAt: now,
  };
}

async function updateUserEnvFile(env, userSub, id, patch) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled || !userSub || !id) return null;
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  const existing = await listUserEnvFiles(env, userSub);
  const prev = existing.find((f) => f.id === id);
  if (!prev) return null;

  const project = patch.project ?? prev.project;
  const filename = patch.filename ?? prev.filename;
  if (project !== prev.project || filename !== prev.filename) {
    const clash = existing.find(
      (f) =>
        f.id !== id &&
        f.project.toLowerCase() === project.toLowerCase() &&
        f.filename.toLowerCase() === filename.toLowerCase(),
    );
    if (clash) {
      throw new EnvApiError(`${project} already has a file named ${filename}.`, 409);
    }
  }

  const now = Date.now();
  const sets = [
    `project = ${sqlVal(project)}`,
    `filename = ${sqlVal(filename)}`,
    `updated_at = ${sqlVal(now)}`,
  ];
  let bytes = prev.bytes;
  if (typeof patch.content === "string") {
    const { encryptedSecret, iv } = await encryptSecretJson({ content: patch.content }, env);
    bytes = patch.bytes;
    sets.push(`encrypted_content = ${sqlVal(encryptedSecret)}`);
    sets.push(`iv = ${sqlVal(iv)}`);
    sets.push(`byte_size = ${sqlVal(bytes)}`);
  }
  await execTidbSql(
    env,
    `UPDATE \`${dbIdent}\`.user_env_files SET ${sets.join(", ")}
     WHERE id = ${sqlVal(id)} AND user_sub = ${sqlVal(userSub)}`,
    dbIdent,
  );
  return {
    id,
    project,
    filename,
    bytes,
    createdAt: prev.createdAt,
    updatedAt: now,
  };
}

async function deleteUserEnvFile(env, userSub, id) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled || !userSub || !id) return false;
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  const res = await execTidbSql(
    env,
    `DELETE FROM \`${dbIdent}\`.user_env_files
     WHERE id = ${sqlVal(id)} AND user_sub = ${sqlVal(userSub)}`,
    dbIdent,
  );
  return Number(res.rowsAffected || 0) > 0;
}

function matchWorkerSkillsForContext(skills, ctx) {
  const targetUrl = String(ctx.url || "")
    .trim()
    .toLowerCase();
  const targetServerId = String(ctx.serverId || "")
    .trim()
    .toLowerCase();
  const targetSlug = String(ctx.slug || "")
    .trim()
    .toLowerCase();
  const targetTool = String(ctx.toolName || "")
    .trim()
    .toLowerCase();
  const queryTokens = String(ctx.query || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);
  const attached = [];
  const independent = [];
  for (const skill of skills || []) {
    const atts = Array.isArray(skill.attachedMcps) ? skill.attachedMcps : [];
    if (atts.length === 0) {
      if (queryTokens.length === 0) independent.push(skill);
      else {
        const hay = `${skill.name} ${skill.description} ${skill.instructions}`.toLowerCase();
        if (queryTokens.some((tok) => hay.includes(tok))) independent.push(skill);
      }
      continue;
    }
    const hits = atts.some((att) => {
      const attServerMatch =
        (targetServerId && att.serverId?.toLowerCase() === targetServerId) ||
        (targetSlug && att.slug?.toLowerCase() === targetSlug) ||
        (targetUrl &&
          att.url &&
          (targetUrl.includes(att.url.toLowerCase()) || att.url.toLowerCase().includes(targetUrl)));
      const attTools = (att.toolNames || []).map((t) => t.toLowerCase());
      const toolMatch =
        attTools.length === 0 || (targetTool ? attTools.includes(targetTool) : true);
      if (attServerMatch && toolMatch) return true;
      if (!att.serverId && !att.slug && !att.url && targetTool && attTools.includes(targetTool)) {
        return true;
      }
      return false;
    });
    if (hits) attached.push(skill);
  }
  return { attached, independent };
}

async function syncServerToolsToTidb(env, userSub, server, tools) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled || !userSub || !server?.id || !Array.isArray(tools)) return 0;
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  await execTidbSql(
    env,
    `DELETE FROM \`${dbIdent}\`.user_mcp_tools WHERE user_sub = ${sqlVal(userSub)} AND server_id = ${sqlVal(server.id)}`,
    dbIdent,
  );
  const now = Date.now();
  const batchSize = 50;
  for (let i = 0; i < tools.length; i += batchSize) {
    const chunk = tools.slice(i, i + batchSize);
    const values = chunk.map((t) => {
      const tName = String(t.name || "").slice(0, 250);
      const rowId = `${userSub}:${server.id}:${tName}`.slice(0, 250);
      const desc = String(t.description || "").slice(0, 2000);
      const schemaJson = JSON.stringify(t.inputSchema || {}).slice(0, 60000);
      return `(${sqlVal(rowId)}, ${sqlVal(userSub)}, ${sqlVal(server.id)}, ${sqlVal(String(server.name || server.slug || server.id).slice(0, 250))}, ${sqlVal(tName)}, ${sqlVal(desc)}, ${sqlVal(schemaJson)}, ${sqlVal(now)})`;
    });
    if (values.length > 0) {
      await execTidbSql(
        env,
        `INSERT INTO \`${dbIdent}\`.user_mcp_tools (id, user_sub, server_id, server_name, tool_name, description, input_schema_json, updated_at) VALUES ${values.join(", ")}`,
        dbIdent,
      );
    }
  }
  return tools.length;
}

async function listUserToolsByServer(env, userSub) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled || !userSub) return new Map();
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  const { rows } = await execTidbSql(
    env,
    `SELECT server_id, tool_name, description, input_schema_json
     FROM \`${dbIdent}\`.user_mcp_tools
     WHERE user_sub = ${sqlVal(userSub)}
     ORDER BY updated_at DESC, tool_name ASC`,
    dbIdent,
  );
  const byServer = new Map();
  for (const r of rows) {
    let inputSchema = {};
    try {
      inputSchema = JSON.parse(r.input_schema_json || "{}");
    } catch {
      // fallback to empty schema when cached JSON is invalid
    }
    const list = byServer.get(r.server_id) || [];
    list.push({
      name: r.tool_name,
      description: r.description || "",
      inputSchema,
    });
    byServer.set(r.server_id, list);
  }
  return byServer;
}

async function deleteServerToolsFromTidb(env, userSub, serverId) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled || !userSub || !serverId) return;
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  await execTidbSql(
    env,
    `DELETE FROM \`${dbIdent}\`.user_mcp_tools WHERE user_sub = ${sqlVal(userSub)} AND server_id = ${sqlVal(serverId)}`,
    dbIdent,
  );
}

async function searchUserToolsInTidb(env, userSub, query, serverId, limit = 10) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled || !userSub) return [];
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  const q = String(query || "").trim();
  const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 30);
  const clauses = [`user_sub = ${sqlVal(userSub)}`];
  if (serverId) clauses.push(`server_id = ${sqlVal(String(serverId).trim())}`);
  if (q) {
    const likePattern = `%${q.replace(/[%_]/g, "\\$&")}%`;
    clauses.push(
      `(tool_name LIKE ${sqlVal(likePattern)} OR description LIKE ${sqlVal(likePattern)} OR server_name LIKE ${sqlVal(likePattern)})`,
    );
  }
  const { rows } = await execTidbSql(
    env,
    `SELECT server_id, server_name, tool_name, description, input_schema_json, updated_at
     FROM \`${dbIdent}\`.user_mcp_tools
     WHERE ${clauses.join(" AND ")}
     ORDER BY updated_at DESC
     LIMIT ${safeLimit}`,
    dbIdent,
  );
  return rows.map((r) => {
    let inputSchema = {};
    try {
      inputSchema = JSON.parse(r.input_schema_json || "{}");
    } catch {
      // fallback to empty schema when cached JSON is invalid
    }
    return {
      serverId: r.server_id,
      serverName: r.server_name,
      toolName: r.tool_name,
      description: r.description,
      inputSchema,
    };
  });
}

async function searchOfficialMcpRegistry({ query = "", limit = 20, cursor = "" }) {
  const q = String(query || "").trim();
  if (q && q.length < 3) {
    throw new Error(
      "Search query must be at least 3 characters (or omit query to list latest servers)",
    );
  }
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
  const qs = new URLSearchParams({ limit: String(safeLimit) });
  if (q) qs.set("search", q);
  if (cursor) qs.set("cursor", String(cursor).trim());
  const res = await fetch(
    `https://registry.modelcontextprotocol.io/v0.1/servers?${qs.toString()}`,
    {
      headers: {
        Accept: "application/json",
        "User-Agent": "vidhak-yantra-mcp-hub",
      },
    },
  );
  if (!res.ok) {
    throw new Error(`Official MCP Registry HTTP ${res.status}`);
  }
  const data = await res.json();
  const servers = (data.servers || []).map((entry) => {
    const s = entry.server || entry;
    const meta = entry._meta?.["io.modelcontextprotocol.registry/official"] || {};
    return {
      name: s.name,
      title: s.title || s.name,
      description: s.description,
      version: s.version,
      repositoryUrl: s.repository?.url || null,
      remotes: (s.remotes || []).map((r) => ({ type: r.type, url: r.url })),
      packages: (s.packages || []).map((pkg) => ({
        registryType: pkg.registryType,
        identifier: pkg.identifier,
        transport: pkg.transport?.type,
      })),
      updatedAt: meta.updatedAt || null,
    };
  });
  return {
    count: servers.length,
    nextCursor: data.metadata?.nextCursor || null,
    directories: MCP_DIRECTORIES,
    servers,
  };
}

async function listUserSavedMcps(env, userSub) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled || !userSub) return [];
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  const { rows } = await execTidbSql(
    env,
    `SELECT id, mcp_slug, display_name, server_url, transport, auth_type, encrypted_secret, iv, created_at, updated_at
     FROM \`${dbIdent}\`.user_mcp_connections
     WHERE user_sub = ${sqlVal(userSub)}
     ORDER BY created_at ASC`,
    dbIdent,
  );
  const out = [];
  for (const row of rows) {
    // A server that needs no credentials has nothing to decrypt. Reading the
    // stale blob anyway is what made a no-auth server report "credentials could
    // not be decrypted" after a key rotation, so skip it entirely.
    const creds = authTypeRequiresCredentials(row.auth_type)
      ? await decryptSecretJson(row.encrypted_secret, row.iv, env)
      : {};
    const resolved = resolveStoredCredentials(row, creds);
    if (resolved.credentialsUnreadable) {
      out.push({
        id: row.id,
        slug: row.mcp_slug,
        name: row.display_name,
        url: row.server_url,
        transport: row.transport || "streamable-http",
        authType: row.auth_type || "none",
        status: resolved.status,
        credentialsUnreadable: true,
        lastError: resolved.lastError || CREDENTIALS_UNREADABLE_ERROR,
        tools: [],
        resources: [],
        prompts: [],
        synced: true,
      });
      continue;
    }
    const storedCreds = resolved.credentials;
    out.push({
      id: row.id,
      slug: row.mcp_slug,
      name: row.display_name,
      url: row.server_url,
      transport: row.transport || "streamable-http",
      authType: row.auth_type || "none",
      bearerToken: storedCreds.bearerToken || "",
      apiKey: storedCreds.apiKey || "",
      refreshToken: storedCreds.refreshToken || "",
      tokenExpiresAt: storedCreds.tokenExpiresAt || null,
      refreshTokenExpiresAt: storedCreds.refreshTokenExpiresAt || null,
      clientId: storedCreds.clientId || "",
      clientSecret: storedCreds.clientSecret || "",
      tokenAuthMethod: storedCreds.tokenAuthMethod || "",
      oauthScope: storedCreds.oauthScope || "",
      authorizationEndpoint: storedCreds.authorizationEndpoint || "",
      tokenEndpoint: storedCreds.tokenEndpoint || "",
      oauthResource: storedCreds.oauthResource || "",
      customHeaders: storedCreds.customHeaders || undefined,
      sessionId: storedCreds.sessionId || "",
      status: resolved.status,
      tools: [],
      resources: [],
      prompts: [],
      synced: true,
    });
  }
  return out;
}

async function upsertUserSavedMcp(env, user, srv) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled) throw new Error("TiDB Cloud is not configured (missing TIDB_PASSWORD)");
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  const id = String(srv.id || `srv-${Date.now()}`).slice(0, 120);
  const name = String(srv.name || "MCP Server").slice(0, 250);
  const slug =
    String(srv.slug || name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 120) || id;
  const serverUrl = String(srv.url || "").trim();
  const transport = String(srv.transport || "streamable-http").slice(0, 32);
  const authType = String(srv.authType || "none").slice(0, 32);
  const existingRows = await execTidbSql(
    env,
    `SELECT user_sub, auth_type, encrypted_secret, iv FROM \`${dbIdent}\`.user_mcp_connections WHERE id = ${sqlVal(id)} LIMIT 1`,
    dbIdent,
  );
  if (existingRows.rows.length > 0 && existingRows.rows[0].user_sub !== user.sub) {
    throw new Error("Forbidden: saved MCP connection belongs to another user");
  }
  const existingRow = existingRows.rows[0] || null;
  const existingCreds =
    existingRow && authTypeRequiresCredentials(existingRow.auth_type)
      ? await decryptSecretJson(existingRow.encrypted_secret, existingRow.iv, env).catch(() => ({}))
      : {};
  const mergedCreds = mergeSavedMcpCredentials(existingCreds, existingRow?.auth_type || "", {
    ...srv,
    authType,
  });
  const { encryptedSecret, iv } = await encryptSecretJson(mergedCreds, env);
  const now = Date.now();
  await execTidbSql(
    env,
    `INSERT INTO \`${dbIdent}\`.user_mcp_connections
      (id, user_sub, user_email, mcp_slug, display_name, server_url, transport, auth_type, encrypted_secret, iv, created_at, updated_at)
     VALUES (
      ${sqlVal(id)},
      ${sqlVal(user.sub)},
      ${sqlVal(user.email || "")},
      ${sqlVal(slug)},
      ${sqlVal(name)},
      ${sqlVal(serverUrl)},
      ${sqlVal(transport)},
      ${sqlVal(authType)},
      ${sqlVal(encryptedSecret)},
      ${sqlVal(iv)},
      ${sqlVal(now)},
      ${sqlVal(now)}
    )
    ON DUPLICATE KEY UPDATE
      mcp_slug = VALUES(mcp_slug),
      display_name = VALUES(display_name),
      server_url = VALUES(server_url),
      transport = VALUES(transport),
      auth_type = VALUES(auth_type),
      encrypted_secret = VALUES(encrypted_secret),
      iv = VALUES(iv),
      updated_at = VALUES(updated_at)`,
    dbIdent,
  );
  return id;
}

async function deleteUserSavedMcp(env, userSub, id) {
  const cfg = getTidbConfig(env);
  if (!cfg.enabled) return;
  await ensureTidbSchema(env);
  const dbIdent = cfg.appDb.replace(/[^a-zA-Z0-9_]/g, "");
  await execTidbSql(
    env,
    `DELETE FROM \`${dbIdent}\`.user_mcp_connections WHERE id = ${sqlVal(id)} AND user_sub = ${sqlVal(userSub)}`,
    dbIdent,
  );
  await execTidbSql(
    env,
    `DELETE FROM \`${dbIdent}\`.user_mcp_tools WHERE server_id = ${sqlVal(id)} AND user_sub = ${sqlVal(userSub)}`,
    dbIdent,
  ).catch(() => {});
}

function getCookie(request, name) {
  const cookieHeader = request.headers.get("Cookie") || "";
  for (const part of cookieHeader.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

function makeSessionCookie(token, maxAgeSeconds = 604800) {
  return `yantra_session=${encodeURIComponent(token)}; Path=/yantra; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

async function getAuthenticatedUser(request, env) {
  const cookieToken = getCookie(request, "yantra_session");
  if (!cookieToken) return null;
  const secret = await getSigningSecret(env);
  const payload = await verifyPayload(cookieToken, secret);
  if (payload?.type !== "user_session") return null;
  return {
    sub: payload.sub,
    email: payload.email,
    name: payload.name,
    picture: payload.picture,
  };
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function getAuthContext(request, env) {
  const staticKey = (env?.MCP_HUB_ACCESS_KEY || "").trim();
  const googleConfigured = Boolean(
    (env?.GOOGLE_CLIENT_ID || "").trim() && (env?.GOOGLE_CLIENT_SECRET || "").trim(),
  );
  const allowPublic = (env?.MCP_HUB_PUBLIC || "").trim().toLowerCase() === "true";
  const auth = request.headers.get("Authorization") || "";
  const bearerMatch = auth.match(/^Bearer\s+(.+)$/i);
  const token = bearerMatch ? bearerMatch[1].trim() : "";

  // Fail closed: without a static key or Google OAuth, require MCP_HUB_PUBLIC=true to expose the hub.
  if (!staticKey && !googleConfigured && !token && !allowPublic) {
    return { authorized: false, userSub: "" };
  }
  if (allowPublic && !token) return { authorized: true, userSub: "" };
  if (staticKey && token && timingSafeEqualStr(token, staticKey)) {
    return { authorized: true, userSub: "" };
  }

  if (token) {
    const pat = await verifyPersonalAccessToken(env, token);
    if (pat) {
      return { authorized: true, userSub: pat.userSub || "" };
    }
    try {
      const secret = await getSigningSecret(env);
      const payload = await verifyPayload(token, secret);
      if (payload && payload.type === "access_token") {
        return { authorized: true, userSub: payload.sub || "" };
      }
    } catch {
      // Signing secret may be absent when only PAT or static key auth is configured.
    }
  }
  return { authorized: false, userSub: "" };
}

async function _isAuthorized(request, env) {
  const ctx = await getAuthContext(request, env);
  return ctx.authorized;
}
const LEGACY_AGGREGATOR_URL_MAP = [
  [/^https:\/\/mcp\.composio\.dev\/your-server-id\/?$/i, "https://connect.composio.dev/mcp"],
  [
    /^https:\/\/mcp\.zapier\.com\/api\/mcp\/s\/your-server-key\/mcp\/?$/i,
    "https://mcp.zapier.com/api/v1/connect",
  ],
  [/^https:\/\/mcp\.pipedream\.com\/?$/i, "https://mcp.pipedream.net/v2"],
];

function normalizeWorkerMcpUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  for (const [pattern, replacement] of LEGACY_AGGREGATOR_URL_MAP) {
    if (pattern.test(trimmed)) return replacement;
  }
  return trimmed;
}

function buildComposioRetiredError(rawUrl, redirectedTo) {
  return new Error(
    `Composio retired the legacy mcp.composio.dev endpoint (${rawUrl} redirected to ${redirectedTo}). Use https://connect.composio.dev/mcp with a Consumer API key (ck_...) or OAuth Bearer token from https://dashboard.composio.dev/, or use a Tool Router URL (https://backend.composio.dev/tool_router/<session_id>/mcp).`,
  );
}

function formatRemoteHttpErrorWorker(res, rawText, requestUrl = "") {
  const statusLine = `HTTP ${res.status} ${res.statusText}`.trim();
  const trimmed = String(rawText || "").trim();
  if (
    res.status === 503 &&
    (res.url || requestUrl).includes("mcp.pipedream.com") &&
    /DEPLOYMENT_PAUSED|currently unavailable/i.test(
      `${res.headers.get("x-vercel-error") || ""} ${trimmed}`,
    )
  ) {
    return `${statusLine}: Pipedream's mcp.pipedream.com deployment is paused. Use https://mcp.pipedream.net/v2 (OAuth Bearer) or https://remote.mcp.pipedream.net/v3 (Developer Connect API).`;
  }
  if (!trimmed) return statusLine;
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  const isHtml =
    ct.includes("text/html") || /^<!doctype\s+html\b/i.test(trimmed) || /^<html\b/i.test(trimmed);
  if (isHtml) {
    const titleMatch = trimmed.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch?.[1]?.replace(/\s+/g, " ").trim();
    return `${statusLine}: ${title ? `${title} — ` : ""}endpoint returned HTML instead of MCP JSON-RPC (verify the MCP URL)`;
  }
  return `${statusLine}: ${trimmed.slice(0, 300)}`;
}

function applyWorkerBearerAuthHeader(headers, rawUrl, rawToken) {
  const trimmed = String(rawToken || "").trim();
  const tokenValue = trimmed.replace(/^Bearer\s+/i, "").trim();
  if (!tokenValue) return;

  let host = "";
  try {
    host = new URL(rawUrl).hostname.toLowerCase();
  } catch {
    // fall back to standard Bearer auth
  }

  if (host === "connect.composio.dev" && /^ck_/i.test(tokenValue)) {
    headers["x-consumer-api-key"] = tokenValue;
    return;
  }
  if (host === "backend.composio.dev" || host === "backend-eu.composio.dev") {
    headers["x-api-key"] = tokenValue;
  }
  headers.Authorization = trimmed.startsWith("Bearer ") ? trimmed : `Bearer ${trimmed}`;
}

function buildRemoteHeaders(opts, extraHeaders = {}) {
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    "User-Agent": "vidhak-yantra-mcp-hub",
    ...extraHeaders,
  };
  if (opts.sessionId) {
    headers["Mcp-Session-Id"] = opts.sessionId;
  }
  if (opts.protocolVersion) {
    headers["MCP-Protocol-Version"] = opts.protocolVersion;
  }
  if (
    (opts.authType === "bearer" || opts.authType === "oauth") &&
    opts.bearerToken &&
    opts.bearerToken.trim()
  ) {
    applyWorkerBearerAuthHeader(headers, opts.url, opts.bearerToken);
  } else if (opts.authType === "custom-headers" && opts.customHeaders) {
    for (const [k, v] of Object.entries(opts.customHeaders)) {
      if (k.trim() && v !== undefined) headers[k.trim()] = String(v);
    }
  }
  return headers;
}

function parseSsePayloads(rawText) {
  const lines = rawText.split(/\r?\n/);
  const buf = [];
  let lastParsed = null;
  for (const line of lines) {
    if (line.startsWith("data:")) {
      buf.push(line.slice(5).trimStart());
    } else if (line.trim() === "" && buf.length > 0) {
      const payload = buf.join("\n").trim();
      buf.length = 0;
      if (payload && payload !== "[DONE]") {
        try {
          lastParsed = JSON.parse(payload);
        } catch {
          // ignore non-JSON SSE keepalive/comment frames
        }
      }
    }
  }
  if (buf.length > 0) {
    const payload = buf.join("\n").trim();
    if (payload && payload !== "[DONE]") {
      try {
        lastParsed = JSON.parse(payload);
      } catch {
        // ignore trailing non-JSON SSE fragment
      }
    }
  }
  return lastParsed;
}

function isPrivateIpv4Str(ip) {
  const parts = ip.split(".").map((n) => Number.parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 192 && b === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function assertSafeRemoteUrl(rawUrl) {
  const parsed = new URL(String(rawUrl || "").trim());
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// MCP endpoints are supported.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("MCP endpoint URL must not include embedded credentials.");
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !host ||
    host === "localhost" ||
    host === "::" ||
    host === "::1" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new Error("Target host is not permitted");
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) && isPrivateIpv4Str(host)) {
    throw new Error("Target host is not permitted");
  }
  if (host.startsWith("::ffff:")) {
    const tail = host.slice(7);
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(tail)) {
      if (isPrivateIpv4Str(tail)) throw new Error("Target host is not permitted");
    } else {
      const hexParts = tail.split(":");
      if (hexParts.length === 2) {
        const hi = Number.parseInt(hexParts[0], 16);
        const lo = Number.parseInt(hexParts[1], 16);
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        if (Number.isNaN(hi) || Number.isNaN(lo) || isPrivateIpv4Str(ipv4)) {
          throw new Error("Target host is not permitted");
        }
      } else {
        throw new Error("Target host is not permitted");
      }
    }
  }
  if (host.includes(":")) {
    const firstVal = Number.parseInt(host.split(":")[0] || "", 16);
    if (
      !Number.isNaN(firstVal) &&
      ((firstVal & 0xfe00) === 0xfc00 ||
        (firstVal & 0xffc0) === 0xfe80 ||
        (firstVal & 0xff00) === 0xff00)
    ) {
      throw new Error("Target host is not permitted");
    }
  }
  return parsed.toString();
}

async function generateWorkerPkcePair() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const codeVerifier = b64urlEncode(bytes);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(codeVerifier));
  const codeChallenge = b64urlEncode(new Uint8Array(digest));
  return { codeVerifier, codeChallenge };
}

function parseWorkerWwwAuthenticate(header) {
  if (!header) return {};
  const rmMatch = header.match(/resource_metadata="([^"]+)"/i);
  const scopeMatch = header.match(/scope="([^"]+)"/i);
  return {
    resourceMetadata: rmMatch?.[1]?.trim(),
    scope: scopeMatch?.[1]?.trim(),
  };
}

function buildWorkerWellKnownCandidates(targetUrl, wellKnownName) {
  const path = targetUrl.pathname.replace(/\/+$/, "");
  const out = [];
  if (path && path !== "/") {
    out.push(`${targetUrl.origin}/.well-known/${wellKnownName}${path}`);
  }
  out.push(`${targetUrl.origin}/.well-known/${wellKnownName}`);
  return out;
}

function buildWorkerAsMetadataCandidates(authServerUrl) {
  const path = authServerUrl.pathname.replace(/\/+$/, "");
  const out = [];
  if (path && path !== "/") {
    out.push(`${authServerUrl.origin}/.well-known/oauth-authorization-server${path}`);
    out.push(`${authServerUrl.origin}/.well-known/openid-configuration${path}`);
    out.push(`${authServerUrl.origin}${path}/.well-known/openid-configuration`);
  }
  out.push(`${authServerUrl.origin}/.well-known/oauth-authorization-server`);
  out.push(`${authServerUrl.origin}/.well-known/openid-configuration`);
  return [...new Set(out)];
}

async function fetchWorkerSafeJson(rawUrl) {
  try {
    const safeUrl = assertSafeRemoteUrl(rawUrl);
    const res = await fetch(safeUrl, {
      method: "GET",
      headers: { Accept: "application/json", "User-Agent": "vidhak-yantra-mcp-hub" },
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function discoverWorkerMcpOAuth(rawMcpUrl, overrides = {}) {
  const safeMcpStr = assertSafeRemoteUrl(rawMcpUrl);
  const safeMcpUrl = new URL(safeMcpStr);
  const overrideAuth = String(overrides.authorizationEndpoint || "").trim();
  const overrideToken = String(overrides.tokenEndpoint || "").trim();
  const overrideResource = String(overrides.resource || "").trim();
  const overrideScope = String(overrides.scope || "").trim();

  if (overrideAuth && overrideToken) {
    return {
      mcpUrl: safeMcpStr,
      resource: overrideResource || "",
      authorizationEndpoint: assertSafeRemoteUrl(overrideAuth),
      tokenEndpoint: assertSafeRemoteUrl(overrideToken),
      registrationEndpoint: "",
      tokenAuthMethodsSupported: [],
      clientIdMetadataDocumentSupported: false,
      scope: overrideScope,
    };
  }

  let wwwInfo = {};
  try {
    const probeRes = await fetch(safeMcpStr, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        "User-Agent": "vidhak-yantra-mcp-hub",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: "oauth-probe",
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "vidhak-yantra-mcp-hub", version: "1.0.0" },
        },
      }),
      redirect: "manual",
      signal: AbortSignal.timeout(6000),
    });
    wwwInfo = parseWorkerWwwAuthenticate(probeRes.headers.get("www-authenticate"));
    await probeRes.body?.cancel().catch(() => {});
  } catch {
    // Fall back to RFC 9728 / RFC 8414 well-known discovery.
  }

  const prCandidates = [
    ...(wwwInfo.resourceMetadata ? [wwwInfo.resourceMetadata] : []),
    ...buildWorkerWellKnownCandidates(safeMcpUrl, "oauth-protected-resource"),
  ];
  let protectedResource = null;
  for (const candidate of new Set(prCandidates)) {
    const json = await fetchWorkerSafeJson(candidate);
    if (json && (Array.isArray(json.authorization_servers) || json.resource)) {
      protectedResource = json;
      break;
    }
  }

  const authServerRaw = protectedResource?.authorization_servers?.[0] || safeMcpUrl.origin;
  const authServerUrl = new URL(assertSafeRemoteUrl(authServerRaw));
  const asCandidates = buildWorkerAsMetadataCandidates(authServerUrl);
  let asMeta = null;
  for (const candidate of asCandidates) {
    const json = await fetchWorkerSafeJson(candidate);
    if (json?.authorization_endpoint && json?.token_endpoint) {
      asMeta = json;
      break;
    }
  }

  if (
    (!asMeta?.authorization_endpoint && !overrideAuth) ||
    (!asMeta?.token_endpoint && !overrideToken)
  ) {
    throw new Error(
      `Remote server (${safeMcpUrl.hostname}) did not advertise OAuth 2.1 metadata endpoints. You can specify Authorization and Token endpoints manually under Advanced OAuth settings.`,
    );
  }

  const authorizationEndpoint = assertSafeRemoteUrl(overrideAuth || asMeta.authorization_endpoint);
  const tokenEndpoint = assertSafeRemoteUrl(overrideToken || asMeta.token_endpoint);
  const registrationEndpoint = asMeta.registration_endpoint
    ? assertSafeRemoteUrl(asMeta.registration_endpoint)
    : "";

  const baseScope = String(
    overrideScope ||
      wwwInfo.scope ||
      (Array.isArray(protectedResource?.scopes_supported)
        ? protectedResource.scopes_supported.join(" ")
        : ""),
  ).trim();
  const scopeParts = baseScope ? baseScope.split(/\s+/).filter(Boolean) : [];
  if (
    !overrideScope &&
    Array.isArray(asMeta?.scopes_supported) &&
    asMeta.scopes_supported.includes("offline_access") &&
    !scopeParts.includes("offline_access")
  ) {
    scopeParts.push("offline_access");
  }

  return {
    mcpUrl: safeMcpStr,
    resource: overrideResource || protectedResource?.resource || safeMcpStr,
    authorizationEndpoint,
    tokenEndpoint,
    registrationEndpoint,
    tokenAuthMethodsSupported: asMeta?.token_endpoint_auth_methods_supported || [],
    clientIdMetadataDocumentSupported: Boolean(asMeta?.client_id_metadata_document_supported),
    scope: scopeParts.length > 0 ? scopeParts.join(" ") : "",
  };
}

export async function registerWorkerOAuthClient({
  discovery,
  callbackUrl,
  clientMetadataUrl,
  clientId = "",
  clientSecret = "",
  tokenAuthMethod = "",
}) {
  const manualClientId = String(clientId || "").trim();
  if (manualClientId) {
    const manualSecret = String(clientSecret || "").trim();
    const manualMethod =
      String(tokenAuthMethod || "").trim() || (manualSecret ? "client_secret_post" : "none");
    return {
      clientId: manualClientId,
      clientSecret: manualSecret,
      tokenAuthMethod: manualMethod,
    };
  }

  const supported = discovery.tokenAuthMethodsSupported || [];
  const preferredAuthMethod =
    supported.length === 0 || supported.includes("none")
      ? "none"
      : supported.includes("client_secret_post")
        ? "client_secret_post"
        : supported[0];

  if (discovery.registrationEndpoint) {
    const safeReg = assertSafeRemoteUrl(discovery.registrationEndpoint);
    const res = await fetch(safeReg, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": "vidhak-yantra-mcp-hub",
      },
      body: JSON.stringify({
        client_name: "Vidhak Yantra MCP Hub",
        redirect_uris: [callbackUrl],
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: preferredAuthMethod,
      }),
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    const text = await res.text();
    let json = {};
    try {
      json = JSON.parse(text);
    } catch {
      // ignore non-JSON registration body
    }
    if (!res.ok || !json.client_id) {
      throw new Error(
        `OAuth client registration failed (${res.status}): ${json.error_description || json.error || text.slice(0, 200)}`,
      );
    }
    return {
      clientId: json.client_id,
      clientSecret: json.client_secret || "",
      tokenAuthMethod: json.token_endpoint_auth_method || preferredAuthMethod,
    };
  }

  if (discovery.clientIdMetadataDocumentSupported) {
    return {
      clientId: clientMetadataUrl,
      clientSecret: "",
      tokenAuthMethod: "none",
    };
  }

  throw new Error(
    "Remote MCP OAuth server does not support Dynamic Client Registration or Client ID Metadata Documents. Enter a pre-registered Client ID under Advanced OAuth settings.",
  );
}

export function resolveWorkerMcpOAuthClientConfig({
  env = {},
  targetUrl = "",
  clientId = "",
  clientSecret = "",
  tokenAuthMethod = "",
} = {}) {
  const requestedClientId = String(clientId || "").trim();
  const requestedClientSecret = String(clientSecret || "").trim();
  const requestedAuthMethod = String(tokenAuthMethod || "").trim();
  if (requestedClientId || requestedClientSecret || requestedAuthMethod) {
    return {
      clientId: requestedClientId,
      clientSecret: requestedClientSecret,
      tokenAuthMethod: requestedAuthMethod,
    };
  }

  let isGoogleCalendarMcp = false;
  try {
    isGoogleCalendarMcp =
      new URL(targetUrl).hostname.toLowerCase() === "calendarmcp.googleapis.com";
  } catch {
    // The caller validates the URL before reaching this helper.
  }
  if (!isGoogleCalendarMcp) {
    return { clientId: "", clientSecret: "", tokenAuthMethod: "" };
  }

  const dedicatedClientId = String(env?.GOOGLE_CALENDAR_MCP_CLIENT_ID || "").trim();
  const dedicatedClientSecret = String(env?.GOOGLE_CALENDAR_MCP_CLIENT_SECRET || "").trim();
  const hasDedicatedConfig = Boolean(dedicatedClientId || dedicatedClientSecret);
  const configuredClientId = hasDedicatedConfig
    ? dedicatedClientId
    : String(env?.GOOGLE_CLIENT_ID || "").trim();
  const configuredClientSecret = hasDedicatedConfig
    ? dedicatedClientSecret
    : String(env?.GOOGLE_CLIENT_SECRET || "").trim();

  return {
    clientId: configuredClientId,
    clientSecret: configuredClientSecret,
    tokenAuthMethod: configuredClientSecret ? "client_secret_post" : "none",
  };
}

function formatWorkerOAuthTokenError(status, json, rawText) {
  const code = String(json?.error || "").trim();
  const desc = String(json?.error_description || "").trim();
  const hints = {
    bad_verification_code:
      "Authorization code expired or was already used (bad_verification_code). Start the OAuth connection again.",
    redirect_uri_mismatch:
      "Callback URL mismatch (redirect_uri_mismatch). Ensure the registered OAuth App callback URL matches this hub's Callback URI exactly.",
    incorrect_client_credentials:
      "Invalid OAuth Client ID or Client Secret (incorrect_client_credentials).",
    unverified_user_email:
      "Verify your primary email address on your provider account before connecting (unverified_user_email).",
    application_suspended: "This OAuth application is currently suspended (application_suspended).",
    access_denied:
      "Authorization was canceled or blocked by an organization OAuth policy (access_denied).",
  };
  if (code && hints[code]) {
    return desc ? `${hints[code]} (${desc})` : hints[code];
  }
  const detail = desc || code || rawText.slice(0, 200);
  return `OAuth token exchange failed (${status}): ${detail}`;
}

async function performWorkerMcpTokenRequest({
  tokenEndpoint,
  clientId,
  clientSecret,
  tokenAuthMethod,
  params,
}) {
  const safeTokenUrl = assertSafeRemoteUrl(tokenEndpoint);
  const form = new URLSearchParams(params);
  const headers = {
    "Content-Type": "application/x-www-form-urlencoded",
    Accept: "application/json",
    "User-Agent": "vidhak-yantra-mcp-hub",
  };

  const method = tokenAuthMethod || (clientSecret ? "client_secret_post" : "none");
  if (method === "client_secret_basic" && clientSecret) {
    const basic = btoa(`${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`);
    headers.Authorization = `Basic ${basic}`;
  } else {
    form.set("client_id", clientId);
    if (clientSecret && method !== "none") {
      form.set("client_secret", clientSecret);
    }
  }

  const res = await fetch(safeTokenUrl, {
    method: "POST",
    headers,
    body: form.toString(),
    redirect: "manual",
    signal: AbortSignal.timeout(12000),
  });
  const text = await res.text();
  let json = {};
  try {
    json = JSON.parse(text);
  } catch {
    // ignore non-JSON token response
  }
  if (!res.ok || json.error || !json.access_token) {
    throw new Error(formatWorkerOAuthTokenError(res.status, json, text));
  }
  const expiresInSec = Number(json.expires_in);
  return {
    accessToken: String(json.access_token).trim(),
    refreshToken: json.refresh_token ? String(json.refresh_token).trim() : "",
    tokenExpiresAt:
      Number.isFinite(expiresInSec) && expiresInSec > 0 ? Date.now() + expiresInSec * 1000 : null,
  };
}

function isCloudflareOAuthTokenEndpoint(tokenEndpoint) {
  try {
    const host = new URL(tokenEndpoint).hostname.toLowerCase();
    return (
      host === "cloudflare.com" || host.endsWith(".cloudflare.com") || host.endsWith(".workers.dev")
    );
  } catch {
    return false;
  }
}

async function exchangeWorkerMcpOAuthCode({
  tokenEndpoint,
  clientId,
  clientSecret,
  tokenAuthMethod,
  code,
  redirectUri,
  codeVerifier,
  resource,
}) {
  const params = {
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    code_verifier: codeVerifier,
  };
  if (resource) params.resource = resource;

  // Cloudflare workers-oauth-provider stores grants in KV; reading before global
  // propagation can negative-cache "Grant not found" at the edge for up to 60s.
  if (isCloudflareOAuthTokenEndpoint(tokenEndpoint)) {
    await new Promise((r) => setTimeout(r, 1500));
  }

  const retryDelays = [1500, 2500];
  let lastErr;
  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    try {
      return await performWorkerMcpTokenRequest({
        tokenEndpoint,
        clientId,
        clientSecret,
        tokenAuthMethod,
        params,
      });
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err || "");
      const isGrantNotFound = /\b400\b/i.test(msg) && /grant not found/i.test(msg);
      if (!isGrantNotFound || attempt === retryDelays.length) {
        if (isGrantNotFound) {
          throw new Error(
            `${msg} (Cloudflare OAuth KV propagation delay or expired code — click Connect with OAuth again, or switch to Bearer Token with a scoped Cloudflare API token.)`,
          );
        }
        throw err;
      }
      await new Promise((r) => setTimeout(r, retryDelays[attempt]));
    }
  }
  throw lastErr;
}

async function refreshWorkerMcpOAuthToken({
  tokenEndpoint,
  clientId,
  clientSecret,
  tokenAuthMethod,
  refreshToken,
  resource,
}) {
  const params = {
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  };
  if (resource) params.resource = resource;
  return performWorkerMcpTokenRequest({
    tokenEndpoint,
    clientId,
    clientSecret,
    tokenAuthMethod,
    params,
  });
}

function validateOAuthRedirectUri(rawUri) {
  const parsed = new URL(String(rawUri || "").trim());
  if (parsed.username || parsed.password) {
    throw new Error("redirect_uri must not contain credentials");
  }
  const host = parsed.hostname.toLowerCase();
  const isLoopback = host === "localhost" || host === "127.0.0.1" || host === "[::1]";
  if (parsed.protocol === "https:") return parsed;
  if (parsed.protocol === "http:" && isLoopback) return parsed;
  throw new Error("redirect_uri must use https:// (or http:// for localhost loopback)");
}

const workerConsumedAuthCodes = new Map();

function consumeWorkerAuthCode(jti, exp) {
  if (!jti) return true;
  const now = Date.now();
  for (const [key, expiresAt] of workerConsumedAuthCodes.entries()) {
    if (expiresAt <= now) workerConsumedAuthCodes.delete(key);
  }
  if (workerConsumedAuthCodes.has(jti)) return false;
  workerConsumedAuthCodes.set(jti, exp);
  return true;
}

function isSessionExpiredError(err) {
  return /HTTP (400|404|410)\b|session.{0,24}(expired|invalid|not found|unknown|missing|required)|invalid.{0,20}session|mcp-session-id/i.test(
    String(err instanceof Error ? err.message : err || ""),
  );
}

async function safeRemoteFetch(rawUrl, init, redirectCount = 0, allowTransientRetry = true) {
  const safeUrl = assertSafeRemoteUrl(rawUrl);
  let res = await fetch(safeUrl, { ...init, redirect: "manual" });
  if (
    allowTransientRetry &&
    (res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504)
  ) {
    await res.body?.cancel().catch(() => {});
    await new Promise((r) => setTimeout(r, 350));
    res = await fetch(safeUrl, { ...init, redirect: "manual" });
  }
  if ([301, 302, 303, 307, 308].includes(res.status)) {
    if (redirectCount >= 3) {
      throw new Error("Too many redirects from MCP endpoint");
    }
    const location = res.headers.get("location");
    if (!location) {
      throw new Error(`HTTP ${res.status} redirect missing Location header`);
    }
    const baseParsed = new URL(safeUrl);
    const nextUrl = new URL(location, baseParsed);
    if (
      (nextUrl.hostname === "composio.dev" || nextUrl.hostname.endsWith(".composio.dev")) &&
      nextUrl.pathname.startsWith("/toolkits")
    ) {
      await res.body?.cancel().catch(() => {});
      throw buildComposioRetiredError(rawUrl, nextUrl.toString());
    }
    const nextHeaders = new Headers(init.headers);
    if (nextUrl.origin !== baseParsed.origin) {
      nextHeaders.delete("authorization");
      nextHeaders.delete("x-api-key");
      nextHeaders.delete("x-consumer-api-key");
    }
    const nextInit = { ...init, headers: Object.fromEntries(nextHeaders.entries()) };
    if (res.status === 303 && init.method !== "GET" && init.method !== "HEAD") {
      nextInit.method = "GET";
      nextInit.body = undefined;
    }
    return safeRemoteFetch(nextUrl.toString(), nextInit, redirectCount + 1, allowTransientRetry);
  }
  return res;
}

async function sendRemoteJsonRpc(opts, method, params, isNotification = false) {
  const body = { jsonrpc: "2.0", method };
  if (!isNotification) {
    body.id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }
  if (params !== undefined) body.params = params;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const normalizedInputUrl = normalizeWorkerMcpUrl(opts.url);
    const targetUrl = assertSafeRemoteUrl(
      /^https:\/\/api\.github\.com\/?$/i.test(normalizedInputUrl)
        ? "https://api.githubcopilot.com/mcp/"
        : normalizedInputUrl,
    );
    const reqInit = {
      method: "POST",
      headers: buildRemoteHeaders({
        ...opts,
        url: targetUrl,
        protocolVersion:
          method === "initialize" ? undefined : opts.protocolVersion || PROTOCOL_VERSION,
      }),
      body: JSON.stringify(body),
      signal: controller.signal,
    };
    const retryablePost =
      isNotification ||
      method === "initialize" ||
      method === "ping" ||
      method === "tools/list" ||
      method === "resources/list" ||
      method === "prompts/list";
    const res = await safeRemoteFetch(targetUrl, reqInit, 0, retryablePost);
    const newSessionId =
      res.headers.get("mcp-session-id") || res.headers.get("Mcp-Session-Id") || opts.sessionId;

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(formatRemoteHttpErrorWorker(res, errText, targetUrl));
    }
    if (isNotification || res.status === 202 || res.status === 204) {
      return { data: null, sessionId: newSessionId };
    }
    const ct = res.headers.get("content-type") || "";
    const text = await res.text();
    if (!text.trim()) return { data: null, sessionId: newSessionId };

    const rpc =
      ct.includes("text/event-stream") || text.includes("data:")
        ? parseSsePayloads(text)
        : JSON.parse(text);

    if (!rpc) throw new Error("Received empty or unparseable MCP response");
    if (rpc.error) throw new Error(`MCP Error ${rpc.error.code}: ${rpc.error.message}`);
    return { data: rpc.result ?? null, sessionId: newSessionId };
  } finally {
    clearTimeout(timer);
  }
}

function getBuiltinConnectorInfo(server) {
  const slug = String(server?.slug || "")
    .trim()
    .toLowerCase();
  const url = String(server?.url || "")
    .trim()
    .toLowerCase();
  const id = String(server?.id || "")
    .trim()
    .toLowerCase();

  if (
    slug === "github-mcp" ||
    slug === "github-remote-mcp" ||
    slug === "github" ||
    id.startsWith("srv-github-") ||
    url.includes("api.githubcopilot.com") ||
    url.includes("api.github.com")
  ) {
    return {
      kind: "github",
      isRemoteMcpCapable: true,
      serverName: "vidhak-yantra-github",
      tools: GITHUB_TOOLS,
    };
  }
  if (slug === "blogger-mcp" || url.includes("blogger.googleapis.com")) {
    return {
      kind: "blogger",
      isRemoteMcpCapable: false,
      serverName: "vidhak-yantra-blogger",
      tools: BLOGGER_TOOLS,
    };
  }
  if (
    slug === "google-forms-mcp" ||
    slug === "gforms-mcp" ||
    url.includes("forms.googleapis.com")
  ) {
    return {
      kind: "gforms",
      isRemoteMcpCapable: false,
      serverName: "vidhak-yantra-gforms",
      tools: GFORMS_TOOLS,
    };
  }
  if (slug === "google-docs-mcp" || url.includes("docs.googleapis.com")) {
    return {
      kind: "gdocs",
      isRemoteMcpCapable: false,
      serverName: "vidhak-yantra-gdocs",
      tools: GDOCS_TOOLS,
    };
  }
  if (slug === "google-apps-script-mcp" || url.includes("script.googleapis.com")) {
    return {
      kind: "gappsscript",
      isRemoteMcpCapable: false,
      serverName: "vidhak-yantra-gappsscript",
      tools: GAPPSSCRIPT_TOOLS,
    };
  }
  if (slug === "google-sheets-mcp" || url.includes("sheets.googleapis.com")) {
    return {
      kind: "gsheets",
      isRemoteMcpCapable: false,
      serverName: "vidhak-yantra-gsheets",
      tools: GSHEETS_TOOLS,
    };
  }
  if (slug === "google-slides-mcp" || url.includes("slides.googleapis.com")) {
    return {
      kind: "gslides",
      isRemoteMcpCapable: false,
      serverName: "vidhak-yantra-gslides",
      tools: GSLIDES_TOOLS,
    };
  }
  if (slug === "telegram-bot" || slug === "telegram" || url.includes("api.telegram.org")) {
    return {
      kind: "telegram",
      isRemoteMcpCapable: false,
      serverName: "vidhak-yantra-telegram",
      tools: TELEGRAM_TOOLS,
    };
  }
  if (slug === "unsplash-mcp" || url.includes("api.unsplash.com")) {
    return {
      kind: "unsplash",
      isRemoteMcpCapable: false,
      serverName: "vidhak-yantra-unsplash",
      tools: UNSPLASH_TOOLS,
    };
  }
  if (slug === "wikimedia-commons-mcp" || url.includes("commons.wikimedia.org")) {
    return {
      kind: "wikimedia",
      isRemoteMcpCapable: false,
      serverName: "vidhak-yantra-wikimedia",
      tools: WIKIMEDIA_TOOLS,
    };
  }
  return null;
}

function isBuiltinToolName(toolName) {
  return (
    toolName.startsWith("github_") ||
    toolName.startsWith("telegram_") ||
    toolName.startsWith("blogger_") ||
    toolName.startsWith("gforms_") ||
    toolName.startsWith("gdocs_") ||
    toolName.startsWith("gappsscript_") ||
    toolName.startsWith("gsheets_") ||
    toolName.startsWith("gslides_") ||
    toolName.startsWith("unsplash_") ||
    toolName.startsWith("wikimedia_")
  );
}

async function executeBuiltinToolByName(toolName, args, env, userSub, fallbackToken = "") {
  if (toolName.startsWith("github_")) {
    return executeGithubTool(toolName, args || {}, env, userSub);
  }
  const token = String(fallbackToken || "").trim();
  const withToken =
    token && !args?.token && !toolName.startsWith("unsplash_") && !toolName.startsWith("wikimedia_")
      ? { ...args, token }
      : args || {};

  if (toolName.startsWith("telegram_"))
    return executeTelegramTool(toolName, withToken, env, userSub);
  if (toolName.startsWith("blogger_")) return executeBloggerTool(toolName, withToken, env, userSub);
  if (toolName.startsWith("gforms_")) return executeGformsTool(toolName, withToken, env, userSub);
  if (toolName.startsWith("gdocs_")) return executeGdocsTool(toolName, withToken, env, userSub);
  if (toolName.startsWith("gappsscript_"))
    return executeGappsscriptTool(toolName, withToken, env, userSub);
  if (toolName.startsWith("gsheets_")) return executeGsheetsTool(toolName, withToken, env, userSub);
  if (toolName.startsWith("gslides_")) return executeGslidesTool(toolName, withToken, env, userSub);
  if (toolName.startsWith("unsplash_")) {
    const withKey = token && !args?.accessKey ? { ...args, accessKey: token } : args || {};
    return executeUnsplashTool(toolName, withKey, env, userSub);
  }
  if (toolName.startsWith("wikimedia_")) return executeWikimediaTool(toolName, args || {});
  throw new Error(`Unknown built-in tool: ${toolName}`);
}

async function connectSavedOrRemoteMcp(opts, serverMeta, env) {
  // Google's hosted Gmail MCP answers initialize/tools-list without auth, so guard the
  // connection explicitly instead of surfacing a "connected" server whose calls all 401.
  if (
    String(serverMeta?.slug || "").trim() === "gmail-mcp" &&
    !String(opts.bearerToken || "").trim()
  ) {
    const gmailConnect = getGoogleServiceConnectInfo(env, "gmail");
    throw new Error(
      `Gmail MCP requires Google OAuth. Open ${gmailConnect.connectUrl} to connect Gmail, then retry.`,
    );
  }
  const builtin = getBuiltinConnectorInfo(serverMeta || opts);
  if (builtin && !builtin.isRemoteMcpCapable) {
    const hasCreds = Boolean(
      String(opts.bearerToken || "").trim() ||
        String(serverMeta?.refreshToken || "").trim() ||
        (opts.customHeaders && Object.keys(opts.customHeaders).length > 0),
    );
    if (builtin.kind !== "wikimedia" && opts.authType !== "none" && !hasCreds) {
      throw new Error(
        `${serverMeta?.name || builtin.serverName} requires authentication credentials.`,
      );
    }
    return {
      sessionId: undefined,
      serverInfo: {
        name: builtin.serverName,
        version: "0.1.0",
        protocolVersion: PROTOCOL_VERSION,
      },
      tools: builtin.tools,
      resources: [],
      prompts: [],
    };
  }

  if (builtin?.isRemoteMcpCapable) {
    try {
      const info = await connectRemoteMcp(opts);
      if (Array.isArray(info.tools) && info.tools.length > 0) {
        return info;
      }
    } catch (remoteErr) {
      const token = String(
        opts.bearerToken || env?.GITHUB_TOKEN || env?.GITHUB_OAUTH_TOKEN || "",
      ).trim();
      if (!token) throw remoteErr;
    }
    const token = String(
      opts.bearerToken || env?.GITHUB_TOKEN || env?.GITHUB_OAUTH_TOKEN || "",
    ).trim();
    if (token) {
      const ghCheck = await fetch("https://api.github.com/user", {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "vidhak-yantra-mcp-hub",
        },
        signal: AbortSignal.timeout(8000),
      }).catch(() => null);
      if (ghCheck && ghCheck.status === 401) {
        throw new Error("GitHub token is invalid or expired. Please reconnect GitHub.");
      }
    }
    return {
      sessionId: undefined,
      serverInfo: {
        name: builtin.serverName,
        version: "0.1.0",
        protocolVersion: PROTOCOL_VERSION,
      },
      tools: builtin.tools,
      resources: [],
      prompts: [],
    };
  }

  return connectRemoteMcp(opts);
}

async function connectRemoteMcp(opts) {
  const initRes = await sendRemoteJsonRpc(opts, "initialize", {
    protocolVersion: PROTOCOL_VERSION,
    capabilities: { roots: { listChanged: false }, sampling: {} },
    clientInfo: { name: "vidhak-yantra-mcp-hub", version: "0.1.0" },
  });
  const protocolVersion = initRes.data?.protocolVersion || PROTOCOL_VERSION;
  const sessionOpts = { ...opts, sessionId: initRes.sessionId, protocolVersion };
  await sendRemoteJsonRpc(sessionOpts, "notifications/initialized", {}, true).catch(() => null);

  const [toolsRes, resourcesRes, promptsRes] = await Promise.all([
    sendRemoteJsonRpc(sessionOpts, "tools/list", {}),
    sendRemoteJsonRpc(sessionOpts, "resources/list", {}).catch(() => ({ data: { resources: [] } })),
    sendRemoteJsonRpc(sessionOpts, "prompts/list", {}).catch(() => ({ data: { prompts: [] } })),
  ]);

  const resolvedUrl = normalizeWorkerMcpUrl(opts.url);
  return {
    sessionId: initRes.sessionId,
    resolvedUrl,
    serverInfo: {
      name: initRes.data?.serverInfo?.name,
      version: initRes.data?.serverInfo?.version,
      protocolVersion: initRes.data?.protocolVersion,
      capabilities: initRes.data?.capabilities,
    },
    tools: toolsRes.data?.tools ?? [],
    resources: resourcesRes.data?.resources ?? [],
    prompts: promptsRes.data?.prompts ?? [],
  };
}

async function initRemoteMcpSession(opts) {
  const cleanOpts = { ...opts, sessionId: undefined };
  const initRes = await sendRemoteJsonRpc(cleanOpts, "initialize", {
    protocolVersion: PROTOCOL_VERSION,
    capabilities: { roots: { listChanged: false }, sampling: {} },
    clientInfo: { name: "vidhak-yantra-mcp-hub", version: "0.1.0" },
  });
  const sessionId = initRes.sessionId || "";
  const protocolVersion = initRes.data?.protocolVersion || PROTOCOL_VERSION;
  if (sessionId) {
    await sendRemoteJsonRpc(
      { ...cleanOpts, sessionId, protocolVersion },
      "notifications/initialized",
      {},
      true,
    ).catch(() => null);
  }
  return { sessionId, protocolVersion };
}

async function callRemoteMcpToolWithSession(opts, toolName, args, onSessionUpdate) {
  let activeSessionId = String(opts.sessionId || "").trim();
  let protocolVersion = opts.protocolVersion || PROTOCOL_VERSION;
  if (!activeSessionId) {
    const initialized = await initRemoteMcpSession(opts);
    activeSessionId = initialized.sessionId;
    protocolVersion = initialized.protocolVersion;
    if (activeSessionId && onSessionUpdate) await onSessionUpdate(activeSessionId);
  }
  try {
    const res = await sendRemoteJsonRpc(
      { ...opts, sessionId: activeSessionId || undefined, protocolVersion },
      "tools/call",
      {
        name: toolName,
        arguments: args,
      },
    );
    if (res.sessionId && res.sessionId !== activeSessionId && onSessionUpdate) {
      await onSessionUpdate(res.sessionId);
    }
    return res.data;
  } catch (err) {
    if (!isSessionExpiredError(err)) throw err;
    const { sessionId: freshSessionId, protocolVersion: freshProtocolVersion } =
      await initRemoteMcpSession(opts);
    if (onSessionUpdate && freshSessionId !== activeSessionId) {
      await onSessionUpdate(freshSessionId);
    }
    const retryRes = await sendRemoteJsonRpc(
      { ...opts, sessionId: freshSessionId || undefined, protocolVersion: freshProtocolVersion },
      "tools/call",
      {
        name: toolName,
        arguments: args,
      },
    );
    if (retryRes.sessionId && retryRes.sessionId !== freshSessionId && onSessionUpdate) {
      await onSessionUpdate(retryRes.sessionId);
    }
    return retryRes.data;
  }
}

async function probeRemoteMcp(url, opts) {
  const safeUrl = assertSafeRemoteUrl(normalizeWorkerMcpUrl(url));
  try {
    const info = await connectRemoteMcp({ ...opts, url: safeUrl });
    return { url: info.resolvedUrl || safeUrl, info };
  } catch (firstErr) {
    const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
    const parsed = new URL(safeUrl);
    if (/HTTP (404|405)\b/.test(msg) && (parsed.pathname === "/" || parsed.pathname === "")) {
      const fallbackUrl = `${parsed.origin}/mcp`;
      const info = await connectRemoteMcp({ ...opts, url: fallbackUrl });
      return { url: fallbackUrl, info };
    }
    throw firstErr;
  }
}

async function getMergedCatalog(env, userSub) {
  const bySlug = new Map(MCP_CATALOG.map((c) => [c.slug, { ...c }]));
  if (userSub && getTidbConfig(env).enabled) {
    try {
      const saved = await listUserSavedMcps(env, userSub);
      for (const s of saved) {
        const existing = bySlug.get(s.slug);
        if (existing) {
          existing.defaultUrl = s.url;
          existing.transport = s.transport;
          existing.authType = s.authType;
          existing.connected = true;
          existing.serverId = s.id;
        } else {
          bySlug.set(s.slug, {
            slug: s.slug,
            name: s.name,
            category: "Custom / Saved",
            publisherType: "user-saved",
            description: `User-connected MCP server (${s.url})`,
            defaultUrl: s.url,
            transport: s.transport,
            authType: s.authType,
            authHint: s.authType === "none" ? "No auth required" : "Saved credentials in Yantra",
            connected: true,
            serverId: s.id,
          });
        }
      }
    } catch {
      // ignore TiDB lookup errors when returning static catalog
    }
  }
  return Array.from(bySlug.values());
}

const SKILLS_SH_SOURCE_RE = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/;
const SKILLS_SH_ID_RE = /^[a-zA-Z0-9_.-]+$/;

function parseSkillMdFrontmatter(markdown) {
  const match = String(markdown || "").match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { body: String(markdown || "").trim() };
  const yaml = match[1];
  const body = match[2].trim();
  const nameMatch = yaml.match(/^name:\s*["']?(.+?)["']?\s*$/m);
  const descMatch = yaml.match(/^description:\s*["']?(.+?)["']?\s*$/m);
  return {
    name: nameMatch?.[1]?.trim(),
    description: descMatch?.[1]?.trim(),
    body,
  };
}

function normalizeSkillsShEntry(raw) {
  const source = String(raw?.source || "").trim();
  const skillId = String(raw?.skillId || raw?.slug || raw?.name || "").trim();
  const name = String(raw?.name || skillId).trim();
  if (!SKILLS_SH_SOURCE_RE.test(source) || !skillId) return null;
  return {
    id: String(raw?.id || `${source}/${skillId}`),
    source,
    skillId,
    name,
    installs: Number(raw?.installs ?? 0) || 0,
    cliCommand: `npx skills add ${source} --skill ${skillId}`,
    skillsShUrl: `https://skills.sh/${source}/${skillId}`,
  };
}

async function searchSkillsShInWorker(rawQuery, limit = 12, env = {}) {
  const clampedLimit = Math.min(Math.max(Number(limit) || 12, 1), 50);
  const trimmed = String(rawQuery || "").trim();
  const token = String(env?.SKILLS_SH_TOKEN || env?.VERCEL_OIDC_TOKEN || "").trim();

  if (token) {
    const v1Url = trimmed
      ? `https://skills.sh/api/v1/skills/search?q=${encodeURIComponent(trimmed)}&limit=${clampedLimit}`
      : `https://skills.sh/api/v1/skills?limit=${clampedLimit}`;
    const res = await fetch(v1Url, {
      headers: { Authorization: `Bearer ${token}`, "User-Agent": "vidhak-yantra-mcp-hub" },
      signal: AbortSignal.timeout(12000),
    });
    if (res.ok) {
      const data = await res.json();
      const skills = (data.skills || []).map(normalizeSkillsShEntry).filter(Boolean);
      return {
        query: trimmed || "popular",
        searchType: data.searchType || (trimmed ? "v1-search" : "leaderboard"),
        skills,
      };
    }
  }

  const effectiveQuery = trimmed.length >= 2 ? trimmed : "skill";
  const url = `https://skills.sh/api/search?q=${encodeURIComponent(effectiveQuery)}&limit=${clampedLimit}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "vidhak-yantra-mcp-hub" },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error(`skills.sh search returned HTTP ${res.status}`);
  const data = await res.json();
  const skills = (data.skills || []).map(normalizeSkillsShEntry).filter(Boolean);
  return { query: effectiveQuery, searchType: data.searchType || "fuzzy", skills };
}

async function loadSkillsShMarkdownInWorker(rawSource, rawSkillId) {
  const source = String(rawSource || "").trim();
  const skillId = String(rawSkillId || "").trim();
  if (!SKILLS_SH_SOURCE_RE.test(source)) throw new Error("source must be in 'owner/repo' format");
  if (!SKILLS_SH_ID_RE.test(skillId)) throw new Error("skillId contains invalid characters");

  const candidatePaths = [
    `skills/${skillId}/SKILL.md`,
    `${skillId}/SKILL.md`,
    `.agents/skills/${skillId}/SKILL.md`,
    `.claude/skills/${skillId}/SKILL.md`,
    "SKILL.md",
  ];

  let resolvedRawUrl = null;
  let markdown = "";

  for (const branch of ["main", "master"]) {
    for (const filePath of candidatePaths) {
      const rawUrl = `https://raw.githubusercontent.com/${source}/${branch}/${filePath}`;
      const res = await fetch(rawUrl, {
        headers: { "User-Agent": "vidhak-yantra-mcp-hub" },
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        const text = await res.text();
        if (text.trim()) {
          resolvedRawUrl = rawUrl;
          markdown = text;
          break;
        }
      }
    }
    if (resolvedRawUrl) break;
  }

  if (!resolvedRawUrl) {
    const treeRes = await fetch(
      `https://api.github.com/repos/${source}/git/trees/HEAD?recursive=1`,
      { headers: { "User-Agent": "vidhak-yantra-mcp-hub" }, signal: AbortSignal.timeout(10000) },
    );
    if (treeRes.ok) {
      const treeData = await treeRes.json();
      const skillFiles = (treeData.tree || [])
        .map((n) => n.path || "")
        .filter((p) => p.endsWith("SKILL.md"));
      const lowerId = skillId.toLowerCase();
      const sorted = [...skillFiles].sort((a, b) => {
        const aDir = (a.split("/").slice(-2, -1)[0] || "").toLowerCase();
        const bDir = (b.split("/").slice(-2, -1)[0] || "").toLowerCase();
        const aScore = a.toLowerCase().includes(lowerId) ? 2 : lowerId.includes(aDir) ? 1 : 0;
        const bScore = b.toLowerCase().includes(lowerId) ? 2 : lowerId.includes(bDir) ? 1 : 0;
        return bScore - aScore;
      });
      for (const filePath of sorted.slice(0, 6)) {
        const rawUrl = `https://raw.githubusercontent.com/${source}/HEAD/${filePath}`;
        const res = await fetch(rawUrl, {
          headers: { "User-Agent": "vidhak-yantra-mcp-hub" },
          signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) continue;
        const text = await res.text();
        if (!text.trim()) continue;
        const fm = parseSkillMdFrontmatter(text);
        const dirSlug = (filePath.split("/").slice(-2, -1)[0] || "").toLowerCase();
        if (
          fm.name?.toLowerCase() === lowerId ||
          dirSlug === lowerId ||
          lowerId.endsWith(dirSlug) ||
          sorted.length === 1
        ) {
          resolvedRawUrl = rawUrl;
          markdown = text;
          break;
        }
      }
    }
  }

  if (!resolvedRawUrl || !markdown) {
    throw new Error(`Could not locate SKILL.md for ${source}/${skillId} on GitHub`);
  }
  const parsed = parseSkillMdFrontmatter(markdown);
  return {
    source,
    skillId,
    name: parsed.name || skillId,
    description: parsed.description || "",
    rawUrl: resolvedRawUrl,
    cliCommand: `npx skills add ${source} --skill ${skillId}`,
    markdown,
    instructions: parsed.body || markdown,
  };
}

async function handleMcpServer(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (request.method === "DELETE") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const authCtx = await getAuthContext(request, env);
  if (!authCtx.authorized) {
    const url = new URL(request.url);
    const baseOrigin = resolveBaseOrigin(url, env);
    return jsonResponse(
      { error: "unauthorized", error_description: "Valid Bearer token required" },
      401,
      {
        "WWW-Authenticate": `Bearer realm="mcp-hub", resource_metadata="${baseOrigin}/.well-known/oauth-protected-resource"`,
      },
    );
  }

  if (request.method === "GET") {
    return jsonResponse({
      name: "vidhak-yantra-mcp-hub",
      protocol: "MCP Streamable HTTP (JSON-RPC 2.0)",
      endpoint: "/yantra/mcp",
      status: "ready",
    });
  }

  if (request.method !== "POST") {
    return jsonRpcError(null, -32601, "Method not allowed", 405);
  }

  let lastId = null;
  try {
    const body = await request.json();
    const { id, method, params } = body;
    lastId = id ?? null;

    if (method === "initialize") {
      const sessionId = request.headers.get("Mcp-Session-Id") || crypto.randomUUID();
      const origin = resolveBaseOrigin(new URL(request.url), env);
      return jsonRpcSuccess(
        id,
        {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: {
            name: "vidhak-yantra-mcp-hub",
            version: "0.1.0",
            icons: [
              {
                src: `${origin}/android-chrome-512x512.png`,
                mimeType: "image/png",
                sizes: ["512x512"],
              },
              {
                src: `${origin}/android-chrome-192x192.png`,
                mimeType: "image/png",
                sizes: ["192x192"],
              },
              {
                src: `${origin}/apple-touch-icon.png`,
                mimeType: "image/png",
                sizes: ["180x180"],
              },
            ],
          },
          instructions:
            "Vidhak Yantra MCP Hub: Start with `hub_route_tool` or `hub_search_tools` to locate saved tools, built-in connectors, or aggregators (Composio, Zapier, Pipedream) along with recommended skill tiers (`low`, `weak`, `high`, `max`). For multi-step, unfamiliar, or specialized tasks, consider calling `hub_search_skills_sh` (then `hub_load_skill_sh` on relevant matches) to apply task-related SKILL.md guidelines while working for better results. If any tool returns `isError: true`, follow `Next step:` or `_agentGuidance` to self-heal without stopping.",
        },
        { "Mcp-Session-Id": sessionId },
      );
    }

    if (method === "notifications/initialized") {
      return new Response(null, { status: 202, headers: CORS_HEADERS });
    }

    if (method === "ping") {
      return jsonRpcSuccess(id, {});
    }

    if (method === "tools/list") {
      const tools = [...HUB_TOOLS];
      if (authCtx.userSub && getTidbConfig(env).enabled) {
        tools.push(
          {
            name: "hub_list_saved_servers",
            description:
              "List your saved MCP servers and discover their tools using your stored credentials.",
            inputSchema: { type: "object", properties: {} },
          },
          {
            name: "hub_call_saved_tool",
            description:
              "Invoke a tool on one of your saved MCP servers without passing raw credentials.",
            inputSchema: {
              type: "object",
              required: ["serverId", "toolName"],
              properties: {
                serverId: { type: "string", description: "Saved MCP server ID or slug" },
                toolName: { type: "string", description: "Name of the tool to invoke" },
                arguments: { type: "object", description: "JSON arguments for the tool" },
              },
            },
          },
          {
            name: "hub_sync_saved_server",
            description:
              "Connect to one of your saved MCP servers and index all of its tools into Yantra's TiDB tool index for fast search across 2,000+ tools.",
            inputSchema: {
              type: "object",
              required: ["serverId"],
              properties: {
                serverId: { type: "string", description: "Saved MCP server ID or slug" },
              },
            },
          },
          {
            name: "hub_search_tools",
            description:
              "Search across all indexed tools from your saved MCP servers (supports 2,000+ tools without bloating tools/list) and return matching tool schemas for hub_call_saved_tool.",
            inputSchema: {
              type: "object",
              properties: {
                query: {
                  type: "string",
                  description: "Keyword to match tool name, description, or server name",
                },
                serverId: { type: "string", description: "Optional saved server ID to filter" },
                limit: {
                  type: "number",
                  description: "Max matching tools to return (default 10, max 30)",
                },
              },
            },
          },
          {
            name: "hub_connect_service",
            description:
              "Directly connect, save, and index any MCP server—including aggregators (Composio, Zapier), OAuth apps (GitHub), catalog services, or custom URLs—into your Yantra account. Returns a one-click connect link if credentials or endpoint setup are required.",
            inputSchema: {
              type: "object",
              properties: {
                slug: {
                  type: "string",
                  description:
                    "Catalog slug (e.g. 'composio-mcp', 'zapier-mcp', 'github-remote-mcp', 'telegram-bot', 'bluesky-mcp', 'notion-mcp', 'supabase-mcp')",
                },
                url: {
                  type: "string",
                  description: "Remote MCP endpoint URL (optional if slug is in catalog)",
                },
                name: { type: "string", description: "Display name for the connection" },
                transport: {
                  type: "string",
                  description: "streamable-http or sse (default streamable-http)",
                },
                authType: { type: "string", description: "none, bearer, or custom-headers" },
                bearerToken: {
                  type: "string",
                  description: "Optional Bearer token / API key / Telegram Bot token",
                },
                customHeaders: { type: "object", description: "Optional custom HTTP headers" },
              },
            },
          },
          {
            name: "hub_reauthorize_service",
            description:
              "Reauthorize or update credentials for any MCP server (including GitHub, Telegram Bot, aggregators like Composio/Zapier, or saved custom MCPs). Updates credentials immediately if provided, or returns a pre-filled one-click reauthorize link.",
            inputSchema: {
              type: "object",
              properties: {
                serverId: {
                  type: "string",
                  description:
                    "Saved MCP server ID or slug (e.g. 'composio-mcp', 'github-mcp', 'srv-...')",
                },
                slug: {
                  type: "string",
                  description:
                    "Catalog slug (e.g. 'composio-mcp', 'zapier-mcp', 'github-remote-mcp', 'telegram-bot')",
                },
                url: { type: "string", description: "Optional updated remote MCP endpoint URL" },
                name: { type: "string", description: "Optional updated display name" },
                transport: { type: "string", description: "streamable-http or sse" },
                authType: { type: "string", description: "none, bearer, or custom-headers" },
                bearerToken: {
                  type: "string",
                  description: "Optional new Bearer token / API key / Telegram Bot token",
                },
                customHeaders: {
                  type: "object",
                  description: "Optional updated custom HTTP headers",
                },
                returnTo: {
                  type: "string",
                  description: "Optional /yantra return path for OAuth flows (default /yantra)",
                },
              },
            },
          },
          {
            name: "hub_remove_server",
            description:
              "Remove a saved MCP server and its indexed tools from your Yantra account.",
            inputSchema: {
              type: "object",
              required: ["serverId"],
              properties: {
                serverId: { type: "string", description: "Saved MCP server ID or slug" },
              },
            },
          },
        );
      }
      return jsonRpcSuccess(id, { tools });
    }

    if (method === "tools/call") {
      const toolName = String(params?.name ?? "").trim();
      const args = normalizeWorkerToolArgs(params?.arguments);

      if (
        toolName === "hub_add_skill" ||
        toolName === "hub_list_skills" ||
        toolName === "hub_remove_skill" ||
        toolName === "env_list" ||
        toolName === "env_get" ||
        toolName === "hub_search_skills_sh" ||
        toolName === "hub_load_skill_sh" ||
        toolName === "hub_route_tool" ||
        toolName === "hub_search_registry" ||
        toolName === "hub_list_catalog" ||
        toolName === "hub_connect_and_list_tools" ||
        toolName === "hub_call_remote_tool" ||
        toolName === "hub_list_saved_servers" ||
        toolName === "hub_call_saved_tool" ||
        toolName === "hub_sync_saved_server" ||
        toolName === "hub_search_tools" ||
        toolName === "hub_connect_service" ||
        toolName === "hub_reauthorize_service" ||
        toolName === "hub_remove_server"
      ) {
        try {
          if (toolName === "hub_add_skill") {
            if (!authCtx.userSub) throw new Error("OAuth user session required");
            const name = String(args.name ?? "").trim();
            const instructions = String(args.instructions ?? "").trim();
            if (!name || !instructions) throw new Error("name and instructions are required");
            const attachedMcps = Array.isArray(args.attachedMcps)
              ? args.attachedMcps
              : args.serverId || args.slug || args.url || Array.isArray(args.toolNames)
                ? [
                    {
                      serverId: args.serverId ? String(args.serverId) : undefined,
                      slug: args.slug ? String(args.slug) : undefined,
                      url: args.url ? String(args.url) : undefined,
                      toolNames: Array.isArray(args.toolNames)
                        ? args.toolNames.map((t) => String(t))
                        : undefined,
                    },
                  ]
                : [];
            const skill = await upsertUserSkillInTidb(env, authCtx.userSub, {
              id: args.id ? String(args.id) : undefined,
              name,
              description: args.description ? String(args.description) : "",
              instructions,
              tier: args.tier,
              attachedMcps,
            });
            return jsonRpcSuccess(id, {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(
                    { saved: true, independent: skill.attachedMcps.length === 0, skill },
                    null,
                    2,
                  ),
                },
              ],
            });
          }

          if (toolName === "hub_list_skills") {
            if (!authCtx.userSub) throw new Error("OAuth user session required");
            const all = await listUserSkillsInTidb(env, authCtx.userSub);
            const standaloneOnly = args.standaloneOnly === true;
            const filtered = standaloneOnly
              ? all.filter((s) => !s.attachedMcps || s.attachedMcps.length === 0)
              : args.serverId || args.url || args.toolName || args.query
                ? (() => {
                    const matched = matchWorkerSkillsForContext(all, {
                      serverId: args.serverId ? String(args.serverId) : undefined,
                      url: args.url ? String(args.url) : undefined,
                      toolName: args.toolName ? String(args.toolName) : undefined,
                      query: args.query ? String(args.query) : undefined,
                    });
                    return [...matched.attached, ...matched.independent];
                  })()
                : all;
            return jsonRpcSuccess(id, {
              content: [
                {
                  type: "text",
                  text: JSON.stringify({ count: filtered.length, skills: filtered }, null, 2),
                },
              ],
            });
          }

          if (toolName === "hub_remove_skill") {
            if (!authCtx.userSub) throw new Error("OAuth user session required");
            const idOrName = String(args.idOrName ?? "").trim();
            if (!idOrName) throw new Error("idOrName is required");
            const removed = await deleteUserSkillInTidb(env, authCtx.userSub, idOrName);
            return jsonRpcSuccess(id, {
              content: [{ type: "text", text: JSON.stringify({ removed, idOrName }, null, 2) }],
            });
          }

          if (toolName === "env_list") {
            if (!authCtx.userSub) throw new Error("OAuth user session required");
            const all = await listUserEnvFiles(env, authCtx.userSub);
            const wanted = String(args.project ?? "")
              .trim()
              .toLowerCase();
            const files = wanted ? all.filter((f) => f.project.toLowerCase() === wanted) : all;
            return jsonRpcSuccess(id, {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(
                    {
                      count: files.length,
                      files,
                      nextStep: "Call env_get with an id to read one file's contents.",
                    },
                    null,
                    2,
                  ),
                },
              ],
            });
          }

          if (toolName === "env_get") {
            if (!authCtx.userSub) throw new Error("OAuth user session required");
            const envFileId = String(args.id ?? "").trim();
            if (!envFileId) throw new Error("id is required");
            const file = await readUserEnvFile(env, authCtx.userSub, envFileId);
            if (!file) throw new Error(`Env file not found: ${envFileId}`);
            if (file.unreadable) throw new Error(ENV_UNREADABLE_ERROR);
            // The read is logged so the owner can see that an agent opened a
            // file. The values are never in the log line: only which file, by
            // whom, how large, and when.
            console.log(
              JSON.stringify({
                event: "env_get",
                userSub: authCtx.userSub,
                id: file.id,
                project: file.project,
                filename: file.filename,
                bytes: file.bytes,
                at: Date.now(),
              }),
            );
            return jsonRpcSuccess(id, {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(
                    {
                      id: file.id,
                      project: file.project,
                      filename: file.filename,
                      bytes: file.bytes,
                      updatedAt: file.updatedAt,
                      content: file.content,
                    },
                    null,
                    2,
                  ),
                },
              ],
            });
          }

          if (toolName === "hub_search_skills_sh") {
            const query = String(args.query ?? "").trim();
            const limit = Number(args.limit ?? 10) || 10;
            const result = await searchSkillsShInWorker(query, limit, env);
            return jsonRpcSuccess(id, {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(
                    {
                      ok: true,
                      ...result,
                      nextStep:
                        "Call `hub_load_skill_sh` with `source` and `skillId` to fetch full SKILL.md instructions.",
                    },
                    null,
                    2,
                  ),
                },
              ],
            });
          }

          if (toolName === "hub_load_skill_sh") {
            const source = String(args.source ?? "").trim();
            const skillId = String(args.skillId ?? "").trim();
            const loaded = await loadSkillsShMarkdownInWorker(source, skillId);
            let savedSkill = null;
            if (args.saveToWorkspace === true && authCtx.userSub && getTidbConfig(env).enabled) {
              savedSkill = await upsertUserSkillInTidb(env, authCtx.userSub, {
                name: loaded.name,
                description: loaded.description || `Imported from skills.sh (${source}/${skillId})`,
                instructions: loaded.instructions,
                tier: normalizeSkillTier(args.tier),
                attachedMcps: [],
              });
            }
            return jsonRpcSuccess(id, {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(
                    { ok: true, ...loaded, ...(savedSkill ? { savedSkill } : {}) },
                    null,
                    2,
                  ),
                },
              ],
            });
          }

          if (toolName === "hub_route_tool") {
            const query = String(args.query || "").trim();
            if (!query) throw new Error("query is required");
            const tokens = query
              .toLowerCase()
              .split(/[^a-z0-9_]+/)
              .filter((t) => t.length >= 2);
            const builtinMatches = [
              ...GITHUB_TOOLS,
              ...TELEGRAM_TOOLS,
              ...BLOGGER_TOOLS,
              ...GFORMS_TOOLS,
              ...GDOCS_TOOLS,
              ...GAPPSSCRIPT_TOOLS,
              ...GSHEETS_TOOLS,
              ...GSLIDES_TOOLS,
              ...UNSPLASH_TOOLS,
              ...WIKIMEDIA_TOOLS,
            ]
              .filter((t) => {
                const hay = `${t.name} ${t.description || ""}`.toLowerCase();
                return hay.includes(query.toLowerCase()) || tokens.some((tok) => hay.includes(tok));
              })
              .slice(0, 5)
              .map((t) => ({ name: t.name, description: t.description, source: "builtin" }));
            const catalogMatches = MCP_CATALOG.filter((c) => {
              const hay = `${c.slug} ${c.name} ${c.category} ${c.description}`.toLowerCase();
              return hay.includes(query.toLowerCase()) || tokens.some((tok) => hay.includes(tok));
            }).slice(0, 5);
            let savedMatches = [];
            if (authCtx.userSub && getTidbConfig(env).enabled) {
              savedMatches = await searchUserToolsInTidb(env, authCtx.userSub, query, "", 5).catch(
                () => [],
              );
            }
            const aggregators = MCP_CATALOG.filter((c) => c.category === "Aggregator").map((a) => ({
              slug: a.slug,
              name: a.name,
              defaultUrl: a.defaultUrl,
              authHint: a.authHint,
            }));
            const routeArgs = normalizeWorkerToolArgs(args.arguments);
            const shouldSearchSkills = isComplexTaskText(query) && query.length >= 2;
            const [savedSkills, registrySkills] = await Promise.all([
              authCtx.userSub && getTidbConfig(env).enabled
                ? listUserSkillsInTidb(env, authCtx.userSub)
                    .then((allSkills) => {
                      const matched = matchWorkerSkillsForContext(allSkills, { query });
                      return [...matched.attached, ...matched.independent];
                    })
                    .catch(() => [])
                : Promise.resolve([]),
              shouldSearchSkills
                ? searchSkillsShInWorker(query, 5, env)
                    .then((r) => r.skills || [])
                    .catch(() => [])
                : Promise.resolve([]),
            ]);
            const guidance = buildWorkerAgentGuidance({
              intent: query,
              toolName,
              matchedCatalog: catalogMatches.length > 0 ? catalogMatches : aggregators,
              hasSkillMatches: registrySkills.length > 0,
              skillSearchPerformed: shouldSearchSkills,
            });
            if (args.execute === true && savedMatches.length === 1 && authCtx.userSub) {
              const target = savedMatches[0];
              const saved = await listUserSavedMcps(env, authCtx.userSub);
              const match = saved.find((s) => s.id === target.serverId);
              if (match) {
                const { result: rawRes } = await withGithubSavedMcp(
                  env,
                  authCtx.userSub,
                  match,
                  (current) =>
                    callRemoteMcpToolWithSession(
                      {
                        url: current.url,
                        transport: current.transport,
                        authType: current.authType,
                        bearerToken: resolveEffectiveBearerToken(current),
                        customHeaders: current.customHeaders,
                        sessionId: current.sessionId || undefined,
                      },
                      target.toolName,
                      routeArgs,
                      async (nextSessionId) => {
                        await upsertUserSavedMcp(
                          env,
                          { sub: authCtx.userSub, email: "" },
                          { ...current, sessionId: nextSessionId },
                        ).catch(() => {});
                      },
                    ),
                );
                return jsonRpcSuccess(id, {
                  content: [
                    {
                      type: "text",
                      text: JSON.stringify(
                        {
                          routedTo: { serverId: match.id, toolName: target.toolName },
                          result: rawRes,
                          _agentGuidance: guidance,
                        },
                        null,
                        2,
                      ),
                    },
                  ],
                });
              }
            }
            return jsonRpcSuccess(id, {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(
                    {
                      query,
                      savedTools: savedMatches,
                      builtinTools: builtinMatches,
                      catalogMatches,
                      aggregatorFallbacks: aggregators,
                      matchedSkills: savedSkills,
                      skillsShMatches: registrySkills,
                      _agentGuidance: guidance,
                    },
                    null,
                    2,
                  ),
                },
              ],
            });
          }

          if (toolName === "hub_search_registry") {
            const regRes = await searchOfficialMcpRegistry({
              query: args.query,
              limit: args.limit,
              cursor: args.cursor,
            });
            return jsonRpcSuccess(id, {
              content: [{ type: "text", text: JSON.stringify(regRes, null, 2) }],
            });
          }

          if (toolName === "hub_list_catalog") {
            const catalog = await getMergedCatalog(env, authCtx.userSub);
            return jsonRpcSuccess(id, {
              content: [
                {
                  type: "text",
                  text: JSON.stringify({ catalog, directories: MCP_DIRECTORIES }, null, 2),
                },
              ],
            });
          }

          if (toolName === "hub_connect_and_list_tools") {
            const url = String(args.url ?? "").trim();
            if (!url) throw new Error("url is required");
            const transport = args.transport === "sse" ? "sse" : "streamable-http";
            const bearerToken = args.bearerToken ? String(args.bearerToken) : undefined;
            const info = await connectRemoteMcp({
              url,
              transport,
              authType: bearerToken ? "bearer" : "none",
              bearerToken,
            });
            let attachedSkills = [];
            if (authCtx.userSub && getTidbConfig(env).enabled) {
              const allSkills = await listUserSkillsInTidb(env, authCtx.userSub).catch(() => []);
              attachedSkills = matchWorkerSkillsForContext(allSkills, { url }).attached;
            }
            const guidance = buildWorkerAgentGuidance({
              intent: info?.serverInfo?.name || url,
              toolName,
            });
            return jsonRpcSuccess(id, {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(
                    {
                      ...info,
                      ...(attachedSkills.length > 0
                        ? { _attachedSkills: attachedSkills }
                        : {
                            _skillSuggestion:
                              "Optional: for multi-step or specialized tasks with this server, call hub_search_skills_sh, then hub_load_skill_sh on relevant matches, and apply their SKILL.md guidelines while working.",
                          }),
                      _agentGuidance: guidance,
                    },
                    null,
                    2,
                  ),
                },
              ],
            });
          }

          if (toolName === "hub_call_remote_tool") {
            const url = String(args.url ?? "").trim();
            const remoteTool = String(args.toolName ?? "").trim();
            if (!url || !remoteTool) throw new Error("url and toolName are required");
            const remoteArgs = args.arguments ?? {};
            const transport = args.transport === "sse" ? "sse" : "streamable-http";
            const sessionId = args.sessionId ? String(args.sessionId) : undefined;
            const bearerToken = args.bearerToken ? String(args.bearerToken) : undefined;
            const rawRes = await callRemoteMcpToolWithSession(
              {
                url,
                transport,
                authType: bearerToken ? "bearer" : "none",
                bearerToken,
                sessionId,
              },
              remoteTool,
              remoteArgs,
            );
            const res = enrichRemoteToolResult(rawRes, inferServiceMeta(url), env, toolName);
            let skillNotes = {};
            if (authCtx.userSub && getTidbConfig(env).enabled) {
              const allSkills = await listUserSkillsInTidb(env, authCtx.userSub).catch(() => []);
              const sm = matchWorkerSkillsForContext(allSkills, {
                url,
                toolName: remoteTool,
                query: remoteTool,
              });
              if (sm.attached.length > 0 || sm.independent.length > 0) {
                skillNotes = {
                  ...(sm.attached.length > 0 ? { _attachedSkills: sm.attached } : {}),
                  ...(sm.independent.length > 0
                    ? { _suggestedIndependentSkills: sm.independent }
                    : {}),
                };
              }
            }
            const payloadObj =
              Object.keys(skillNotes).length > 0 && res && typeof res === "object"
                ? { ...res, ...skillNotes }
                : res;
            return jsonRpcSuccess(id, {
              content: [{ type: "text", text: JSON.stringify(payloadObj, null, 2) }],
              ...(res?.isError ? { isError: true } : {}),
            });
          }

          if (toolName === "hub_list_saved_servers") {
            if (!authCtx.userSub) throw new Error("OAuth user session required");
            const saved = await listUserSavedMcps(env, authCtx.userSub);
            const summary = saved.map(
              ({
                id: sid,
                slug,
                name,
                url,
                transport,
                authType,
                bearerToken,
                apiKey,
                refreshToken,
                tokenEndpoint,
                customHeaders,
              }) => {
                const hasOAuth = Boolean(
                  String(refreshToken || "").trim() ||
                    (authType === "oauth" && String(bearerToken || "").trim()) ||
                    (String(tokenEndpoint || "").trim() && String(bearerToken || "").trim()),
                );
                const hasApiKey = Boolean(
                  String(apiKey || "").trim() ||
                    (authType === "bearer" && String(bearerToken || "").trim()),
                );
                return {
                  id: sid,
                  slug,
                  name,
                  url,
                  transport,
                  authType,
                  hasCredentials: Boolean(
                    hasOAuth ||
                      hasApiKey ||
                      (customHeaders && Object.keys(customHeaders).length > 0),
                  ),
                  hasOAuth,
                  hasApiKey,
                };
              },
            );
            return jsonRpcSuccess(id, {
              content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
            });
          }

          if (toolName === "hub_sync_saved_server") {
            if (!authCtx.userSub) throw new Error("OAuth user session required");
            const targetKey = String(args.serverId ?? "").trim();
            if (!targetKey) throw new Error("serverId is required");
            const saved = await listUserSavedMcps(env, authCtx.userSub);
            const match = saved.find((s) => s.id === targetKey || s.slug === targetKey);
            if (!match) throw new Error(`Saved server not found: ${targetKey}`);
            const { server: activeServer, result: info } = await withGithubSavedMcp(
              env,
              authCtx.userSub,
              match,
              (current) =>
                connectSavedOrRemoteMcp(
                  {
                    url: current.url,
                    transport: current.transport,
                    authType: current.authType,
                    bearerToken: resolveEffectiveBearerToken(current),
                    customHeaders: current.customHeaders,
                  },
                  current,
                  env,
                ),
            );
            if (info.sessionId && info.sessionId !== activeServer.sessionId) {
              await upsertUserSavedMcp(
                env,
                { sub: authCtx.userSub, email: "" },
                { ...activeServer, sessionId: info.sessionId },
              ).catch(() => {});
            }
            const indexedCount = await syncServerToolsToTidb(
              env,
              authCtx.userSub,
              activeServer,
              info.tools || [],
            );
            return jsonRpcSuccess(id, {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(
                    {
                      serverId: activeServer.id,
                      name: activeServer.name,
                      indexedTools: indexedCount,
                      sampleTools: (info.tools || []).slice(0, 10).map((t) => t.name),
                    },
                    null,
                    2,
                  ),
                },
              ],
            });
          }

          if (toolName === "hub_search_tools") {
            if (!authCtx.userSub) throw new Error("OAuth user session required");
            const matches = await searchUserToolsInTidb(
              env,
              authCtx.userSub,
              args.query,
              args.serverId,
              args.limit,
            );
            let nextStep;
            if (matches.length === 0) {
              const qMeta = args.query ? inferServiceMeta(args.query) : null;
              if (qMeta) {
                nextStep = `${qMeta.name} has 0 indexed tools. Call \`hub_connect_service\` with \`slug: "${qMeta.slug}"\` to connect it or get a one-click connect link (or \`hub_sync_saved_server\` if already saved).`;
              } else {
                nextStep =
                  "No matching indexed tools found. Call `hub_list_saved_servers` to check connected servers or `hub_connect_service` to connect a new MCP or aggregator.";
              }
            }
            const guidance = buildWorkerAgentGuidance({
              intent: String(args.query || ""),
              toolName,
              matchedCatalog:
                matches.length === 0 && args.query
                  ? MCP_CATALOG.filter((c) =>
                      `${c.slug} ${c.name} ${c.description}`
                        .toLowerCase()
                        .includes(String(args.query).toLowerCase()),
                    ).slice(0, 3)
                  : [],
            });
            return jsonRpcSuccess(id, {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(
                    {
                      count: matches.length,
                      tools: matches,
                      ...(nextStep ? { nextStep } : {}),
                      _agentGuidance: guidance,
                    },
                    null,
                    2,
                  ),
                },
              ],
            });
          }

          if (toolName === "hub_connect_service") {
            if (!authCtx.userSub) throw new Error("OAuth user session required");
            const rawSlug = String(args.slug || "")
              .trim()
              .toLowerCase();
            const cat = MCP_CATALOG.find(
              (c) =>
                c.slug === rawSlug ||
                (args.name && c.name.toLowerCase() === String(args.name).trim().toLowerCase()),
            );
            const isTelegramBot =
              (rawSlug === "telegram-bot" || rawSlug === "telegram") && !args.url;
            if (isTelegramBot) {
              const botToken = String(args.bearerToken || "").trim();
              const connectUrl = buildServiceConnectUrl(env, {
                slug: "telegram-bot",
                name: "Telegram Bot",
                url: "https://api.telegram.org",
                authType: "bearer",
              });
              if (!botToken) {
                return jsonRpcSuccess(id, {
                  content: [
                    {
                      type: "text",
                      text: JSON.stringify(
                        {
                          connected: false,
                          requiresAuth: true,
                          slug: "telegram-bot",
                          connectUrl,
                          message: `Open ${connectUrl} to connect your Telegram @BotFather token directly.`,
                        },
                        null,
                        2,
                      ),
                    },
                  ],
                });
              }
              const bot = await callTelegramApi(botToken, "getMe");
              const srvId = await upsertUserSavedMcp(
                env,
                { sub: authCtx.userSub, email: "" },
                {
                  id: `srv-telegram-bot-${authCtx.userSub}`,
                  slug: "telegram-bot",
                  name: args.name || `Telegram Bot (@${bot.username || bot.first_name || "bot"})`,
                  url: "https://api.telegram.org",
                  transport: "streamable-http",
                  authType: "bearer",
                  bearerToken: botToken,
                },
              );
              return jsonRpcSuccess(id, {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify(
                      { connected: true, serverId: srvId, slug: "telegram-bot", bot },
                      null,
                      2,
                    ),
                  },
                ],
              });
            }

            const url = String(args.url || cat?.defaultUrl || "").trim();
            const name = String(args.name || cat?.name || rawSlug || "MCP Server").trim();
            const slug =
              rawSlug ||
              cat?.slug ||
              name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, "");
            const transport = String(args.transport || cat?.transport || "streamable-http").trim();
            const bearerToken = String(args.bearerToken || "").trim();
            const customHeaders =
              args.customHeaders && typeof args.customHeaders === "object"
                ? args.customHeaders
                : undefined;
            const weirMatched = isWeirMcpUrl(url);
            const authType = String(
              args.authType ||
                (bearerToken
                  ? "bearer"
                  : customHeaders
                    ? "custom-headers"
                    : cat?.authType || (weirMatched ? "oauth" : "none")),
            ).trim();
            const isGithubSlug =
              slug === "github-remote-mcp" || slug === "github-mcp" || slug === "github";
            if (isGithubSlug && !bearerToken) {
              const { oauthConfigured, connectUrl: ghUrl } = getGithubConnectInfo(env, "/yantra");
              return jsonRpcSuccess(id, {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify(
                      {
                        connected: false,
                        requiresAuth: true,
                        slug: "github-remote-mcp",
                        name: "GitHub",
                        oauthConfigured,
                        connectUrl: ghUrl,
                        reauthorizeUrl: oauthConfigured ? `${ghUrl}&reauthorize=1` : ghUrl,
                        authHint: cat?.authHint || "GitHub OAuth or Personal Access Token",
                        message: `Open ${ghUrl} to connect GitHub directly in one click.`,
                      },
                      null,
                      2,
                    ),
                  },
                ],
              });
            }

            const isPlaceholderUrl = !url || /your-[a-z0-9-]+|example\.com/i.test(url);
            const aggMeta = getAggregatorMeta(slug, url);
            const connectUrl = buildServiceConnectUrl(env, {
              slug,
              name,
              url: isPlaceholderUrl ? "" : url,
              transport,
              authType,
            });
            const supportsOAuth =
              !isPlaceholderUrl &&
              (authType === "oauth" ||
                weirMatched ||
                String(cat?.authHint || "")
                  .toLowerCase()
                  .includes("oauth"));
            const oauthUrl = supportsOAuth
              ? buildWorkerMcpOAuthStartUrl(env, { slug, name, url, transport })
              : undefined;

            if (!isPlaceholderUrl && !bearerToken && !customHeaders && authCtx.userSub) {
              const savedForConnect = await listUserSavedMcps(env, authCtx.userSub).catch(() => []);
              const normalizedTarget = normalizeWorkerMcpUrl(url).toLowerCase();
              const existingMatch = savedForConnect.find(
                (s) =>
                  (s.slug === slug ||
                    normalizeWorkerMcpUrl(s.url).toLowerCase() === normalizedTarget) &&
                  Boolean(
                    String(s.bearerToken || "").trim() ||
                      String(s.apiKey || "").trim() ||
                      String(s.refreshToken || "").trim() ||
                      (s.customHeaders && Object.keys(s.customHeaders).length > 0),
                  ),
              );
              if (existingMatch) {
                const { server: activeServer, result: info } = await withGithubSavedMcp(
                  env,
                  authCtx.userSub,
                  existingMatch,
                  (current) =>
                    connectSavedOrRemoteMcp(
                      {
                        url: current.url,
                        transport: current.transport,
                        authType: current.authType,
                        bearerToken: resolveEffectiveBearerToken(current),
                        customHeaders: current.customHeaders,
                      },
                      current,
                      env,
                    ),
                );
                if (info.sessionId && info.sessionId !== activeServer.sessionId) {
                  await upsertUserSavedMcp(
                    env,
                    { sub: authCtx.userSub, email: "" },
                    { ...activeServer, sessionId: info.sessionId },
                  ).catch(() => {});
                }
                const indexedTools = await syncServerToolsToTidb(
                  env,
                  authCtx.userSub,
                  activeServer,
                  info.tools || [],
                );
                return jsonRpcSuccess(id, {
                  content: [
                    {
                      type: "text",
                      text: JSON.stringify(
                        {
                          connected: true,
                          reusedSavedCredentials: true,
                          serverId: activeServer.id,
                          slug: activeServer.slug,
                          name: activeServer.name,
                          url: activeServer.url,
                          indexedTools,
                          sampleTools: (info.tools || []).slice(0, 10).map((tool) => tool.name),
                        },
                        null,
                        2,
                      ),
                    },
                  ],
                });
              }
            }

            if (
              isPlaceholderUrl ||
              ((authType === "bearer" || authType === "oauth") && !bearerToken)
            ) {
              return jsonRpcSuccess(id, {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify(
                      {
                        connected: false,
                        requiresAuth: true,
                        slug,
                        name,
                        ...(aggMeta.isAggregator
                          ? { isAggregator: true, providerSetupUrl: aggMeta.providerSetupUrl }
                          : {}),
                        ...(oauthUrl ? { oauthUrl } : {}),
                        connectUrl,
                        authHint: cat?.authHint || "Enter endpoint URL and credentials",
                        message: oauthUrl
                          ? `Open ${oauthUrl} to connect ${name} via one-click OAuth, or open ${connectUrl} to enter a scoped API token.`
                          : aggMeta.isAggregator
                            ? `Open ${connectUrl} to connect ${name} directly in one click (get your endpoint/key at ${aggMeta.providerSetupUrl}).`
                            : `Open ${connectUrl} to connect ${name} directly in one click.`,
                      },
                      null,
                      2,
                    ),
                  },
                ],
              });
            }

            try {
              const { url: resolvedUrl, info } = await probeRemoteMcp(url, {
                transport,
                authType,
                bearerToken,
                customHeaders,
              });
              const srvId = await upsertUserSavedMcp(
                env,
                { sub: authCtx.userSub, email: "" },
                {
                  id: `srv-${slug}-${authCtx.userSub}`.slice(0, 120),
                  slug,
                  name,
                  url: resolvedUrl,
                  transport,
                  authType,
                  bearerToken,
                  customHeaders,
                  sessionId: info.sessionId || "",
                },
              );
              const indexedTools = await syncServerToolsToTidb(
                env,
                authCtx.userSub,
                { id: srvId, slug, name },
                info.tools || [],
              );
              return jsonRpcSuccess(id, {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify(
                      {
                        connected: true,
                        serverId: srvId,
                        slug,
                        name,
                        url: resolvedUrl,
                        sessionPersisted: Boolean(info.sessionId),
                        indexedTools,
                        sampleTools: (info.tools || []).slice(0, 10).map((t) => t.name),
                      },
                      null,
                      2,
                    ),
                  },
                ],
              });
            } catch (connErr) {
              const errMsg = connErr instanceof Error ? connErr.message : String(connErr);
              if (isAuthFailureText(errMsg)) {
                return jsonRpcSuccess(id, {
                  content: [
                    {
                      type: "text",
                      text: JSON.stringify(
                        {
                          connected: false,
                          requiresAuth: true,
                          slug,
                          name,
                          connectUrl,
                          error: errMsg,
                          message: `${name} requires authentication. Open ${connectUrl} to connect directly.`,
                        },
                        null,
                        2,
                      ),
                    },
                  ],
                });
              }
              throw connErr;
            }
          }

          if (toolName === "hub_reauthorize_service") {
            if (!authCtx.userSub) throw new Error("OAuth user session required");
            const targetKey = String(args.serverId || args.slug || "").trim();
            const saved = await listUserSavedMcps(env, authCtx.userSub);
            const existing = targetKey
              ? saved.find(
                  (s) =>
                    s.id === targetKey ||
                    s.slug === targetKey ||
                    (s.name && s.name.toLowerCase() === targetKey.toLowerCase()),
                )
              : null;

            const rawSlug = String(args.slug || existing?.slug || targetKey || "")
              .trim()
              .toLowerCase();
            const cat = MCP_CATALOG.find(
              (c) =>
                c.slug === rawSlug ||
                (args.name && c.name.toLowerCase() === String(args.name).trim().toLowerCase()),
            );
            const isGithub =
              rawSlug === "github-remote-mcp" ||
              rawSlug === "github-mcp" ||
              rawSlug === "github" ||
              existing?.url?.includes("github");

            if (isGithub && !args.bearerToken) {
              const rawReturn = String(args.returnTo || "/yantra").trim();
              const safeReturn = rawReturn.startsWith("/yantra") ? rawReturn : "/yantra";
              const {
                oauthConfigured,
                connectUrl: ghUrl,
                portalUrl,
              } = getGithubConnectInfo(env, safeReturn);
              const reauthorizeUrl = oauthConfigured ? `${ghUrl}&reauthorize=1` : portalUrl;
              return jsonRpcSuccess(id, {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify(
                      {
                        reauthorize: true,
                        requiresAuth: true,
                        slug: existing?.slug || "github-remote-mcp",
                        name: existing?.name || "GitHub",
                        ...(existing ? { serverId: existing.id } : {}),
                        oauthConfigured,
                        connectUrl: ghUrl,
                        reauthorizeUrl,
                        message: oauthConfigured
                          ? `Open ${reauthorizeUrl} to reauthorize GitHub and refresh permissions.`
                          : `Open ${portalUrl} to update your GitHub credentials.`,
                      },
                      null,
                      2,
                    ),
                  },
                ],
              });
            }

            const isTelegram =
              rawSlug === "telegram-bot" ||
              rawSlug === "telegram" ||
              existing?.url?.includes("api.telegram.org");
            if (isTelegram) {
              const botToken = String(args.bearerToken || "").trim();
              const reauthorizeUrl = buildServiceConnectUrl(env, {
                slug: "telegram-bot",
                serverId: existing?.id,
                name: args.name || existing?.name || "Telegram Bot",
                url: "https://api.telegram.org",
                authType: "bearer",
                reauthorize: true,
              });
              if (!botToken) {
                return jsonRpcSuccess(id, {
                  content: [
                    {
                      type: "text",
                      text: JSON.stringify(
                        {
                          reauthorized: false,
                          reauthorize: true,
                          requiresAuth: true,
                          slug: "telegram-bot",
                          ...(existing ? { serverId: existing.id } : {}),
                          connectUrl: reauthorizeUrl,
                          reauthorizeUrl,
                          message: `Open ${reauthorizeUrl} to reauthorize your Telegram Bot token.`,
                        },
                        null,
                        2,
                      ),
                    },
                  ],
                });
              }
              const bot = await callTelegramApi(botToken, "getMe");
              const srvId = await upsertUserSavedMcp(
                env,
                { sub: authCtx.userSub, email: "" },
                {
                  id: existing?.id || `srv-telegram-bot-${authCtx.userSub}`,
                  slug: "telegram-bot",
                  name:
                    args.name ||
                    existing?.name ||
                    `Telegram Bot (@${bot.username || bot.first_name || "bot"})`,
                  url: "https://api.telegram.org",
                  transport: "streamable-http",
                  authType: "bearer",
                  bearerToken: botToken,
                },
              );
              return jsonRpcSuccess(id, {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify(
                      {
                        reauthorized: true,
                        connected: true,
                        serverId: srvId,
                        slug: "telegram-bot",
                        bot,
                      },
                      null,
                      2,
                    ),
                  },
                ],
              });
            }

            const url = String(args.url || existing?.url || cat?.defaultUrl || "").trim();
            const name = String(
              args.name || existing?.name || cat?.name || rawSlug || "MCP Server",
            ).trim();
            const slug =
              existing?.slug ||
              rawSlug ||
              cat?.slug ||
              name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, "");
            const transport = String(
              args.transport || existing?.transport || cat?.transport || "streamable-http",
            ).trim();
            const bearerToken = String(args.bearerToken || "").trim();
            const customHeaders =
              args.customHeaders && typeof args.customHeaders === "object"
                ? args.customHeaders
                : undefined;
            const authType = String(
              args.authType ||
                (bearerToken
                  ? "bearer"
                  : customHeaders
                    ? "custom-headers"
                    : existing?.authType || cat?.authType || "none"),
            ).trim();
            const isPlaceholderUrl = !url || /your-[a-z0-9-]+|example\.com/i.test(url);
            const aggMeta = getAggregatorMeta(slug, url);
            const reauthorizeUrl = buildServiceConnectUrl(env, {
              slug,
              serverId: existing?.id,
              name,
              url: isPlaceholderUrl ? "" : url,
              transport,
              authType,
              reauthorize: true,
            });
            const supportsOAuth =
              !isPlaceholderUrl &&
              (authType === "oauth" ||
                existing?.authType === "oauth" ||
                isWeirMcpUrl(url) ||
                String(cat?.authHint || "")
                  .toLowerCase()
                  .includes("oauth"));
            const oauthUrl = supportsOAuth
              ? buildWorkerMcpOAuthStartUrl(env, {
                  slug,
                  serverId: existing?.id,
                  name,
                  url,
                  transport,
                })
              : undefined;

            if (isPlaceholderUrl || (authType !== "none" && !bearerToken && !customHeaders)) {
              return jsonRpcSuccess(id, {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify(
                      {
                        reauthorized: false,
                        reauthorize: true,
                        requiresAuth: true,
                        ...(existing ? { serverId: existing.id } : {}),
                        slug,
                        name,
                        ...(aggMeta.isAggregator
                          ? { isAggregator: true, providerSetupUrl: aggMeta.providerSetupUrl }
                          : {}),
                        ...(oauthUrl ? { oauthUrl } : {}),
                        connectUrl: reauthorizeUrl,
                        reauthorizeUrl,
                        authHint: cat?.authHint || "Enter updated endpoint URL and credentials",
                        message: aggMeta.isAggregator
                          ? `Open ${reauthorizeUrl} to reauthorize ${name} in one click (manage endpoint/key at ${aggMeta.providerSetupUrl}).`
                          : `Open ${reauthorizeUrl} to reauthorize ${name} in one click.`,
                      },
                      null,
                      2,
                    ),
                  },
                ],
              });
            }

            const { url: resolvedUrl, info } = await probeRemoteMcp(url, {
              transport,
              authType,
              bearerToken,
              customHeaders,
            });
            const srvId = await upsertUserSavedMcp(
              env,
              { sub: authCtx.userSub, email: "" },
              {
                id: existing?.id || `srv-${slug}-${authCtx.userSub}`.slice(0, 120),
                slug,
                name,
                url: resolvedUrl,
                transport,
                authType,
                bearerToken,
                customHeaders,
                sessionId: info.sessionId || "",
              },
            );
            const indexedTools = await syncServerToolsToTidb(
              env,
              authCtx.userSub,
              { id: srvId, slug, name },
              info.tools || [],
            );
            return jsonRpcSuccess(id, {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(
                    {
                      reauthorized: true,
                      connected: true,
                      serverId: srvId,
                      slug,
                      name,
                      url: resolvedUrl,
                      sessionPersisted: Boolean(info.sessionId),
                      indexedTools,
                      sampleTools: (info.tools || []).slice(0, 10).map((t) => t.name),
                    },
                    null,
                    2,
                  ),
                },
              ],
            });
          }

          if (toolName === "hub_remove_server") {
            if (!authCtx.userSub) throw new Error("OAuth user session required");
            const targetKey = String(args.serverId ?? "").trim();
            if (!targetKey) throw new Error("serverId is required");
            const saved = await listUserSavedMcps(env, authCtx.userSub);
            const match = saved.find((s) => s.id === targetKey || s.slug === targetKey);
            if (!match) throw new Error(`Saved server not found: ${targetKey}`);
            await deleteUserSavedMcp(env, authCtx.userSub, match.id);
            return jsonRpcSuccess(id, {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(
                    { removed: true, serverId: match.id, slug: match.slug, name: match.name },
                    null,
                    2,
                  ),
                },
              ],
            });
          }

          if (toolName === "hub_call_saved_tool") {
            if (!authCtx.userSub) throw new Error("OAuth user session required");
            const targetKey = String(args.serverId ?? "").trim();
            const remoteTool = String(args.toolName ?? "").trim();
            if (!targetKey || !remoteTool) {
              throw new Error("serverId and toolName are required");
            }
            const saved = await listUserSavedMcps(env, authCtx.userSub);
            const match = saved.find((s) => s.id === targetKey || s.slug === targetKey);
            if (!match) {
              throw new Error(`Saved server not found: ${targetKey}`);
            }
            const remoteArgs = args.arguments ?? {};
            const svcMeta = inferServiceMeta(match.url, match);
            try {
              const rawRes = isBuiltinToolName(remoteTool)
                ? await executeBuiltinToolByName(
                    remoteTool,
                    remoteArgs,
                    env,
                    authCtx.userSub,
                    match.bearerToken,
                  )
                : (
                    await withGithubSavedMcp(env, authCtx.userSub, match, (current) =>
                      callRemoteMcpToolWithSession(
                        {
                          url: current.url,
                          transport: current.transport,
                          authType: current.authType,
                          bearerToken: resolveEffectiveBearerToken(current),
                          customHeaders: current.customHeaders,
                          sessionId: current.sessionId || undefined,
                        },
                        remoteTool,
                        remoteArgs,
                        async (nextSessionId) => {
                          await upsertUserSavedMcp(
                            env,
                            { sub: authCtx.userSub, email: "" },
                            { ...current, sessionId: nextSessionId },
                          ).catch(() => {});
                        },
                      ),
                    )
                  ).result;
              const res = enrichRemoteToolResult(rawRes, svcMeta, env, toolName);
              const allSkills = await listUserSkillsInTidb(env, authCtx.userSub).catch(() => []);
              const skillMatches = matchWorkerSkillsForContext(allSkills, {
                serverId: match.id,
                slug: match.slug,
                url: match.url,
                toolName: remoteTool,
                query: remoteTool,
              });
              const payloadObj =
                (skillMatches.attached.length > 0 || skillMatches.independent.length > 0) &&
                res &&
                typeof res === "object"
                  ? {
                      ...res,
                      ...(skillMatches.attached.length > 0
                        ? { _attachedSkills: skillMatches.attached }
                        : {}),
                      ...(skillMatches.independent.length > 0
                        ? { _suggestedIndependentSkills: skillMatches.independent }
                        : {}),
                    }
                  : res;
              return jsonRpcSuccess(id, {
                content: [{ type: "text", text: JSON.stringify(payloadObj, null, 2) }],
                ...(res?.isError ? { isError: true } : {}),
              });
            } catch (callErr) {
              const guided = formatHubToolError(callErr, toolName, args, env, authCtx, svcMeta);
              const errMsg = callErr instanceof Error ? callErr.message : String(callErr || "");
              let closestTools = [];
              if (/unknown|not found|invalid.*tool|-32601|-32602/i.test(errMsg)) {
                try {
                  const info = await connectRemoteMcp({
                    url: match.url,
                    transport: match.transport,
                    authType: match.authType,
                    bearerToken: match.bearerToken,
                    customHeaders: match.customHeaders,
                  });
                  closestTools = findClosestWorkerTools(remoteTool, info.tools || []);
                } catch {
                  // ignore discovery failure during error enrichment
                }
              }
              const guidance = buildWorkerAgentGuidance({
                intent: `${remoteTool} ${match.name || ""}`,
                toolName,
                errorText: errMsg,
                skillQuery: remoteTool,
              });
              const payloadText =
                closestTools.length > 0
                  ? `${guided}\nClosest tools on ${match.name}: ${JSON.stringify(closestTools)}\n_agentGuidance: ${JSON.stringify(guidance)}`
                  : `${guided}\n_agentGuidance: ${JSON.stringify(guidance)}`;
              return jsonRpcSuccess(id, {
                content: [{ type: "text", text: payloadText }],
                isError: true,
              });
            }
          }
        } catch (err) {
          const msg = formatHubToolError(err, toolName, args, env, authCtx);
          return jsonRpcSuccess(id, {
            content: [{ type: "text", text: msg }],
            isError: true,
          });
        }
      }

      if (toolName.startsWith("telegram_")) {
        try {
          const tgResult = await executeTelegramTool(toolName, args, env, authCtx.userSub);
          return jsonRpcSuccess(id, {
            content: [{ type: "text", text: JSON.stringify(tgResult, null, 2) }],
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return jsonRpcSuccess(id, {
            content: [{ type: "text", text: msg }],
            isError: true,
          });
        }
      }

      const googleToolExecutors = [
        ["gdocs_", executeGdocsTool],
        ["gappsscript_", executeGappsscriptTool],
        ["gsheets_", executeGsheetsTool],
        ["gslides_", executeGslidesTool],
      ];
      for (const [prefix, executor] of googleToolExecutors) {
        if (toolName.startsWith(prefix)) {
          try {
            const result = await executor(toolName, args, env, authCtx.userSub);
            return jsonRpcSuccess(id, {
              content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
            });
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            return jsonRpcSuccess(id, {
              content: [{ type: "text", text: msg }],
              isError: true,
            });
          }
        }
      }

      if (toolName.startsWith("wikimedia_")) {
        try {
          const wikiResult = await executeWikimediaTool(toolName, args);
          return jsonRpcSuccess(id, {
            content: [{ type: "text", text: JSON.stringify(wikiResult, null, 2) }],
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return jsonRpcSuccess(id, {
            content: [{ type: "text", text: msg }],
            isError: true,
          });
        }
      }

      if (toolName.startsWith("blogger_")) {
        try {
          const bResult = await executeBloggerTool(toolName, args, env, authCtx.userSub);
          return jsonRpcSuccess(id, {
            content: [{ type: "text", text: JSON.stringify(bResult, null, 2) }],
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return jsonRpcSuccess(id, {
            content: [{ type: "text", text: msg }],
            isError: true,
          });
        }
      }

      if (toolName.startsWith("gforms_")) {
        try {
          const gfResult = await executeGformsTool(toolName, args, env, authCtx.userSub);
          return jsonRpcSuccess(id, {
            content: [{ type: "text", text: JSON.stringify(gfResult, null, 2) }],
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return jsonRpcSuccess(id, {
            content: [{ type: "text", text: msg }],
            isError: true,
          });
        }
      }

      if (toolName.startsWith("unsplash_")) {
        try {
          const uResult = await executeUnsplashTool(toolName, args, env, authCtx.userSub);
          return jsonRpcSuccess(id, {
            content: [{ type: "text", text: JSON.stringify(uResult, null, 2) }],
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return jsonRpcSuccess(id, {
            content: [{ type: "text", text: msg }],
            isError: true,
          });
        }
      }

      if (toolName.startsWith("github_")) {
        let resolvedToken = "";
        try {
          if (toolName !== "github_reauthorize_link") {
            resolvedToken = await resolveGithubToken(args.token, env, authCtx.userSub);
          }
          const ghResult = await executeGithubTool(toolName, args, env, authCtx.userSub);
          return jsonRpcSuccess(id, {
            content: [{ type: "text", text: JSON.stringify(ghResult, null, 2) }],
          });
        } catch (err) {
          const msg = formatGithubToolError(err, Boolean(resolvedToken), env, toolName);
          return jsonRpcSuccess(id, {
            content: [{ type: "text", text: msg }],
            isError: true,
          });
        }
      }

      return jsonRpcError(id, -32601, `Unknown tool: ${toolName}`, 404);
    }

    return jsonRpcError(id, -32601, `Method not found: ${method}`, 404);
  } catch (err) {
    const status = lastId !== null && lastId !== undefined ? 200 : 500;
    return jsonRpcError(
      lastId,
      -32603,
      err instanceof Error ? err.message : "Internal MCP error",
      status,
    );
  }
}

function resolveBaseOrigin(url, env) {
  const configured = (env?.PUBLIC_ORIGIN || env?.APP_ORIGIN || "").trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      const pathname = parsed.pathname.replace(/\/+$/, "");
      const basePath = pathname.endsWith("/yantra") ? pathname : `${pathname}/yantra`;
      return `${parsed.origin}${basePath}`;
    } catch {
      // fall through to request origin
    }
  }
  return `${url.origin}/yantra`;
}

async function completeGoogleServiceOAuth(
  request,
  env,
  url,
  baseOrigin,
  secret,
  googleClientId,
  googleClientSecret,
  cfg,
) {
  const {
    expectedStateType,
    errorParam,
    connectedParam,
    slug,
    displayPrefix,
    apiUrl,
    fallbackPrefix,
  } = cfg;
  if (!(googleClientId && googleClientSecret)) {
    return jsonResponse({ error: "google_oauth_not_configured" }, 500);
  }
  const oauthError = url.searchParams.get("error");
  if (oauthError) {
    return Response.redirect(`${baseOrigin}?${errorParam}=${encodeURIComponent(oauthError)}`, 302);
  }
  const code = url.searchParams.get("code") || "";
  const stateToken = url.searchParams.get("state") || "";
  const statePayload = stateToken ? await verifyPayload(stateToken, secret) : null;
  if (!code || !statePayload || statePayload.type !== expectedStateType) {
    return Response.redirect(`${baseOrigin}?${errorParam}=invalid_state`, 302);
  }

  const callbackUri = `${baseOrigin}/api/oauth/google/callback`;
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: googleClientId,
      client_secret: googleClientSecret,
      redirect_uri: callbackUri,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) {
    return Response.redirect(`${baseOrigin}?${errorParam}=token_exchange_failed`, 302);
  }
  const tokenData = await tokenRes.json().catch(() => ({}));
  const accessToken = String(tokenData.access_token || "").trim();
  let refreshToken = String(tokenData.refresh_token || "").trim();
  if (!accessToken) {
    return Response.redirect(`${baseOrigin}?${errorParam}=missing_access_token`, 302);
  }

  let profile = {};
  try {
    const userRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (userRes.ok) profile = await userRes.json();
  } catch {
    // ignore optional Google userinfo fetch error
  }

  const sessionUser = await getAuthenticatedUser(request, env);
  const effectiveUser = sessionUser?.sub
    ? sessionUser
    : statePayload.userSub
      ? { sub: statePayload.userSub, email: statePayload.userEmail || profile.email || "" }
      : { sub: profile.sub || `${fallbackPrefix}_${Date.now()}`, email: profile.email || "" };

  const label = profile.email || effectiveUser.email || "Google Account";
  if (getTidbConfig(env).enabled) {
    try {
      if (!refreshToken) {
        const existing = await listUserSavedMcps(env, effectiveUser.sub);
        const prev = existing.find((s) => s.slug === slug);
        if (prev?.refreshToken) refreshToken = prev.refreshToken;
      }
      const srvId = `srv-${slug}-oauth-${effectiveUser.sub}`;
      await upsertUserSavedMcp(env, effectiveUser, {
        id: srvId,
        slug,
        name: `${displayPrefix} (${label})`,
        url: apiUrl,
        transport: "streamable-http",
        authType: "bearer",
        bearerToken: accessToken,
        refreshToken,
      });
      const builtin = getBuiltinConnectorInfo({ id: srvId, slug, url: apiUrl });
      if (builtin?.tools?.length) {
        await syncServerToolsToTidb(
          env,
          effectiveUser.sub,
          { id: srvId, slug, name: `${displayPrefix} (${label})` },
          builtin.tools,
        ).catch(() => {});
      }
    } catch (err) {
      console.error(`Failed to persist ${displayPrefix} OAuth connection to TiDB:`, err);
    }
  }

  const headers = new Headers({
    Location: `${baseOrigin}?${connectedParam}=${encodeURIComponent(label)}`,
  });
  if (!sessionUser?.sub && effectiveUser.sub) {
    const refreshedSession = await signPayload(
      {
        type: "user_session",
        sub: effectiveUser.sub,
        email: effectiveUser.email || "",
        name: profile.name || effectiveUser.email || "Google User",
        picture: profile.picture || "",
        exp: Date.now() + 7 * 86400000,
      },
      secret,
    );
    headers.append("Set-Cookie", makeSessionCookie(refreshedSession, 604800));
  }
  return new Response(null, { status: 302, headers });
}

const BLOGGER_OAUTH_CFG = {
  expectedStateType: "blogger_oauth_state",
  errorParam: "blogger_error",
  connectedParam: "blogger_connected",
  slug: "blogger-mcp",
  displayPrefix: "Google Blogger",
  apiUrl: "https://blogger.googleapis.com/v3",
  fallbackPrefix: "blogger",
};

const GFORMS_OAUTH_CFG = {
  expectedStateType: "gforms_oauth_state",
  errorParam: "gforms_error",
  connectedParam: "gforms_connected",
  slug: "google-forms-mcp",
  displayPrefix: "Google Forms",
  apiUrl: "https://forms.googleapis.com/v1",
  fallbackPrefix: "gforms",
};

const GOOGLE_SERVICE_OAUTH_CFGS = {
  gdocs: {
    expectedStateType: "gdocs_oauth_state",
    errorParam: "gdocs_error",
    connectedParam: "gdocs_connected",
    slug: "google-docs-mcp",
    displayPrefix: "Google Docs",
    apiUrl: "https://docs.googleapis.com/v1",
    fallbackPrefix: "gdocs",
    scope: "openid email profile https://www.googleapis.com/auth/documents",
  },
  gappsscript: {
    expectedStateType: "gappsscript_oauth_state",
    errorParam: "gappsscript_error",
    connectedParam: "gappsscript_connected",
    slug: "google-apps-script-mcp",
    displayPrefix: "Google Apps Script",
    apiUrl: "https://script.googleapis.com/v1",
    fallbackPrefix: "gappsscript",
    scope:
      "openid email profile https://www.googleapis.com/auth/script.projects https://www.googleapis.com/auth/script.deployments",
  },
  gsheets: {
    expectedStateType: "gsheets_oauth_state",
    errorParam: "gsheets_error",
    connectedParam: "gsheets_connected",
    slug: "google-sheets-mcp",
    displayPrefix: "Google Sheets",
    apiUrl: "https://sheets.googleapis.com/v4",
    fallbackPrefix: "gsheets",
    scope: "openid email profile https://www.googleapis.com/auth/spreadsheets",
  },
  gslides: {
    expectedStateType: "gslides_oauth_state",
    errorParam: "gslides_error",
    connectedParam: "gslides_connected",
    slug: "google-slides-mcp",
    displayPrefix: "Google Slides",
    apiUrl: "https://slides.googleapis.com/v1",
    fallbackPrefix: "gslides",
    scope: "openid email profile https://www.googleapis.com/auth/presentations",
  },
  gmail: {
    expectedStateType: "gmail_oauth_state",
    errorParam: "gmail_error",
    connectedParam: "gmail_connected",
    slug: "gmail-mcp",
    displayPrefix: "Gmail",
    apiUrl: "https://gmailmcp.googleapis.com/mcp/v1",
    fallbackPrefix: "gmail",
    scope:
      "openid email profile https://www.googleapis.com/auth/gmail.modify https://www.googleapis.com/auth/gmail.send",
  },
};

async function handleApiMcp(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (request.method !== "POST") {
    return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
  }

  try {
    const accessKey = (env?.MCP_HUB_ACCESS_KEY || "").trim();
    const provided = request.headers.get("x-hub-access-key") || "";
    const hasValidKey = Boolean(accessKey && provided && timingSafeEqualStr(provided, accessKey));
    const sessionUser = hasValidKey ? null : await getAuthenticatedUser(request, env);
    const allowPublic = (env?.MCP_HUB_PUBLIC || "").trim().toLowerCase() === "true";
    if (!hasValidKey && !sessionUser?.sub && !allowPublic) {
      return jsonResponse(
        { ok: false, error: "Unauthorized: Sign in or provide a valid x-hub-access-key" },
        401,
      );
    }

    const body = await request.json();
    let savedMatch = null;
    if (sessionUser?.sub && getTidbConfig(env).enabled) {
      try {
        const savedList = await listUserSavedMcps(env, sessionUser.sub);
        if (body?.serverId) {
          savedMatch = savedList.find((s) => s.id === body.serverId) || null;
        }
        if (!savedMatch && body?.url) {
          const reqUrl = String(body.url).trim();
          savedMatch = savedList.find((s) => s.url === reqUrl) || null;
        }
      } catch {
        // ignore saved lookup failure
      }
    }

    const targetUrl = normalizeWorkerMcpUrl(body?.url || savedMatch?.url || "");
    if (!targetUrl) {
      return jsonResponse({ ok: false, error: "MCP server URL is required" }, 400);
    }
    let safeUrl;
    try {
      safeUrl = assertSafeRemoteUrl(targetUrl);
    } catch (urlErr) {
      const msg = urlErr instanceof Error ? urlErr.message : "Invalid MCP server URL";
      const status = msg.includes("not permitted") ? 403 : 400;
      return jsonResponse({ ok: false, error: msg }, status);
    }

    const opts = {
      url: safeUrl,
      transport: body.transport ?? savedMatch?.transport ?? "streamable-http",
      authType: body.authType ?? savedMatch?.authType ?? "none",
      bearerToken: resolveEffectiveBearerToken(savedMatch, body.bearerToken),
      customHeaders: body.customHeaders ?? savedMatch?.customHeaders,
      sessionId: body.sessionId ?? savedMatch?.sessionId,
    };

    if (body.action === "connect") {
      const serverMeta = savedMatch || {
        id: body.serverId,
        slug: body.slug,
        name: body.name,
        url: safeUrl,
      };
      let activeServer = savedMatch;
      let result;
      if (sessionUser?.sub && savedMatch && getTidbConfig(env).enabled) {
        const refreshed = await withGithubSavedMcp(env, sessionUser.sub, savedMatch, (current) =>
          connectSavedOrRemoteMcp(
            {
              ...opts,
              bearerToken: String(
                (isGithubOAuthSavedMcp(current) || isGenericOAuthSavedMcp(current)) &&
                  current.refreshToken
                  ? current.bearerToken || current.apiKey || ""
                  : resolveEffectiveBearerToken(current, body.bearerToken),
              ).trim(),
            },
            current,
            env,
          ),
        );
        activeServer = refreshed.server;
        result = refreshed.result;
      } else {
        result = await connectSavedOrRemoteMcp(opts, serverMeta, env);
      }
      if (sessionUser?.sub && activeServer && getTidbConfig(env).enabled) {
        if (result.sessionId && result.sessionId !== activeServer.sessionId) {
          await upsertUserSavedMcp(env, sessionUser, {
            ...activeServer,
            sessionId: result.sessionId,
          }).catch(() => {});
        }
        await syncServerToolsToTidb(env, sessionUser.sub, activeServer, result.tools || []).catch(
          () => {},
        );
      }
      return jsonResponse({ ok: true, ...result });
    }
    if (body.action === "disconnect") {
      if (sessionUser?.sub && savedMatch && getTidbConfig(env).enabled) {
        await deleteServerToolsFromTidb(env, sessionUser.sub, savedMatch.id).catch(() => {});
      }
      return jsonResponse({ ok: true, terminated: true });
    }
    if (body.action === "call-tool") {
      if (!body.toolName) {
        return jsonResponse({ ok: false, error: "toolName is required for call-tool" }, 400);
      }
      const toolName = String(body.toolName).trim();
      let result;
      if (isBuiltinToolName(toolName)) {
        result = await executeBuiltinToolByName(
          toolName,
          body.toolArgs ?? {},
          env,
          sessionUser?.sub || "",
          opts.bearerToken,
        );
      } else if (sessionUser?.sub && savedMatch && getTidbConfig(env).enabled) {
        const refreshed = await withGithubSavedMcp(env, sessionUser.sub, savedMatch, (current) =>
          callRemoteMcpToolWithSession(
            {
              ...opts,
              bearerToken: String(
                (isGithubOAuthSavedMcp(current) || isGenericOAuthSavedMcp(current)) &&
                  current.refreshToken
                  ? current.bearerToken || current.apiKey || ""
                  : resolveEffectiveBearerToken(current, body.bearerToken),
              ).trim(),
            },
            toolName,
            body.toolArgs ?? {},
            async (nextSessionId) => {
              await upsertUserSavedMcp(env, sessionUser, {
                ...current,
                sessionId: nextSessionId,
              }).catch(() => {});
            },
          ),
        );
        result = refreshed.result;
      } else {
        result = await callRemoteMcpToolWithSession(opts, toolName, body.toolArgs ?? {});
      }
      return jsonResponse({ ok: true, result });
    }
    return jsonResponse({ ok: false, error: `Unsupported action: ${String(body.action)}` }, 400);
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : "Unexpected MCP proxy error" },
      500,
    );
  }
}

const DEFAULT_FEEDBACK_FORM_ID = "1FAIpQLSfHije8-xu1qOv_Ew8QWLfcCaVJESOJuo2bM2GUBWBNz--7Bg";
const FEEDBACK_CATEGORY_LABELS = {
  suggestion: "Suggestion",
  error: "Error",
  other: "Something else",
};
const FEEDBACK_CATEGORY_KEYWORDS = {
  suggestion: ["suggestion", "suggest", "feature", "idea", "improvement", "request", "feedback"],
  error: ["error", "bug", "issue", "problem", "broken", "crash", "fail"],
  other: ["something else", "other", "general", "question", "misc"],
};
const FEEDBACK_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeFeedbackCategory(raw) {
  const val = String(raw || "")
    .trim()
    .toLowerCase();
  if (val === "suggestion" || val === "suggestions") return "suggestion";
  if (val === "error" || val === "bug") return "error";
  if (val === "other" || val === "something else" || val === "something-else") return "other";
  return null;
}

function resolveWorkerFeedbackFormUrls(overrideUrl) {
  const trimmed = String(overrideUrl || "").trim();
  if (!trimmed) {
    const base = `https://docs.google.com/forms/d/e/${DEFAULT_FEEDBACK_FORM_ID}`;
    return { viewformUrl: `${base}/viewform`, formResponseUrl: `${base}/formResponse` };
  }
  const clean = trimmed.replace(/\/(viewform|formResponse)(\?.*)?$/i, "");
  return { viewformUrl: `${clean}/viewform`, formResponseUrl: `${clean}/formResponse` };
}

function extractWorkerHiddenInput(html, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`<input[^>]+name=["']${escaped}["'][^>]*value=["']([^"']*)["']`, "i");
  const m = html.match(re);
  if (m?.[1]) return m[1];
  const revRe = new RegExp(`<input[^>]+value=["']([^"']*)["'][^>]*name=["']${escaped}["']`, "i");
  return html.match(revRe)?.[1] || "";
}

function parseWorkerGoogleFormHtml(html) {
  const fvv = extractWorkerHiddenInput(html, "fvv") || "1";
  const fbzx = extractWorkerHiddenInput(html, "fbzx");
  const pageHistory = extractWorkerHiddenInput(html, "pageHistory") || "0";
  const dataMatch = html.match(/FB_PUBLIC_LOAD_DATA_\s*=\s*(\[[\s\S]*?\]);\s*<\/script>/);
  if (!dataMatch?.[1]) {
    return { fields: [], emailCollectionType: 1, fvv, fbzx, pageHistory };
  }
  let parsed;
  try {
    parsed = JSON.parse(dataMatch[1]);
  } catch {
    return { fields: [], emailCollectionType: 1, fvv, fbzx, pageHistory };
  }
  const root = Array.isArray(parsed) ? parsed : [];
  const formBody = Array.isArray(root[1]) ? root[1] : [];
  const rawItems = Array.isArray(formBody[1]) ? formBody[1] : [];
  const settings = Array.isArray(formBody[10]) ? formBody[10] : [];
  const emailCollectionType = Number(settings[6] ?? 1) || 1;
  const fields = [];
  for (const item of rawItems) {
    if (!Array.isArray(item)) continue;
    const title = typeof item[1] === "string" ? item[1].trim() : "";
    const itemType = Number(item[3] ?? -1);
    const answers = Array.isArray(item[4]) ? item[4] : [];
    const firstAnswer = Array.isArray(answers[0]) ? answers[0] : null;
    const rawEntryId = firstAnswer?.[0];
    if (rawEntryId === null || rawEntryId === undefined || rawEntryId === "") continue;
    const rawChoices = Array.isArray(firstAnswer?.[1]) ? firstAnswer[1] : [];
    const choices = [];
    for (const c of rawChoices) {
      if (!Array.isArray(c)) continue;
      choices.push({
        label: typeof c[0] === "string" ? c[0] : "",
        isOther: Number(c[4] ?? 0) === 1,
      });
    }
    fields.push({
      entryId: String(rawEntryId),
      title,
      itemType,
      required: Number(firstAnswer?.[2] ?? 0) === 1,
      choices,
    });
  }
  return { fields, emailCollectionType, fvv, fbzx, pageHistory };
}

function pickWorkerChoiceForCategory(choices, category) {
  if (!choices.length) return null;
  const keywords = FEEDBACK_CATEGORY_KEYWORDS[category] || [];
  const label = FEEDBACK_CATEGORY_LABELS[category] || "Suggestion";
  for (const c of choices) {
    if (c.isOther) continue;
    const lower = c.label.toLowerCase();
    if (keywords.some((kw) => lower.includes(kw))) return { value: c.label };
  }
  if (category === "other") {
    const otherChoice = choices.find((c) => c.isOther);
    if (otherChoice) return { value: "__other_option__", otherText: label };
    const lastNormal = [...choices].reverse().find((c) => !c.isOther && c.label);
    if (lastNormal) return { value: lastNormal.label };
  }
  const firstNormal = choices.find((c) => !c.isOther && c.label);
  if (firstNormal) return { value: firstNormal.label };
  if (choices[0]?.isOther) return { value: "__other_option__", otherText: label };
  return null;
}

function normalizeWorkerEntryName(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  return trimmed.startsWith("entry.") ? trimmed : `entry.${trimmed}`;
}

async function submitWorkerFeedbackToGoogleForm(
  { category, message, rawEmail, pageUrl, userName },
  env,
) {
  const { viewformUrl, formResponseUrl } = resolveWorkerFeedbackFormUrls(env?.FEEDBACK_FORM_URL);
  const overrideTypeEntry = normalizeWorkerEntryName(env?.FEEDBACK_FORM_TYPE_ENTRY);
  const overrideMessageEntry = normalizeWorkerEntryName(env?.FEEDBACK_FORM_MESSAGE_ENTRY);
  const overrideEmailEntry = normalizeWorkerEntryName(env?.FEEDBACK_FORM_EMAIL_ENTRY);

  let meta = { fields: [], emailCollectionType: 1, fvv: "1", fbzx: "", pageHistory: "0" };
  if (!overrideMessageEntry) {
    let viewRes;
    try {
      viewRes = await fetch(viewformUrl, { method: "GET", headers: { Accept: "text/html" } });
    } catch {
      return {
        ok: false,
        status: 502,
        code: "FORM_FETCH_FAILED",
        error: "Unable to reach the feedback service right now. Please try again shortly.",
      };
    }
    if (!viewRes.ok) {
      return {
        ok: false,
        status: 502,
        code: "FORM_FETCH_FAILED",
        error: "Unable to reach the feedback service right now. Please try again shortly.",
      };
    }
    meta = parseWorkerGoogleFormHtml(await viewRes.text());
    if (meta.fields.length === 0) {
      return {
        ok: false,
        status: 503,
        code: "FORM_NO_FIELDS",
        error: "Feedback intake is currently being finalized. Please try again shortly.",
      };
    }
  }

  const params = new URLSearchParams();
  params.set("fvv", meta.fvv || "1");
  params.set("pageHistory", meta.pageHistory || "0");
  if (meta.fbzx) params.set("fbzx", meta.fbzx);

  const categoryLabel = FEEDBACK_CATEGORY_LABELS[category];
  let mappedFieldCount = 0;

  if (overrideMessageEntry) {
    const lines = [];
    if (!overrideTypeEntry) lines.push(`[${categoryLabel}]`);
    lines.push(message);
    if (!overrideEmailEntry && rawEmail) lines.push(`\nReply email: ${rawEmail}`);
    if (pageUrl) lines.push(`Page: ${pageUrl}`);
    params.set(overrideMessageEntry, lines.join("\n"));
    mappedFieldCount += 1;
    if (overrideTypeEntry) {
      params.set(overrideTypeEntry, categoryLabel);
      mappedFieldCount += 1;
    }
    if (overrideEmailEntry && rawEmail) {
      params.set(overrideEmailEntry, rawEmail);
      mappedFieldCount += 1;
    }
    if (meta.emailCollectionType === 3) {
      if (!rawEmail) {
        return {
          ok: false,
          status: 400,
          code: "EMAIL_REQUIRED",
          error: "Please enter a reply email address so we can respond within 1 hour.",
        };
      }
      params.set("emailAddress", rawEmail);
    }
  } else {
    const usedEntryIds = new Set();
    const emailField = meta.fields.find(
      (f) => f.itemType === 0 && /email|e-mail|contact|reply/i.test(f.title),
    );
    if (emailField) usedEntryIds.add(emailField.entryId);

    const choiceFields = meta.fields.filter(
      (f) =>
        !usedEntryIds.has(f.entryId) &&
        (f.itemType === 2 || f.itemType === 3 || f.itemType === 4) &&
        f.choices.length > 0,
    );
    const typeField =
      choiceFields.find((f) => /type|category|topic|kind|reason|feedback/i.test(f.title)) ||
      choiceFields.find((f) =>
        f.choices.some((c) => {
          const lower = c.label.toLowerCase();
          return (
            FEEDBACK_CATEGORY_KEYWORDS.suggestion.some((kw) => lower.includes(kw)) ||
            FEEDBACK_CATEGORY_KEYWORDS.error.some((kw) => lower.includes(kw)) ||
            FEEDBACK_CATEGORY_KEYWORDS.other.some((kw) => lower.includes(kw))
          );
        }),
      ) ||
      choiceFields[0];
    if (typeField) usedEntryIds.add(typeField.entryId);

    const userNameField = meta.fields.find(
      (f) =>
        !usedEntryIds.has(f.entryId) &&
        f.itemType === 0 &&
        /^(user\s*name|name|user)$/i.test(f.title.trim()),
    );
    if (userNameField) usedEntryIds.add(userNameField.entryId);

    const pageUrlField = meta.fields.find(
      (f) =>
        !usedEntryIds.has(f.entryId) &&
        f.itemType === 0 &&
        /^(page(\s*url)?|url|path|route)$/i.test(f.title.trim()),
    );
    if (pageUrlField) usedEntryIds.add(pageUrlField.entryId);

    const textFields = meta.fields.filter(
      (f) => !usedEntryIds.has(f.entryId) && (f.itemType === 1 || f.itemType === 0),
    );
    const messageField =
      textFields.find(
        (f) =>
          f.itemType === 1 ||
          /message|detail|feedback|comment|describe|description|note|issue|suggestion|error/i.test(
            f.title,
          ),
      ) || textFields[0];
    if (messageField) usedEntryIds.add(messageField.entryId);

    if (typeField) {
      const picked = pickWorkerChoiceForCategory(typeField.choices, category);
      if (picked) {
        params.set(`entry.${typeField.entryId}`, picked.value);
        if (picked.otherText) {
          params.set(`entry.${typeField.entryId}.other_option_response`, picked.otherText);
        }
        mappedFieldCount += 1;
      }
    }
    if (emailField) {
      if (rawEmail) {
        params.set(`entry.${emailField.entryId}`, rawEmail);
        mappedFieldCount += 1;
      } else if (emailField.required) {
        params.set(`entry.${emailField.entryId}`, "not-provided@yantra.local");
        mappedFieldCount += 1;
      }
    }
    if (meta.emailCollectionType === 3) {
      if (!rawEmail) {
        return {
          ok: false,
          status: 400,
          code: "EMAIL_REQUIRED",
          error: "Please enter a reply email address so we can respond within 1 hour.",
        };
      }
      params.set("emailAddress", rawEmail);
    }
    if (userNameField && userName) {
      params.set(`entry.${userNameField.entryId}`, userName);
      mappedFieldCount += 1;
    }
    if (pageUrlField && pageUrl) {
      params.set(`entry.${pageUrlField.entryId}`, pageUrl);
      mappedFieldCount += 1;
    }
    if (messageField) {
      const parts = [];
      if (!typeField) parts.push(`[${categoryLabel}]`);
      parts.push(message);
      const extraMeta = [];
      if (!emailField && meta.emailCollectionType !== 3 && rawEmail) {
        extraMeta.push(`Email: ${rawEmail}`);
      }
      if (!userNameField && userName) extraMeta.push(`User: ${userName}`);
      if (!pageUrlField && pageUrl) extraMeta.push(`Page: ${pageUrl}`);
      if (extraMeta.length > 0) parts.push(`\n---\n${extraMeta.join(" | ")}`);
      params.set(`entry.${messageField.entryId}`, parts.join("\n"));
      mappedFieldCount += 1;
    }
    for (const field of meta.fields) {
      if (usedEntryIds.has(field.entryId) || !field.required) continue;
      if (field.choices.length > 0) {
        const first = field.choices.find((c) => !c.isOther && c.label);
        if (first) params.set(`entry.${field.entryId}`, first.label);
      } else if (field.itemType === 0 || field.itemType === 1) {
        params.set(`entry.${field.entryId}`, "N/A");
      }
    }
  }

  if (mappedFieldCount === 0) {
    return {
      ok: false,
      status: 503,
      code: "FORM_UNMAPPED_FIELDS",
      error: "Feedback intake is currently being finalized. Please try again shortly.",
    };
  }

  let submitRes;
  try {
    submitRes = await fetch(formResponseUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
  } catch {
    return {
      ok: false,
      status: 502,
      code: "FORM_SUBMIT_FAILED",
      error: "Unable to send feedback right now. Please try again shortly.",
    };
  }
  if (!submitRes.ok) {
    return {
      ok: false,
      status: 502,
      code: "FORM_SUBMIT_REJECTED",
      error: "Unable to record your feedback right now. Please try again shortly.",
    };
  }

  return { ok: true, status: 200 };
}

async function handleApiFeedback(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (request.method !== "POST") {
    return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON payload." }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonResponse({ ok: false, error: "Invalid request payload." }, 400);
  }

  const category = normalizeFeedbackCategory(body.category ?? "suggestion");
  if (!category) {
    return jsonResponse({ ok: false, error: "Please select a valid feedback category." }, 400);
  }
  const message = String(body.message || "").trim();
  if (message.length < 2) {
    return jsonResponse(
      { ok: false, error: "Please enter a brief message before submitting." },
      400,
    );
  }
  if (message.length > 5000) {
    return jsonResponse(
      { ok: false, error: "Feedback message must be 5,000 characters or fewer." },
      400,
    );
  }

  const sessionUser = await getAuthenticatedUser(request, env).catch(() => null);
  const candidateEmail = String(sessionUser?.email || "").trim();
  const rawEmail =
    candidateEmail && candidateEmail.length <= 254 && FEEDBACK_EMAIL_RE.test(candidateEmail)
      ? candidateEmail
      : "";
  const rawPageCandidate = String(body.pageUrl || "").trim();
  let pageUrl = rawPageCandidate.startsWith("/") ? rawPageCandidate.slice(0, 500) : "";
  if (!pageUrl) {
    try {
      const ref = request.headers.get("Referer");
      if (ref) pageUrl = new URL(ref).pathname.slice(0, 500);
    } catch {
      pageUrl = "";
    }
  }
  const userName = String(sessionUser?.name || "")
    .trim()
    .slice(0, 120);

  const formResult = await submitWorkerFeedbackToGoogleForm(
    { category, message, rawEmail, pageUrl, userName },
    env,
  );
  if (!formResult.ok) {
    return jsonResponse(
      { ok: false, code: formResult.code, error: formResult.error },
      formResult.status,
    );
  }

  return jsonResponse({ ok: true, message: "Feedback sent. We respond within 1 hour." }, 200, {
    "Cache-Control": "no-store",
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const subPath = pathname.replace(/^\/yantra(?=\/|$)/, "") || "/";

    if (subPath === "/mcp" || subPath === "/api/mcp-server") {
      return handleMcpServer(request, env);
    }

    async function handleApiServers(request, env) {
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }
      const user = await getAuthenticatedUser(request, env);
      if (!user?.sub) {
        return jsonResponse({ ok: false, error: "Google Sign-In required" }, 401);
      }
      const cfg = getTidbConfig(env);
      if (!cfg.enabled) {
        return jsonResponse(
          { ok: false, dbConfigured: false, error: "TiDB Cloud secret not configured" },
          503,
        );
      }
      try {
        if (request.method === "GET") {
          const [storedServers, toolsByServer] = await Promise.all([
            listUserSavedMcps(env, user.sub),
            listUserToolsByServer(env, user.sub).catch(() => new Map()),
          ]);
          const servers = await Promise.all(
            storedServers.map(async (server) => {
              if (!isGithubSavedMcp(server) && !isGenericOAuthSavedMcp(server)) return server;
              try {
                return await refreshGithubSavedMcp(env, user, server);
              } catch (err) {
                return {
                  ...server,
                  githubRefreshError:
                    err instanceof Error ? err.message : "OAuth token refresh failed.",
                };
              }
            }),
          );
          const sanitizedServers = servers.map(
            ({
              id: sid,
              slug,
              name,
              url,
              transport,
              authType,
              bearerToken,
              refreshToken,
              customHeaders,
              resources,
              prompts,
              synced,
              apiKey,
              tokenExpiresAt,
              clientId: oauthClientId,
              tokenAuthMethod: oauthTokenAuthMethod,
              oauthScope,
              authorizationEndpoint: oauthAuthorizationEndpoint,
              tokenEndpoint: oauthTokenEndpoint,
              oauthResource,
              githubRefreshError,
              credentialsUnreadable,
              lastError: storedLastError,
            }) => {
              const indexedTools = toolsByServer.get(sid) || [];
              const builtin = getBuiltinConnectorInfo({ id: sid, slug, url });
              const hasOAuth = Boolean(
                String(refreshToken || "").trim() ||
                  (authType === "oauth" && String(bearerToken || "").trim()) ||
                  (String(oauthTokenEndpoint || "").trim() && String(bearerToken || "").trim()),
              );
              const hasApiKey = Boolean(
                String(apiKey || "").trim() ||
                  (authType === "bearer" && String(bearerToken || "").trim()),
              );
              const hasCredentials = Boolean(
                hasOAuth || hasApiKey || (customHeaders && Object.keys(customHeaders).length > 0),
              );
              const effectiveTools =
                indexedTools.length > 0
                  ? indexedTools
                  : builtin && (hasCredentials || authType === "none")
                    ? builtin.tools
                    : [];
              // Same rule as listUserSavedMcps: a server that needs no
              // credentials can never carry the key-rotation error, whichever
              // producer put it on the row.
              const credentialError = sanitizeCredentialError({
                authType,
                credentialsUnreadable,
                lastError: storedLastError,
              });
              const effectiveStatus =
                (githubRefreshError &&
                  (!bearerToken || Number(tokenExpiresAt || 0) <= Date.now())) ||
                (builtin &&
                  Number(tokenExpiresAt || 0) > 0 &&
                  Number(tokenExpiresAt) <= Date.now() &&
                  !String(refreshToken || "").trim())
                  ? "error"
                  : indexedTools.length > 0 || (builtin && (hasCredentials || authType === "none"))
                    ? "connected"
                    : "disconnected";
              return {
                id: sid,
                slug,
                name,
                url,
                transport,
                authType,
                hasCredentials,
                hasOAuth,
                hasApiKey,
                credentialsUnreadable: credentialError.credentialsUnreadable,
                status: effectiveStatus,
                lastError:
                  credentialError.lastError ||
                  githubRefreshError ||
                  (effectiveStatus === "error"
                    ? slug.includes("github")
                      ? "GitHub access token expired. Reconnect GitHub."
                      : "OAuth access token expired. Reconnect OAuth."
                    : undefined),
                tokenExpiresAt: tokenExpiresAt || null,
                oauthClientId: oauthClientId || undefined,
                oauthTokenAuthMethod: oauthTokenAuthMethod || undefined,
                oauthScope: oauthScope || undefined,
                oauthAuthorizationEndpoint: oauthAuthorizationEndpoint || undefined,
                oauthTokenEndpoint: oauthTokenEndpoint || undefined,
                oauthResource: oauthResource || undefined,
                tools: effectiveTools,
                resources,
                prompts,
                synced,
              };
            },
          );
          return jsonResponse({ ok: true, dbConfigured: true, servers: sanitizedServers }, 200, {
            "Cache-Control": "no-store",
          });
        }
        if (request.method === "POST") {
          const body = await request.json();
          if (Array.isArray(body?.servers)) {
            for (const srv of body.servers) {
              if (srv?.url) await upsertUserSavedMcp(env, user, srv);
            }
            const servers = await listUserSavedMcps(env, user.sub);
            return jsonResponse({ ok: true, servers }, 200, { "Cache-Control": "no-store" });
          }
          if (!body?.url) {
            return jsonResponse({ ok: false, error: "url is required" }, 400);
          }
          const id = await upsertUserSavedMcp(env, user, body);
          return jsonResponse({ ok: true, id }, 200, { "Cache-Control": "no-store" });
        }
        if (request.method === "DELETE") {
          const url = new URL(request.url);
          const id = url.searchParams.get("id") || "";
          if (!id) return jsonResponse({ ok: false, error: "id is required" }, 400);
          await deleteUserSavedMcp(env, user.sub, id);
          return jsonResponse({ ok: true, deleted: id }, 200, { "Cache-Control": "no-store" });
        }
        return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
      } catch (err) {
        return jsonResponse(
          { ok: false, error: err instanceof Error ? err.message : "Database error" },
          500,
        );
      }
    }
    if (subPath === "/api/mcp") {
      return handleApiMcp(request, env);
    }

    if (subPath === "/api/servers") {
      return handleApiServers(request, env);
    }

    if (subPath === "/api/skills/directory") {
      try {
        if (request.method === "GET") {
          const q = url.searchParams.get("q") || "";
          const limit = Number(url.searchParams.get("limit") || "12");
          const data = await searchSkillsShInWorker(q, limit, env);
          return jsonResponse({ ok: true, ...data }, 200, { "Cache-Control": "no-store" });
        }
        if (request.method === "POST") {
          const body = await request.json().catch(() => ({}));
          const source = String(body?.source || "").trim();
          const skillId = String(body?.skillId || "").trim();
          if (!source || !skillId) {
            return jsonResponse(
              { ok: false, error: "Both source ('owner/repo') and skillId are required." },
              400,
            );
          }
          const skill = await loadSkillsShMarkdownInWorker(source, skillId);
          return jsonResponse({ ok: true, skill }, 200, { "Cache-Control": "no-store" });
        }
        return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
      } catch (err) {
        return jsonResponse(
          {
            ok: false,
            error: err instanceof Error ? err.message : "Failed to query skills.sh directory",
          },
          502,
        );
      }
    }

    if (subPath === "/api/skills") {
      const user = await getAuthenticatedUser(request, env);
      if (!user) {
        return jsonResponse({ ok: false, error: "Sign in with Google to sync skills." }, 401);
      }
      if (!getTidbConfig(env).enabled) {
        return jsonResponse({ ok: false, error: "TiDB is not configured" }, 503);
      }
      try {
        if (request.method === "GET") {
          const skills = await listUserSkillsInTidb(env, user.sub);
          return jsonResponse({ ok: true, skills }, 200, { "Cache-Control": "no-store" });
        }
        if (request.method === "POST") {
          const body = await request.json().catch(() => ({}));
          if (!body?.name || !body?.instructions) {
            return jsonResponse(
              { ok: false, error: "Skill name and instructions are required." },
              400,
            );
          }
          const skill = await upsertUserSkillInTidb(env, user.sub, body);
          return jsonResponse({ ok: true, skill }, 200, { "Cache-Control": "no-store" });
        }
        if (request.method === "DELETE") {
          const idParam = url.searchParams.get("id") || "";
          if (!idParam) return jsonResponse({ ok: false, error: "id is required" }, 400);
          const deleted = await deleteUserSkillInTidb(env, user.sub, idParam);
          return jsonResponse({ ok: true, deleted }, 200, { "Cache-Control": "no-store" });
        }
        return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
      } catch (err) {
        return jsonResponse(
          { ok: false, error: err instanceof Error ? err.message : "Database error" },
          500,
        );
      }
    }

    if (subPath === "/api/env" || subPath.startsWith("/api/env/")) {
      // Per-user env files. Everything below is scoped to the signed-in
      // account: an id that belongs to someone else reads as "not found",
      // never as "forbidden", so a probe cannot tell the two apart.
      const user = await getAuthenticatedUser(request, env);
      if (!user) {
        return jsonResponse({ ok: false, error: "Sign in with Google to store env files." }, 401);
      }
      if (!getTidbConfig(env).enabled) {
        return jsonResponse({ ok: false, error: "TiDB is not configured" }, 503);
      }
      let envId = "";
      try {
        envId = subPath.startsWith("/api/env/")
          ? decodeURIComponent(subPath.slice("/api/env/".length)).trim()
          : "";
      } catch {
        envId = "";
      }
      if (subPath.startsWith("/api/env/") && !envId) {
        return jsonResponse({ ok: false, error: "Env file id is required" }, 400);
      }
      try {
        if (!envId) {
          if (request.method === "GET") {
            const files = await listUserEnvFiles(env, user.sub);
            return jsonResponse({ ok: true, files }, 200, { "Cache-Control": "no-store" });
          }
          if (request.method === "POST") {
            const body = await request.json().catch(() => ({}));
            const project = validateEnvProject(body?.project);
            if (!project.ok) return jsonResponse({ ok: false, error: project.error }, 400);
            const filename = validateEnvFilename(body?.filename);
            if (!filename.ok) return jsonResponse({ ok: false, error: filename.error }, 400);
            const content = validateEnvContent(body?.content);
            if (!content.ok) return jsonResponse({ ok: false, error: content.error }, 400);
            const file = await createUserEnvFile(env, user.sub, {
              project: project.value,
              filename: filename.value,
              content: content.value,
              bytes: content.bytes,
            });
            return jsonResponse({ ok: true, file }, 201, { "Cache-Control": "no-store" });
          }
          return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
        }
        if (request.method === "GET") {
          const file = await readUserEnvFile(env, user.sub, envId);
          if (!file) return jsonResponse({ ok: false, error: "Env file not found" }, 404);
          if (file.unreadable) {
            return jsonResponse({ ok: false, error: ENV_UNREADABLE_ERROR, unreadable: true }, 409);
          }
          return jsonResponse({ ok: true, file }, 200, { "Cache-Control": "no-store" });
        }
        if (request.method === "PATCH") {
          const body = await request.json().catch(() => ({}));
          /** @type {{ project?: string, filename?: string, content?: string, bytes?: number }} */
          const patch = {};
          if (body?.project !== undefined) {
            const project = validateEnvProject(body.project);
            if (!project.ok) return jsonResponse({ ok: false, error: project.error }, 400);
            patch.project = project.value;
          }
          if (body?.filename !== undefined) {
            const filename = validateEnvFilename(body.filename);
            if (!filename.ok) return jsonResponse({ ok: false, error: filename.error }, 400);
            patch.filename = filename.value;
          }
          if (body?.content !== undefined) {
            const content = validateEnvContent(body.content);
            if (!content.ok) return jsonResponse({ ok: false, error: content.error }, 400);
            patch.content = content.value;
            patch.bytes = content.bytes;
          }
          if (Object.keys(patch).length === 0) {
            return jsonResponse({ ok: false, error: "Nothing to update" }, 400);
          }
          const file = await updateUserEnvFile(env, user.sub, envId, patch);
          if (!file) return jsonResponse({ ok: false, error: "Env file not found" }, 404);
          return jsonResponse({ ok: true, file }, 200, { "Cache-Control": "no-store" });
        }
        if (request.method === "DELETE") {
          const deleted = await deleteUserEnvFile(env, user.sub, envId);
          if (!deleted) return jsonResponse({ ok: false, error: "Env file not found" }, 404);
          return jsonResponse({ ok: true, deleted: envId }, 200, { "Cache-Control": "no-store" });
        }
        return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
      } catch (err) {
        const status = err instanceof EnvApiError ? err.status : 500;
        return jsonResponse(
          { ok: false, error: err instanceof Error ? err.message : "Database error" },
          status,
        );
      }
    }

    if (subPath === "/api/tokens") {
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }
      const user = await getAuthenticatedUser(request, env);
      if (!user?.sub) {
        return jsonResponse(
          { ok: false, error: "Sign in with Google to manage MCP access tokens." },
          401,
        );
      }
      if (!getTidbConfig(env).enabled) {
        return jsonResponse(
          { ok: false, error: "TiDB Cloud storage is required to manage access tokens." },
          503,
        );
      }
      try {
        if (request.method === "GET") {
          const tokens = await listUserAccessTokens(env, user.sub);
          return jsonResponse({ ok: true, tokens }, 200, { "Cache-Control": "no-store" });
        }
        if (request.method === "POST") {
          const body = await request.json().catch(() => ({}));
          const created = await createUserAccessToken(env, user, body?.name);
          const mcpEndpoint = `${resolveBaseOrigin(url, env)}/mcp`;
          return jsonResponse(
            {
              ok: true,
              token: created.token,
              tokenInfo: created.tokenInfo,
              command: `agy mcp add --header "Authorization: Bearer ${created.token}" yantra ${mcpEndpoint}`,
            },
            201,
            { "Cache-Control": "no-store" },
          );
        }
        if (request.method === "DELETE") {
          let id = (url.searchParams.get("id") || "").trim();
          if (!id) {
            const body = await request.json().catch(() => ({}));
            id = String(body?.id || "").trim();
          }
          if (!id) return jsonResponse({ ok: false, error: "id is required" }, 400);
          const revoked = await revokeUserAccessToken(env, user.sub, id);
          return jsonResponse({ ok: true, revoked, revokedAt: revoked ? Date.now() : null }, 200, {
            "Cache-Control": "no-store",
          });
        }
        return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
      } catch (err) {
        return jsonResponse(
          { ok: false, error: err instanceof Error ? err.message : "Token management failed" },
          500,
        );
      }
    }

    if (subPath === "/api/catalog" && request.method === "GET") {
      const user = await getAuthenticatedUser(request, env).catch(() => null);
      const catalog = await getMergedCatalog(env, user?.sub || "");
      return jsonResponse({ ok: true, catalog, directories: MCP_DIRECTORIES }, 200, {
        "Cache-Control": "no-store",
      });
    }

    if (subPath === "/api/feedback") {
      return handleApiFeedback(request, env);
    }

    const baseOrigin = resolveBaseOrigin(url, env);
    const secret = await getSigningSecret(env);
    const googleClientId = (env?.GOOGLE_CLIENT_ID || "").trim();
    const googleClientSecret = (env?.GOOGLE_CLIENT_SECRET || "").trim();
    const googleConfigured = Boolean(googleClientId && googleClientSecret);

    if (subPath === "/api/oauth/me") {
      const user = await getAuthenticatedUser(request, env);
      return jsonResponse(
        {
          authenticated: Boolean(user),
          googleConfigured,
          googleClientId: googleConfigured ? googleClientId : "",
          dbConfigured: getTidbConfig(env).enabled,
          user,
        },
        200,
        { "Cache-Control": "no-store" },
      );
    }

    if (subPath === "/api/oauth/google/onetap" && request.method === "POST") {
      if (!googleConfigured) {
        return jsonResponse(
          {
            error: "google_oauth_not_configured",
            error_description: "Google OAuth is not configured.",
          },
          500,
        );
      }
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse(
          { error: "invalid_request", error_description: "Invalid JSON body." },
          400,
        );
      }
      const credential = String(body?.credential || "").trim();
      if (!credential) {
        return jsonResponse(
          { error: "invalid_request", error_description: "Missing Google ID token credential." },
          400,
        );
      }
      const tokenInfoUrl = new URL("https://oauth2.googleapis.com/tokeninfo");
      tokenInfoUrl.searchParams.set("id_token", credential);
      const verifyRes = await fetch(tokenInfoUrl.toString(), {
        method: "GET",
        headers: { Accept: "application/json" },
      });
      if (!verifyRes.ok) {
        return jsonResponse(
          { error: "invalid_token", error_description: "Failed to verify Google ID token." },
          401,
        );
      }
      const claims = await verifyRes.json().catch(() => null);
      const validIssuers = new Set(["accounts.google.com", "https://accounts.google.com"]);
      const nowSec = Math.floor(Date.now() / 1000);
      if (
        !claims ||
        claims.aud !== googleClientId ||
        !validIssuers.has(String(claims.iss || "")) ||
        Number(claims.exp || 0) <= nowSec ||
        !claims.sub
      ) {
        return jsonResponse(
          { error: "invalid_token", error_description: "Google ID token claims are invalid." },
          401,
        );
      }
      const sessionToken = await signPayload(
        {
          type: "user_session",
          sub: String(claims.sub),
          email: String(claims.email || ""),
          name: String(claims.name || claims.email || "Google User"),
          picture: String(claims.picture || ""),
          exp: Date.now() + 7 * 86400000,
        },
        secret,
      );
      return jsonResponse(
        {
          ok: true,
          user: {
            sub: String(claims.sub),
            email: String(claims.email || ""),
            name: String(claims.name || claims.email || "Google User"),
            picture: String(claims.picture || ""),
          },
        },
        200,
        {
          "Cache-Control": "no-store",
          "Set-Cookie": makeSessionCookie(sessionToken, 604800),
        },
      );
    }

    if (subPath === "/api/oauth/logout") {
      if (request.method === "POST") {
        return jsonResponse({ ok: true }, 200, {
          "Cache-Control": "no-store",
          "Set-Cookie": makeSessionCookie("", 0),
        });
      }
      return new Response(null, {
        status: 302,
        headers: {
          Location: `${baseOrigin}`,
          "Set-Cookie": makeSessionCookie("", 0),
        },
      });
    }

    if (subPath === "/api/oauth/google/login") {
      if (!googleConfigured) {
        return jsonResponse(
          {
            error: "google_oauth_not_configured",
            error_description:
              "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on vidhak-yantra-proxy.",
          },
          500,
        );
      }
      const rawReturnTo = url.searchParams.get("return_to") || "/yantra/mcp-hub";
      const returnTo = rawReturnTo.startsWith("/yantra") ? rawReturnTo : "/yantra/mcp-hub";
      const state = await signPayload(
        {
          type: "google_oauth_state",
          returnTo,
          nonce: crypto.randomUUID(),
          exp: Date.now() + 10 * 60 * 1000,
        },
        secret,
      );
      const googleAuthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      googleAuthUrl.searchParams.set("client_id", googleClientId);
      googleAuthUrl.searchParams.set("redirect_uri", `${baseOrigin}/api/oauth/google/callback`);
      googleAuthUrl.searchParams.set("response_type", "code");
      googleAuthUrl.searchParams.set("scope", "openid email profile");
      googleAuthUrl.searchParams.set("state", state);
      googleAuthUrl.searchParams.set("prompt", "select_account");
      return Response.redirect(googleAuthUrl.toString(), 302);
    }

    if (subPath === "/api/oauth/google/callback") {
      if (!googleConfigured) {
        return jsonResponse({ error: "google_oauth_not_configured" }, 500);
      }
      const oauthError = url.searchParams.get("error");
      if (oauthError) {
        return Response.redirect(`${baseOrigin}?auth_error=${encodeURIComponent(oauthError)}`, 302);
      }
      const code = url.searchParams.get("code") || "";
      const stateToken = url.searchParams.get("state") || "";
      const statePayload = stateToken ? await verifyPayload(stateToken, secret) : null;
      if (!code || !statePayload) {
        return Response.redirect(`${baseOrigin}?auth_error=invalid_state`, 302);
      }
      if (statePayload.type === "blogger_oauth_state") {
        return completeGoogleServiceOAuth(
          request,
          env,
          url,
          baseOrigin,
          secret,
          googleClientId,
          googleClientSecret,
          BLOGGER_OAUTH_CFG,
        );
      }
      if (statePayload.type === "gforms_oauth_state") {
        return completeGoogleServiceOAuth(
          request,
          env,
          url,
          baseOrigin,
          secret,
          googleClientId,
          googleClientSecret,
          GFORMS_OAUTH_CFG,
        );
      }
      const extraGoogleCfg = Object.values(GOOGLE_SERVICE_OAUTH_CFGS).find(
        (c) => c.expectedStateType === statePayload.type,
      );
      if (extraGoogleCfg) {
        return completeGoogleServiceOAuth(
          request,
          env,
          url,
          baseOrigin,
          secret,
          googleClientId,
          googleClientSecret,
          extraGoogleCfg,
        );
      }
      if (statePayload.type !== "google_oauth_state") {
        return Response.redirect(`${baseOrigin}?auth_error=invalid_state`, 302);
      }

      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: googleClientId,
          client_secret: googleClientSecret,
          redirect_uri: `${baseOrigin}/api/oauth/google/callback`,
          grant_type: "authorization_code",
        }),
      });
      if (!tokenRes.ok) {
        return Response.redirect(`${baseOrigin}?auth_error=token_exchange_failed`, 302);
      }
      const tokenData = await tokenRes.json();
      const userRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (!userRes.ok) {
        return Response.redirect(`${baseOrigin}?auth_error=userinfo_failed`, 302);
      }
      const profile = await userRes.json();
      const sessionToken = await signPayload(
        {
          type: "user_session",
          sub: profile.sub || "",
          email: profile.email || "",
          name: profile.name || profile.email || "Google User",
          picture: profile.picture || "",
          exp: Date.now() + 7 * 86400000,
        },
        secret,
      );
      const destination = new URL(statePayload.returnTo || "/yantra/mcp-hub", baseOrigin);
      return new Response(null, {
        status: 302,
        headers: {
          Location: destination.toString(),
          "Set-Cookie": makeSessionCookie(sessionToken, 604800),
        },
      });
    }

    if (subPath === "/api/connect") {
      const user = await getAuthenticatedUser(request, env);
      if (request.method === "GET") {
        if (googleConfigured && !user) {
          const returnTo = `${pathname}${url.search}`;
          return Response.redirect(
            `${baseOrigin}/api/oauth/google/login?return_to=${encodeURIComponent(returnTo)}`,
            302,
          );
        }
        const sp = url.searchParams;
        const slug = (sp.get("slug") || "").trim();
        const serverId = (sp.get("serverId") || "").trim();
        const isReauth = sp.get("reauthorize") === "1" || sp.get("reauthorize") === "true";
        const cat = MCP_CATALOG.find((c) => c.slug === slug);
        let savedMatch = null;
        if (user?.sub && (serverId || slug) && getTidbConfig(env).enabled) {
          try {
            const savedList = await listUserSavedMcps(env, user.sub);
            savedMatch =
              savedList.find((s) => (serverId && s.id === serverId) || (slug && s.slug === slug)) ||
              null;
          } catch {
            // ignore saved server lookup error
          }
        }
        const isTg = slug === "telegram-bot" || slug === "telegram";
        const name = (
          sp.get("name") ||
          savedMatch?.name ||
          (isTg ? "Telegram Bot" : cat?.name || "")
        ).trim();
        const defaultUrl = (
          sp.get("url") ||
          savedMatch?.url ||
          (isTg ? "https://api.telegram.org" : cat?.defaultUrl || "")
        ).trim();
        const transport = (
          sp.get("transport") ||
          savedMatch?.transport ||
          cat?.transport ||
          "streamable-http"
        ).trim();
        const weirMatched = isWeirMcpUrl(defaultUrl);
        const _authType = (
          sp.get("authType") ||
          savedMatch?.authType ||
          (isTg ? "bearer" : cat?.authType || (weirMatched ? "oauth" : "bearer"))
        ).trim();
        const aggMeta = getAggregatorMeta(slug, defaultUrl);
        const actionLabel = isReauth ? "Reauthorize" : "Connect";
        const supportsOAuth =
          Boolean(defaultUrl) &&
          !isTg &&
          (_authType === "oauth" ||
            weirMatched ||
            String(cat?.authHint || "")
              .toLowerCase()
              .includes("oauth") ||
            defaultUrl.includes("mcp.cloudflare.com"));
        const oauthStartHref = supportsOAuth
          ? `${baseOrigin}/api/oauth/mcp/start?${new URLSearchParams({
              url: defaultUrl,
              name: name || cat?.name || "MCP Service",
              ...(slug ? { slug } : {}),
              ...(serverId ? { serverId } : {}),
              transport,
              returnTo: "/yantra",
            }).toString()}`
          : "";
        const oauthBoxHtml = oauthStartHref
          ? `<div style="margin-bottom:16px;padding:12px;border-radius:10px;border:1px solid #c7d2fe;background:#eef2ff"><a href="${escapeHtml(oauthStartHref)}" style="display:block;text-align:center;background:#4f46e5;color:#fff;text-decoration:none;border-radius:8px;padding:10px 14px;font-size:13px;font-weight:600">Connect with OAuth 2.1 (Recommended) &rarr;</a><div style="margin-top:6px;font-size:11px;color:#4338ca;text-align:center">Or enter a scoped Bearer API Token below</div></div>`
          : "";
        const hint = isTg
          ? "Paste your @BotFather Bot Token (e.g. 123456:ABC-DEF...). Encrypted with AES-GCM in TiDB."
          : cat?.authHint ||
            (weirMatched
              ? "Public X (Twitter) data only (no Reddit). Weir OAuth 2.1 (Google sign-in in Yantra, then Weir approval) or Bearer API key (weir_live_...)."
              : "Enter your API key / Bearer token (leave blank if public). Encrypted with AES-GCM.");
        const aggLinkHtml = aggMeta.isAggregator
          ? `<p style="margin:-8px 0 14px;font-size:12px"><a href="${escapeHtml(aggMeta.providerSetupUrl)}" target="_blank" rel="noopener noreferrer" style="color:#4f46e5;font-weight:600;text-decoration:none">Open ${escapeHtml(name || "Provider")} Dashboard &rarr;</a></p>`
          : "";
        const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${actionLabel} ${escapeHtml(name || "Service")} · Vidhak Yantra</title><style>body{font-family:system-ui,-apple-system,sans-serif;background:#fff;color:#18181b;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px}.card{background:#fff;border:1px solid #e4e4e7;border-radius:16px;max-width:440px;width:100%;padding:28px;box-shadow:0 10px 30px rgba(0,0,0,0.06)}.badge{display:inline-flex;background:#eef2ff;color:#4338ca;border:1px solid #c7d2fe;border-radius:9999px;padding:4px 10px;font-size:12px;font-weight:600;margin-bottom:14px}h2{margin:0 0 6px;font-size:20px;color:#09090b}p{margin:0 0 16px;color:#52525b;font-size:13px;line-height:1.5}label{display:block;font-size:12px;font-weight:600;color:#27272a;margin:10px 0 4px}input,select{width:100%;box-sizing:border-box;border:1px solid #d4d4d8;border-radius:8px;padding:9px 11px;font-size:13px}button{width:100%;margin-top:16px;background:#4f46e5;color:#fff;border:none;border-radius:10px;padding:11px;font-size:14px;font-weight:600;cursor:pointer}button:hover{background:#4338ca}</style></head><body><div class="card"><span class="badge">Vidhak &times; Yantra</span><h2>${actionLabel} ${escapeHtml(name || "MCP Service")}</h2><p>${escapeHtml(hint)}</p>${aggLinkHtml}${oauthBoxHtml}<form method="POST" action="${baseOrigin}/api/connect"><input type="hidden" name="slug" value="${escapeHtml(slug)}"/><label>Service Name</label><input name="name" required value="${escapeHtml(name)}" placeholder="e.g. Composio MCP, Telegram Bot, or Notion MCP"/><label>Endpoint URL</label><input name="url" type="url" required value="${escapeHtml(defaultUrl)}" placeholder="https://..."/><label>Transport</label><select name="transport"><option value="streamable-http"${transport === "streamable-http" ? " selected" : ""}>Streamable HTTP</option><option value="sse"${transport === "sse" ? " selected" : ""}>SSE</option></select><label>${isTg ? "Telegram Bot Token (@BotFather)" : "Bearer Token / API Key (optional for public MCPs)"}</label><input name="bearerToken" type="password" ${isTg ? "required" : ""} placeholder="${isTg ? "123456789:AAH..." : "Bearer token or API key"}"/><button type="submit">${isReauth ? "Save &amp; Reauthorize" : "Save &amp; Connect"}</button></form></div></body></html>`;
        return new Response(html, {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
        });
      }
      if (request.method === "POST") {
        if (!user?.sub)
          return jsonResponse(
            { error: "unauthorized", error_description: "Google Sign-In required" },
            401,
          );
        const ct = request.headers.get("content-type") || "";
        const data = ct.includes("application/json")
          ? await request.json().catch(() => ({}))
          : Object.fromEntries((await request.formData()).entries());
        const name = String(data.name || "MCP Server").trim();
        const slug =
          String(data.slug || name)
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "") || "mcp-server";
        const targetUrl = normalizeWorkerMcpUrl(data.url);
        const transport = String(data.transport || "streamable-http").trim();
        const bearerToken = String(data.bearerToken || "").trim();
        const authType = bearerToken ? "bearer" : String(data.authType || "none").trim();
        if (!targetUrl)
          return jsonResponse(
            { error: "invalid_request", error_description: "url is required" },
            400,
          );

        let detail = "";
        if (slug === "telegram-bot" || targetUrl.includes("api.telegram.org")) {
          const bot = await callTelegramApi(bearerToken, "getMe");
          detail = `Verified Telegram Bot @${bot.username || bot.first_name}.`;
        } else if (slug === "unsplash-mcp" || targetUrl.includes("api.unsplash.com")) {
          await callUnsplashApi(bearerToken, "/photos?per_page=1");
          detail = "Verified Unsplash API Access Key.";
        }
        const existingSaved = await listUserSavedMcps(env, user.sub).catch(() => []);
        const normalizedTargetUrl = targetUrl.trim().toLowerCase();
        const existingMatch = existingSaved.find(
          (saved) =>
            String(saved.url || "")
              .trim()
              .toLowerCase() === normalizedTargetUrl ||
            (slug && saved.slug === slug),
        );
        const srvId = await upsertUserSavedMcp(env, user, {
          id: existingMatch?.id || `srv-${slug}-${user.sub}`.slice(0, 120),
          slug: existingMatch?.slug || slug,
          name: existingMatch?.name || name,
          url: targetUrl,
          transport,
          authType,
          bearerToken,
        });
        if (!detail) {
          try {
            const info = await connectRemoteMcp({
              url: targetUrl,
              transport,
              authType,
              bearerToken,
            });
            const count = await syncServerToolsToTidb(
              env,
              user.sub,
              { id: srvId, slug, name },
              info.tools || [],
            );
            detail = `Connected and indexed ${count} tools.`;
          } catch (e) {
            detail = `Saved credentials (sync note: ${e instanceof Error ? e.message : String(e)}).`;
          }
        }
        if (ct.includes("application/json")) {
          return jsonResponse({ ok: true, serverId: srvId, slug, name, detail }, 200, {
            "Cache-Control": "no-store",
          });
        }
        const okHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Connected · Vidhak Yantra</title><style>body{font-family:system-ui,-apple-system,sans-serif;background:#fff;color:#18181b;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px}.card{border:1px solid #e4e4e7;border-radius:16px;max-width:420px;width:100%;padding:28px;text-align:center}a{display:inline-block;margin-top:16px;background:#4f46e5;color:#fff;text-decoration:none;border-radius:10px;padding:10px 18px;font-size:13px;font-weight:600}</style></head><body><div class="card"><h2>Connected: ${escapeHtml(name)}</h2><p>${escapeHtml(detail)}</p><p style="font-size:12px;color:#71717a">You can return to your AI chat now and use it directly.</p><a href="${baseOrigin}">Open Yantra Dashboard</a></div></body></html>`;
        return new Response(okHtml, {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
        });
      }
    }

    if (subPath === "/api/oauth/mcp/client-metadata") {
      return jsonResponse(
        {
          client_id: `${baseOrigin}/api/oauth/mcp/client-metadata`,
          client_name: "Vidhak Yantra MCP Hub",
          client_uri: baseOrigin,
          redirect_uris: [`${baseOrigin}/api/oauth/mcp/callback`],
          grant_types: ["authorization_code", "refresh_token"],
          response_types: ["code"],
          token_endpoint_auth_method: "none",
        },
        200,
        { "Cache-Control": "public, max-age=300" },
      );
    }

    if (subPath === "/api/oauth/mcp/start") {
      const isPost = request.method === "POST";
      const body = isPost ? await request.json().catch(() => ({})) : {};
      const targetUrl = String(isPost ? body.url || "" : url.searchParams.get("url") || "").trim();
      const rawReturnTo = String(
        (isPost
          ? body.returnTo || body.return_to
          : url.searchParams.get("returnTo") || url.searchParams.get("return_to")) ||
          "/yantra/mcp-hub",
      );
      const returnTo = rawReturnTo.startsWith("/yantra") ? rawReturnTo : "/yantra/mcp-hub";
      const failRedirect = (msg, status = 400) => {
        if (isPost) {
          return jsonResponse(
            { ok: false, error: String(msg || "OAuth initialization failed") },
            status,
            { "Cache-Control": "no-store" },
          );
        }
        const dest = new URL(returnTo, baseOrigin);
        dest.searchParams.set(
          "mcp_oauth_error",
          String(msg || "OAuth initialization failed").slice(0, 260),
        );
        return Response.redirect(dest.toString(), 302);
      };
      if (!targetUrl) return failRedirect("Missing MCP server URL for OAuth.");
      const sessionUser = await getAuthenticatedUser(request, env);
      if (!sessionUser?.sub && googleConfigured) {
        const resumeQs = isPost
          ? new URLSearchParams({
              url: targetUrl,
              returnTo,
              ...(body.name ? { name: String(body.name) } : {}),
              ...(body.slug ? { slug: String(body.slug) } : {}),
              ...(body.serverId ? { serverId: String(body.serverId) } : {}),
              ...(body.transport ? { transport: String(body.transport) } : {}),
              ...(body.scope ? { scope: String(body.scope) } : {}),
              ...(body.promptConsent ? { promptConsent: "1" } : {}),
              ...(body.clientId ? { clientId: String(body.clientId) } : {}),
              ...(body.tokenAuthMethod ? { tokenAuthMethod: String(body.tokenAuthMethod) } : {}),
              ...(body.authorizationEndpoint
                ? { authorizationEndpoint: String(body.authorizationEndpoint) }
                : {}),
              ...(body.tokenEndpoint ? { tokenEndpoint: String(body.tokenEndpoint) } : {}),
              ...(body.resource ? { resource: String(body.resource) } : {}),
            }).toString()
          : url.searchParams.toString();
        const resumeUrl = `/yantra/api/oauth/mcp/start?${resumeQs}`;
        const googleLoginUrl = new URL(`${baseOrigin}/api/oauth/google/login`);
        googleLoginUrl.searchParams.set("return_to", resumeUrl);
        if (isPost) {
          return jsonResponse(
            {
              ok: false,
              error: "yantra_signin_required",
              loginUrl: googleLoginUrl.toString(),
            },
            401,
            { "Cache-Control": "no-store" },
          );
        }
        return Response.redirect(googleLoginUrl.toString(), 302);
      }
      if (!sessionUser?.sub) {
        return jsonResponse(
          {
            error: "yantra_signin_required",
            error_description: "Sign in to Yantra before connecting OAuth MCP.",
          },
          401,
        );
      }
      try {
        const name =
          String(isPost ? body.name || "" : url.searchParams.get("name") || "").trim() ||
          new URL(targetUrl).hostname;
        const slug = String(isPost ? body.slug || "" : url.searchParams.get("slug") || "").trim();
        const serverId = String(
          isPost ? body.serverId || "" : url.searchParams.get("serverId") || "",
        ).trim();
        const promptConsent = isPost
          ? body.promptConsent === true
          : url.searchParams.get("promptConsent") === "1";
        const transportParam = isPost ? body.transport : url.searchParams.get("transport");
        const transport = transportParam === "sse" ? "sse" : "streamable-http";

        let savedOAuth = null;
        if (serverId && getTidbConfig(env).enabled) {
          const savedList = await listUserSavedMcps(env, sessionUser.sub).catch(() => []);
          savedOAuth = savedList.find((s) => s.id === serverId) || null;
        }

        const requestedScope = String(
          (isPost ? body.scope : url.searchParams.get("scope")) ?? savedOAuth?.oauthScope ?? "",
        ).trim();
        const defaultScope =
          new URL(targetUrl).hostname.toLowerCase() === "calendarmcp.googleapis.com"
            ? GOOGLE_CALENDAR_MCP_DEFAULT_SCOPE
            : "";
        const explicitScope = requestedScope || defaultScope;
        const requestedClientId = String(
          (isPost ? body.clientId : url.searchParams.get("clientId")) ?? savedOAuth?.clientId ?? "",
        ).trim();
        const requestedClientSecret = String(
          (isPost ? body.clientSecret : "") || savedOAuth?.clientSecret || "",
        ).trim();
        const requestedTokenAuthMethod = String(
          (isPost ? body.tokenAuthMethod : url.searchParams.get("tokenAuthMethod")) ??
            savedOAuth?.tokenAuthMethod ??
            "",
        ).trim();
        const oauthClientConfig = resolveWorkerMcpOAuthClientConfig({
          env,
          targetUrl,
          clientId: requestedClientId,
          clientSecret: requestedClientSecret,
          tokenAuthMethod: requestedTokenAuthMethod,
        });
        const manualAuthEndpoint = String(
          (isPost ? body.authorizationEndpoint : url.searchParams.get("authorizationEndpoint")) ??
            savedOAuth?.authorizationEndpoint ??
            "",
        ).trim();
        const manualTokenEndpoint = String(
          (isPost ? body.tokenEndpoint : url.searchParams.get("tokenEndpoint")) ??
            savedOAuth?.tokenEndpoint ??
            "",
        ).trim();
        const manualResource = String(
          (isPost ? body.resource : url.searchParams.get("resource")) ??
            savedOAuth?.oauthResource ??
            "",
        ).trim();

        const discovery = await discoverWorkerMcpOAuth(targetUrl, {
          authorizationEndpoint: manualAuthEndpoint,
          tokenEndpoint: manualTokenEndpoint,
          resource: manualResource,
          scope: explicitScope,
        });
        const callbackUrl = `${baseOrigin}/api/oauth/mcp/callback`;
        const clientMetadataUrl = `${baseOrigin}/api/oauth/mcp/client-metadata`;
        const creds = await registerWorkerOAuthClient({
          discovery,
          callbackUrl,
          clientMetadataUrl,
          ...oauthClientConfig,
        });
        const { codeVerifier, codeChallenge } = await generateWorkerPkcePair();
        const nonceBytes = new Uint8Array(24);
        crypto.getRandomValues(nonceBytes);
        const nonce = b64urlEncode(nonceBytes);
        const scopeToUse = explicitScope || discovery.scope;
        const txToken = await sealOAuthPayload(
          {
            type: "mcp_remote_oauth_tx",
            nonce,
            codeVerifier,
            clientId: creds.clientId,
            clientSecret: creds.clientSecret,
            tokenAuthMethod: creds.tokenAuthMethod,
            scope: scopeToUse,
            authorizationEndpoint: discovery.authorizationEndpoint,
            tokenEndpoint: discovery.tokenEndpoint,
            redirectUri: callbackUrl,
            mcpUrl: discovery.mcpUrl,
            serverId,
            name,
            slug,
            transport,
            resource: discovery.resource,
            userSub: sessionUser.sub,
            userEmail: sessionUser.email || "",
            returnTo,
            exp: Date.now() + 10 * 60 * 1000,
          },
          env,
        );
        const authorizeUrl = buildWorkerMcpOAuthAuthorizationUrl({
          authorizationEndpoint: discovery.authorizationEndpoint,
          clientId: creds.clientId,
          redirectUri: callbackUrl,
          state: nonce,
          codeChallenge,
          scope: scopeToUse,
          resource: discovery.resource,
          promptConsent,
        });

        const cookieHeader = `yantra_mcp_oauth_tx=${encodeURIComponent(txToken)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`;
        if (isPost) {
          return jsonResponse({ ok: true, authorizeUrl }, 200, {
            "Cache-Control": "no-store",
            "Set-Cookie": cookieHeader,
          });
        }
        return new Response(null, {
          status: 302,
          headers: {
            Location: authorizeUrl,
            "Set-Cookie": cookieHeader,
          },
        });
      } catch (err) {
        return failRedirect(err instanceof Error ? err.message : "Failed to start MCP OAuth");
      }
    }

    if (subPath === "/api/oauth/mcp/callback") {
      const txCookie = getCookie(request, "yantra_mcp_oauth_tx");
      const tx = txCookie ? await openOAuthPayload(txCookie, env) : null;
      const returnTo =
        tx?.returnTo && String(tx.returnTo).startsWith("/yantra")
          ? String(tx.returnTo)
          : "/yantra/mcp-hub";
      const failRedirect = (msg) => {
        const dest = new URL(returnTo, baseOrigin);
        dest.searchParams.set("mcp_oauth_error", String(msg || "OAuth failed").slice(0, 260));
        return new Response(null, {
          status: 302,
          headers: {
            Location: dest.toString(),
            "Set-Cookie": "yantra_mcp_oauth_tx=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0",
          },
        });
      };
      const oauthError = url.searchParams.get("error");
      if (oauthError) {
        return failRedirect(
          `OAuth authorization failed: ${url.searchParams.get("error_description") || oauthError}`,
        );
      }
      const code = (url.searchParams.get("code") || "").trim();
      const state = (url.searchParams.get("state") || "").trim();
      if (tx?.type !== "mcp_remote_oauth_tx" || !state || !timingSafeEqualStr(state, tx.nonce)) {
        return failRedirect("Invalid or expired OAuth state. Please try connecting again.");
      }
      if (!code) {
        return failRedirect("OAuth provider did not return an authorization code.");
      }
      const sessionUser = await getAuthenticatedUser(request, env);
      if (sessionUser?.sub && tx.userSub && sessionUser.sub !== tx.userSub) {
        return failRedirect(
          "The Yantra account changed during OAuth authorization. Retry the connection.",
        );
      }
      if (!getTidbConfig(env).enabled) {
        return failRedirect("TiDB cloud storage is unavailable.");
      }
      try {
        const tokens = await exchangeWorkerMcpOAuthCode({
          tokenEndpoint: tx.tokenEndpoint,
          clientId: tx.clientId,
          clientSecret: tx.clientSecret,
          tokenAuthMethod: tx.tokenAuthMethod,
          code,
          redirectUri: tx.redirectUri,
          codeVerifier: tx.codeVerifier,
          resource: tx.resource,
        });
        const effectiveUser = sessionUser?.sub
          ? sessionUser
          : { sub: tx.userSub, email: tx.userEmail || "" };
        const cleanSlug =
          String(tx.slug || tx.name || "mcp-oauth")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 80) || "mcp-oauth";
        const savedServerId = (tx.serverId || `srv-${cleanSlug}-${effectiveUser.sub}`).slice(
          0,
          120,
        );
        const existingSavedServers = await listUserSavedMcps(env, effectiveUser).catch(() => []);
        const existingSavedServer = existingSavedServers.find(
          (saved) =>
            saved.id === savedServerId ||
            String(saved.url || "")
              .trim()
              .toLowerCase() ===
              String(tx.mcpUrl || "")
                .trim()
                .toLowerCase(),
        );
        const srv = {
          id: existingSavedServer?.id || savedServerId,
          slug: existingSavedServer?.slug || cleanSlug,
          name: tx.name || "OAuth MCP Server",
          url: tx.mcpUrl,
          transport: tx.transport || "streamable-http",
          authType: "oauth",
          bearerToken: tokens.accessToken,
          refreshToken: preserveWorkerOAuthRefreshToken(
            tokens.refreshToken,
            existingSavedServer?.refreshToken,
          ),
          tokenExpiresAt: tokens.tokenExpiresAt,
          clientId: tx.clientId,
          clientSecret: tx.clientSecret,
          tokenAuthMethod: tx.tokenAuthMethod,
          oauthScope: tx.scope || "",
          authorizationEndpoint: tx.authorizationEndpoint || "",
          tokenEndpoint: tx.tokenEndpoint,
          oauthResource: tx.resource,
        };
        const savedId = await upsertUserSavedMcp(env, effectiveUser, srv);
        const savedSrv = { ...srv, id: savedId };
        const info = await connectSavedOrRemoteMcp(
          {
            url: savedSrv.url,
            transport: savedSrv.transport,
            authType: "oauth",
            bearerToken: tokens.accessToken,
          },
          savedSrv,
          env,
        ).catch(() => ({ tools: [] }));
        if (info.sessionId) {
          await upsertUserSavedMcp(env, effectiveUser, {
            ...savedSrv,
            sessionId: info.sessionId,
          }).catch(() => {});
        }
        await syncServerToolsToTidb(env, effectiveUser.sub, savedSrv, info.tools || []).catch(
          () => {},
        );
        const destination = new URL(returnTo, baseOrigin);
        destination.searchParams.set("mcp_oauth_connected", savedSrv.name);
        const headers = new Headers({ Location: destination.toString() });
        headers.append(
          "Set-Cookie",
          "yantra_mcp_oauth_tx=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0",
        );
        if (!sessionUser?.sub && tx.userSub) {
          const refreshedSession = await signPayload(
            {
              type: "user_session",
              sub: tx.userSub,
              email: tx.userEmail || "",
              name: tx.userEmail || "Google User",
              picture: "",
              exp: Date.now() + 7 * 86400000,
            },
            secret,
          );
          headers.append("Set-Cookie", makeSessionCookie(refreshedSession, 604800));
        }
        return new Response(null, { status: 302, headers });
      } catch (err) {
        return failRedirect(err instanceof Error ? err.message : "OAuth token exchange failed.");
      }
    }

    if (subPath === "/api/oauth/mcp/refresh") {
      if (request.method !== "POST") {
        return jsonResponse({ ok: false, error: "Method not allowed" }, 405, {
          "Cache-Control": "no-store",
        });
      }
      try {
        const body = await request.json().catch(() => ({}));
        const refreshToken = String(body.refreshToken || "").trim();
        if (!refreshToken) {
          return jsonResponse({ ok: false, error: "refreshToken is required." }, 400, {
            "Cache-Control": "no-store",
          });
        }
        // credentialId is an AES-GCM sealed record issued by this worker; the
        // endpoint is never an anonymous POST proxy to arbitrary token hosts.
        const credentialId = String(body.credentialId || "").trim();
        const credential = credentialId ? await openOAuthPayload(credentialId, env) : null;
        if (
          credential?.type !== "mcp_oauth_credential" ||
          !credential.clientId ||
          !credential.tokenEndpoint
        ) {
          return jsonResponse(
            {
              ok: false,
              error: "This server must be reconnected before its token can be refreshed.",
            },
            400,
            { "Cache-Control": "no-store" },
          );
        }
        const tokens = await refreshWorkerMcpOAuthToken({
          tokenEndpoint: String(credential.tokenEndpoint),
          clientId: String(credential.clientId),
          clientSecret: credential.clientSecret ? String(credential.clientSecret) : undefined,
          tokenAuthMethod: credential.tokenAuthMethod
            ? String(credential.tokenAuthMethod)
            : undefined,
          refreshToken,
          resource: credential.resource ? String(credential.resource) : undefined,
        });
        return jsonResponse({ ok: true, ...tokens }, 200, { "Cache-Control": "no-store" });
      } catch (err) {
        return jsonResponse(
          { ok: false, error: err instanceof Error ? err.message : "OAuth refresh failed." },
          500,
          { "Cache-Control": "no-store" },
        );
      }
    }

    if (subPath === "/api/oauth/github/login") {
      const ghClientId = (env?.GITHUB_OAUTH_CLIENT_ID || env?.GITHUB_CLIENT_ID || "").trim();
      if (!ghClientId) {
        return jsonResponse(
          {
            error: "github_oauth_not_configured",
            error_description:
              "Set GITHUB_OAUTH_CLIENT_ID and GITHUB_OAUTH_CLIENT_SECRET on vidhak-yantra-proxy.",
          },
          500,
        );
      }
      const sessionUser = await getAuthenticatedUser(request, env);
      const rawReturnTo = url.searchParams.get("return_to") || "/yantra/mcp-hub";
      const returnTo = rawReturnTo.startsWith("/yantra") ? rawReturnTo : "/yantra/mcp-hub";
      if (!sessionUser?.sub) {
        if (!googleConfigured) {
          return jsonResponse(
            {
              error: "yantra_signin_required",
              error_description: "Sign in to Yantra before connecting GitHub.",
            },
            401,
          );
        }
        const resumeGithubLogin = `/yantra/api/oauth/github/login?return_to=${encodeURIComponent(returnTo)}`;
        const googleLoginUrl = new URL(`${baseOrigin}/api/oauth/google/login`);
        googleLoginUrl.searchParams.set("return_to", resumeGithubLogin);
        return Response.redirect(googleLoginUrl.toString(), 302);
      }
      const state = await signPayload(
        {
          type: "github_oauth_state",
          returnTo,
          userSub: sessionUser?.sub || "",
          userEmail: sessionUser?.email || "",
          nonce: crypto.randomUUID(),
          exp: Date.now() + 10 * 60 * 1000,
        },
        secret,
      );
      const ghAuthUrl = new URL("https://github.com/login/oauth/authorize");
      ghAuthUrl.searchParams.set("client_id", ghClientId);
      ghAuthUrl.searchParams.set("redirect_uri", `${baseOrigin}/api/oauth/github/callback`);
      ghAuthUrl.searchParams.set("scope", "repo workflow read:user offline_access");
      ghAuthUrl.searchParams.set("state", state);
      return Response.redirect(ghAuthUrl.toString(), 302);
    }

    if (subPath === "/api/oauth/github/callback") {
      const ghClientId = (env?.GITHUB_OAUTH_CLIENT_ID || env?.GITHUB_CLIENT_ID || "").trim();
      const ghClientSecret = (
        env?.GITHUB_OAUTH_CLIENT_SECRET ||
        env?.GITHUB_CLIENT_SECRET ||
        ""
      ).trim();
      if (!ghClientId || !ghClientSecret) {
        return jsonResponse({ error: "github_oauth_not_configured" }, 500);
      }
      const oauthError = url.searchParams.get("error");
      const oauthErrorDesc = url.searchParams.get("error_description") || "";
      const stateToken = url.searchParams.get("state") || "";
      const statePayload = stateToken ? await verifyPayload(stateToken, secret) : null;
      const safeReturnTo =
        statePayload?.returnTo && String(statePayload.returnTo).startsWith("/yantra")
          ? String(statePayload.returnTo)
          : "/yantra/mcp-hub";
      const ghFailRedirect = (errCode, errDetail = "") => {
        const dest = new URL(safeReturnTo, baseOrigin);
        dest.searchParams.set("gh_error", String(errCode || "oauth_failed"));
        if (errDetail) {
          dest.searchParams.set("gh_error_detail", String(errDetail).slice(0, 220));
        }
        return Response.redirect(dest.toString(), 302);
      };
      if (oauthError) {
        return ghFailRedirect(oauthError, oauthErrorDesc);
      }
      const code = url.searchParams.get("code") || "";
      if (!code || !statePayload || statePayload.type !== "github_oauth_state") {
        return ghFailRedirect("invalid_state");
      }
      const githubUserSub = String(statePayload.userSub || "").trim();
      if (!githubUserSub) {
        return ghFailRedirect("yantra_signin_required");
      }
      const sessionUser = await getAuthenticatedUser(request, env);
      if (sessionUser?.sub && sessionUser.sub !== githubUserSub) {
        return ghFailRedirect("yantra_account_changed");
      }
      if (!getTidbConfig(env).enabled) {
        return ghFailRedirect("storage_unavailable");
      }

      const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "User-Agent": "vidhak-yantra-mcp-hub",
        },
        body: JSON.stringify({
          client_id: ghClientId,
          client_secret: ghClientSecret,
          code,
          redirect_uri: `${baseOrigin}/api/oauth/github/callback`,
        }),
      });
      const tokenJson = await tokenRes.json().catch(() => ({}));
      if (tokenJson?.error) {
        return ghFailRedirect(tokenJson.error, tokenJson.error_description || "");
      }
      if (!tokenRes.ok) {
        return ghFailRedirect("token_exchange_failed", `HTTP ${tokenRes.status}`);
      }
      const ghAccessToken = String(tokenJson.access_token || "").trim();
      if (!ghAccessToken) {
        return ghFailRedirect("missing_access_token");
      }

      let ghLogin = "github-user";
      try {
        const ghUserRes = await fetch("https://api.github.com/user", {
          headers: {
            Authorization: `Bearer ${ghAccessToken}`,
            Accept: "application/vnd.github+json",
            "User-Agent": "vidhak-yantra-mcp-hub",
          },
        });
        if (ghUserRes.ok) {
          const ghProfile = await ghUserRes.json();
          ghLogin = ghProfile.login || ghLogin;
        }
      } catch {
        // ignore optional GitHub profile fetch error
      }

      const effectiveUser = sessionUser?.sub
        ? sessionUser
        : { sub: githubUserSub, email: statePayload.userEmail || "" };
      const ghSrv = {
        id: `srv-github-oauth-${effectiveUser.sub}`,
        slug: "github-mcp",
        name: `GitHub (@${ghLogin})`,
        url: "https://api.githubcopilot.com/mcp/",
        transport: "streamable-http",
        authType: "bearer",
        bearerToken: ghAccessToken,
        refreshToken: String(tokenJson.refresh_token || "").trim(),
        tokenExpiresAt: getGithubTokenExpiry(tokenJson.expires_in),
        refreshTokenExpiresAt: getGithubTokenExpiry(tokenJson.refresh_token_expires_in),
      };
      try {
        await upsertUserSavedMcp(env, effectiveUser, ghSrv);
      } catch (err) {
        console.error("Failed to persist GitHub OAuth connection to TiDB:", err);
        return Response.redirect(`${baseOrigin}?gh_error=connection_save_failed`, 302);
      }

      const info = await connectSavedOrRemoteMcp(
        {
          url: ghSrv.url,
          transport: ghSrv.transport,
          authType: ghSrv.authType,
          bearerToken: ghAccessToken,
        },
        ghSrv,
        env,
      ).catch(() => ({ tools: GITHUB_TOOLS }));
      await syncServerToolsToTidb(
        env,
        effectiveUser.sub,
        ghSrv,
        info.tools?.length ? info.tools : GITHUB_TOOLS,
      ).catch(() => {});

      const returnTo = String(statePayload.returnTo || "/yantra/mcp-hub").startsWith("/yantra")
        ? String(statePayload.returnTo || "/yantra/mcp-hub")
        : "/yantra/mcp-hub";
      const destination = new URL(returnTo, baseOrigin);
      destination.searchParams.set("gh_connected", ghLogin);
      const headers = new Headers({ Location: destination.toString() });
      if (!sessionUser?.sub && statePayload.userSub) {
        const refreshedSession = await signPayload(
          {
            type: "user_session",
            sub: statePayload.userSub,
            email: statePayload.userEmail || "",
            name: statePayload.userEmail || "Google User",
            picture: "",
            exp: Date.now() + 7 * 86400000,
          },
          secret,
        );
        headers.append("Set-Cookie", makeSessionCookie(refreshedSession, 604800));
      }
      return new Response(null, { status: 302, headers });
    }

    if (subPath === "/api/oauth/blogger/login") {
      if (!googleConfigured) {
        return jsonResponse(
          {
            error: "google_oauth_not_configured",
            error_description:
              "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on vidhak-yantra-proxy.",
          },
          500,
        );
      }
      const sessionUser = await getAuthenticatedUser(request, env);
      const rawReturnTo = url.searchParams.get("return_to") || "/yantra/mcp-hub";
      const returnTo = rawReturnTo.startsWith("/yantra") ? rawReturnTo : "/yantra/mcp-hub";
      const state = await signPayload(
        {
          type: "blogger_oauth_state",
          returnTo,
          userSub: sessionUser?.sub || "",
          userEmail: sessionUser?.email || "",
          nonce: crypto.randomUUID(),
          exp: Date.now() + 10 * 60 * 1000,
        },
        secret,
      );
      const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      authUrl.searchParams.set("client_id", googleClientId);
      authUrl.searchParams.set("redirect_uri", `${baseOrigin}/api/oauth/google/callback`);
      authUrl.searchParams.set("response_type", "code");
      authUrl.searchParams.set(
        "scope",
        "openid email profile https://www.googleapis.com/auth/blogger",
      );
      authUrl.searchParams.set("access_type", "offline");
      authUrl.searchParams.set("prompt", "consent select_account");
      authUrl.searchParams.set("state", state);
      return Response.redirect(authUrl.toString(), 302);
    }

    if (subPath === "/api/oauth/blogger/callback") {
      return completeGoogleServiceOAuth(
        request,
        env,
        url,
        baseOrigin,
        secret,
        googleClientId,
        googleClientSecret,
        BLOGGER_OAUTH_CFG,
      );
    }

    if (subPath === "/api/oauth/gforms/login") {
      if (!googleConfigured) {
        return jsonResponse(
          {
            error: "google_oauth_not_configured",
            error_description:
              "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on vidhak-yantra-proxy.",
          },
          500,
        );
      }
      const sessionUser = await getAuthenticatedUser(request, env);
      const rawReturnTo = url.searchParams.get("return_to") || "/yantra/mcp-hub";
      const returnTo = rawReturnTo.startsWith("/yantra") ? rawReturnTo : "/yantra/mcp-hub";
      const state = await signPayload(
        {
          type: "gforms_oauth_state",
          returnTo,
          userSub: sessionUser?.sub || "",
          userEmail: sessionUser?.email || "",
          nonce: crypto.randomUUID(),
          exp: Date.now() + 10 * 60 * 1000,
        },
        secret,
      );
      const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      authUrl.searchParams.set("client_id", googleClientId);
      authUrl.searchParams.set("redirect_uri", `${baseOrigin}/api/oauth/google/callback`);
      authUrl.searchParams.set("response_type", "code");
      authUrl.searchParams.set(
        "scope",
        "openid email profile https://www.googleapis.com/auth/forms.body https://www.googleapis.com/auth/forms.responses.readonly",
      );
      authUrl.searchParams.set("access_type", "offline");
      authUrl.searchParams.set("prompt", "consent select_account");
      authUrl.searchParams.set("state", state);
      return Response.redirect(authUrl.toString(), 302);
    }

    if (subPath === "/api/oauth/gforms/callback") {
      return completeGoogleServiceOAuth(
        request,
        env,
        url,
        baseOrigin,
        secret,
        googleClientId,
        googleClientSecret,
        GFORMS_OAUTH_CFG,
      );
    }

    const extraOAuthMatch = subPath.match(
      /^\/api\/oauth\/(gdocs|gappsscript|gsheets|gslides|gmail)\/(login|callback)$/,
    );
    if (extraOAuthMatch) {
      const [, svcKey, action] = extraOAuthMatch;
      const svcCfg = GOOGLE_SERVICE_OAUTH_CFGS[svcKey];
      if (action === "login") {
        if (!googleConfigured) {
          return jsonResponse(
            {
              error: "google_oauth_not_configured",
              error_description:
                "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on vidhak-yantra-proxy.",
            },
            500,
          );
        }
        const sessionUser = await getAuthenticatedUser(request, env);
        const rawReturnTo = url.searchParams.get("return_to") || "/yantra/mcp-hub";
        const returnTo = rawReturnTo.startsWith("/yantra") ? rawReturnTo : "/yantra/mcp-hub";
        const state = await signPayload(
          {
            type: svcCfg.expectedStateType,
            returnTo,
            userSub: sessionUser?.sub || "",
            userEmail: sessionUser?.email || "",
            nonce: crypto.randomUUID(),
            exp: Date.now() + 10 * 60 * 1000,
          },
          secret,
        );
        const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
        authUrl.searchParams.set("client_id", googleClientId);
        authUrl.searchParams.set("redirect_uri", `${baseOrigin}/api/oauth/google/callback`);
        authUrl.searchParams.set("response_type", "code");
        authUrl.searchParams.set("scope", svcCfg.scope);
        authUrl.searchParams.set("access_type", "offline");
        authUrl.searchParams.set("prompt", "consent select_account");
        authUrl.searchParams.set("state", state);
        return Response.redirect(authUrl.toString(), 302);
      }
      return completeGoogleServiceOAuth(
        request,
        env,
        url,
        baseOrigin,
        secret,
        googleClientId,
        googleClientSecret,
        svcCfg,
      );
    }

    if (
      subPath === "/.well-known/oauth-protected-resource" ||
      subPath === "/.well-known/oauth-protected-resource/mcp" ||
      subPath === "/.well-known/oauth-protected-resource/yantra/mcp" ||
      subPath === "/.well-known/oauth-protected-resource/yantra"
    ) {
      return jsonResponse(
        {
          resource: `${baseOrigin}/mcp`,
          authorization_servers: [baseOrigin],
          bearer_methods_supported: ["header"],
          scopes_supported: ["mcp:tools"],
        },
        200,
        { "Cache-Control": "no-store" },
      );
    }

    if (
      subPath === "/.well-known/oauth-authorization-server" ||
      subPath === "/.well-known/oauth-authorization-server/yantra" ||
      subPath === "/.well-known/openid-configuration" ||
      subPath === "/.well-known/openid-configuration/yantra"
    ) {
      return jsonResponse(
        {
          issuer: baseOrigin,
          authorization_endpoint: `${baseOrigin}/api/oauth/authorize`,
          token_endpoint: `${baseOrigin}/api/oauth/token`,
          registration_endpoint: `${baseOrigin}/api/oauth/register`,
          response_types_supported: ["code"],
          response_modes_supported: ["query"],
          grant_types_supported: ["authorization_code", "refresh_token"],
          code_challenge_methods_supported: ["S256"],
          token_endpoint_auth_methods_supported: [
            "none",
            "client_secret_post",
            "client_secret_basic",
          ],
          scopes_supported: ["mcp:tools"],
        },
        200,
        { "Cache-Control": "no-store" },
      );
    }

    if (subPath === "/api/oauth/register" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const redirectUris = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];
      for (const uri of redirectUris) {
        if (typeof uri !== "string") {
          return jsonResponse({ error: "invalid_redirect_uri" }, 400);
        }
        try {
          validateOAuthRedirectUri(uri);
        } catch (err) {
          return jsonResponse(
            {
              error: "invalid_redirect_uri",
              error_description: err instanceof Error ? err.message : "Invalid redirect_uri",
            },
            400,
          );
        }
      }
      if (redirectUris.length === 0) {
        return jsonResponse(
          {
            error: "invalid_redirect_uri",
            error_description:
              "redirect_uris must contain at least one https URI for authorization_code grants.",
          },
          400,
        );
      }
      // RFC 7591 registration persisted in TiDB oauth_clients with an opaque random
      // client_id so rotating signing secrets never invalidates stored clients.
      let registered;
      try {
        registered = await createOAuthClient(env, {
          clientName: body.client_name || "MCP Client",
          redirectUris,
          tokenEndpointAuthMethod: body.token_endpoint_auth_method || "none",
        });
      } catch (err) {
        return jsonResponse(
          {
            error: "server_error",
            error_description:
              err instanceof Error ? err.message : "Failed to persist client registration.",
          },
          503,
        );
      }
      return jsonResponse(
        {
          client_id: registered.clientId,
          client_id_issued_at: Math.floor(registered.createdAt / 1000),
          client_name: registered.clientName,
          redirect_uris: registered.redirectUris,
          grant_types: body.grant_types || ["authorization_code", "refresh_token"],
          response_types: body.response_types || ["code"],
          token_endpoint_auth_method: registered.tokenEndpointAuthMethod,
        },
        201,
        { "Cache-Control": "no-store" },
      );
    }

    if (subPath === "/api/oauth/authorize") {
      const user = await getAuthenticatedUser(request, env);
      if (request.method === "GET") {
        const sp = url.searchParams;
        const redirectUri = sp.get("redirect_uri") || "";
        if (!redirectUri) {
          return jsonResponse(
            { error: "invalid_request", error_description: "Missing redirect_uri" },
            400,
          );
        }
        try {
          validateOAuthRedirectUri(redirectUri);
        } catch (err) {
          return jsonResponse(
            {
              error: "invalid_request",
              error_description: err instanceof Error ? err.message : "Invalid redirect_uri",
            },
            400,
          );
        }

        const rawClientId = sp.get("client_id") || "";
        const registeredClient = rawClientId
          ? await lookupOAuthClient(env, rawClientId, secret)
          : null;
        if (registeredClient?.type !== "client_registration") {
          return invalidClientResponse(request);
        }
        if (
          !Array.isArray(registeredClient.redirectUris) ||
          !registeredClient.redirectUris.includes(redirectUri)
        ) {
          return jsonResponse(
            {
              error: "invalid_request",
              error_description: "redirect_uri is not registered for this client_id.",
            },
            400,
          );
        }

        const codeChallenge = sp.get("code_challenge") || "";
        const codeChallengeMethod = sp.get("code_challenge_method") || "";
        if (!codeChallenge || codeChallengeMethod !== "S256") {
          return jsonResponse(
            {
              error: "invalid_request",
              error_description: "PKCE with code_challenge_method=S256 is required",
            },
            400,
          );
        }

        if (googleConfigured && !user) {
          const returnTo = `${pathname}${url.search}`;
          return Response.redirect(
            `${baseOrigin}/api/oauth/google/login?return_to=${encodeURIComponent(returnTo)}`,
            302,
          );
        }

        const accessKey = (env?.MCP_HUB_ACCESS_KEY || "").trim();
        if (!googleConfigured && !accessKey) {
          return jsonResponse(
            {
              error: "server_error",
              error_description:
                "OAuth consent is disabled: configure Google OAuth or MCP_HUB_ACCESS_KEY.",
            },
            503,
          );
        }

        const clientId = sp.get("client_id") || "unknown_client";
        const state = sp.get("state") || "";
        const scope = sp.get("scope") || "mcp:tools";
        const csrfBytes = crypto.getRandomValues(new Uint8Array(24));
        const csrf = b64urlEncode(csrfBytes);
        const txToken = await signPayload(
          {
            type: "authorize_tx",
            csrf,
            clientId,
            redirectUri,
            codeChallenge,
            codeChallengeMethod,
            scope,
            exp: Date.now() + 10 * 60 * 1000,
          },
          secret,
        );
        const userBadge = user
          ? `<div style="display:flex;align-items:center;gap:10px;background:#f4f4f5;border:1px solid #e4e4e7;border-radius:10px;padding:10px 12px;margin-bottom:16px;font-size:13px">${user.picture ? `<img src="${escapeHtml(user.picture)}" alt="" style="width:28px;height:28px;border-radius:9999px"/>` : ""}<div><div style="font-weight:600;color:#18181b">${escapeHtml(user.name)}</div><div style="color:#52525b;font-size:12px">${escapeHtml(user.email)}</div></div></div>`
          : "";
        const keyField = accessKey
          ? '<input name="hub_key" type="password" required autocomplete="current-password" placeholder="Hub access key" style="width:100%;box-sizing:border-box;background:#fafafa;border:1px solid #e4e4e7;border-radius:10px;padding:10px;margin-bottom:12px;color:#18181b"/>'
          : "";
        const clientInfo = `<div style="background:#fafafa;border:1px solid #e4e4e7;border-radius:10px;padding:12px;font-size:12px;color:#3f3f46;margin-bottom:16px;word-break:break-all"><div><strong>Client:</strong> ${escapeHtml(registeredClient.clientName || "MCP Client")}</div><div style="margin-top:6px"><strong>Redirects to:</strong> ${escapeHtml(new URL(redirectUri).origin)}</div></div>`;
        const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Vidhak · Yantra — Authorize MCP Hub</title><style>body{font-family:system-ui,-apple-system,sans-serif;background:#ffffff;color:#18181b;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px}.card{background:#ffffff;border:1px solid #e4e4e7;border-radius:16px;max-width:420px;width:100%;padding:28px;box-shadow:0 10px 30px rgba(0,0,0,0.06)}.brand{display:flex;align-items:center;gap:10px;margin-bottom:16px}.badge{display:inline-flex;align-items:center;gap:6px;background:#eef2ff;color:#4338ca;border:1px solid #c7d2fe;border-radius:9999px;padding:4px 10px;font-size:12px;font-weight:600;letter-spacing:0.01em}h2{margin:0 0 8px 0;font-size:20px;color:#09090b}p{margin:0 0 18px 0;color:#52525b;font-size:14px;line-height:1.5}button{width:100%;background:#4f46e5;color:#fff;border:none;border-radius:10px;padding:12px;font-size:14px;font-weight:600;cursor:pointer}button:hover{background:#4338ca}</style></head><body><div class="card"><div class="brand"><span class="badge">Vidhak &times; Yantra</span></div><h2>Connect to Yantra MCP Hub</h2><p>Allow this client to access your Vidhak Yantra MCP tools and catalog.</p>${clientInfo}${userBadge}${keyField}<form method="POST" action="${baseOrigin}/api/oauth/authorize"><input type="hidden" name="csrf" value="${escapeHtml(csrf)}"/><input type="hidden" name="state" value="${escapeHtml(state)}"/><button type="submit">Approve &amp; Connect</button></form></div></body></html>`;
        const headers = new Headers({
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        });
        headers.append(
          "Set-Cookie",
          `yantra_oauth_tx=${txToken}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
        );
        return new Response(html, {
          status: 200,
          headers,
        });
      }
      if (request.method === "POST") {
        if (googleConfigured && !user) {
          return jsonResponse(
            { error: "unauthorized", error_description: "Google Sign-In required" },
            401,
          );
        }
        const fd = await request.formData();
        const csrf = String(fd.get("csrf") || "");
        const state = String(fd.get("state") || "");
        const txCookie = getCookie(request, "yantra_oauth_tx");
        const tx = txCookie ? await verifyPayload(txCookie, secret) : null;
        if (tx?.type !== "authorize_tx" || !csrf || !timingSafeEqualStr(csrf, tx.csrf)) {
          return jsonResponse(
            {
              error: "invalid_request",
              error_description: "Invalid or expired authorization session",
            },
            400,
          );
        }
        const accessKey = (env?.MCP_HUB_ACCESS_KEY || "").trim();
        const hubKey = String(fd.get("hub_key") || "").trim();
        if (accessKey && (!hubKey || !timingSafeEqualStr(hubKey, accessKey))) {
          return jsonResponse(
            { error: "access_denied", error_description: "Invalid hub access key" },
            401,
          );
        }
        let target;
        try {
          target = validateOAuthRedirectUri(tx.redirectUri);
        } catch {
          return jsonResponse({ error: "invalid_request" }, 400);
        }
        const code = await signPayload(
          {
            type: "auth_code",
            jti: crypto.randomUUID(),
            clientId: tx.clientId,
            redirectUri: tx.redirectUri,
            codeChallenge: tx.codeChallenge,
            codeChallengeMethod: tx.codeChallengeMethod,
            scope: tx.scope,
            sub: user?.sub || "",
            email: user?.email || "",
            exp: Date.now() + 5 * 60 * 1000,
          },
          secret,
        );
        target.searchParams.set("code", code);
        if (state) target.searchParams.set("state", state);
        const headers = new Headers({ Location: target.toString() });
        headers.append(
          "Set-Cookie",
          "yantra_oauth_tx=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0",
        );
        return new Response(null, { status: 302, headers });
      }
    }

    if (subPath === "/api/oauth/token" && request.method === "POST") {
      const ct = request.headers.get("content-type") || "";
      const body = ct.includes("application/json")
        ? await request.json().catch(() => ({}))
        : Object.fromEntries(new URLSearchParams(await request.text()).entries());

      if (body.grant_type === "authorization_code") {
        const payload = body.code ? await verifyPayload(body.code, secret) : null;
        if (payload?.type !== "auth_code") {
          return jsonResponse(
            { error: "invalid_grant", error_description: "Invalid or expired code" },
            400,
          );
        }
        if (!consumeWorkerAuthCode(payload.jti, payload.exp)) {
          return jsonResponse(
            { error: "invalid_grant", error_description: "Authorization code already used" },
            400,
          );
        }
        if (body.client_id) {
          const registeredClient = await lookupOAuthClient(env, String(body.client_id), secret);
          if (registeredClient?.type !== "client_registration") {
            return invalidClientResponse(request);
          }
        }
        if (
          body.client_id &&
          payload.clientId &&
          payload.clientId !== "unknown_client" &&
          String(body.client_id) !== payload.clientId
        ) {
          return jsonResponse(
            { error: "invalid_grant", error_description: "client_id mismatch" },
            400,
          );
        }
        if (!body.redirect_uri || String(body.redirect_uri) !== payload.redirectUri) {
          return jsonResponse(
            { error: "invalid_grant", error_description: "redirect_uri mismatch" },
            400,
          );
        }
        if (
          !payload.codeChallenge ||
          payload.codeChallengeMethod !== "S256" ||
          !body.code_verifier ||
          !(await verifyPkceS256(body.code_verifier, payload.codeChallenge))
        ) {
          return jsonResponse(
            { error: "invalid_grant", error_description: "PKCE verification failed" },
            400,
          );
        }
        const accessToken = await signPayload(
          {
            type: "access_token",
            clientId: payload.clientId,
            scope: payload.scope,
            sub: payload.sub || "",
            email: payload.email || "",
            exp: Date.now() + 86400000,
          },
          secret,
        );
        const refreshToken = await signPayload(
          {
            type: "refresh_token",
            clientId: payload.clientId,
            scope: payload.scope,
            sub: payload.sub || "",
            email: payload.email || "",
            exp: Date.now() + 30 * 86400000,
          },
          secret,
        );
        return jsonResponse(
          {
            access_token: accessToken,
            token_type: "Bearer",
            expires_in: 86400,
            refresh_token: refreshToken,
            scope: payload.scope || "mcp:tools",
          },
          200,
          { "Cache-Control": "no-store" },
        );
      }

      if (body.grant_type === "refresh_token") {
        if (body.client_id) {
          const registeredClient = await lookupOAuthClient(env, String(body.client_id), secret);
          if (registeredClient?.type !== "client_registration") {
            return invalidClientResponse(request);
          }
        }
        const payload = body.refresh_token ? await verifyPayload(body.refresh_token, secret) : null;
        if (payload?.type !== "refresh_token") {
          return jsonResponse(
            { error: "invalid_grant", error_description: "Invalid refresh token" },
            400,
          );
        }
        const accessToken = await signPayload(
          {
            type: "access_token",
            clientId: payload.clientId,
            scope: payload.scope,
            sub: payload.sub || "",
            email: payload.email || "",
            exp: Date.now() + 86400000,
          },
          secret,
        );
        return jsonResponse(
          {
            access_token: accessToken,
            token_type: "Bearer",
            expires_in: 86400,
            refresh_token: body.refresh_token,
            scope: payload.scope || "mcp:tools",
          },
          200,
          { "Cache-Control": "no-store" },
        );
      }
    }

    if (subPath === "/robots.txt" && request.method === "GET") {
      const robotsTxt = [
        `# ${baseOrigin}/robots.txt`,
        "User-agent: *",
        "Allow: /",
        "Allow: /yantra",
        "Allow: /yantra/pricing",
        "Allow: /pricing",
        "Allow: /yantra/privacy",
        "Allow: /privacy",
        "Allow: /yantra/terms",
        "Allow: /terms",
        "",
        "Disallow: /api/",
        "Disallow: /yantra/api/",
        "Disallow: /mcp",
        "Disallow: /yantra/mcp",
        "Disallow: /.well-known/",
        "",
        `Sitemap: ${baseOrigin}/sitemap.xml`,
      ].join("\n");
      return new Response(robotsTxt, {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    if (subPath === "/sitemap.xml" && request.method === "GET") {
      const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseOrigin}</loc>
    <lastmod>2026-12-15</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${baseOrigin}/pricing</loc>
    <lastmod>2026-12-15</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${baseOrigin}/privacy</loc>
    <lastmod>2027-01-02</lastmod>
    <changefreq>yearly</changefreq>
    <priority>0.4</priority>
  </url>
  <url>
    <loc>${baseOrigin}/terms</loc>
    <lastmod>2027-01-02</lastmod>
    <changefreq>yearly</changefreq>
    <priority>0.4</priority>
  </url>
</urlset>`;
      return new Response(sitemapXml, {
        status: 200,
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const renderLegalPage = (title, description, canonicalPath, bodyHtml) => {
      const canonicalUrl = `${baseOrigin}${canonicalPath}`;
      const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title} · Vidhak Yantra MCP Hub</title>
  <meta name="description" content="${description}" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${canonicalUrl}" />
  <style>
    * { box-sizing: border-box; }
    :root { color-scheme: light; accent-color: #00288e; }
    :where(a):focus-visible { outline: 2px solid #00288e; outline-offset: 2px; }
    body { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #fff; color: #18181b; margin: 0; line-height: 1.65; }
    header { border-bottom: 1px solid #e4e4e7; background: #fff; }
    .nav { max-width: 820px; margin: 0 auto; padding: 14px 24px; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .brand { display: inline-flex; align-items: center; gap: 10px; text-decoration: none; color: #09090b; font-weight: 600; font-size: 14px; }
    .brand span { color: #71717a; font-weight: 500; font-size: 12px; }
    .nav-links { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; font-size: 13px; }
    .nav-links a { color: #52525b; text-decoration: none; font-weight: 500; }
    .nav-links a:hover { color: #09090b; }
    main { max-width: 780px; margin: 0 auto; padding: 48px 24px 72px; }
    h1 { font-size: 32px; line-height: 1.15; letter-spacing: -0.02em; margin: 0 0 8px; color: #09090b; }
    .updated { font-size: 13px; color: #71717a; margin: 0 0 32px; }
    h2 { font-size: 18px; margin: 28px 0 10px; color: #09090b; letter-spacing: -0.01em; }
    p, li { font-size: 14px; color: #3f3f46; }
    p { margin: 0 0 14px; }
    ul { margin: 0 0 16px; padding-left: 20px; display: grid; gap: 6px; }
    a { color: #00288e; }
    .callout { border: 1px solid #e4e4e7; background: #fafafa; border-radius: 12px; padding: 14px 16px; margin: 16px 0; font-size: 14px; color: #18181b; }
    footer { border-top: 1px solid #e4e4e7; padding: 20px 24px; }
    .foot { max-width: 820px; margin: 0 auto; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; font-size: 12px; color: #71717a; }
    .foot a { color: #52525b; text-decoration: none; }
    .foot a:hover { color: #09090b; }
  </style>
</head>
<body>
  <header>
    <div class="nav">
      <a class="brand" href="${baseOrigin}">
        <img src="${baseOrigin}/logo-mark-72.webp" alt="Vidhak Yantra logo" width="28" height="28" />
        <strong>Yantra</strong><span>by Vidhak</span>
      </a>
      <nav class="nav-links" aria-label="Legal navigation">
        <a href="${baseOrigin}">Home</a>
        <a href="${baseOrigin}/mcp-hub">Dashboard</a>
        <a href="${baseOrigin}/pricing">Pricing</a>
      </nav>
    </div>
  </header>
  <main>
    <h1>${title}</h1>
    <p class="updated">Effective date: January 2, 2027 &middot; Vidhak Yantra MCP Hub</p>
    ${bodyHtml}
  </main>
  <footer>
    <div class="foot">
      <span>Yantra MCP Hub &middot; Vidhak</span>
      <div style="display:flex;gap:16px;flex-wrap:wrap;">
        <a href="${baseOrigin}/privacy">Privacy</a>
        <a href="${baseOrigin}/terms">Terms</a>
        <a href="mailto:connect@vidhak.com">connect@vidhak.com</a>
      </div>
    </div>
  </footer>
</body>
</html>`;
      return new Response(html, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
          "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
          "Referrer-Policy": "strict-origin-when-cross-origin",
          "Content-Security-Policy": YANTRA_PRICING_CSP,
          "Cross-Origin-Opener-Policy": "same-origin",
        },
      });
    };

    if ((subPath === "/privacy" || subPath === "/privacy/") && request.method === "GET") {
      return renderLegalPage(
        "Privacy Policy",
        "How Vidhak Yantra MCP Hub accesses, uses, encrypts, stores, and protects Google user data and connected MCP credentials.",
        "/privacy",
        `<p>Vidhak (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;us&rdquo;) operates the <strong>Yantra MCP Hub</strong> at <a href="${baseOrigin}">${baseOrigin}</a>. This Privacy Policy explains how we collect, use, store, and protect information when you sign in and connect Model Context Protocol (MCP) servers.</p>
    <h2>1. Information We Collect</h2>
    <ul>
      <li><strong>Google Sign-In profile:</strong> When you sign in with Google, we request <code>openid</code>, <code>email</code>, and <code>profile</code> to identify your account (Google subject ID, email, name, and avatar).</li>
      <li><strong>Connected MCP &amp; Google service credentials:</strong> Only when you explicitly connect a third-party MCP server or Google service (such as Gmail, Google Calendar, Sheets, Docs, Forms, Slides, Apps Script, Blogger, or GitHub), we store the OAuth tokens or API keys you authorize so Yantra can proxy your tool calls.</li>
      <li><strong>Workspace data:</strong> MCP server configurations, tool indexes, custom skills, and any project environment files you choose to save in the Env tab.</li>
      <li><strong>Operational metadata:</strong> Basic request and error logs needed to keep the gateway reliable and secure. We do not log plaintext credential values.</li>
    </ul>
    <h2>2. How We Use Information</h2>
    <ul>
      <li>To authenticate your session and isolate your workspace data to your account.</li>
      <li>To forward MCP tool calls only to the servers you configure and authorize.</li>
      <li>To refresh OAuth tokens automatically so your connected AI clients keep working.</li>
      <li>To stream public skill instructions from <code>skills.sh</code> on demand without saving them to your local disk.</li>
    </ul>
    <div class="callout">
      <strong>Google API Services User Data Policy &mdash; Limited Use:</strong> Yantra MCP Hub&rsquo;s use and transfer to any other app of information received from Google APIs will adhere to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.
    </div>
    <h2>3. Storage, Encryption &amp; Security</h2>
    <ul>
      <li>Connected OAuth tokens, API keys, and saved Env file contents are encrypted at rest using <strong>AES-256-GCM</strong> in our database (TiDB Cloud) and scoped to your user account.</li>
      <li>Session cookies use <code>HttpOnly</code>, <code>Secure</code>, and <code>SameSite=Lax</code> flags.</li>
      <li>All traffic is served over HTTPS with HSTS, strict Content-Security-Policy headers, and SSRF validation on outbound remote MCP URLs.</li>
    </ul>
    <h2>4. Data Sharing</h2>
    <p>We do <strong>not</strong> sell your personal or Google user data, and we do <strong>not</strong> use it for advertising or profiling. Data is transmitted only to:</p>
    <ul>
      <li>The remote MCP servers and Google APIs you explicitly authorize.</li>
      <li>Our infrastructure providers (Cloudflare Workers/Pages and TiDB Cloud) strictly to host and operate the service.</li>
    </ul>
    <h2>5. Retention, Revocation &amp; Deletion</h2>
    <p>You can disconnect any MCP server or delete saved Env files and skills inside the dashboard at any time. You can also revoke Yantra&rsquo;s Google access anytime from your <a href="https://myaccount.google.com/permissions">Google Account Permissions</a> page. To request full account and data deletion, email <a href="mailto:connect@vidhak.com">connect@vidhak.com</a>.</p>
    <h2>6. Contact</h2>
    <p>Questions about privacy or your data? Email <a href="mailto:connect@vidhak.com">connect@vidhak.com</a>.</p>`,
      );
    }

    if ((subPath === "/terms" || subPath === "/terms/") && request.method === "GET") {
      return renderLegalPage(
        "Terms of Service",
        "Terms of Service governing the use of Vidhak Yantra MCP Hub, connected MCP servers, and paid plans.",
        "/terms",
        `<p>By accessing or using <strong>Vidhak Yantra MCP Hub</strong> (<a href="${baseOrigin}">${baseOrigin}</a>), you agree to these Terms of Service. If you do not agree, please do not use the service.</p>
    <h2>1. The Service</h2>
    <p>Yantra MCP Hub provides a hosted Streamable HTTP gateway that lets you connect, manage, and invoke remote Model Context Protocol (MCP) servers and on-demand agent skills from compatible AI clients.</p>
    <h2>2. Accounts &amp; Security</h2>
    <ul>
      <li>You are responsible for maintaining the security of your Google account and any API tokens issued for your Yantra workspace.</li>
      <li>You must not share personal gateway access tokens with untrusted parties. You can revoke issued tokens anytime in the dashboard.</li>
    </ul>
    <h2>3. Acceptable Use</h2>
    <ul>
      <li>Use Yantra only for lawful purposes and in compliance with the terms of every third-party MCP server or Google API you connect.</li>
      <li>Do not attempt to probe, overload, bypass authentication, or use the gateway to attack internal or third-party networks.</li>
    </ul>
    <h2>4. Plans &amp; Billing</h2>
    <p>Yantra offers a free Starter plan (with usage limits), an Individual plan (&#8377;1/month), and custom Business plans as listed on <a href="${baseOrigin}/pricing">Pricing</a>. We may update plan limits or pricing with reasonable advance notice.</p>
    <h2>5. Third-Party Services</h2>
    <p>Connected MCP servers, Google APIs, and public skills from <code>skills.sh</code> are operated by third parties and governed by their own terms and privacy policies. Vidhak is not responsible for the availability, accuracy, or behavior of third-party tools or outputs produced by your AI clients.</p>
    <h2>6. Disclaimer &amp; Limitation of Liability</h2>
    <p>The service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without warranties of any kind. To the maximum extent permitted by law, Vidhak will not be liable for indirect, incidental, or consequential damages arising from your use of Yantra or connected third-party services.</p>
    <h2>7. Termination</h2>
    <p>You may stop using Yantra and revoke connected permissions at any time. We may suspend accounts that violate these terms or threaten the security of the service.</p>
    <h2>8. Contact</h2>
    <p>For questions regarding these terms, email <a href="mailto:connect@vidhak.com">connect@vidhak.com</a>.</p>`,
      );
    }

    if ((subPath === "/pricing" || subPath === "/pricing/") && request.method === "GET") {
      const pricingUrl = `${baseOrigin}/pricing`;
      const ogImageUrl = `${baseOrigin}/logo-with-text.png`;
      const pricingDescription =
        "Simple, transparent pricing for Vidhak Yantra MCP Hub. Start free with 2 MCP servers, upgrade to unlimited MCPs for ₹1/month, or choose a Business plan.";
      const pricingJsonLd = JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Yantra MCP Hub", item: baseOrigin },
              { "@type": "ListItem", position: 2, name: "Pricing", item: pricingUrl },
            ],
          },
          {
            "@type": "SoftwareApplication",
            name: "Yantra MCP Hub",
            applicationCategory: "DeveloperApplication",
            operatingSystem: "Web, macOS, Windows, Linux",
            url: pricingUrl,
            offers: [
              {
                "@type": "Offer",
                name: "Starter",
                price: "0",
                priceCurrency: "INR",
                description: "Up to 2 connected MCP servers and standard OAuth 2.1 access.",
              },
              {
                "@type": "Offer",
                name: "Individual",
                price: "1",
                priceCurrency: "INR",
                description:
                  "Unlimited MCP and aggregator connections, one-click OAuth, and TiDB tool indexing.",
              },
            ],
          },
        ],
      });
      const pricingHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Pricing · Vidhak Yantra MCP Hub</title>
  <meta name="description" content="${pricingDescription}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <link rel="canonical" href="${pricingUrl}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Vidhak Yantra" />
  <meta property="og:url" content="${pricingUrl}" />
  <meta property="og:title" content="Pricing · Vidhak Yantra MCP Hub" />
  <meta property="og:description" content="${pricingDescription}" />
  <meta property="og:image" content="${ogImageUrl}" />
  <meta property="og:image:width" content="501" />
  <meta property="og:image:height" content="520" />
  <meta property="og:image:alt" content="Vidhak Yantra MCP Hub logo" />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content="Pricing · Vidhak Yantra MCP Hub" />
  <meta name="twitter:description" content="${pricingDescription}" />
  <meta name="twitter:image" content="${ogImageUrl}" />
  <script type="application/ld+json">${pricingJsonLd}</script>
  <style>
    * { box-sizing: border-box; }
    :root { color-scheme: light; accent-color: #4f46e5; }
    :where(a, button):focus-visible { outline: 2px solid #4f46e5; outline-offset: 2px; }
    .skip-link { position: absolute; left: -9999px; top: 8px; background: #4f46e5; color: #fff; padding: 8px 12px; border-radius: 8px; font-size: 12px; font-weight: 600; text-decoration: none; z-index: 50; }
    .skip-link:focus { left: 16px; }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; } }
    body { font-family: system-ui, -apple-system, sans-serif; background: #fff; color: #18181b; margin: 0; }
    header { border-bottom: 1px solid #e4e4e7; background: rgba(255,255,255,0.95); }
    .nav { max-width: 1040px; margin: 0 auto; padding: 14px 24px; display: flex; align-items: center; justify-content: space-between; }
    .brand { display: flex; align-items: center; gap: 10px; text-decoration: none; color: #09090b; font-weight: 600; font-size: 16px; }
    .badge { display: inline-flex; background: #eef2ff; color: #4338ca; border: 1px solid #c7d2fe; border-radius: 9999px; padding: 3px 10px; font-size: 11px; font-weight: 600; }
    .nav-links { display: flex; align-items: center; gap: 12px; }
    .nav-link { text-decoration: none; font-size: 13px; font-weight: 500; color: #52525b; padding: 6px 12px; border-radius: 8px; border: 1px solid #e4e4e7; }
    .nav-link:hover { background: #fafafa; color: #09090b; }
    main { max-width: 960px; margin: 0 auto; padding: 56px 24px 72px; }
    .hero { text-align: center; max-width: 620px; margin: 0 auto 44px; }
    .hero h1 { font-size: 36px; line-height: 1.15; margin: 12px 0 12px; color: #09090b; letter-spacing: -0.02em; }
    .hero p { font-size: 16px; line-height: 1.6; color: #52525b; margin: 0; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 24px; }
    .card { border: 1px solid #e4e4e7; border-radius: 16px; padding: 28px; background: #fff; display: flex; flex-direction: column; justify-content: space-between; box-shadow: 0 8px 24px rgba(0,0,0,0.04); }
    .card.featured { border-color: #6366f1; box-shadow: 0 12px 32px rgba(79,70,229,0.10); }
    .plan-name { font-size: 14px; font-weight: 600; color: #4f46e5; text-transform: uppercase; letter-spacing: 0.04em; margin: 0 0 8px; }
    .price-row { display: flex; align-items: baseline; gap: 6px; margin: 8px 0 10px; }
    .price { font-size: 40px; font-weight: 700; color: #09090b; letter-spacing: -0.02em; }
    .period { font-size: 14px; color: #71717a; }
    .desc { font-size: 14px; color: #52525b; line-height: 1.5; margin: 0 0 20px; }
    ul { list-style: none; padding: 0; margin: 0 0 24px; display: grid; gap: 10px; font-size: 14px; color: #27272a; }
    li::before { content: "✓ "; color: #4f46e5; font-weight: 700; }
    .cta { display: block; text-align: center; text-decoration: none; padding: 12px 16px; border-radius: 10px; font-size: 14px; font-weight: 600; }
    .cta.primary { background: #4f46e5; color: #fff; }
    .cta.primary:hover { background: #4338ca; }
    .cta.secondary { background: #fff; color: #18181b; border: 1px solid #d4d4d8; }
    .cta.secondary:hover { background: #fafafa; }
    .footer-note { text-align: center; margin-top: 36px; font-size: 13px; color: #71717a; }
    .footer-note a { color: #4f46e5; text-decoration: none; font-weight: 500; }
  </style>
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to main content</a>
  <header>
    <div class="nav">
      <a class="brand" href="${baseOrigin}">
        <span>Yantra MCP Hub</span>
        <span class="badge">Vidhak</span>
      </a>
      <div class="nav-links">
        <a class="nav-link" href="${baseOrigin}">Dashboard</a>
      </div>
    </div>
  </header>
  <main id="main-content">
    <div class="hero">
      <span class="badge">Simple, Transparent Pricing</span>
      <h1>One gateway for all your MCPs &amp; aggregators</h1>
      <p style="margin:10px 0 8px;font-size:18px;font-weight:600;font-style:italic;color:#4f46e5;">&ldquo;Spend to grow, not just to own.&rdquo;</p>
      <p>Start free with basic limits, or unlock unlimited MCPs and aggregators for just &#8377;1/month.</p>
    </div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(250px,1fr));">
      <div class="card">
        <div>
          <h2 class="plan-name" style="color:#71717a;">Starter</h2>
          <div class="price-row">
            <span class="price">Free</span>
          </div>
          <p class="desc">Try Yantra MCP Hub with certain usage limits only.</p>
          <ul>
            <li>Up to 2 connected MCP servers</li>
            <li>Limited monthly tool calls</li>
            <li>AES-GCM encrypted credential vault</li>
            <li>Standard OAuth 2.1 access</li>
          </ul>
        </div>
        <a class="cta secondary" href="${baseOrigin}">Start Free (Limited)</a>
      </div>
      <div class="card featured">
        <div>
          <h2 class="plan-name">Individual &middot; Best Value</h2>
          <div class="price-row">
            <span class="price">&#8377;1</span>
            <span class="period">/ month</span>
          </div>
          <p class="desc">Just &#8377;1 per month for personal AI workflows, aggregators, and remote MCP tools.</p>
          <ul>
            <li>Unlimited MCP &amp; aggregator connections</li>
            <li>One-click OAuth &amp; reauthorization flows</li>
            <li>AES-GCM encrypted credential vault</li>
            <li>Fast TiDB tool indexing &amp; search</li>
            <li>Dedicated customer support &mdash; requests accepted immediately</li>
          </ul>
        </div>
        <a class="cta primary" href="${baseOrigin}">Get Started for &#8377;1/month</a>
      </div>
      <div class="card">
        <div>
          <h2 class="plan-name">Business</h2>
          <div class="price-row">
            <span class="price">Custom</span>
          </div>
          <p class="desc">For teams and enterprises needing shared B2B workspaces, custom integrations, and dedicated support.</p>
          <ul>
            <li>Shared organization workspaces &amp; RBAC</li>
            <li>Custom MCP connectors &amp; aggregator bridges</li>
            <li>Dedicated Cloudflare &amp; TiDB deployment</li>
            <li>Priority onboarding &amp; SLA support</li>
          </ul>
        </div>
        <a class="cta secondary" href="mailto:connect@vidhak.com?subject=Vidhak%20Yantra%20Business%20Plan">Contact connect@vidhak.com</a>
      </div>
    </div>
    <p class="footer-note">Questions or custom business requirements? Reach out at <a href="mailto:connect@vidhak.com">connect@vidhak.com</a>.</p>
  </main>
</body>
</html>`;
      return new Response(pricingHtml, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
          "Referrer-Policy": "strict-origin-when-cross-origin",
          "Content-Security-Policy": YANTRA_PRICING_CSP,
          "Cross-Origin-Opener-Policy": "same-origin",
        },
      });
    }

    const pagesOrigin = env?.PAGES_ORIGIN || DEFAULT_PAGES_ORIGIN;
    const assetPath =
      subPath === "" || subPath === "/" || subPath === "/mcp-hub" || subPath === "/mcp-hub/"
        ? "/"
        : subPath;
    const target = new URL(assetPath, pagesOrigin);
    target.search = url.search;
    const wantsHtml = (request.headers.get("Accept") || "").includes("text/html");
    const renderErrorResponse = (status, heading, message) => {
      if (!wantsHtml) {
        return jsonResponse({ ok: false, error: heading, status }, status, {
          "Cache-Control": "no-store",
        });
      }
      const badgeBg = status === 404 ? "#eef2ff" : "#fff1f2";
      const badgeText = status === 404 ? "#4338ca" : "#be123c";
      const badgeBorder = status === 404 ? "#c7d2fe" : "#fecdd3";
      const darkBadgeBg = status === 404 ? "#1c1b3a" : "#2a1119";
      const darkBadgeText = status === 404 ? "#c7d2fe" : "#fda4af";
      const darkBadgeBorder = status === 404 ? "#3730a3" : "#7f2d3f";
      const errorHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${status} &mdash; ${heading} | Vidhak Yantra</title>
  <meta name="robots" content="noindex, nofollow" />
  <style>
    :root { color-scheme: light dark; --bg: #fff; --card: #fafafa; --border: #e4e4e7; --text: #09090b; --muted: #52525b; --accent: #4f46e5; --badge-bg: ${badgeBg}; --badge-text: ${badgeText}; --badge-border: ${badgeBorder}; }
    @media (prefers-color-scheme: dark) { :root { --bg: #0b0b0f; --card: #14141a; --border: #2b2b33; --text: #fafafa; --muted: #bcbcc4; --badge-bg: ${darkBadgeBg}; --badge-text: ${darkBadgeText}; --badge-border: ${darkBadgeBorder}; } }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; background: var(--bg); color: var(--text); font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; }
    main { width: 100%; max-width: 480px; background: var(--card); border: 1px solid var(--border); border-radius: 16px; padding: 36px 28px; text-align: center; }
    .logo { width: 56px; height: 56px; object-fit: contain; margin: 0 auto 16px; display: block; }
    .code { display: inline-block; padding: 4px 12px; border-radius: 9999px; background: var(--badge-bg); color: var(--badge-text); border: 1px solid var(--badge-border); font-size: 12px; font-weight: 700; letter-spacing: 0.04em; margin-bottom: 14px; }
    h1 { font-size: 24px; font-weight: 700; letter-spacing: -0.02em; margin-bottom: 10px; }
    p { font-size: 14px; line-height: 1.6; color: var(--muted); margin-bottom: 24px; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
    a { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 18px; border-radius: 10px; font-size: 14px; font-weight: 600; text-decoration: none; }
    .primary { background: var(--accent); color: #fff; }
    .secondary { background: transparent; color: var(--text); border: 1px solid var(--border); }
  </style>
</head>
<body>
  <main>
    <img src="/yantra/illustrations/adobe-logo-no-text-transparent-background.svg" alt="Vidhak Yantra logo" class="logo" width="56" height="56" />
    <span class="code">ERROR ${status}</span>
    <h1>${heading}</h1>
    <p>${message}</p>
    <div class="actions">
      <a class="primary" href="/yantra">Back to Yantra</a>
      <a class="secondary" href="/yantra/mcp-hub">Open MCP Hub</a>
    </div>
  </main>
</body>
</html>`;
      return new Response(errorHtml, {
        status,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
          "Referrer-Policy": "strict-origin-when-cross-origin",
          "Content-Security-Policy": YANTRA_PRICING_CSP,
          "Cross-Origin-Opener-Policy": "same-origin",
        },
      });
    };

    let upstream;
    try {
      upstream = await fetch(target.toString(), {
        method: request.method,
        headers: {
          Accept: request.headers.get("Accept") || "text/html,*/*",
          "User-Agent": request.headers.get("User-Agent") || "vidhak-yantra-proxy",
        },
      });
    } catch {
      return renderErrorResponse(
        500,
        "Something went wrong",
        "Unable to reach the page server right now. Please try again in a moment.",
      );
    }

    if (upstream.status === 404 && wantsHtml) {
      return renderErrorResponse(
        404,
        "Page not found",
        "The page or asset you requested doesn't exist or may have moved.",
      );
    }
    if (upstream.status >= 500 && wantsHtml) {
      return renderErrorResponse(
        500,
        "Something went wrong",
        "An unexpected server error occurred while loading this page. Please try again in a moment.",
      );
    }

    const outHeaders = new Headers(upstream.headers);
    outHeaders.delete("Content-Length");
    outHeaders.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    outHeaders.set("X-Content-Type-Options", "nosniff");
    outHeaders.set("X-Frame-Options", "DENY");
    outHeaders.set("Referrer-Policy", "strict-origin-when-cross-origin");
    outHeaders.set("Cross-Origin-Opener-Policy", "same-origin");
    if (upstream.status >= 400) {
      outHeaders.set("Cache-Control", "no-store");
    }
    // Only documents carry a policy: a CSP on a script or image response has
    // nothing to enforce, and the page CSP only matches the page's own HTML.
    if ((outHeaders.get("Content-Type") || "").includes("text/html")) {
      outHeaders.set("Content-Security-Policy", YANTRA_PAGE_CSP);
    }
    return new Response(upstream.body, {
      status: upstream.status,
      headers: outHeaders,
    });
  },
};
