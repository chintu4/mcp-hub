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

## Silent features 

- Any agent friendly
- Self-suggestions of(low,weak,high,max) skills or other mcp tools when must or required
- Self Navigation
- Self Routing
- Self Healing Where agent can stop or be faital to accomplish a task due to silly reasons
- agent can add new skills and attach it to particular mcp . so when the mcp is called the skill will also be suggested it happens when when creation of skill agent can attach a mcp tool to a skill or multiple mcp tool.
- Even a skill can be indepently exists with out attacing to any mcp.
- user don't need to be a technical guy but even non technical guy use with ease.even without knowing anything.
