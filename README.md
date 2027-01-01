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

## Security model

- **OAuth authorization server.** `POST /api/oauth/register` returns a `client_id` that embeds the
  registration (including its exact `redirect_uris` and a 30-day expiry) as an HMAC-signed payload, so
  `/api/oauth/authorize` can enforce RFC 6749 §3.1.2.3 — a redirect URI must match a registered value —
  without server state. An unregistered `client_id` or `redirect_uri` gets a JSON error, never a
  redirect. The consent screen shows the client name and the exact redirect origin. Legacy opaque
  `mcp_client_*` ids are rejected because they carry no verifiable redirect registration.
- **Client secrets never reach the browser in plaintext.** On the Next.js routes, the in-flight
  authorization request, the `oauthCredentialId` and the pending result are AES-256-GCM sealed with
  `OAUTH_SECRET` (`sealPayload`/`openSealedPayload`). The browser only holds ciphertext, so flows
  survive serverless instance recycling without any in-memory store, and `/api/oauth/mcp/refresh`
  only redeems an unexpired sealed credential id. The Cloudflare Worker follows the same model: the
  `yantra_mcp_oauth_tx` cookie is AES-GCM sealed with the worker key, and `/yantra/api/oauth/mcp/refresh`
  only accepts a sealed credential id.
- **Per-user tokens (worker).** Worker-issued auth codes and access tokens carry `sub`, so a token
  acts as that user only.
- **Outbound requests.** Every remote MCP URL passes `assertSafeRemoteUrl` (scheme, embedded
  credentials, loopback/private/link-local IPs, `.local`/`.internal`) on each redirect hop.
- **Secrets at rest (worker).** Per-user MCP credentials are AES-256-GCM encrypted in TiDB. Set
  `YANTRA_AES_KEY` explicitly: without it the key is derived from `TIDB_PASSWORD` +
  `GOOGLE_CLIENT_SECRET`, so rotating either one makes existing credentials unreadable (the UI then
  asks the user to reconnect instead of silently showing an empty credential set).
- **Sentry** runs with `dataCollection: { userInfo: false, httpBodies: [] }` because request bodies
  here carry OAuth codes, client secrets and bearer tokens. Session Replay is configured separately
  (`maskAllText`, `maskAllInputs`, `blockAllMedia`) because `dataCollection` does not cover replay.

### Known residual risk

`assertSafeRemoteUrl` resolves DNS and then hands the URL to `fetch`, which resolves again — a DNS
rebinding window. Closing it needs a pinned dispatcher (`undici` `Agent` with a fixed `connect.lookup`)
or a transport that connects to the validated address; that change is not in this branch.

Cloudflare Workers KV can take up to 60 seconds to propagate ("Grant not found" on the first token
exchange). Both token exchanges retry with backoff (up to ~27.5s on Next.js) and then fail with an
actionable message; switching to a scoped Bearer token or retrying after a minute avoids the wait
entirely. Sealed OAuth state is not revocable server-side before its short TTL expires; the provider's
one-time authorization code and single-use result cookie bound replay.

## Production checklist

1. Set `OAUTH_SECRET`, `MCP_HUB_ACCESS_KEY`, `YANTRA_AES_KEY`, `YANTRA_SIGNING_KEY`, `TIDB_PASSWORD`
   and the OAuth/ Razorpay secrets. Production refuses to serve OAuth consent without
   `MCP_HUB_ACCESS_KEY`.
2. Run the worker for anything that stores credentials: it is the only runtime with per-user
   encrypted storage. The Next.js app alone keeps skills on local disk and refuses to pretend
   otherwise (`/api/skills` returns 503 when the data directory is not writable).
3. `npm run check` and `npm test` run in CI (`.github/workflows/ci.yml`); `worker/index.js` is plain
   JS and is linted but not type-checked.
4. Watch for the `YANTRA_AES_KEY is not set` warning in worker logs — it means a key rotation will
   orphan every stored credential.

For Google Calendar MCP, configure `GOOGLE_CALENDAR_MCP_CLIENT_ID` and
`GOOGLE_CALENDAR_MCP_CLIENT_SECRET` with a pre-registered OAuth client marked for AI-powered agents.
The worker falls back to `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` when the dedicated pair is
unset; Google recommends a separate agent client when the standard Google client also handles
non-agent sign-in. Register the callback URI produced by the worker exactly, for example
`http://127.0.0.1:8787/yantra/api/oauth/mcp/callback` for local Wrangler at that host.
