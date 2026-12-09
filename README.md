# Yantra — Unified MCP Hub

Centralized **Model Context Protocol (MCP)** dashboard and Streamable HTTP gateway running on **Cloudflare Pages + Workers** at `vidhak.com/yantra`.

## Endpoints

- **Dashboard UI:** `https://vidhak.com/yantra` (hosted on `vidhak-yantra.pages.dev`)
- **Unified MCP Gateway (Streamable HTTP):** `https://vidhak.com/yantra/mcp`
- **Dashboard API Proxy:** `https://vidhak.com/yantra/api/mcp`

## Exposed Gateway Tools

- `hub_list_catalog` — Browse pre-configured MCP integration templates (Bluesky MCP, Composio, Cloudflare Workers, GitHub, Linear, Notion).
- `hub_connect_and_list_tools` — Connect to any remote MCP endpoint and inspect its tools, resources, and prompts.
- `hub_call_remote_tool` — Invoke a tool on any remote MCP server through the gateway.
