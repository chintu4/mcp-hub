import { type NextRequest, NextResponse } from "next/server";
import { refreshMcpOAuthToken } from "@/lib/mcp-oauth";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { UnsafeUrlError } from "@/lib/url-safety";

export async function POST(req: NextRequest) {
  const limit = rateLimit(clientKey(req, "oauth-mcp-refresh"), 30, 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  try {
    const body = (await req.json().catch(() => ({}))) as {
      tokenEndpoint?: string;
      clientId?: string;
      clientSecret?: string;
      tokenAuthMethod?: string;
      refreshToken?: string;
      resource?: string;
    };

    const tokenEndpoint = String(body.tokenEndpoint || "").trim();
    const clientId = String(body.clientId || "").trim();
    const refreshToken = String(body.refreshToken || "").trim();
    if (!tokenEndpoint || !clientId || !refreshToken) {
      return NextResponse.json(
        { ok: false, error: "tokenEndpoint, clientId, and refreshToken are required." },
        { status: 400 },
      );
    }

    const tokens = await refreshMcpOAuthToken({
      tokenEndpoint,
      clientId,
      clientSecret: body.clientSecret,
      tokenAuthMethod: body.tokenAuthMethod,
      refreshToken,
      resource: body.resource,
    });

    return NextResponse.json({ ok: true, ...tokens }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof UnsafeUrlError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "OAuth refresh failed." },
      { status: 500 },
    );
  }
}
