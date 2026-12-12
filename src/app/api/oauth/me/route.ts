import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      authenticated: false,
      googleConfigured: false,
      dbConfigured: false,
      workerGateway: false,
      user: null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
