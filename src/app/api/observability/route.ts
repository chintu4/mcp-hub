import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      workerGateway: false,
      logs: [],
      summary: {
        totalCalls: 0,
        successCount: 0,
        errorCount: 0,
        authErrorCount: 0,
        avgLatencyMs: 0,
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE() {
  return NextResponse.json({ ok: true, workerGateway: false });
}
