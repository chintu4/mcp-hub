import { type NextRequest, NextResponse } from "next/server";
import { consumeMcpOAuthResult } from "@/lib/mcp-oauth";
import { verifyPayload } from "@/lib/oauth";
import type { McpOAuthResultCookie } from "../callback/route";

const RESULT_COOKIE_NAME = "mcp_remote_oauth_result";

export async function GET(req: NextRequest) {
  const rawCookie = req.cookies.get(RESULT_COOKIE_NAME)?.value || "";
  const parsed = rawCookie ? verifyPayload<McpOAuthResultCookie>(rawCookie) : null;
  if (parsed?.type !== "mcp_remote_oauth_result" || !parsed.resultId) {
    return NextResponse.json(
      { ok: false, error: "No pending OAuth connection found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const connection = consumeMcpOAuthResult(parsed.resultId);
  if (!connection) {
    const res = NextResponse.json(
      { ok: false, error: "OAuth connection result expired or already consumed." },
      { status: 410, headers: { "Cache-Control": "no-store" } },
    );
    res.cookies.delete({ name: RESULT_COOKIE_NAME, path: "/" });
    return res;
  }

  const res = NextResponse.json(
    { ok: true, connection },
    { headers: { "Cache-Control": "no-store" } },
  );
  res.cookies.delete({ name: RESULT_COOKIE_NAME, path: "/" });
  return res;
}
