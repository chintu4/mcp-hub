import { NextRequest, NextResponse } from "next/server";
import {
  callMcpTool,
  connectMcpServer,
  disconnectMcpServer,
  McpRequestOptions,
} from "@/lib/mcp-client";

interface McpActionBody {
  action: "connect" | "disconnect" | "call-tool";
  url: string;
  transport?: "streamable-http" | "sse";
  authType?: "none" | "bearer" | "custom-headers";
  bearerToken?: string;
  customHeaders?: Record<string, string>;
  sessionId?: string;
  toolName?: string;
  toolArgs?: Record<string, unknown>;
}

function validateUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// MCP endpoints are supported.");
  }
  return parsed;
}

export async function POST(req: NextRequest) {
  try {
    const accessKey = process.env.MCP_HUB_ACCESS_KEY;
    if (accessKey) {
      const provided = req.headers.get("x-hub-access-key");
      if (provided !== accessKey) {
        return NextResponse.json(
          { ok: false, error: "Unauthorized: invalid hub access key" },
          { status: 401 }
        );
      }
    }

    const body = (await req.json()) as McpActionBody;
    if (!body?.url) {
      return NextResponse.json(
        { ok: false, error: "MCP server URL is required" },
        { status: 400 }
      );
    }

    validateUrl(body.url);

    const opts: McpRequestOptions = {
      url: body.url.trim(),
      transport: body.transport ?? "streamable-http",
      authType: body.authType ?? "none",
      bearerToken: body.bearerToken,
      customHeaders: body.customHeaders,
      sessionId: body.sessionId,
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
          { status: 400 }
        );
      }
      const result = await callMcpTool(
        opts,
        body.toolName,
        body.toolArgs ?? {}
      );
      return NextResponse.json({ ok: true, result });
    }

    return NextResponse.json(
      { ok: false, error: `Unsupported action: ${String(body.action)}` },
      { status: 400 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected MCP proxy error";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
