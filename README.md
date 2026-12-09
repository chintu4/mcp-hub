# Yantra MCP Hub (Cloudflare Pages + Workers)

Unified **Model Context Protocol (MCP)** dashboard and Streamable HTTP gateway deployed on **Cloudflare Pages** (`vidhak-yantra.pages.dev`) and **Cloudflare Workers** (`vidhak-yantra-proxy`), served at **`https://vidhak.com/yantra`** with the MCP gateway endpoint at **`https://vidhak.com/yantra/mcp`**.

## Architecture

- **MCP Streamable HTTP Gateway (`/yantra/mcp`)**: Edge Worker implementing JSON-RPC 2.0 (`initialize`, `tools/list`, `tools/call`) with `hub_list_catalog`, `hub_connect_and_list_tools`, and `hub_call_remote_tool`, CORS headers, and optional Bearer / OAuth 2.1 PKCE auth.
- **Browser Proxy API (`/yantra/api/mcp`)**: Connects, disconnects, and invokes tools on remote Streamable HTTP or SSE MCP servers from the web dashboard.
- **Static Dashboard (`public/index.html`)**: Hosted on Cloudflare Pages (`vidhak-yantra.pages.dev`) and routed under `vidhak.com/yantra*`.

## Local Development

```bash
npx wrangler dev
```
