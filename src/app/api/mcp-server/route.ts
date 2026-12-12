import { type NextRequest, NextResponse } from "next/server";
import { MCP_CATALOG } from "@/lib/catalog";
import { callMcpTool, connectMcpServer } from "@/lib/mcp-client";
import { getOrigin, verifyPayload } from "@/lib/oauth";

interface JsonRpcRequest {
  jsonrpc: string;
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Mcp-Session-Id, MCP-Protocol-Version",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

const HUB_TOOLS = [
  {
    name: "hub_list_catalog",
    description:
      "List available MCP integration templates in the MCP Hub (including Bluesky MCP, Composio, GitHub, Linear, Notion).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "hub_connect_and_list_tools",
    description:
      "Connect to a remote MCP server URL and return its server info, tools, resources, and prompts.",
    inputSchema: {
      type: "object",
      required: ["url"],
      properties: {
        url: {
          type: "string",
          description: "Remote MCP endpoint URL (http:// or https://)",
        },
        bearerToken: {
          type: "string",
          description: "Optional Bearer token for authentication",
        },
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
        bearerToken: {
          type: "string",
          description: "Optional Bearer token for authentication",
        },
      },
    },
  },
];

function unauthorizedResponse(req: NextRequest) {
  const origin = getOrigin(req);
  return NextResponse.json(
    { error: "unauthorized", error_description: "Valid Bearer token required" },
    {
      status: 401,
      headers: {
        ...CORS_HEADERS,
        "WWW-Authenticate": `Bearer realm="mcp-hub", resource_metadata="${origin}/.well-known/oauth-protected-resource"`,
      },
    },
  );
}

function isAuthorized(req: NextRequest): boolean {
  const staticKey = process.env.MCP_HUB_ACCESS_KEY?.trim();
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";

  if (!staticKey && !token) return true;
  if (staticKey && token === staticKey) return true;

  if (token) {
    const payload = verifyPayload<{ type?: string; exp?: number }>(token);
    if (payload && payload.type === "access_token") return true;
  }
  return false;
}

function jsonRpcSuccess(
  id: string | number | null | undefined,
  result: unknown,
  extraHeaders: Record<string, string> = {},
) {
  return NextResponse.json(
    { jsonrpc: "2.0", id: id ?? null, result },
    { headers: { ...CORS_HEADERS, ...extraHeaders } },
  );
}

function jsonRpcError(
  id: string | number | null | undefined,
  code: number,
  message: string,
  status = 400,
) {
  return NextResponse.json(
    { jsonrpc: "2.0", id: id ?? null, error: { code, message } },
    { status, headers: CORS_HEADERS },
  );
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) return unauthorizedResponse(req);
  return NextResponse.json(
    {
      name: "mcp-hub-vercel",
      protocol: "MCP Streamable HTTP (JSON-RPC 2.0)",
      endpoint: "/mcp",
      status: "ready",
    },
    { headers: CORS_HEADERS },
  );
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) return unauthorizedResponse(req);

  try {
    const body = (await req.json()) as JsonRpcRequest;
    const { id, method, params } = body;

    if (method === "initialize") {
      const sessionId = req.headers.get("mcp-session-id") || crypto.randomUUID();
      return jsonRpcSuccess(
        id,
        {
          protocolVersion: "2025-03-26",
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "mcp-hub-vercel", version: "0.1.0" },
        },
        { "Mcp-Session-Id": sessionId },
      );
    }

    if (method === "notifications/initialized") {
      return new NextResponse(null, { status: 202, headers: CORS_HEADERS });
    }

    if (method === "ping") {
      return jsonRpcSuccess(id, {});
    }

    if (method === "tools/list") {
      return jsonRpcSuccess(id, { tools: HUB_TOOLS });
    }

    if (method === "tools/call") {
      const toolName = String(params?.name ?? "");
      const args = (params?.arguments ?? {}) as Record<string, unknown>;

      if (toolName === "hub_list_catalog") {
        return jsonRpcSuccess(id, {
          content: [{ type: "text", text: JSON.stringify(MCP_CATALOG, null, 2) }],
        });
      }

      if (toolName === "hub_connect_and_list_tools") {
        const url = String(args.url ?? "");
        const bearerToken = args.bearerToken ? String(args.bearerToken) : undefined;
        const info = await connectMcpServer({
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
        const url = String(args.url ?? "");
        const remoteTool = String(args.toolName ?? "");
        const remoteArgs = (args.arguments ?? {}) as Record<string, unknown>;
        const bearerToken = args.bearerToken ? String(args.bearerToken) : undefined;
        const res = await callMcpTool(
          {
            url,
            transport: "streamable-http",
            authType: bearerToken ? "bearer" : "none",
            bearerToken,
          },
          remoteTool,
          remoteArgs,
        );
        return jsonRpcSuccess(id, {
          content: [{ type: "text", text: JSON.stringify(res, null, 2) }],
        });
      }

      return jsonRpcError(id, -32601, `Unknown tool: ${toolName}`, 404);
    }

    return jsonRpcError(id, -32601, `Method not found: ${method}`, 404);
  } catch (err) {
    return jsonRpcError(
      null,
      -32603,
      err instanceof Error ? err.message : "Internal MCP error",
      500,
    );
  }
}

export async function DELETE() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}
