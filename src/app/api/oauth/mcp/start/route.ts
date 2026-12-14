import crypto from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import {
  discoverMcpOAuth,
  generatePkcePair,
  registerOAuthClient,
  sanitizeReturnTo,
} from "@/lib/mcp-oauth";
import { getOrigin, signPayload } from "@/lib/oauth";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { UnsafeUrlError } from "@/lib/url-safety";

const TX_COOKIE_NAME = "mcp_remote_oauth_tx";

export interface McpOAuthTxCookie {
  type: "mcp_remote_oauth_tx";
  nonce: string;
  codeVerifier: string;
  clientId: string;
  clientSecret?: string;
  tokenAuthMethod: string;
  tokenEndpoint: string;
  redirectUri: string;
  mcpUrl: string;
  serverId?: string;
  name: string;
  slug?: string;
  transport: "streamable-http" | "sse";
  resource?: string;
  returnTo: string;
  exp: number;
}

export async function GET(req: NextRequest) {
  const limit = rateLimit(clientKey(req, "oauth-mcp-start"), 25, 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const sp = req.nextUrl.searchParams;
  const rawUrl = (sp.get("url") || "").trim();
  const returnTo = sanitizeReturnTo(sp.get("returnTo"), "/");
  const origin = getOrigin(req);

  const redirectWithError = (message: string) => {
    const dest = new URL(returnTo, origin);
    dest.searchParams.set("mcp_oauth_error", message.slice(0, 260));
    return NextResponse.redirect(dest.toString(), 302);
  };

  if (!rawUrl) {
    return redirectWithError("Missing MCP server URL for OAuth.");
  }

  try {
    const name = (sp.get("name") || "").trim() || new URL(rawUrl).hostname;
    const slug = (sp.get("slug") || "").trim() || undefined;
    const serverId = (sp.get("serverId") || "").trim() || undefined;
    const transport = sp.get("transport") === "sse" ? "sse" : "streamable-http";
    const explicitScope = (sp.get("scope") || "").trim();

    const discovery = await discoverMcpOAuth(rawUrl);
    const callbackUrl = `${origin}/api/oauth/mcp/callback`;
    const clientMetadataUrl = `${origin}/api/oauth/mcp/client-metadata`;
    const creds = await registerOAuthClient({
      discovery,
      callbackUrl,
      clientMetadataUrl,
    });

    const { codeVerifier, codeChallenge } = generatePkcePair();
    const nonce = crypto.randomBytes(24).toString("base64url");

    const txToken = signPayload<McpOAuthTxCookie>({
      type: "mcp_remote_oauth_tx",
      nonce,
      codeVerifier,
      clientId: creds.clientId,
      clientSecret: creds.clientSecret,
      tokenAuthMethod: creds.tokenAuthMethod,
      tokenEndpoint: discovery.tokenEndpoint,
      redirectUri: callbackUrl,
      mcpUrl: discovery.mcpUrl,
      serverId,
      name,
      slug,
      transport,
      resource: discovery.resource,
      returnTo,
      exp: Date.now() + 10 * 60 * 1000,
    });

    const authUrl = new URL(discovery.authorizationEndpoint);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("client_id", creds.clientId);
    authUrl.searchParams.set("redirect_uri", callbackUrl);
    authUrl.searchParams.set("state", nonce);
    authUrl.searchParams.set("code_challenge", codeChallenge);
    authUrl.searchParams.set("code_challenge_method", "S256");
    const scopeToUse = explicitScope || discovery.scope;
    if (scopeToUse) {
      authUrl.searchParams.set("scope", scopeToUse);
    }
    if (discovery.resource) {
      authUrl.searchParams.set("resource", discovery.resource);
    }

    const res = NextResponse.redirect(authUrl.toString(), 302);
    res.cookies.set(TX_COOKIE_NAME, txToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: 600,
    });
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
