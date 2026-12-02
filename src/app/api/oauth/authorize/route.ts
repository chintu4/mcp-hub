import { NextRequest, NextResponse } from "next/server";
import { signPayload } from "@/lib/oauth";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const clientId = sp.get("client_id") || "unknown_client";
  const redirectUri = sp.get("redirect_uri") || "";
  const state = sp.get("state") || "";
  const codeChallenge = sp.get("code_challenge") || "";
  const codeChallengeMethod = sp.get("code_challenge_method") || "S256";
  const scope = sp.get("scope") || "mcp:tools";

  if (!redirectUri) {
    return NextResponse.json(
      { error: "invalid_request", error_description: "Missing redirect_uri" },
      { status: 400 }
    );
  }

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
      <div><strong>Client:</strong> ${escapeHtml(clientId)}</div>
      <div style="margin-top:6px;"><strong>Scope:</strong> ${escapeHtml(scope)}</div>
    </div>
    <form method="POST" action="/api/oauth/authorize">
      <input type="hidden" name="client_id" value="${escapeHtml(clientId)}" />
      <input type="hidden" name="redirect_uri" value="${escapeHtml(redirectUri)}" />
      <input type="hidden" name="state" value="${escapeHtml(state)}" />
      <input type="hidden" name="code_challenge" value="${escapeHtml(codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="${escapeHtml(codeChallengeMethod)}" />
      <input type="hidden" name="scope" value="${escapeHtml(scope)}" />
      <button type="submit">Approve &amp; Connect</button>
    </form>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const clientId = String(formData.get("client_id") || "");
  const redirectUri = String(formData.get("redirect_uri") || "");
  const state = String(formData.get("state") || "");
  const codeChallenge = String(formData.get("code_challenge") || "");
  const codeChallengeMethod = String(
    formData.get("code_challenge_method") || "S256"
  );
  const scope = String(formData.get("scope") || "mcp:tools");

  if (!redirectUri) {
    return NextResponse.json(
      { error: "invalid_request", error_description: "Missing redirect_uri" },
      { status: 400 }
    );
  }

  const code = signPayload({
    type: "auth_code",
    clientId,
    redirectUri,
    codeChallenge,
    codeChallengeMethod,
    scope,
    exp: Date.now() + 5 * 60 * 1000,
  });

  const target = new URL(redirectUri);
  target.searchParams.set("code", code);
  if (state) {
    target.searchParams.set("state", state);
  }

  return NextResponse.redirect(target.toString(), 302);
}
