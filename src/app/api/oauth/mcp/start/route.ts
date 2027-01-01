import crypto from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import {
  buildMcpOAuthAuthorizationUrl,
  createOAuthTx,
  discoverMcpOAuth,
  generatePkcePair,
  getOAuthCredential,
  registerOAuthClient,
  sanitizeReturnTo,
} from "@/lib/mcp-oauth";
import { getOrigin, signPayload } from "@/lib/oauth";
import { getDefaultMcpOAuthScope } from "@/lib/oauth-scopes";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { UnsafeUrlError } from "@/lib/url-safety";

const TX_COOKIE_NAME = "mcp_remote_oauth_tx";

export interface McpOAuthTxCookie {
  type: "mcp_remote_oauth_tx";
  /** Opaque id; the authorization request itself is stored server-side. */
  txId: string;
  exp: number;
}

interface McpOAuthStartInput {
  rawUrl: string;
  name?: string;
  slug?: string;
  serverId?: string;
  transport?: string;
  scope?: string;
  clientId?: string;
  clientSecret?: string;
  credentialId?: string;
  tokenAuthMethod?: string;
  authorizationEndpoint?: string;
  tokenEndpoint?: string;
  resource?: string;
  promptConsent?: boolean;
  returnTo?: string;
}

async function prepareMcpOAuthStart(req: NextRequest, input: McpOAuthStartInput) {
  const rawUrl = (input.rawUrl || "").trim();
  const origin = getOrigin(req);
  const returnTo = sanitizeReturnTo(input.returnTo, "/");

  if (!rawUrl) {
    throw new UnsafeUrlError("Missing MCP server URL for OAuth.", 400);
  }

  const name = (input.name || "").trim() || new URL(rawUrl).hostname;
  const slug = (input.slug || "").trim() || undefined;
  const serverId = (input.serverId || "").trim() || undefined;
  const transport: "streamable-http" | "sse" =
    input.transport === "sse" ? "sse" : "streamable-http";
  const explicitScope = (input.scope || getDefaultMcpOAuthScope(rawUrl) || "").trim() || undefined;
  const manualAuthEndpoint = (input.authorizationEndpoint || "").trim() || undefined;
  const manualTokenEndpoint = (input.tokenEndpoint || "").trim() || undefined;
  const manualResource = (input.resource || "").trim() || undefined;

  const discovery = await discoverMcpOAuth(rawUrl, {
    authorizationEndpoint: manualAuthEndpoint,
    tokenEndpoint: manualTokenEndpoint,
    resource: manualResource,
    scope: explicitScope,
  });
  const callbackUrl = `${origin}/api/oauth/mcp/callback`;
  const clientMetadataUrl = `${origin}/api/oauth/mcp/client-metadata`;
  const storedCredential = input.credentialId ? getOAuthCredential(input.credentialId) : null;
  const creds = await registerOAuthClient({
    discovery,
    callbackUrl,
    clientMetadataUrl,
    clientId: input.clientId || storedCredential?.clientId,
    clientSecret: input.clientSecret || storedCredential?.clientSecret,
    tokenAuthMethod: input.tokenAuthMethod || storedCredential?.tokenAuthMethod,
  });

  const { codeVerifier, codeChallenge } = generatePkcePair();
  const nonce = crypto.randomBytes(24).toString("base64url");
  const scopeToUse = explicitScope || discovery.scope;

  const txId = createOAuthTx({
    nonce,
    codeVerifier,
    clientId: creds.clientId,
    clientSecret: creds.clientSecret,
    tokenAuthMethod: creds.tokenAuthMethod,
    scope: scopeToUse,
    authorizationEndpoint: discovery.authorizationEndpoint,
    tokenEndpoint: discovery.tokenEndpoint,
    redirectUri: callbackUrl,
    mcpUrl: discovery.mcpUrl,
    serverId,
    name,
    slug,
    transport,
    resource: discovery.resource,
    returnTo,
  });
  const txToken = signPayload<McpOAuthTxCookie>({
    type: "mcp_remote_oauth_tx",
    txId,
    exp: Date.now() + 10 * 60 * 1000,
  });

  const authorizeUrl = buildMcpOAuthAuthorizationUrl({
    authorizationEndpoint: discovery.authorizationEndpoint,
    clientId: creds.clientId,
    redirectUri: callbackUrl,
    state: nonce,
    codeChallenge,
    scope: scopeToUse,
    resource: discovery.resource,
    prompt: input.promptConsent ? "consent" : undefined,
  });

  return {
    origin,
    returnTo,
    authorizeUrl,
    txToken,
  };
}

function attachTxCookie(res: NextResponse, txToken: string, origin: string) {
  res.cookies.set(TX_COOKIE_NAME, txToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    path: "/",
    maxAge: 600,
  });
}

export async function GET(req: NextRequest) {
  const limit = rateLimit(clientKey(req, "oauth-mcp-start"), 25, 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const sp = req.nextUrl.searchParams;
  const origin = getOrigin(req);
  const returnTo = sanitizeReturnTo(sp.get("returnTo"), "/");

  const redirectWithError = (message: string) => {
    const dest = new URL(returnTo, origin);
    dest.searchParams.set("mcp_oauth_error", message.slice(0, 260));
    return NextResponse.redirect(dest.toString(), 302);
  };

  try {
    const prepared = await prepareMcpOAuthStart(req, {
      rawUrl: sp.get("url") || "",
      name: sp.get("name") || undefined,
      slug: sp.get("slug") || undefined,
      serverId: sp.get("serverId") || undefined,
      transport: sp.get("transport") || undefined,
      scope: sp.get("scope") || undefined,
      clientId: sp.get("clientId") || undefined,
      credentialId: sp.get("credentialId") || undefined,
      tokenAuthMethod: sp.get("tokenAuthMethod") || undefined,
      authorizationEndpoint: sp.get("authorizationEndpoint") || undefined,
      tokenEndpoint: sp.get("tokenEndpoint") || undefined,
      resource: sp.get("resource") || undefined,
      promptConsent: sp.get("promptConsent") === "1",
      returnTo,
    });
    const res = NextResponse.redirect(prepared.authorizeUrl, 302);
    attachTxCookie(res, prepared.txToken, prepared.origin);
    return res;
  } catch (err) {
    if (err instanceof UnsafeUrlError) {
      return redirectWithError(err.message);
    }
    return redirectWithError(
      err instanceof Error ? err.message : "Failed to initialize MCP OAuth flow.",
    );
  }
}

export async function POST(req: NextRequest) {
  const limit = rateLimit(clientKey(req, "oauth-mcp-start"), 25, 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const prepared = await prepareMcpOAuthStart(req, {
      rawUrl: String(body.url || ""),
      name: typeof body.name === "string" ? body.name : undefined,
      slug: typeof body.slug === "string" ? body.slug : undefined,
      serverId: typeof body.serverId === "string" ? body.serverId : undefined,
      transport: typeof body.transport === "string" ? body.transport : undefined,
      scope: typeof body.scope === "string" ? body.scope : undefined,
      clientId: typeof body.clientId === "string" ? body.clientId : undefined,
      clientSecret: typeof body.clientSecret === "string" ? body.clientSecret : undefined,
      credentialId: typeof body.credentialId === "string" ? body.credentialId : undefined,
      tokenAuthMethod: typeof body.tokenAuthMethod === "string" ? body.tokenAuthMethod : undefined,
      authorizationEndpoint:
        typeof body.authorizationEndpoint === "string" ? body.authorizationEndpoint : undefined,
      tokenEndpoint: typeof body.tokenEndpoint === "string" ? body.tokenEndpoint : undefined,
      resource: typeof body.resource === "string" ? body.resource : undefined,
      promptConsent: body.promptConsent === true,
      returnTo: typeof body.returnTo === "string" ? body.returnTo : undefined,
    });
    const res = NextResponse.json(
      { ok: true, authorizeUrl: prepared.authorizeUrl },
      { headers: { "Cache-Control": "no-store" } },
    );
    attachTxCookie(res, prepared.txToken, prepared.origin);
    return res;
  } catch (err) {
    if (err instanceof UnsafeUrlError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to initialize MCP OAuth flow.",
      },
      { status: 400 },
    );
  }
}
