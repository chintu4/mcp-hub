import crypto from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import {
  signPayload,
  timingSafeEqualStr,
  validateRedirectUri,
  verifyClientId,
  verifyPayload,
} from "@/lib/oauth";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";

const TX_COOKIE_NAME = "mcp_oauth_tx";

interface AuthorizeTxPayload {
  type: "authorize_tx";
  csrf: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  scope: string;
  exp: number;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function GET(req: NextRequest) {
  const limit = rateLimit(clientKey(req, "oauth-authorize"), 30, 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const sp = req.nextUrl.searchParams;
  const clientId = sp.get("client_id") || "unknown_client";
  const redirectUri = sp.get("redirect_uri") || "";
  const state = sp.get("state") || "";
  const codeChallenge = sp.get("code_challenge") || "";
  const codeChallengeMethod = sp.get("code_challenge_method") || "";
  const scope = sp.get("scope") || "mcp:tools";

  if (!redirectUri) {
    return NextResponse.json(
      { error: "invalid_request", error_description: "Missing redirect_uri" },
      { status: 400 },
    );
  }

  try {
    validateRedirectUri(redirectUri);
  } catch (err) {
    return NextResponse.json(
      {
        error: "invalid_request",
        error_description: err instanceof Error ? err.message : "Invalid redirect_uri",
      },
      { status: 400 },
    );
  }

  // RFC 6749 §3.1.2.3: the redirect_uri must exactly match a value registered for
  // this client. An unregistered client gets a JSON error, never a redirect.
  const registeredClient = verifyClientId(clientId);
  if (!registeredClient) {
    return NextResponse.json(
      {
        error: "invalid_client",
        error_description:
          "Unknown client_id. Register with /api/oauth/register and pass the returned client_id.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!registeredClient.redirectUris.includes(redirectUri)) {
    return NextResponse.json(
      {
        error: "invalid_request",
        error_description: "redirect_uri is not registered for this client_id.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!codeChallenge || codeChallengeMethod !== "S256") {
    return NextResponse.json(
      {
        error: "invalid_request",
        error_description: "PKCE with code_challenge_method=S256 is required",
      },
      { status: 400 },
    );
  }

  const redirectTarget = new URL(redirectUri).origin;
  const csrf = crypto.randomBytes(24).toString("base64url");
  const accessKey = process.env.MCP_HUB_ACCESS_KEY?.trim() || "";
  if (process.env.NODE_ENV === "production" && !accessKey) {
    return NextResponse.json(
      {
        error: "server_error",
        error_description:
          "OAuth consent is disabled: set MCP_HUB_ACCESS_KEY to protect the authorization endpoint.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  const keyField = accessKey
    ? `<label for="hub_key" style="display:block;font-size:13px;color:#a1a1aa;margin-bottom:6px;">Hub access key</label>
      <input id="hub_key" name="hub_key" type="password" required autocomplete="current-password" style="width:100%;box-sizing:border-box;background:#09090b;border:1px solid #27272a;border-radius:10px;padding:10px;color:#f4f4f5;margin-bottom:16px;" />`
    : "";
  const txToken = signPayload<AuthorizeTxPayload>({
    type: "authorize_tx",
    csrf,
    clientId,
    redirectUri,
    codeChallenge,
    codeChallengeMethod,
    scope,
    exp: Date.now() + 10 * 60 * 1000,
  });

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Authorize MCP Hub</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #09090b; color: #f4f4f5; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 16px; }
    .card { background: #18181b; border: 1px solid #27272a; border-radius: 16px; max-width: 420px; width: 100%; padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,0.5); }
    h1 { font-size: 20px; margin: 0 0 8px; }
    p { font-size: 14px; color: #a1a1aa; line-height: 1.5; margin: 0 0 20px; }
    .meta { background: #09090b; border: 1px solid #27272a; border-radius: 10px; padding: 12px; font-size: 12px; color: #d4d4d8; margin-bottom: 20px; word-break: break-all; }
    button { width: 100%; background: #4f46e5; color: white; border: none; border-radius: 10px; padding: 12px; font-size: 14px; font-weight: 600; cursor: pointer; }
    button:hover { background: #4338ca; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Connect to MCP Hub</h1>
    <p>An application is requesting permission to connect to your MCP Hub tools and catalog.</p>
    <div class="meta">
      <div><strong>Client:</strong> ${escapeHtml(registeredClient.clientName)}</div>
      <div style="margin-top:6px;"><strong>Redirects to:</strong> ${escapeHtml(redirectTarget)}</div>
      <div style="margin-top:6px;"><strong>Scope:</strong> ${escapeHtml(scope)}</div>
    </div>
    <form method="POST" action="/api/oauth/authorize">
      <input type="hidden" name="csrf" value="${escapeHtml(csrf)}" />
      <input type="hidden" name="state" value="${escapeHtml(state)}" />
      ${keyField}
      <button type="submit">Approve &amp; Connect</button>
    </form>
  </div>
</body>
</html>`;

  const res = new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
  res.cookies.set(TX_COOKIE_NAME, txToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/oauth/authorize",
    maxAge: 600,
  });
  return res;
}

export async function POST(req: NextRequest) {
  const limit = rateLimit(clientKey(req, "oauth-authorize-post"), 20, 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const accessKey = process.env.MCP_HUB_ACCESS_KEY?.trim() || "";
  if (process.env.NODE_ENV === "production" && !accessKey) {
    return NextResponse.json(
      {
        error: "server_error",
        error_description:
          "OAuth consent is disabled: set MCP_HUB_ACCESS_KEY to protect the authorization endpoint.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const formData = await req.formData();
  const csrf = String(formData.get("csrf") || "");
  const state = String(formData.get("state") || "");
  const hubKey = String(formData.get("hub_key") || "").trim();
  const txCookie = req.cookies.get(TX_COOKIE_NAME)?.value || "";

  const tx = txCookie ? verifyPayload<AuthorizeTxPayload>(txCookie) : null;
  if (tx?.type !== "authorize_tx" || !csrf || !timingSafeEqualStr(csrf, tx.csrf)) {
    return NextResponse.json(
      { error: "invalid_request", error_description: "Invalid or expired authorization session" },
      { status: 400 },
    );
  }

  if (accessKey && (!hubKey || !timingSafeEqualStr(hubKey, accessKey))) {
    return NextResponse.json(
      { error: "access_denied", error_description: "Invalid hub access key" },
      { status: 401 },
    );
  }

  let target: URL;
  try {
    target = validateRedirectUri(tx.redirectUri);
  } catch {
    return NextResponse.json(
      { error: "invalid_request", error_description: "Invalid redirect_uri" },
      { status: 400 },
    );
  }

  const code = signPayload({
    type: "auth_code",
    jti: crypto.randomUUID(),
    clientId: tx.clientId,
    redirectUri: tx.redirectUri,
    codeChallenge: tx.codeChallenge,
    codeChallengeMethod: tx.codeChallengeMethod,
    scope: tx.scope,
    exp: Date.now() + 5 * 60 * 1000,
  });

  target.searchParams.set("code", code);
  if (state) {
    target.searchParams.set("state", state);
  }

  const res = NextResponse.redirect(target.toString(), 302);
  res.cookies.delete({ name: TX_COOKIE_NAME, path: "/api/oauth/authorize" });
  return res;
}
