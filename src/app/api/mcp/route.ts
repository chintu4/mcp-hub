import { type NextRequest, NextResponse } from "next/server";
import {
  callMcpToolWithSession,
  connectMcpServer,
  disconnectMcpServer,
  type McpRequestOptions,
} from "@/lib/mcp-client";
import { timingSafeEqualStr, verifyPayload } from "@/lib/oauth";
import { assertSafeRemoteUrl, UnsafeUrlError } from "@/lib/url-safety";
import type { McpAuthType } from "@/types/mcp";

interface McpActionBody {
  action: "connect" | "disconnect" | "call-tool";
  url: string;
  transport?: "streamable-http" | "sse";
  authType?: McpAuthType;
  protocolVersion?: string;
  bearerToken?: string;
  customHeaders?: Record<string, string>;
  sessionId?: string;
  messagesEndpoint?: string;
  toolName?: string;
  toolArgs?: Record<string, unknown>;
}

function isProxyAuthorized(req: NextRequest): boolean {
  const accessKey = process.env.MCP_HUB_ACCESS_KEY?.trim();
  const providedKey = req.headers.get("x-hub-access-key")?.trim() || "";
  if (accessKey && providedKey && timingSafeEqualStr(providedKey, accessKey)) {
    return true;
  }

  const auth = req.headers.get("authorization") || "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (bearer) {
    const payload = verifyPayload<{ type?: string; exp?: number }>(bearer);
    if (payload?.type === "access_token") return true;
  }

  return process.env.NODE_ENV !== "production";
}

export async function POST(req: NextRequest) {
  try {
    if (!isProxyAuthorized(req)) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized: valid hub access key or Bearer token required" },
        { status: 401 },
      );
    }

    const body = (await req.json()) as McpActionBody;
    if (!body?.url) {
      return NextResponse.json({ ok: false, error: "MCP server URL is required" }, { status: 400 });
    }

    const safeUrl = await assertSafeRemoteUrl(body.url);

    const opts: McpRequestOptions = {
      url: safeUrl.toString(),
      transport: body.transport ?? "streamable-http",
      authType: body.authType ?? "none",
      protocolVersion: body.protocolVersion,
      bearerToken: body.bearerToken,
      customHeaders: body.customHeaders,
      sessionId: body.sessionId,
      messagesEndpoint: body.messagesEndpoint,
    };

    if (body.action === "connect") {
      const result = await connectMcpServer(opts);
      return NextResponse.json({ ok: true, ...result });
    }

    if (body.action === "disconnect") {
      const result = await disconnectMcpServer(opts);
      return NextResponse.json({ ok: true, ...result });
    }

    if (body.action === "call-tool") {
      if (!body.toolName) {
        return NextResponse.json(
          { ok: false, error: "toolName is required for call-tool" },
          { status: 400 },
        );
      }
      const { data: result, sessionId } = await callMcpToolWithSession(
        opts,
        body.toolName,
        body.toolArgs ?? {},
      );
      return NextResponse.json({ ok: true, result, ...(sessionId ? { sessionId } : {}) });
    }

    return NextResponse.json(
      { ok: false, error: `Unsupported action: ${String(body.action)}` },
      { status: 400 },
    );
  } catch (err) {
    if (err instanceof UnsafeUrlError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: err.status });
    }
    const message = err instanceof Error ? err.message : "Unexpected MCP proxy error";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
