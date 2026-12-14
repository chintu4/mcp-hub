import { NextResponse } from "next/server";

const WORKER_REQUIRED_ERROR =
  "Personal access tokens require the Cloudflare Worker gateway with TiDB configured.";

export async function GET() {
  return NextResponse.json(
    {
      ok: false,
      workerGateway: false,
      error: WORKER_REQUIRED_ERROR,
      tokens: [],
    },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      workerGateway: false,
      error: WORKER_REQUIRED_ERROR,
    },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE() {
  return NextResponse.json(
    {
      ok: false,
      workerGateway: false,
      error: WORKER_REQUIRED_ERROR,
    },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
