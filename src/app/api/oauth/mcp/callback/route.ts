import { type NextRequest, NextResponse } from "next/server";
import { exchangeMcpOAuthCode, sanitizeReturnTo, storeMcpOAuthResult } from "@/lib/mcp-oauth";
import { getOrigin, signPayload, timingSafeEqualStr, verifyPayload } from "@/lib/oauth";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import type { McpOAuthTxCookie } from "../start/route";

const TX_COOKIE_NAME = "mcp_remote_oauth_tx";
const RESULT_COOKIE_NAME = "mcp_remote_oauth_result";

export interface McpOAuthResultCookie {
  type: "mcp_remote_oauth_result";
  resultId: string;
  exp: number;
}

export async function GET(req: NextRequest) {
  const limit = rateLimit(clientKey(req, "oauth-mcp-callback"), 30, 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const origin = getOrigin(req);
  const sp = req.nextUrl.searchParams;
  const txCookie = req.cookies.get(TX_COOKIE_NAME)?.value || "";
  const tx = txCookie ? verifyPayload<McpOAuthTxCookie>(txCookie) : null;
  const returnTo = sanitizeReturnTo(tx?.returnTo, "/");

  const redirectWithError = (message: string) => {
    const dest = new URL(returnTo, origin);
    dest.searchParams.set("mcp_oauth_error", message.slice(0, 260));
    const res = NextResponse.redirect(dest.toString(), 302);
    res.cookies.delete({ name: TX_COOKIE_NAME, path: "/" });
    return res;
  };

  const oauthError = sp.get("error");
  if (oauthError) {
    const desc = sp.get("error_description") || oauthError;
    return redirectWithError(`OAuth authorization failed: ${desc}`);
  }

  const code = (sp.get("code") || "").trim();
  const state = (sp.get("state") || "").trim();
  if (tx?.type !== "mcp_remote_oauth_tx") {
    return redirectWithError("OAuth session expired or invalid. Please try connecting again.");
  }
  if (!state || !timingSafeEqualStr(state, tx.nonce)) {
    return redirectWithError("OAuth state verification failed. Please try connecting again.");
  }
  if (!code) {
    return redirectWithError("OAuth provider did not return an authorization code.");
  }

  try {
    const tokens = await exchangeMcpOAuthCode({
      tokenEndpoint: tx.tokenEndpoint,
      clientId: tx.clientId,
      clientSecret: tx.clientSecret,
      tokenAuthMethod: tx.tokenAuthMethod,
      code,
      redirectUri: tx.redirectUri,
      codeVerifier: tx.codeVerifier,
      resource: tx.resource,
    });

    const resultId = storeMcpOAuthResult({
      serverId: tx.serverId,
      name: tx.name,
      slug: tx.slug,
      url: tx.mcpUrl,
      transport: tx.transport,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      tokenExpiresAt: tokens.tokenExpiresAt,
      oauthClientId: tx.clientId,
      oauthClientSecret: tx.clientSecret,
      oauthTokenAuthMethod: tx.tokenAuthMethod,
      oauthScope: tx.scope,
      oauthAuthorizationEndpoint: tx.authorizationEndpoint,
      oauthTokenEndpoint: tx.tokenEndpoint,
      oauthResource: tx.resource,
    });

    const resultCookieToken = signPayload<McpOAuthResultCookie>({
      type: "mcp_remote_oauth_result",
      resultId,
      exp: Date.now() + 5 * 60 * 1000,
    });

    const dest = new URL(returnTo, origin);
    dest.searchParams.set("mcp_oauth", "success");
    const res = NextResponse.redirect(dest.toString(), 302);
    res.cookies.delete({ name: TX_COOKIE_NAME, path: "/" });
    res.cookies.set(RESULT_COOKIE_NAME, resultCookieToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: 300,
    });
    return res;
  } catch (err) {
    return redirectWithError(err instanceof Error ? err.message : "OAuth token exchange failed.");
  }
}
