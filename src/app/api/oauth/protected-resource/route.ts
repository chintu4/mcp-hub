import { type NextRequest, NextResponse } from "next/server";
import { getOrigin } from "@/lib/oauth";

export async function GET(req: NextRequest) {
  const origin = getOrigin(req);
  return NextResponse.json(
    {
      resource: `${origin}/mcp`,
      authorization_servers: [origin],
      bearer_methods_supported: ["header"],
      scopes_supported: ["mcp:tools"],
    },
    {
      headers: {
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      },
    },
  );
}
