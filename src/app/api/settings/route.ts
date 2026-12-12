import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      workerGateway: false,
      settings: { observabilityEnabled: false },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      error: "Cloud workspace settings require the Cloudflare Worker gateway with TiDB configured.",
    },
    { status: 503 },
  );
}
