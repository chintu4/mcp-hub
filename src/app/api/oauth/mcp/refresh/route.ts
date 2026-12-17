import { type NextRequest, NextResponse } from "next/server";
import { getOAuthCredential, refreshMcpOAuthToken } from "@/lib/mcp-oauth";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { UnsafeUrlError } from "@/lib/url-safety";

export async function POST(req: NextRequest) {
  const limit = rateLimit(clientKey(req, "oauth-mcp-refresh"), 30, 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  try {
    const body = (await req.json().catch(() => ({}))) as {
      credentialId?: string;
      tokenEndpoint?: string;
      clientId?: string;
      tokenAuthMethod?: string;
      refreshToken?: string;
      resource?: string;
    };

    const refreshToken = String(body.refreshToken || "").trim();
    if (!refreshToken) {
      return NextResponse.json({ ok: false, error: "refreshToken is required." }, { status: 400 });
    }

    // Credentials are only redeemable through an id this server issued, so the
    // endpoint cannot be used as an anonymous POST proxy to arbitrary hosts.
    const credentialId = String(body.credentialId || "").trim();
    const credential = credentialId ? getOAuthCredential(credentialId) : null;
    if (!credential) {
      return NextResponse.json(
        {
          ok: false,
          error: "This server must be reconnected before its token can be refreshed.",
        },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const tokenEndpoint = credential.tokenEndpoint;
    const clientId = credential.clientId;

    const tokens = await refreshMcpOAuthToken({
      tokenEndpoint,
      clientId,
      clientSecret: credential.clientSecret,
      tokenAuthMethod: credential.tokenAuthMethod,
      refreshToken,
      resource: credential.resource,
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
