import type { McpCatalogTemplate } from "@/types/mcp";
import { GOOGLE_CALENDAR_MCP_DEFAULT_SCOPE } from "./oauth-scopes.ts";

const RAW_CATALOG: McpCatalogTemplate[] = [
  // Aggregators (1,000+ tools via single endpoint)
  {
    slug: "composio-mcp",
    name: "Composio MCP",
    category: "Aggregator",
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
    description:
      "[Official Aggregator] Access 3,000+ APIs and 10,000+ tools via Pipedream MCP (mcp.pipedream.net/v2 for end users or remote.mcp.pipedream.net/v3 for developer Connect projects).",
    defaultUrl: "https://mcp.pipedream.net/v2",
    transport: "streamable-http",
    authType: "bearer",
    authHint:
      "Pipedream OAuth Bearer token (for mcp.pipedream.net/v2), or Custom Headers with Authorization + x-pd-project-id / x-pd-environment / x-pd-external-user-id / x-pd-app-slug (for remote.mcp.pipedream.net/v3)",
  },

  // Social
  {
    slug: "bluesky-mcp",
    name: "Bluesky MCP",
    category: "Social",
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
    description:
      "[Community] Read-only search and public data access for X (Twitter) posts, threads, replies, quotes, profiles, lists, spaces, and monitors.",
    defaultUrl: "https://api.weirapp.io/mcp",
    transport: "streamable-http",
    authType: "oauth",
    authHint:
      "Weir OAuth 2.1 (Google sign-in in Yantra, then Weir approval) or Bearer API key (weir_live_...)",
  },
  {
    slug: "x-twitter-bridge",
    name: "X (Twitter) MCP (Bridge)",
    category: "Social",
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
    description:
      "[Community / Bridge] Read chats and send messages via Telegram Bot API / MTProto MCP tunnel.",
    defaultUrl: "https://your-telegram-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },

  // Cloud
  {
    slug: "cloudflare-api-mcp",
    name: "Cloudflare API MCP",
    category: "Cloud",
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
    description:
      "[Official / Bridge] Manage Compute Engine, GKE, BigQuery, and Cloud Run via Google Cloud MCP tunnel.",
    defaultUrl: "https://your-gcp-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },

  // Developer
  {
    slug: "github-remote-mcp",
    name: "GitHub MCP",
    category: "Developer",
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
    description:
      "[Community / Bridge] Inspect Kubernetes pods, logs, deployments, and namespaces via tunnel bridge.",
    defaultUrl: "https://your-k8s-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Use read-only kubeconfig and protect tunnel",
  },

  // Databases
  {
    slug: "supabase-mcp",
    name: "Supabase MCP",
    category: "Databases",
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
    description:
      "[Official / Bridge] Read/write Redis keys, hashes, streams, and inspect server stats via tunnel bridge.",
    defaultUrl: "https://your-redis-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },
  {
    slug: "tidb-mcp",
    name: "TiDB MCP Server",
    category: "Databases",
    publisherType: "official",
    description:
      "[Official / Self-hosted] Query TiDB databases, list/switch databases and tables, run read-only SQL (db_query) or DML/DDL (db_execute), and manage database users via PingCAP's open-source TiDB MCP Server (pytidb[mcp]).",
    defaultUrl: "https://your-tidb-mcp-proxy.example.com/mcp",
    transport: "streamable-http",
    authType: "none",
    authHint:
      'Official docs: Streamable HTTP requires pytidb[mcp] v0.0.15+. Run `uvx --from "pytidb[mcp]" tidb-mcp-server --transport streamable-http --host 127.0.0.1 --port 8000` with TIDB_HOST, TIDB_PORT, TIDB_USERNAME, TIDB_PASSWORD, and TIDB_DATABASE set. Default endpoint: http://127.0.0.1:8000/mcp. For remote access, put it behind an authenticating HTTPS reverse proxy/tunnel and preserve the upstream Host header as 127.0.0.1:8000 (otherwise it returns 421/403). No built-in OAuth/auth. Docs: https://docs.pingcap.com/ai/tidb-mcp-server/',
  },

  // Productivity
  {
    slug: "notion-mcp",
    name: "Notion MCP",
    category: "Productivity",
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

  // Media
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

  // AI & Search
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
    description:
      "[Community / Bridge] Access Anthropic Messages, Batches, and Files API via tunnel bridge.",
    defaultUrl: "https://your-anthropic-tunnel.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Protect tunnel with Bearer token or custom header",
  },

  // Custom / Edge & Bridge
  {
    slug: "cloudflare-worker-mcp",
    name: "Cloudflare Worker MCP",
    category: "Custom / Edge",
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
    description:
      "Connect to any local stdio MCP exposed over HTTPS via supergateway + Cloudflare Tunnel / ngrok.",
    defaultUrl: "https://your-tunnel-url.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Leave as None or add custom header if tunnel is protected",
  },
];

/**
 * Verified against each vendor's official documentation (checked 17 Dec 2026).
 * `authType` on an entry stays the recommended default; `authModes` lists every
 * method the vendor documents, so the dashboard can show "OAuth or API key"
 * instead of making OAuth look like a separate product.
 */
const OFFICIAL_DOCS: Record<string, Partial<McpCatalogTemplate>> = {
  "composio-mcp": {
    docsUrl: "https://docs.composio.dev/docs/composio-connect",
    // Composio documents the x-consumer-api-key header for generic MCP clients;
    // Authorization: Bearer is not a documented auth path for this endpoint.
    authType: "custom-headers",
    authModes: ["oauth", "custom-headers"],
    authNote:
      "OAuth sign-in in the browser, or the x-consumer-api-key header with a ck_ consumer key from the Composio Connect dashboard.",
  },
  "zapier-mcp": {
    docsUrl: "https://docs.zapier.com/mcp/overview/how-connections-work",
    authType: "oauth",
    authModes: ["oauth", "bearer"],
    authNote:
      "Streamable HTTP only. OAuth from the client, or a connection token sent as Authorization: Bearer.",
  },
  "pipedream-mcp": {
    docsUrl: "https://pipedream.com/docs/connect/mcp",
    authType: "oauth",
    authModes: ["oauth", "custom-headers"],
    authNote:
      "mcp.pipedream.net/v2 signs in with OAuth; remote.mcp.pipedream.net/v3 needs Bearer plus x-pd-* headers.",
  },
  "cloudflare-api-mcp": {
    docsUrl:
      "https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/",
    authModes: ["oauth"],
    authNote: "One Cloudflare API MCP server covering 2,500+ endpoints, authorised by OAuth.",
  },
  "cloudflare-docs-mcp": {
    docsUrl:
      "https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/",
    authModes: ["oauth"],
    authNote: "Cloudflare documentation search server; OAuth.",
  },
  "cloudflare-browser-mcp": {
    docsUrl:
      "https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/",
    authModes: ["oauth"],
    authNote: "Browser Run server (fetch pages, markdown, screenshots); OAuth.",
  },
  "cloudflare-observability-mcp": {
    docsUrl: "https://github.com/cloudflare/mcp-server-cloudflare",
    authModes: ["oauth"],
    authNote: "Deprecated product server — Cloudflare recommends the API MCP server instead.",
  },
  "cloudflare-builds-mcp": {
    docsUrl: "https://github.com/cloudflare/mcp-server-cloudflare",
    authModes: ["oauth"],
    authNote: "Deprecated product server — Cloudflare recommends the API MCP server instead.",
  },
  "cloudflare-radar-mcp": {
    docsUrl: "https://github.com/cloudflare/mcp-server-cloudflare",
    authModes: ["oauth"],
    authNote: "Deprecated product server — Cloudflare recommends the API MCP server instead.",
  },
  "cloudflare-containers-mcp": {
    docsUrl:
      "https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/",
    authModes: ["oauth"],
    authNote: "Container sandbox server; OAuth.",
  },
  "cloudflare-dex-mcp": {
    docsUrl:
      "https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/",
    authModes: ["oauth"],
    authNote: "Digital Experience Monitoring server; OAuth.",
  },
  "cloudflare-casb-mcp": {
    docsUrl:
      "https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/",
    authModes: ["oauth"],
    authNote: "Cloudflare One CASB server; OAuth.",
  },
  "cloudflare-agents-sdk-mcp": {
    docsUrl:
      "https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/",
    authModes: ["oauth"],
    authNote: "Agents SDK documentation search server; OAuth.",
  },
  "github-remote-mcp": {
    docsUrl:
      "https://docs.github.com/en/copilot/how-tos/copilot-in-your-ide/customize-copilot/extend-copilot-with-tools-and-context/set-up-the-github-mcp-server",
    authModes: ["oauth", "bearer"],
    authNote:
      "GitHub's remote server at api.githubcopilot.com/mcp signs in with OAuth by default, or a PAT as Authorization: Bearer.",
  },
  "google-calendar-mcp": {
    docsUrl: "https://developers.google.com/workspace/calendar/api/guides/configure-mcp-server",
    authModes: ["oauth"],
    authNote:
      "Google OAuth 2.0 is required. The /mcp/v1self endpoint omits tools that need form-based approval.",
  },
  "google-maps-grounding-lite-mcp": {
    docsUrl: "https://developers.google.com/maps/ai/maps-experience-agent-tools/reference/mcp",
    authModes: ["custom-headers"],
    authNote:
      "Uses a Google Maps Platform API key in X-Goog-Api-Key; the Maps MCP endpoint does not use the Calendar OAuth flow.",
  },
  "supabase-mcp": {
    docsUrl: "https://supabase.com/docs/guides/ai-tools/mcp",
    authType: "oauth",
    authModes: ["oauth", "bearer"],
    authNote:
      "Hosted server signs in with OAuth (dynamic client registration); a Supabase PAT works for CI.",
  },
  "sentry-mcp": {
    docsUrl: "https://mcp.sentry.dev/",
    authType: "oauth",
    authModes: ["oauth"],
    authNote: "All connections use OAuth; scope with /mcp/{org}/{project}.",
  },
  "notion-mcp": {
    docsUrl: "https://developers.notion.com/guides/mcp/get-started-with-mcp",
    authType: "oauth",
    authModes: ["oauth", "bearer"],
    authNote:
      "Streamable HTTP at mcp.notion.com/mcp with OAuth + PKCE; Business/Enterprise can use an MCP token instead.",
  },
  "linear-mcp": {
    docsUrl: "https://linear.app/docs/mcp",
    authType: "oauth",
    authModes: ["oauth", "bearer"],
    authNote:
      "OAuth 2.1 with dynamic client registration; /mcp/readonly or a read-only API key for read access.",
  },
};

// Four more vendors verified on 17 Dec 2026, appended here so the map above
// stays readable.
Object.assign(OFFICIAL_DOCS, {
  "vercel-platform-mcp": {
    docsUrl: "https://vercel.com/docs/agent-resources/vercel-mcp",
    authType: "oauth",
    authModes: ["oauth"],
    authNote: "Vercel's own MCP server at mcp.vercel.com, authorised by OAuth.",
  },
  "neon-mcp": {
    docsUrl: "https://neon.com/docs/ai/neon-mcp-server",
    authType: "oauth",
    authModes: ["oauth", "bearer"],
    authNote: "OAuth in the browser, or a Neon API key as Authorization: Bearer.",
  },
  "figma-mcp": {
    docsUrl: "https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/",
    authType: "oauth",
    authModes: ["oauth"],
    authNote: "Remote server; sign in with your Figma account on first connect.",
  },
  "gitlab-mcp": {
    docsUrl: "https://docs.gitlab.com/user/model_context_protocol/mcp_server/",
    authType: "oauth",
    authModes: ["oauth", "bearer"],
    authNote:
      "OAuth with the mcp scope, or a fine-grained PAT with the MCP tool resource. Legacy, project and group tokens are rejected.",
  },
  "weir-x-reddit-mcp": {
    docsUrl: "https://docs.weirapp.io/mcp",
    authType: "oauth",
    authModes: ["oauth", "bearer"],
    authNote:
      "34 X/monitor/account tools (Reddit paused since 3 Nov 2026, 503 uncharged). OAuth 2.1 (1h access, 30d rotating refresh) or Bearer API key (weir_live_.../weir_test_...).",
  },
} satisfies Record<string, Partial<McpCatalogTemplate>>);

/**
 * Distilled from each vendor's own setup page: the one thing a user needs to
 * know before the first connect, so they are not sent to the docs to find out
 * what a token needs or which endpoint variant to use.
 */
const SETUP_NOTES: Record<string, string> = {
  "github-remote-mcp":
    "OAuth needs no setup. A PAT needs the repo scope (add read:org for organisation data); the endpoint is api.githubcopilot.com/mcp/.",
  "cloudflare-api-mcp":
    "Sign in and pick the account and permissions on Cloudflare's consent screen; this one server covers the whole Cloudflare API.",
  "composio-mcp":
    "Use the x-consumer-api-key header with a ck_ key from the Composio Connect dashboard, or finish the OAuth prompt when Composio asks for an app.",
  "zapier-mcp":
    "Create a server at mcp.zapier.com first. Zapier MCP is Streamable HTTP only, and the connection token is shown once.",
  "pipedream-mcp":
    "mcp.pipedream.net/v2 is the end-user endpoint and signs in with OAuth; remote.mcp.pipedream.net/v3 needs a Bearer token plus x-pd-project-id, x-pd-environment and x-pd-external-user-id.",
  "supabase-mcp":
    "Add ?project_ref=<ref> to scope the connection and ?read_only=true while exploring. No PAT is needed unless you are headless.",
  "sentry-mcp":
    "Scope the URL to /mcp/{org}/{project} to hide the discovery tools and default every call to that project.",
  "notion-mcp":
    "OAuth needs the page or database shared with the connection; Business and Enterprise plans can use an MCP token instead.",
  "linear-mcp":
    "Use /mcp/readonly (or request only the read scope) for read-only access; OAuth tokens refresh on a 25-day window.",
  "vercel-platform-mcp":
    "The shared endpoint is mcp.vercel.com; mcp.vercel.com/<team>/<project> scopes the session to one project.",
  "neon-mcp":
    "Append ?readonly=true to explore safely, ?projectId=<id> to scope to one project, and ?secrets=none to keep credentials out of tool results.",
  "figma-mcp":
    "Only clients in Figma's MCP catalogue can connect; ask the agent to run the whoami tool to confirm which Figma account is linked.",
  "gitlab-mcp":
    "Enable the MCP server for the top-level group (or the instance) first; a token needs the MCP tool resource with Execute permission.",
  "google-calendar-mcp":
    "Create a Google Cloud OAuth client marked for AI-powered agents, enable Calendar API and Calendar MCP, add the callback URL shown here, then enter the client ID and secret under Advanced OAuth.",
  "google-maps-grounding-lite-mcp":
    "Enable the Maps Experience agent tools service and create a restricted Google Maps Platform API key. Enter it in the prefilled X-Goog-Api-Key header before connecting.",
  "weir-x-reddit-mcp":
    "Public X data only (not Reddit; paused since 3 Nov 2026). Use OAuth 2.1 (Google sign-in first in Yantra) or Bearer weir_live_.../weir_test_.... Test with free get_usage; start searches at limit: 10 and never retry 402.",
  "vercel-mcp":
    "This is a template for your own deployment: replace the placeholder with your app's MCP URL once you have deployed one.",
};

export const MCP_CATALOG: McpCatalogTemplate[] = RAW_CATALOG.map((template) => ({
  ...template,
  ...OFFICIAL_DOCS[template.slug],
  ...(SETUP_NOTES[template.slug] ? { setupNote: SETUP_NOTES[template.slug] } : {}),
}));
