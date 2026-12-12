import { type NextRequest, NextResponse } from "next/server";
import { signPayload, verifyPayload, verifyPkceS256 } from "@/lib/oauth";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";

interface AuthCodePayload {
  type: "auth_code";
  jti?: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  scope: string;
  exp: number;
}

interface RefreshPayload {
  type: "refresh_token";
  clientId: string;
  scope: string;
  exp: number;
}

const consumedAuthCodes = new Map<string, number>();

function consumeAuthCode(jti: string | undefined, exp: number): boolean {
  if (!jti) return true;
  const now = Date.now();
  for (const [key, expiresAt] of consumedAuthCodes.entries()) {
    if (expiresAt <= now) consumedAuthCodes.delete(key);
  }
  if (consumedAuthCodes.has(jti)) {
    return false;
  }
  consumedAuthCodes.set(jti, exp);
  return true;
}

function extractClientIdFromBasicAuth(req: NextRequest): string | null {
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Basic ")) return null;
  try {
    const decoded = Buffer.from(auth.slice(6).trim(), "base64").toString("utf8");
    const idx = decoded.indexOf(":");
    return idx >= 0 ? decodeURIComponent(decoded.slice(0, idx)) : null;
  } catch {
    return null;
  }
}

async function parseTokenBody(req: NextRequest): Promise<Record<string, string>> {
  const ct = req.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    return (await req.json().catch(() => ({}))) as Record<string, string>;
  }
  const text = await req.text();
  const params = new URLSearchParams(text);
  const out: Record<string, string> = {};
  params.forEach((v, k) => {
    out[k] = v;
  });
  return out;
}

export async function POST(req: NextRequest) {
  const limit = rateLimit(clientKey(req, "oauth-token"), 60, 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const body = await parseTokenBody(req);
  const grantType = body.grant_type;
  const basicClientId = extractClientIdFromBasicAuth(req);
  const requestClientId = basicClientId || body.client_id || "";

  if (grantType === "authorization_code") {
    const code = body.code;
    const codeVerifier = body.code_verifier || "";
    const redirectUri = body.redirect_uri || "";

    if (!code) {
      return NextResponse.json(
        { error: "invalid_request", error_description: "Missing code" },
        { status: 400 },
      );
    }

    const payload = verifyPayload<AuthCodePayload>(code);
    if (payload?.type !== "auth_code") {
      return NextResponse.json(
        { error: "invalid_grant", error_description: "Invalid or expired code" },
        { status: 400 },
      );
    }

    if (!consumeAuthCode(payload.jti, payload.exp)) {
      return NextResponse.json(
        { error: "invalid_grant", error_description: "Authorization code has already been used" },
        { status: 400 },
      );
    }

    if (
      requestClientId &&
      payload.clientId &&
      payload.clientId !== "unknown_client" &&
      requestClientId !== payload.clientId
    ) {
      return NextResponse.json(
        { error: "invalid_grant", error_description: "client_id mismatch" },
        { status: 400 },
      );
    }

    if (!redirectUri || redirectUri !== payload.redirectUri) {
      return NextResponse.json(
        { error: "invalid_grant", error_description: "redirect_uri mismatch" },
        { status: 400 },
      );
    }

    if (
      !payload.codeChallenge ||
      payload.codeChallengeMethod !== "S256" ||
      !codeVerifier ||
      !verifyPkceS256(codeVerifier, payload.codeChallenge)
    ) {
      return NextResponse.json(
        { error: "invalid_grant", error_description: "PKCE verification failed" },
        { status: 400 },
      );
    }

    const accessToken = signPayload({
      type: "access_token",
      clientId: payload.clientId,
      scope: payload.scope,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });

    const refreshToken = signPayload({
      type: "refresh_token",
      clientId: payload.clientId,
      scope: payload.scope,
      exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
    });

    return NextResponse.json(
      {
        access_token: accessToken,
        token_type: "Bearer",
        expires_in: 86400,
        refresh_token: refreshToken,
        scope: payload.scope || "mcp:tools",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (grantType === "refresh_token") {
    const rt = body.refresh_token;
    const payload = rt ? verifyPayload<RefreshPayload>(rt) : null;
    if (payload?.type !== "refresh_token") {
      return NextResponse.json(
        { error: "invalid_grant", error_description: "Invalid refresh_token" },
        { status: 400 },
      );
    }

    if (
      requestClientId &&
      payload.clientId &&
      payload.clientId !== "unknown_client" &&
      requestClientId !== payload.clientId
    ) {
      return NextResponse.json(
        { error: "invalid_grant", error_description: "client_id mismatch" },
        { status: 400 },
      );
    }

    const accessToken = signPayload({
      type: "access_token",
      clientId: payload.clientId,
      scope: payload.scope,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });

    return NextResponse.json(
      {
        access_token: accessToken,
        token_type: "Bearer",
        expires_in: 86400,
        refresh_token: rt,
        scope: payload.scope || "mcp:tools",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json({ error: "unsupported_grant_type" }, { status: 400 });
}
