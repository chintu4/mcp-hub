import { type NextRequest, NextResponse } from "next/server";
import { getOrigin } from "@/lib/oauth";

export async function GET(req: NextRequest) {
  const origin = getOrigin(req);
  return NextResponse.json(
    {
      client_id: `${origin}/api/oauth/mcp/client-metadata`,
      client_name: "Yantra MCP Hub",
      client_uri: origin,
      redirect_uris: [`${origin}/api/oauth/mcp/callback`],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    },
    {
      headers: {
        "Cache-Control": "public, max-age=300",
        "Access-Control-Allow-Origin": "*",
      },
    },
  );
}
