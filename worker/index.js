const PROTOCOL_VERSION = "2025-03-26";
const DEFAULT_PAGES_ORIGIN = "https://vidhak-yantra.pages.dev";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Mcp-Session-Id, MCP-Protocol-Version, X-Hub-Access-Key",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

const MCP_CATALOG = [
  {
    slug: "bluesky-mcp",
    name: "Bluesky MCP",
    category: "Social",
    description: "Search Bluesky posts, read feeds, inspect profiles, and publish posts via AT Protocol / Bluesky MCP.",
    defaultUrl: "https://bluesky.bot/api/mcp",
    transport: "streamable-http",
    authType: "none",
    authHint: "Public read-only Bluesky MCP or Bearer token if required",
  },
  {
    slug: "composio-mcp",
    name: "Composio MCP",
    category: "Aggregator",
    description: "Connect your Composio-hosted MCP endpoint (GitHub, Gmail, Slack, Notion, Linear, and 250+ apps).",
    defaultUrl: "https://mcp.composio.dev/your-server-id",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Optional API key / Bearer token if your endpoint requires auth",
  },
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
    slug: "github-remote-mcp",
    name: "GitHub MCP",
    category: "Developer Tools",
    description: "Manage repositories, pull requests, issues, and code search via remote GitHub MCP.",
    defaultUrl: "https://api.githubcopilot.com/mcp/",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "GitHub Personal Access Token (PAT)",
  },
  {
    slug: "linear-mcp",
    name: "Linear MCP",
    category: "Productivity",
    description: "Create and update Linear issues, projects, cycles, and team workflows.",
    defaultUrl: "https://mcp.linear.app/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Linear API key or OAuth Bearer token",
  },
  {
    slug: "notion-mcp",
    name: "Notion MCP",
    category: "Knowledge Base",
    description: "Search pages, update databases, and manage Notion workspace content.",
    defaultUrl: "https://mcp.notion.com/mcp",
    transport: "streamable-http",
    authType: "bearer",
    authHint: "Notion Integration / OAuth Bearer token",
  },
  {
    slug: "custom-sse-bridge",
    name: "Local / Tunnel Bridge (SSE)",
    category: "Bridge",
    description: "Connect to a local stdio MCP exposed over HTTPS via supergateway + Cloudflare Tunnel / ngrok.",
    defaultUrl: "https://your-tunnel-url.trycloudflare.com/sse",
    transport: "sse",
    authType: "none",
    authHint: "Leave as None or add custom header if tunnel is protected",
  },
];

const HUB_TOOLS = [
  {
    name: "hub_list_catalog",
    description: "List available MCP integration templates in the MCP Hub (including Bluesky MCP, Composio, GitHub, Linear, Notion).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "hub_connect_and_list_tools",
    description: "Connect to a remote MCP server URL and return its server info, tools, resources, and prompts.",
    inputSchema: {
      type: "object",
      required: ["url"],
      properties: {
        url: { type: "string", description: "Remote MCP endpoint URL (http:// or https://)" },
        bearerToken: { type: "string", description: "Optional Bearer token for authentication" },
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
        bearerToken: { type: "string", description: "Optional Bearer token for authentication" },
      },
    },
  },
];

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
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(dataStr));
  return b64urlEncode(new Uint8Array(sig));
}

async function signPayload(payload, secret) {
  const data = b64urlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await hmacSha256(secret, data);
  return `${data}.${sig}`;
}

async function verifyPayload(token, secret) {
  try {
    const [data, sig] = token.split(".");
    if (!data || !sig) return null;
    const expected = await hmacSha256(secret, data);
    if (sig !== expected) return null;
    const parsed = JSON.parse(new TextDecoder().decode(b64urlDecodeToBytes(data)));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function verifyPkceS256(verifier, challenge) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return b64urlEncode(new Uint8Array(digest)) === challenge;
}

async function getSigningSecret(env) {
  const base = (env?.GOOGLE_CLIENT_SECRET || env?.TIDB_PASSWORD || env?.GOOGLE_CLIENT_ID || "vidhak-yantra-fallback-key").trim();
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`yantra-oauth:${base}`));
  return b64urlEncode(new Uint8Array(digest));
}

async function getAesCryptoKey(env) {
  const base = `${(env?.TIDB_PASSWORD || "").trim()}:${(env?.GOOGLE_CLIENT_SECRET || "").trim()}:yantra-aes-v1`;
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
    return {};
  }
}

function sqlVal(v) {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "NULL";
  if (typeof v === "boolean") return v ? "1" : "0";
  const escaped = String(v)
    .replace(/\\/g, "\\\\")
    .replace(/\u0000/g, "\\0")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\x1a/g, "\\Z")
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
    dbIdent
  );
  tidbSchemaReady = true;
  return true;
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
    dbIdent
  );
  const out = [];
  for (const row of rows) {
    const creds = await decryptSecretJson(row.encrypted_secret, row.iv, env);
    out.push({
      id: row.id,
      slug: row.mcp_slug,
      name: row.display_name,
      url: row.server_url,
      transport: row.transport || "streamable-http",
      authType: row.auth_type || "none",
      bearerToken: creds.bearerToken || "",
      clientId: creds.clientId || "",
      clientSecret: creds.clientSecret || "",
      customHeaders: creds.customHeaders || undefined,
      status: "disconnected",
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
  const { encryptedSecret, iv } = await encryptSecretJson(
    {
      bearerToken: srv.bearerToken || "",
      clientId: srv.clientId || "",
      clientSecret: srv.clientSecret || "",
      customHeaders: srv.customHeaders || null,
    },
    env
  );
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
    dbIdent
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
    dbIdent
  );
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
  if (!payload || payload.type !== "user_session") return null;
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
    (env?.GOOGLE_CLIENT_ID || "").trim() && (env?.GOOGLE_CLIENT_SECRET || "").trim()
  );
  const allowPublic = (env?.MCP_HUB_PUBLIC || "").trim().toLowerCase() === "true";
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";

  if (!staticKey && !googleConfigured && !token) return { authorized: true, userSub: "" };
  if (allowPublic && !token) return { authorized: true, userSub: "" };
  if (staticKey && token === staticKey) return { authorized: true, userSub: "" };

  if (token) {
    const secret = await getSigningSecret(env);
    const payload = await verifyPayload(token, secret);
    if (payload && payload.type === "access_token") {
      return { authorized: true, userSub: payload.sub || "" };
    }
  }
  return { authorized: false, userSub: "" };
}

async function isAuthorized(request, env) {
  const ctx = await getAuthContext(request, env);
  return ctx.authorized;
}
function buildRemoteHeaders(opts, extraHeaders = {}) {
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    ...extraHeaders,
  };
  if (opts.sessionId) {
    headers["Mcp-Session-Id"] = opts.sessionId;
  }
  if (opts.authType === "bearer" && opts.bearerToken && opts.bearerToken.trim()) {
    const t = opts.bearerToken.trim();
    headers["Authorization"] = t.startsWith("Bearer ") ? t : `Bearer ${t}`;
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
        try { lastParsed = JSON.parse(payload); } catch {}
      }
    }
  }
  if (buf.length > 0) {
    const payload = buf.join("\n").trim();
    if (payload && payload !== "[DONE]") {
      try { lastParsed = JSON.parse(payload); } catch {}
    }
  }
  return lastParsed;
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
    const res = await fetch(opts.url, {
      method: "POST",
      headers: buildRemoteHeaders(opts),
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const newSessionId =
      res.headers.get("mcp-session-id") ||
      res.headers.get("Mcp-Session-Id") ||
      opts.sessionId;

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status} ${res.statusText}${errText ? `: ${errText.slice(0, 300)}` : ""}`);
    }
    if (isNotification || res.status === 202 || res.status === 204) {
      return { data: null, sessionId: newSessionId };
    }
    const ct = res.headers.get("content-type") || "";
    const text = await res.text();
    if (!text.trim()) return { data: null, sessionId: newSessionId };

    const rpc = ct.includes("text/event-stream") || text.includes("data:")
      ? parseSsePayloads(text)
      : JSON.parse(text);

    if (!rpc) throw new Error("Received empty or unparseable MCP response");
    if (rpc.error) throw new Error(`MCP Error ${rpc.error.code}: ${rpc.error.message}`);
    return { data: rpc.result ?? null, sessionId: newSessionId };
  } finally {
    clearTimeout(timer);
  }
}

async function connectRemoteMcp(opts) {
  const initRes = await sendRemoteJsonRpc(opts, "initialize", {
    protocolVersion: PROTOCOL_VERSION,
    capabilities: { roots: { listChanged: false }, sampling: {} },
    clientInfo: { name: "vidhak-yantra-mcp-hub", version: "0.1.0" },
  });
  const sessionOpts = { ...opts, sessionId: initRes.sessionId };
  await sendRemoteJsonRpc(sessionOpts, "notifications/initialized", {}, true).catch(() => null);

  const [toolsRes, resourcesRes, promptsRes] = await Promise.all([
    sendRemoteJsonRpc(sessionOpts, "tools/list", {}).catch(() => ({ data: { tools: [] } })),
    sendRemoteJsonRpc(sessionOpts, "resources/list", {}).catch(() => ({ data: { resources: [] } })),
    sendRemoteJsonRpc(sessionOpts, "prompts/list", {}).catch(() => ({ data: { prompts: [] } })),
  ]);

  return {
    sessionId: initRes.sessionId,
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

async function callRemoteMcpTool(opts, toolName, args) {
  const res = await sendRemoteJsonRpc(opts, "tools/call", {
    name: toolName,
    arguments: args,
  });
  return res.data;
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
    return jsonResponse(
      { error: "unauthorized", error_description: "Valid Bearer token required" },
      401,
      {
        "WWW-Authenticate": `Bearer realm="mcp-hub", resource_metadata="${url.origin}/yantra/.well-known/oauth-protected-resource"`,
      }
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

  try {
    const body = await request.json();
    const { id, method, params } = body;

    if (method === "initialize") {
      const sessionId = request.headers.get("Mcp-Session-Id") || crypto.randomUUID();
      return jsonRpcSuccess(
        id,
        {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "vidhak-yantra-mcp-hub", version: "0.1.0" },
        },
        { "Mcp-Session-Id": sessionId }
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
            description: "List your saved MCP servers and discover their tools using your stored credentials.",
            inputSchema: { type: "object", properties: {} },
          },
          {
            name: "hub_call_saved_tool",
            description: "Invoke a tool on one of your saved MCP servers without passing raw credentials.",
            inputSchema: {
              type: "object",
              required: ["serverId", "toolName"],
              properties: {
                serverId: { type: "string", description: "Saved MCP server ID or slug" },
                toolName: { type: "string", description: "Name of the tool to invoke" },
                arguments: { type: "object", description: "JSON arguments for the tool" },
              },
            },
          }
        );
      }
      return jsonRpcSuccess(id, { tools });
    }

    if (method === "tools/call") {
      const toolName = String(params?.name ?? "");
      const args = params?.arguments ?? {};

      if (toolName === "hub_list_catalog") {
        return jsonRpcSuccess(id, {
          content: [{ type: "text", text: JSON.stringify(MCP_CATALOG, null, 2) }],
        });
      }

      if (toolName === "hub_connect_and_list_tools") {
        const url = String(args.url ?? "").trim();
        if (!url) return jsonRpcError(id, -32602, "url is required", 400);
        const bearerToken = args.bearerToken ? String(args.bearerToken) : undefined;
        const info = await connectRemoteMcp({
          url,
          transport: "streamable-http",
          authType: bearerToken ? "bearer" : "none",
          bearerToken,
        });
        return jsonRpcSuccess(id, {
          content: [{ type: "text", text: JSON.stringify(info, null, 2) }],
        });
      }

      if (toolName === "hub_call_remote_tool") {
        const url = String(args.url ?? "").trim();
        const remoteTool = String(args.toolName ?? "").trim();
        if (!url || !remoteTool) return jsonRpcError(id, -32602, "url and toolName are required", 400);
        const remoteArgs = args.arguments ?? {};
        const bearerToken = args.bearerToken ? String(args.bearerToken) : undefined;
        const res = await callRemoteMcpTool(
          {
            url,
            transport: "streamable-http",
            authType: bearerToken ? "bearer" : "none",
            bearerToken,
          },
          remoteTool,
          remoteArgs
        );
        return jsonRpcSuccess(id, {
          content: [{ type: "text", text: JSON.stringify(res, null, 2) }],
        });
      }

      if (toolName === "hub_list_saved_servers") {
        if (!authCtx.userSub) return jsonRpcError(id, -32001, "OAuth user session required", 401);
        const saved = await listUserSavedMcps(env, authCtx.userSub);
        const summary = saved.map(({ id: sid, slug, name, url, transport, authType }) => ({
          id: sid,
          slug,
          name,
          url,
          transport,
          authType,
        }));
        return jsonRpcSuccess(id, {
          content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
        });
      }

      if (toolName === "hub_call_saved_tool") {
        if (!authCtx.userSub) return jsonRpcError(id, -32001, "OAuth user session required", 401);
        const targetKey = String(args.serverId ?? "").trim();
        const remoteTool = String(args.toolName ?? "").trim();
        if (!targetKey || !remoteTool) {
          return jsonRpcError(id, -32602, "serverId and toolName are required", 400);
        }
        const saved = await listUserSavedMcps(env, authCtx.userSub);
        const match = saved.find((s) => s.id === targetKey || s.slug === targetKey);
        if (!match) {
          return jsonRpcError(id, -32602, `Saved server not found: ${targetKey}`, 404);
        }
        const remoteArgs = args.arguments ?? {};
        const res = await callRemoteMcpTool(
          {
            url: match.url,
            transport: match.transport,
            authType: match.authType,
            bearerToken: match.bearerToken,
            customHeaders: match.customHeaders,
          },
          remoteTool,
          remoteArgs
        );
        return jsonRpcSuccess(id, {
          content: [{ type: "text", text: JSON.stringify(res, null, 2) }],
        });
      }

      return jsonRpcError(id, -32601, `Unknown tool: ${toolName}`, 404);
    }

    return jsonRpcError(id, -32601, `Method not found: ${method}`, 404);
  } catch (err) {
    return jsonRpcError(null, -32603, err instanceof Error ? err.message : "Internal MCP error", 500);
  }
}

async function handleApiMcp(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (request.method !== "POST") {
    return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
  }

  try {
    const accessKey = (env?.MCP_HUB_ACCESS_KEY || "").trim();
    if (accessKey) {
      const provided = request.headers.get("x-hub-access-key") || "";
      if (provided !== accessKey) {
        return jsonResponse({ ok: false, error: "Unauthorized: invalid hub access key" }, 401);
      }
    }

    const body = await request.json();
    if (!body?.url) {
      return jsonResponse({ ok: false, error: "MCP server URL is required" }, 400);
    }
    const parsed = new URL(body.url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return jsonResponse({ ok: false, error: "Only http:// and https:// MCP endpoints are supported." }, 400);
    }

    const opts = {
      url: body.url.trim(),
      transport: body.transport ?? "streamable-http",
      authType: body.authType ?? "none",
      bearerToken: body.bearerToken,
      customHeaders: body.customHeaders,
      sessionId: body.sessionId,
    };

    if (body.action === "connect") {
      const result = await connectRemoteMcp(opts);
      return jsonResponse({ ok: true, ...result });
    }
    if (body.action === "disconnect") {
      return jsonResponse({ ok: true, terminated: true });
    }
    if (body.action === "call-tool") {
      if (!body.toolName) {
        return jsonResponse({ ok: false, error: "toolName is required for call-tool" }, 400);
      }
      const result = await callRemoteMcpTool(opts, body.toolName, body.toolArgs ?? {});
      return jsonResponse({ ok: true, result });
    }
    return jsonResponse({ ok: false, error: `Unsupported action: ${String(body.action)}` }, 400);
  } catch (err) {
    return jsonResponse({ ok: false, error: err instanceof Error ? err.message : "Unexpected MCP proxy error" }, 500);
  }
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
  if (!user || !user.sub) {
    return jsonResponse({ ok: false, error: "Google Sign-In required" }, 401);
  }
  const cfg = getTidbConfig(env);
  if (!cfg.enabled) {
    return jsonResponse({ ok: false, dbConfigured: false, error: "TiDB Cloud secret not configured" }, 503);
  }
  try {
    if (request.method === "GET") {
      const servers = await listUserSavedMcps(env, user.sub);
      return jsonResponse({ ok: true, dbConfigured: true, servers }, 200, { "Cache-Control": "no-store" });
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
      500
    );
  }
}
    if (subPath === "/api/mcp") {
      return handleApiMcp(request, env);
    }

    if (subPath === "/api/servers") {
      return handleApiServers(request, env);
    }

    const baseOrigin = `${url.origin}/yantra`;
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
          dbConfigured: getTidbConfig(env).enabled,
          user,
        },
        200,
        { "Cache-Control": "no-store" }
      );
    }

    if (subPath === "/api/oauth/logout") {
      if (request.method === "POST") {
        return jsonResponse(
          { ok: true },
          200,
          {
            "Cache-Control": "no-store",
            "Set-Cookie": makeSessionCookie("", 0),
          }
        );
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
            error_description: "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on vidhak-yantra-proxy.",
          },
          500
        );
      }
      const rawReturnTo = url.searchParams.get("return_to") || "/yantra";
      const returnTo = rawReturnTo.startsWith("/yantra") ? rawReturnTo : "/yantra";
      const state = await signPayload(
        {
          type: "google_oauth_state",
          returnTo,
          nonce: crypto.randomUUID(),
          exp: Date.now() + 10 * 60 * 1000,
        },
        secret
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
      if (!code || !statePayload || statePayload.type !== "google_oauth_state") {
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
        secret
      );
      const destination = new URL(statePayload.returnTo || "/yantra", url.origin);
      return new Response(null, {
        status: 302,
        headers: {
          Location: destination.toString(),
          "Set-Cookie": makeSessionCookie(sessionToken, 604800),
        },
      });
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
        { "Cache-Control": "no-store" }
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
          token_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
          scopes_supported: ["mcp:tools"],
        },
        200,
        { "Cache-Control": "no-store" }
      );
    }

    if (subPath === "/api/oauth/register" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const bytes = crypto.getRandomValues(new Uint8Array(12));
      const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
      return jsonResponse(
        {
          client_id: `mcp_client_${hex}`,
          client_id_issued_at: Math.floor(Date.now() / 1000),
          client_name: body.client_name || "MCP Client",
          redirect_uris: Array.isArray(body.redirect_uris) ? body.redirect_uris : [],
          grant_types: body.grant_types || ["authorization_code", "refresh_token"],
          response_types: body.response_types || ["code"],
          token_endpoint_auth_method: body.token_endpoint_auth_method || "none",
        },
        201,
        { "Cache-Control": "no-store" }
      );
    }

    if (subPath === "/api/oauth/authorize") {
      const user = await getAuthenticatedUser(request, env);
      if (request.method === "GET") {
        const sp = url.searchParams;
        const redirectUri = sp.get("redirect_uri") || "";
        if (!redirectUri) return jsonResponse({ error: "invalid_request", error_description: "Missing redirect_uri" }, 400);

        if (googleConfigured && !user) {
          const returnTo = `${pathname}${url.search}`;
          return Response.redirect(`${baseOrigin}/api/oauth/google/login?return_to=${encodeURIComponent(returnTo)}`, 302);
        }

        const clientId = sp.get("client_id") || "unknown_client";
        const state = sp.get("state") || "";
        const codeChallenge = sp.get("code_challenge") || "";
        const codeChallengeMethod = sp.get("code_challenge_method") || "S256";
        const scope = sp.get("scope") || "mcp:tools";
        const userBadge = user
          ? `<div style="display:flex;align-items:center;gap:10px;background:#09090b;border:1px solid #27272a;border-radius:10px;padding:10px 12px;margin-bottom:16px;font-size:13px">${user.picture ? `<img src="${escapeHtml(user.picture)}" alt="" style="width:28px;height:28px;border-radius:9999px"/>` : ""}<div><div style="font-weight:600;color:#f4f4f5">${escapeHtml(user.name)}</div><div style="color:#a1a1aa;font-size:12px">${escapeHtml(user.email)}</div></div></div>`
          : "";
        const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Authorize Yantra MCP Hub</title><style>body{font-family:system-ui,sans-serif;background:#09090b;color:#f4f4f5;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px}.card{background:#18181b;border:1px solid #27272a;border-radius:16px;max-width:420px;width:100%;padding:28px}button{width:100%;background:#4f46e5;color:#fff;border:none;border-radius:10px;padding:12px;font-size:14px;font-weight:600;cursor:pointer}</style></head><body><div class="card"><h2>Connect to Yantra MCP Hub</h2><p style="color:#a1a1aa;font-size:14px">Allow this client to access your MCP Hub tools and catalog.</p>${userBadge}<form method="POST" action="${baseOrigin}/api/oauth/authorize"><input type="hidden" name="client_id" value="${escapeHtml(clientId)}"/><input type="hidden" name="redirect_uri" value="${escapeHtml(redirectUri)}"/><input type="hidden" name="state" value="${escapeHtml(state)}"/><input type="hidden" name="code_challenge" value="${escapeHtml(codeChallenge)}"/><input type="hidden" name="code_challenge_method" value="${escapeHtml(codeChallengeMethod)}"/><input type="hidden" name="scope" value="${escapeHtml(scope)}"/><button type="submit">Approve &amp; Connect</button></form></div></body></html>`;
        return new Response(html, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
      }
      if (request.method === "POST") {
        if (googleConfigured && !user) {
          return jsonResponse({ error: "unauthorized", error_description: "Google Sign-In required" }, 401);
        }
        const fd = await request.formData();
        const redirectUri = String(fd.get("redirect_uri") || "");
        if (!redirectUri) return jsonResponse({ error: "invalid_request" }, 400);
        const code = await signPayload(
          {
            type: "auth_code",
            clientId: String(fd.get("client_id") || ""),
            redirectUri,
            codeChallenge: String(fd.get("code_challenge") || ""),
            codeChallengeMethod: String(fd.get("code_challenge_method") || "S256"),
            scope: String(fd.get("scope") || "mcp:tools"),
            sub: user?.sub || "",
            email: user?.email || "",
            exp: Date.now() + 5 * 60 * 1000,
          },
          secret
        );
        const target = new URL(redirectUri);
        target.searchParams.set("code", code);
        const state = String(fd.get("state") || "");
        if (state) target.searchParams.set("state", state);
        return Response.redirect(target.toString(), 302);
      }
    }

    if (subPath === "/api/oauth/token" && request.method === "POST") {
      const ct = request.headers.get("content-type") || "";
      const body = ct.includes("application/json")
        ? await request.json().catch(() => ({}))
        : Object.fromEntries(new URLSearchParams(await request.text()).entries());

      if (body.grant_type === "authorization_code") {
        const payload = body.code ? await verifyPayload(body.code, secret) : null;
        if (!payload || payload.type !== "auth_code") {
          return jsonResponse({ error: "invalid_grant", error_description: "Invalid or expired code" }, 400);
        }
        if (payload.codeChallenge) {
          if (!body.code_verifier || !(await verifyPkceS256(body.code_verifier, payload.codeChallenge))) {
            return jsonResponse({ error: "invalid_grant", error_description: "PKCE verification failed" }, 400);
          }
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
          secret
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
          secret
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
          { "Cache-Control": "no-store" }
        );
      }

      if (body.grant_type === "refresh_token") {
        const payload = body.refresh_token ? await verifyPayload(body.refresh_token, secret) : null;
        if (!payload || payload.type !== "refresh_token") {
          return jsonResponse({ error: "invalid_grant", error_description: "Invalid refresh token" }, 400);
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
          secret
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
          { "Cache-Control": "no-store" }
        );
      }
    }

    const pagesOrigin = env?.PAGES_ORIGIN || DEFAULT_PAGES_ORIGIN;
    const assetPath = subPath === "" || subPath === "/" ? "/" : subPath;
    const target = new URL(assetPath, pagesOrigin);
    target.search = url.search;

    const upstream = await fetch(target.toString(), {
      method: request.method,
      headers: {
        Accept: request.headers.get("Accept") || "text/html,*/*",
        "User-Agent": request.headers.get("User-Agent") || "vidhak-yantra-proxy",
      },
    });
    const outHeaders = new Headers(upstream.headers);
    outHeaders.delete("Content-Length");
    return new Response(upstream.body, {
      status: upstream.status,
      headers: outHeaders,
    });
  },
};