import {
  McpAuthType,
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
  bearerToken?: string;
  customHeaders?: Record<string, string>;
  sessionId?: string;
}

const PROTOCOL_VERSION = "2025-03-26";

function buildHeaders(
  opts: McpRequestOptions,
  extraHeaders?: Record<string, string>
): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    ...extraHeaders,
  };

  if (opts.sessionId) {
    headers["Mcp-Session-Id"] = opts.sessionId;
  }

  if (opts.authType === "bearer" && opts.bearerToken?.trim()) {
    const token = opts.bearerToken.trim();
    headers["Authorization"] = token.startsWith("Bearer ")
      ? token
      : `Bearer ${token}`;
  } else if (opts.authType === "custom-headers" && opts.customHeaders) {
    for (const [k, v] of Object.entries(opts.customHeaders)) {
      if (k.trim() && v !== undefined) {
        headers[k.trim()] = String(v);
      }
    }
  }

  return headers;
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
  isNotification = false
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

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch(opts.url, {
      method: "POST",
      headers: buildHeaders(opts),
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const newSessionId =
      response.headers.get("mcp-session-id") ??
      response.headers.get("Mcp-Session-Id") ??
      opts.sessionId;

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throw new Error(
        `HTTP ${response.status} ${response.statusText}${
          errorText ? `: ${errorText.slice(0, 300)}` : ""
        }`
      );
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
  } finally {
    clearTimeout(timeout);
  }
}

export async function connectMcpServer(opts: McpRequestOptions): Promise<{
  sessionId?: string;
  serverInfo: McpServerInfo;
  tools: McpTool[];
  resources: McpResource[];
  prompts: McpPrompt[];
}> {
  const initRes = await sendJsonRpc<{
    protocolVersion?: string;
    capabilities?: Record<string, unknown>;
    serverInfo?: { name?: string; version?: string };
  }>(opts, "initialize", {
    protocolVersion: PROTOCOL_VERSION,
    capabilities: {
      roots: { listChanged: false },
      sampling: {},
    },
    clientInfo: {
      name: "mcp-hub-vercel",
      version: "0.1.0",
    },
  });

  const sessionId = initRes.sessionId;
  const sessionOpts: McpRequestOptions = { ...opts, sessionId };

  await sendJsonRpc(sessionOpts, "notifications/initialized", {}, true).catch(
    () => null
  );

  const [toolsRes, resourcesRes, promptsRes] = await Promise.all([
    sendJsonRpc<{ tools?: McpTool[] }>(sessionOpts, "tools/list", {}).catch(
      () => ({ data: { tools: [] } })
    ),
    sendJsonRpc<{ resources?: McpResource[] }>(
      sessionOpts,
      "resources/list",
      {}
    ).catch(() => ({ data: { resources: [] } })),
    sendJsonRpc<{ prompts?: McpPrompt[] }>(
      sessionOpts,
      "prompts/list",
      {}
    ).catch(() => ({ data: { prompts: [] } })),
  ]);

  return {
    sessionId,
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

export async function disconnectMcpServer(
  opts: McpRequestOptions
): Promise<{ terminated: boolean }> {
  if (!opts.sessionId) {
    return { terminated: true };
  }

  try {
    const res = await fetch(opts.url, {
      method: "DELETE",
      headers: buildHeaders(opts),
    });
    return { terminated: res.ok || res.status === 404 || res.status === 405 };
  } catch {
    return { terminated: false };
  }
}

export async function callMcpTool(
  opts: McpRequestOptions,
  toolName: string,
  args: Record<string, unknown>
): Promise<unknown> {
  const res = await sendJsonRpc(opts, "tools/call", {
    name: toolName,
    arguments: args,
  });
  return res.data;
}
