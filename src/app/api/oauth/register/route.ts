import { type NextRequest, NextResponse } from "next/server";
import { issueClientId, validateRedirectUri } from "@/lib/oauth";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const limit = rateLimit(clientKey(req, "oauth-register"), 20, 60 * 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  try {
    const body = (await req.json().catch(() => ({}))) as {
      client_name?: string;
      redirect_uris?: string[];
      grant_types?: string[];
      response_types?: string[];
      token_endpoint_auth_method?: string;
    };

    const redirectUris = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];
    for (const uri of redirectUris) {
      if (typeof uri !== "string") {
        return NextResponse.json({ error: "invalid_redirect_uri" }, { status: 400 });
      }
      try {
        validateRedirectUri(uri);
      } catch (err) {
        return NextResponse.json(
          {
            error: "invalid_redirect_uri",
            error_description: err instanceof Error ? err.message : "Invalid redirect_uri",
          },
          { status: 400 },
        );
      }
    }

    if (redirectUris.length === 0) {
      return NextResponse.json(
        {
          error: "invalid_redirect_uri",
          error_description:
            "redirect_uris must contain at least one https URI for authorization_code grants.",
        },
        { status: 400 },
      );
    }

    const clientId = issueClientId({
      clientName: body.client_name || "MCP Client",
      redirectUris,
      tokenEndpointAuthMethod: body.token_endpoint_auth_method || "none",
    });
    const response = {
      client_id: clientId,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: body.client_name || "MCP Client",
      redirect_uris: redirectUris,
      grant_types: body.grant_types || ["authorization_code", "refresh_token"],
      response_types: body.response_types || ["code"],
      token_endpoint_auth_method: body.token_endpoint_auth_method || "none",
    };

    return NextResponse.json(response, {
      status: 201,
      headers: {
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch {
    return NextResponse.json({ error: "invalid_client_metadata" }, { status: 400 });
  }
}
