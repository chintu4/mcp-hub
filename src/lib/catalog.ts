import { McpCatalogTemplate } from "@/types/mcp";

export const MCP_CATALOG: McpCatalogTemplate[] = [
  {
    slug: "bluesky-mcp",
    name: "Bluesky MCP",
    category: "Social",
    description:
      "Search Bluesky posts, read feeds, inspect profiles, and publish posts via AT Protocol / Bluesky MCP.",
    defaultUrl: "https://bluesky-mcp.vercel.app/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Optional Bluesky App Password / Bearer token if required by your server",
  },
  {
    slug: "composio-mcp",
    name: "Composio MCP",
    category: "Aggregator",
    description:
      "Connect your Composio-hosted MCP endpoint (GitHub, Gmail, Slack, Notion, Linear, and 250+ apps).",
    defaultUrl: "https://mcp.composio.dev/your-server-id",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Optional API key / Bearer token if your endpoint requires auth",
  },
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
    slug: "github-remote-mcp",
    name: "GitHub MCP",
    category: "Developer Tools",
    description:
      "Manage repositories, pull requests, issues, and code search via remote GitHub MCP.",
    defaultUrl: "https://api.githubcopilot.com/mcp/",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "GitHub Personal Access Token (PAT)",
  },
  {
    slug: "linear-mcp",
    name: "Linear MCP",
    category: "Productivity",
    description:
      "Create and update Linear issues, projects, cycles, and team workflows.",
    defaultUrl: "https://mcp.linear.app/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Linear API key or OAuth Bearer token",
  },
  {
    slug: "notion-mcp",
    name: "Notion MCP",
    category: "Knowledge Base",
    description:
      "Search pages, update databases, and manage Notion workspace content.",
    defaultUrl: "https://mcp.notion.com/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Notion Integration / OAuth Bearer token",
  },
  {
    slug: "custom-sse-bridge",
    name: "Local / Tunnel Bridge (SSE)",
    category: "Bridge",
    description:
      "Connect to a local stdio MCP exposed over HTTPS via supergateway + Cloudflare Tunnel / ngrok.",
    defaultUrl: "https://your-tunnel-url.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Leave as None or add custom header if tunnel is protected",
  },
];
