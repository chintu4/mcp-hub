import { assertSafeRemoteUrl } from "@/lib/url-safety";
import type {
  McpAuthType,
  McpIconRef,
  McpPrompt,
  McpResource,
  McpServerInfo,
  McpTool,
  McpTransport,
} from "@/types/mcp";

interface JsonRpcResponse<T = unknown> {
  jsonrpc?: string;
  id?: string | number | null;
  result?: T;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export interface McpRequestOptions {
  url: string;
  transport: McpTransport;
  authType: McpAuthType;
  protocolVersion?: string;
  bearerToken?: string;
  customHeaders?: Record<string, string>;
  sessionId?: string;
  messagesEndpoint?: string;
}

const PROTOCOL_VERSION = "2025-03-26";
const MAX_REDIRECTS = 3;
const TRANSIENT_STATUSES = new Set([429, 502, 503, 504]);
const LEGACY_AGGREGATOR_URL_MAP: Array<[RegExp, string]> = [
  [/^https:\/\/mcp\.composio\.dev\/your-server-id\/?$/i, "https://connect.composio.dev/mcp"],
  [
    /^https:\/\/mcp\.zapier\.com\/api\/mcp\/s\/your-server-key\/mcp\/?$/i,
    "https://mcp.zapier.com/api/v1/connect",
  ],
  [/^https:\/\/mcp\.pipedream\.com\/?$/i, "https://mcp.pipedream.net/v2"],
];

function normalizeMcpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  for (const [pattern, replacement] of LEGACY_AGGREGATOR_URL_MAP) {
    if (pattern.test(trimmed)) return replacement;
  }
  return trimmed;
}

function buildComposioRetiredError(rawUrl: string, redirectedTo: string): Error {
  return new Error(
    `Composio retired the legacy mcp.composio.dev endpoint (${rawUrl} redirected to ${redirectedTo}). Use https://connect.composio.dev/mcp with a Consumer API key (ck_...) or OAuth Bearer token from https://dashboard.composio.dev/, or use a Tool Router URL (https://backend.composio.dev/tool_router/<session_id>/mcp).`,
  );
}

function formatRemoteHttpError(
  res: Response,
  rawText: string,
  prefix = "",
  requestUrl = "",
): string {
  const statusLine = `${prefix}HTTP ${res.status} ${res.statusText}`.trim();
  const trimmed = rawText.trim();
  if (
    res.status === 503 &&
    (res.url || requestUrl).includes("mcp.pipedream.com") &&
    /DEPLOYMENT_PAUSED|currently unavailable/i.test(
      `${res.headers.get("x-vercel-error") ?? ""} ${trimmed}`,
    )
  ) {
    return `${statusLine}: Pipedream's mcp.pipedream.com deployment is paused. Use https://mcp.pipedream.net/v2 (OAuth Bearer) or https://remote.mcp.pipedream.net/v3 (Developer Connect API).`;
  }
  if (!trimmed) return statusLine;
  const ct = (res.headers.get("content-type") ?? "").toLowerCase();
  const isHtml =
    ct.includes("text/html") || /^<!doctype\s+html\b/i.test(trimmed) || /^<html\b/i.test(trimmed);
  if (isHtml) {
    const titleMatch = trimmed.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch?.[1]?.replace(/\s+/g, " ").trim();
    return `${statusLine}: ${title ? `${title} — ` : ""}endpoint returned HTML instead of MCP JSON-RPC (verify the MCP URL)`;
  }
  return `${statusLine}: ${trimmed.slice(0, 300)}`;
}

function applyBearerAuthHeader(
  headers: Record<string, string>,
  rawUrl: string,
  rawToken: string,
): void {
  const trimmed = rawToken.trim();
  const tokenValue = trimmed.replace(/^Bearer\s+/i, "").trim();
  if (!tokenValue) return;

  let host = "";
  try {
    host = new URL(rawUrl).hostname.toLowerCase();
  } catch {
    // fall back to standard Bearer auth
  }

  if (host === "connect.composio.dev" && /^ck_/i.test(tokenValue)) {
    // Composio Connect validates Consumer API keys (`ck_...`) via `x-consumer-api-key`
    // and reserves `Authorization: Bearer` for AuthKit OAuth JWTs.
    headers["x-consumer-api-key"] = tokenValue;
    return;
  }
  if (host === "backend.composio.dev" || host === "backend-eu.composio.dev") {
    headers["x-api-key"] = tokenValue;
  }
  headers.Authorization = trimmed.startsWith("Bearer ") ? trimmed : `Bearer ${trimmed}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isEndpointMismatchError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || "");
  return /HTTP (404|405)\b|SSE handshake failed: HTTP (404|405)\b/i.test(msg);
}

function buildHeaders(
  opts: McpRequestOptions,
  extraHeaders?: Record<string, string>,
): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    ...extraHeaders,
  };

  if (opts.sessionId) {
    headers["Mcp-Session-Id"] = opts.sessionId;
  }
  if (opts.protocolVersion) {
    headers["MCP-Protocol-Version"] = opts.protocolVersion;
  }

  if ((opts.authType === "bearer" || opts.authType === "oauth") && opts.bearerToken?.trim()) {
    applyBearerAuthHeader(headers, opts.url, opts.bearerToken);
  } else if (opts.authType === "custom-headers" && opts.customHeaders) {
    for (const [k, v] of Object.entries(opts.customHeaders)) {
      if (k.trim() && v !== undefined) {
        headers[k.trim()] = String(v);
      }
    }
  }

  return headers;
}

async function safeFetch(
  rawUrl: string,
  init: RequestInit,
  redirectCount = 0,
  allowTransientRetry = true,
): Promise<Response> {
  const safeUrl = await assertSafeRemoteUrl(rawUrl);
  let res = await fetch(safeUrl.toString(), {
    ...init,
    redirect: "manual",
  });

  if (allowTransientRetry && TRANSIENT_STATUSES.has(res.status)) {
    await res.body?.cancel().catch(() => {});
    await delay(350);
    res = await fetch(safeUrl.toString(), {
      ...init,
      redirect: "manual",
    });
  }

  if ([301, 302, 303, 307, 308].includes(res.status)) {
    if (redirectCount >= MAX_REDIRECTS) {
      throw new Error("Too many redirects from MCP endpoint");
    }
    const location = res.headers.get("location");
    if (!location) {
      throw new Error(`HTTP ${res.status} redirect missing Location header`);
    }
    const nextUrl = new URL(location, safeUrl);
    if (
      (nextUrl.hostname === "composio.dev" || nextUrl.hostname.endsWith(".composio.dev")) &&
      nextUrl.pathname.startsWith("/toolkits")
    ) {
      await res.body?.cancel().catch(() => {});
      throw buildComposioRetiredError(rawUrl, nextUrl.toString());
    }
    const nextHeaders = new Headers(init.headers);
    if (nextUrl.origin !== safeUrl.origin) {
      nextHeaders.delete("authorization");
      nextHeaders.delete("x-api-key");
      nextHeaders.delete("x-consumer-api-key");
    }
    const nextInit: RequestInit = {
      ...init,
      headers: Object.fromEntries(nextHeaders.entries()),
    };
    if (res.status === 303 && init.method !== "GET" && init.method !== "HEAD") {
      nextInit.method = "GET";
      nextInit.body = undefined;
    }
    return safeFetch(nextUrl.toString(), nextInit, redirectCount + 1);
  }

  return res;
}

function parseSsePayloads<T>(rawText: string): JsonRpcResponse<T> | null {
  const lines = rawText.split(/\r?\n/);
  const dataBuffers: string[] = [];
  let lastParsed: JsonRpcResponse<T> | null = null;

  for (const line of lines) {
    if (line.startsWith("data:")) {
      dataBuffers.push(line.slice(5).trimStart());
    } else if (line.trim() === "" && dataBuffers.length > 0) {
      const payload = dataBuffers.join("\n").trim();
      dataBuffers.length = 0;
      if (payload && payload !== "[DONE]") {
        try {
          lastParsed = JSON.parse(payload) as JsonRpcResponse<T>;
        } catch {
          // ignore non-JSON SSE keepalive/comments
        }
      }
    }
  }

  if (dataBuffers.length > 0) {
    const payload = dataBuffers.join("\n").trim();
    if (payload && payload !== "[DONE]") {
      try {
        lastParsed = JSON.parse(payload) as JsonRpcResponse<T>;
      } catch {
        // ignore
      }
    }
  }

  return lastParsed;
}

async function sendJsonRpc<T = unknown>(
  opts: McpRequestOptions,
  method: string,
  params?: Record<string, unknown>,
  isNotification = false,
): Promise<{ data: T | null; sessionId?: string }> {
  const body: Record<string, unknown> = {
    jsonrpc: "2.0",
    method,
  };

  if (!isNotification) {
    body.id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  if (params !== undefined) {
    body.params = params;
  }

  try {
    const retryablePost =
      isNotification ||
      method === "initialize" ||
      method === "ping" ||
      method === "tools/list" ||
      method === "resources/list" ||
      method === "resources/templates/list" ||
      method === "prompts/list";
    const response = await safeFetch(
      opts.url,
      {
        method: "POST",
        headers: buildHeaders(
          method === "initialize"
            ? opts
            : { ...opts, protocolVersion: opts.protocolVersion || PROTOCOL_VERSION },
        ),
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(25000),
      },
      0,
      retryablePost,
    );

    const newSessionId =
      response.headers.get("mcp-session-id") ??
      response.headers.get("Mcp-Session-Id") ??
      opts.sessionId;

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throw new Error(formatRemoteHttpError(response, errorText, "", opts.url));
    }

    if (isNotification || response.status === 202 || response.status === 204) {
      return { data: null, sessionId: newSessionId };
    }

    const contentType = response.headers.get("content-type") ?? "";
    const text = await response.text();

    if (!text.trim()) {
      return { data: null, sessionId: newSessionId };
    }

    let rpc: JsonRpcResponse<T> | null = null;
    if (contentType.includes("text/event-stream") || text.includes("data:")) {
      rpc = parseSsePayloads<T>(text);
    } else {
      rpc = JSON.parse(text) as JsonRpcResponse<T>;
    }

    if (!rpc) {
      throw new Error("Received empty or unparseable MCP response");
    }

    if (rpc.error) {
      throw new Error(`MCP Error ${rpc.error.code}: ${rpc.error.message}`);
    }

    return {
      data: (rpc.result ?? null) as T | null,
      sessionId: newSessionId,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "TimeoutError") {
      throw new Error("MCP request timed out after 25000ms", { cause: err });
    }
    throw err;
  }
}

interface SsePendingWaiter {
  resolve: (rpc: JsonRpcResponse<unknown>) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

async function withLegacySseSession<T>(
  opts: McpRequestOptions,
  fn: (session: {
    messagesUrl: string;
    request: <R = unknown>(
      method: string,
      params?: Record<string, unknown>,
      isNotification?: boolean,
    ) => Promise<R | null>;
  }) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const handshakeTimer = setTimeout(() => controller.abort(), 25000);
  let negotiatedProtocolVersion = PROTOCOL_VERSION;
  const sseHeaders = buildHeaders(opts, {
    Accept: "text/event-stream",
    "Cache-Control": "no-cache",
  });
  delete sseHeaders["Content-Type"];

  const response = await safeFetch(opts.url, {
    method: "GET",
    headers: sseHeaders,
    signal: controller.signal,
  });

  if (!response.ok || !response.body) {
    clearTimeout(handshakeTimer);
    const errorText = await response.text().catch(() => "");
    throw new Error(formatRemoteHttpError(response, errorText, "SSE handshake failed: ", opts.url));
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const pending = new Map<string, SsePendingWaiter>();
  const {
    promise: endpointPromise,
    resolve: rawEndpointResolve,
    reject: rawEndpointReject,
  } = Promise.withResolvers<string>();
  let endpointResolve: ((url: string) => void) | null = rawEndpointResolve;
  let endpointReject: ((err: Error) => void) | null = rawEndpointReject;

  let buffer = "";
  let currentEvent = "message";
  let dataLines: string[] = [];

  const dispatchEvent = () => {
    if (dataLines.length === 0) {
      currentEvent = "message";
      return;
    }
    const payload = dataLines.join("\n").trim();
    const eventName = currentEvent;
    currentEvent = "message";
    dataLines = [];
    if (!payload) return;

    if (eventName === "endpoint" && endpointResolve) {
      try {
        const resolved = new URL(payload, response.url || opts.url).toString();
        const resolveFn = endpointResolve;
        endpointResolve = null;
        endpointReject = null;
        clearTimeout(handshakeTimer);
        resolveFn(resolved);
      } catch (err) {
        if (endpointReject) {
          const rejectFn = endpointReject;
          endpointResolve = null;
          endpointReject = null;
          rejectFn(err instanceof Error ? err : new Error("Invalid SSE endpoint event"));
        }
      }
      return;
    }

    try {
      const rpc = JSON.parse(payload) as JsonRpcResponse<unknown>;
      if (rpc && rpc.id !== undefined && rpc.id !== null) {
        const waiter = pending.get(String(rpc.id));
        if (waiter) {
          pending.delete(String(rpc.id));
          clearTimeout(waiter.timer);
          waiter.resolve(rpc);
        }
      }
    } catch {
      // ignore non-JSON SSE messages
    }
  };

  const pumpLoop = (async () => {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let newlineIdx = buffer.indexOf("\n");
        while (newlineIdx !== -1) {
          const line = buffer.slice(0, newlineIdx).replace(/\r$/, "");
          buffer = buffer.slice(newlineIdx + 1);
          if (line === "") {
            dispatchEvent();
          } else if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            dataLines.push(line.slice(5).trimStart());
          }
          newlineIdx = buffer.indexOf("\n");
        }
      }
      dispatchEvent();
    } catch (err) {
      const error = err instanceof Error ? err : new Error("SSE stream closed");
      if (endpointReject) {
        const rejectFn = endpointReject;
        endpointResolve = null;
        endpointReject = null;
        rejectFn(error);
      }
      for (const [id, waiter] of pending.entries()) {
        pending.delete(id);
        clearTimeout(waiter.timer);
        waiter.reject(error);
      }
    }
  })();

  try {
    const rawEndpoint = await endpointPromise;
    const safeEndpoint = (await assertSafeRemoteUrl(rawEndpoint)).toString();

    const request = async <R = unknown>(
      method: string,
      params?: Record<string, unknown>,
      isNotification = false,
    ): Promise<R | null> => {
      const id = isNotification
        ? undefined
        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const body: Record<string, unknown> = { jsonrpc: "2.0", method };
      if (id !== undefined) body.id = id;
      if (params !== undefined) body.params = params;

      let waitPromise: Promise<JsonRpcResponse<unknown>> | null = null;
      if (id !== undefined) {
        waitPromise = new Promise<JsonRpcResponse<unknown>>((resolve, reject) => {
          const timer = setTimeout(() => {
            pending.delete(id);
            reject(new Error(`Timed out waiting for SSE response to ${method}`));
          }, 20000);
          pending.set(id, { resolve, reject, timer });
        });
      }

      const requestOpts =
        method === "initialize" ? opts : { ...opts, protocolVersion: negotiatedProtocolVersion };
      // Retrying tools/call can execute the remote tool twice; only the
      // idempotent MCP methods are safe to resend after a 429/5xx.
      const retryableSsePost =
        isNotification ||
        method === "initialize" ||
        method === "ping" ||
        method === "tools/list" ||
        method === "resources/list" ||
        method === "prompts/list";
      const postRes = await safeFetch(
        safeEndpoint,
        {
          method: "POST",
          headers: buildHeaders(requestOpts),
          body: JSON.stringify(body),
          signal: controller.signal,
        },
        0,
        retryableSsePost,
      );

      if (!postRes.ok) {
        if (id !== undefined) {
          const waiter = pending.get(id);
          if (waiter) {
            pending.delete(id);
            clearTimeout(waiter.timer);
          }
        }
        const errText = await postRes.text().catch(() => "");
        throw new Error(formatRemoteHttpError(postRes, errText, "", safeEndpoint));
      }

      if (isNotification || !waitPromise) {
        return null;
      }

      const ct = postRes.headers.get("content-type") || "";
      const directText = await postRes.text().catch(() => "");
      if (postRes.status === 200 && directText.trim()) {
        let directRpc: JsonRpcResponse<R> | null;
        if (ct.includes("text/event-stream") || directText.includes("data:")) {
          directRpc = parseSsePayloads<R>(directText);
        } else {
          try {
            directRpc = JSON.parse(directText) as JsonRpcResponse<R>;
          } catch {
            directRpc = null;
          }
        }
        if (directRpc) {
          const waiter = pending.get(id as string);
          if (waiter) {
            pending.delete(id as string);
            clearTimeout(waiter.timer);
          }
          if (directRpc.error) {
            throw new Error(`MCP Error ${directRpc.error.code}: ${directRpc.error.message}`);
          }
          const result = (directRpc.result ?? null) as R | null;
          const initProtocol =
            method === "initialize" && result && typeof result === "object"
              ? (result as { protocolVersion?: unknown }).protocolVersion
              : undefined;
          if (typeof initProtocol === "string") {
            negotiatedProtocolVersion = initProtocol;
          }
          return result;
        }
      }

      const rpc = (await waitPromise) as JsonRpcResponse<R>;
      if (rpc.error) {
        throw new Error(`MCP Error ${rpc.error.code}: ${rpc.error.message}`);
      }
      const result = (rpc.result ?? null) as R | null;
      const initProtocol =
        method === "initialize" && result && typeof result === "object"
          ? (result as { protocolVersion?: unknown }).protocolVersion
          : undefined;
      if (typeof initProtocol === "string") {
        negotiatedProtocolVersion = initProtocol;
      }
      return result;
    };

    return await fn({ messagesUrl: safeEndpoint, request });
  } finally {
    clearTimeout(handshakeTimer);
    for (const [id, waiter] of pending.entries()) {
      pending.delete(id);
      clearTimeout(waiter.timer);
    }
    controller.abort();
    await reader.cancel().catch(() => {});
    await pumpLoop.catch(() => {});
  }
}

async function initStreamableSession(opts: McpRequestOptions): Promise<{
  initRes: {
    data: {
      protocolVersion?: string;
      capabilities?: Record<string, unknown>;
      serverInfo?: { name?: string; version?: string; websiteUrl?: string; icons?: McpIconRef[] };
    } | null;
    sessionId?: string;
  };
  sessionId?: string;
  protocolVersion: string;
}> {
  const initRes = await sendJsonRpc<{
    protocolVersion?: string;
    capabilities?: Record<string, unknown>;
    serverInfo?: { name?: string; version?: string; websiteUrl?: string; icons?: McpIconRef[] };
  }>({ ...opts, sessionId: undefined }, "initialize", {
    protocolVersion: PROTOCOL_VERSION,
    capabilities: {
      roots: { listChanged: false },
      sampling: {},
    },
    clientInfo: {
      name: "mcp-hub",
      version: "0.1.0",
    },
  });

  const sessionId = initRes.sessionId;
  const protocolVersion = initRes.data?.protocolVersion || PROTOCOL_VERSION;
  const sessionOpts = { ...opts, sessionId, protocolVersion };
  await sendJsonRpc(sessionOpts, "notifications/initialized", {}, true).catch(() => null);
  return { initRes, sessionId, protocolVersion };
}

export async function connectMcpServer(opts: McpRequestOptions): Promise<{
  sessionId?: string;
  messagesEndpoint?: string;
  resolvedUrl?: string;
  resolvedTransport?: McpTransport;
  serverInfo: McpServerInfo;
  tools: McpTool[];
  resources: McpResource[];
  prompts: McpPrompt[];
}> {
  const normalizedUrl = normalizeMcpUrl(opts.url);
  const preferredTransport: McpTransport =
    opts.transport === "sse" ||
    (/\/sse\/?$/i.test(normalizedUrl) && opts.transport !== "streamable-http")
      ? "sse"
      : opts.transport;

  const attemptConnect = async (candidateUrl: string, candidateTransport: McpTransport) => {
    const candidateOpts: McpRequestOptions = {
      ...opts,
      url: candidateUrl,
      transport: candidateTransport,
    };
    if (candidateTransport === "sse") {
      return withLegacySseSession(candidateOpts, async ({ messagesUrl, request }) => {
        const initData = await request<{
          protocolVersion?: string;
          capabilities?: Record<string, unknown>;
          serverInfo?: {
            name?: string;
            version?: string;
            websiteUrl?: string;
            icons?: McpIconRef[];
          };
        }>("initialize", {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: {
            roots: { listChanged: false },
            sampling: {},
          },
          clientInfo: {
            name: "mcp-hub",
            version: "0.1.0",
          },
        });

        await request("notifications/initialized", {}, true).catch(() => null);

        const [toolsData, resourcesData, promptsData] = await Promise.all([
          request<{ tools?: McpTool[] }>("tools/list", {}),
          request<{ resources?: McpResource[] }>("resources/list", {}).catch(() => ({
            resources: [],
          })),
          request<{ prompts?: McpPrompt[] }>("prompts/list", {}).catch(() => ({ prompts: [] })),
        ]);

        return {
          messagesEndpoint: messagesUrl,
          resolvedUrl: candidateUrl,
          resolvedTransport: candidateTransport,
          serverInfo: {
            name: initData?.serverInfo?.name,
            version: initData?.serverInfo?.version,
            protocolVersion: initData?.protocolVersion,
            capabilities: initData?.capabilities,
            websiteUrl: initData?.serverInfo?.websiteUrl,
            icons: initData?.serverInfo?.icons,
          },
          tools: toolsData?.tools ?? [],
          resources: resourcesData?.resources ?? [],
          prompts: promptsData?.prompts ?? [],
        };
      });
    }

    const { initRes, sessionId, protocolVersion } = await initStreamableSession(candidateOpts);
    const sessionOpts: McpRequestOptions = { ...candidateOpts, sessionId, protocolVersion };

    const [toolsRes, resourcesRes, promptsRes] = await Promise.all([
      sendJsonRpc<{ tools?: McpTool[] }>(sessionOpts, "tools/list", {}),
      sendJsonRpc<{ resources?: McpResource[] }>(sessionOpts, "resources/list", {}).catch(() => ({
        data: { resources: [] },
      })),
      sendJsonRpc<{ prompts?: McpPrompt[] }>(sessionOpts, "prompts/list", {}).catch(() => ({
        data: { prompts: [] },
      })),
    ]);

    return {
      sessionId,
      resolvedUrl: candidateUrl,
      resolvedTransport: candidateTransport,
      serverInfo: {
        name: initRes.data?.serverInfo?.name,
        version: initRes.data?.serverInfo?.version,
        protocolVersion: initRes.data?.protocolVersion,
        capabilities: initRes.data?.capabilities,
        websiteUrl: initRes.data?.serverInfo?.websiteUrl,
        icons: initRes.data?.serverInfo?.icons,
      },
      tools: toolsRes.data?.tools ?? [],
      resources: resourcesRes.data?.resources ?? [],
      prompts: promptsRes.data?.prompts ?? [],
    };
  };

  try {
    return await attemptConnect(normalizedUrl, preferredTransport);
  } catch (firstErr) {
    if (!isEndpointMismatchError(firstErr)) throw firstErr;

    const parsed = new URL(normalizedUrl);
    if (
      preferredTransport === "streamable-http" &&
      (parsed.pathname === "/" || parsed.pathname === "")
    ) {
      try {
        return await attemptConnect(`${parsed.origin}/mcp`, "streamable-http");
      } catch {
        // continue to alternate transport fallback
      }
    }

    const alternateTransport: McpTransport =
      preferredTransport === "streamable-http" ? "sse" : "streamable-http";
    return attemptConnect(normalizedUrl, alternateTransport);
  }
}

export async function disconnectMcpServer(
  opts: McpRequestOptions,
): Promise<{ terminated: boolean }> {
  const normalizedOpts = { ...opts, url: normalizeMcpUrl(opts.url) };
  if (!normalizedOpts.sessionId || normalizedOpts.transport === "sse") {
    return { terminated: true };
  }

  try {
    const res = await safeFetch(normalizedOpts.url, {
      method: "DELETE",
      headers: buildHeaders(normalizedOpts),
    });
    return { terminated: res.ok || res.status === 404 || res.status === 405 };
  } catch {
    return { terminated: false };
  }
}

export async function callMcpToolWithSession(
  opts: McpRequestOptions,
  toolName: string,
  args: Record<string, unknown>,
): Promise<{ data: unknown; sessionId?: string }> {
  const normalizedOpts = { ...opts, url: normalizeMcpUrl(opts.url) };
  if (normalizedOpts.transport === "sse") {
    const data = await withLegacySseSession(normalizedOpts, async ({ request }) => {
      await request("initialize", {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: {
          roots: { listChanged: false },
          sampling: {},
        },
        clientInfo: {
          name: "mcp-hub",
          version: "0.1.0",
        },
      });
      await request("notifications/initialized", {}, true).catch(() => null);
      return request("tools/call", {
        name: toolName,
        arguments: args,
      });
    });
    return { data };
  }

  let activeSessionId = normalizedOpts.sessionId?.trim() || undefined;
  let protocolVersion = normalizedOpts.protocolVersion || PROTOCOL_VERSION;
  if (!activeSessionId) {
    const initialized = await initStreamableSession(normalizedOpts);
    activeSessionId = initialized.sessionId;
    protocolVersion = initialized.protocolVersion;
  }

  try {
    const res = await sendJsonRpc(
      { ...normalizedOpts, sessionId: activeSessionId, protocolVersion },
      "tools/call",
      {
        name: toolName,
        arguments: args,
      },
    );
    return { data: res.data, sessionId: res.sessionId ?? activeSessionId };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || "");
    // Only retry when the upstream explicitly reports a dead/invalid session. Retrying on generic
    // 4xx responses can duplicate side-effecting tools/call executions.
    const isSessionExpired =
      /session.{0,24}(expired|invalid|not found|unknown|missing|required)|invalid.{0,20}session/i.test(
        msg,
      );
    if (!isSessionExpired) throw err;

    const { sessionId: freshSessionId, protocolVersion: freshProtocolVersion } =
      await initStreamableSession(normalizedOpts);
    const retryRes = await sendJsonRpc(
      { ...normalizedOpts, sessionId: freshSessionId, protocolVersion: freshProtocolVersion },
      "tools/call",
      {
        name: toolName,
        arguments: args,
      },
    );
    return { data: retryRes.data, sessionId: retryRes.sessionId ?? freshSessionId };
  }
}
