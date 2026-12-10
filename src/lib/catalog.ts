import { McpCatalogTemplate } from "@/types/mcp";

export const MCP_CATALOG: McpCatalogTemplate[] = [
  // Aggregators (1,000+ tools via single endpoint)
  {
    slug: "composio-mcp",
    name: "Composio MCP",
    category: "Aggregator",
    description:
      "[Official Aggregator] Connect your Composio-hosted MCP endpoint (GitHub, Gmail, Google Drive, Slack, Notion, Linear, X, Reddit, and 250+ apps).",
    defaultUrl: "https://mcp.composio.dev/your-server-id",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Composio API key / Bearer token",
  },
  {
    slug: "zapier-mcp",
    name: "Zapier MCP",
    category: "Aggregator",
    description:
      "[Official Aggregator] Access 7,000+ app actions (Gmail, Slack, Notion, Google Drive, X, LinkedIn, CRM) from a single Zapier MCP endpoint.",
    defaultUrl: "https://mcp.zapier.com/api/mcp/s/your-server-key/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Zapier MCP server key / Bearer token",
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
    slug: "weir-x-reddit-mcp",
    name: "X (Twitter) & Reddit MCP (Weir)",
    category: "Social",
    description:
      "[Community] Read-only search and data access for X (Twitter) and Reddit posts, threads, profiles, and monitors.",
    defaultUrl: "https://api.weirapp.io/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Weir OAuth or Bearer API key (verify permissions before connecting)",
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
    authType: "bearer",
    authHint: "Cloudflare OAuth or scoped API token",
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
  },
  {
    slug: "gitlab-mcp",
    name: "GitLab MCP",
    category: "Developer",
    description:
      "[Official] Manage GitLab projects, issues, merge requests, and CI/CD pipelines.",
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
      "[Official / Bridge] Query MongoDB / Atlas collections, infer schemas, and run aggregation pipelines.",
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

  // Productivity
  {
    slug: "notion-mcp",
    name: "Notion MCP",
    category: "Productivity",
    description:
      "[Official] Search pages, update databases, and manage Notion workspace content.",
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

  // AI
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
    description:
      "Remote Streamable HTTP or SSE MCP server deployed on Cloudflare Workers.",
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
      "Any Next.js / TypeScript MCP server deployed on Vercel (/mcp or /api/mcp).",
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
