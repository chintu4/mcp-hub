import { type NextRequest, NextResponse } from "next/server";
import { getOrigin } from "@/lib/oauth";

const INDIVIDUAL_PLAN_AMOUNT_PAISE = 100; // ₹1.00 minimum in paise (locked on Payment Link)

function resolveHttpsOrigin(req: NextRequest): string | null {
  const candidates = [req.headers.get("origin"), getOrigin(req)];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const url = new URL(candidate);
      if (url.protocol === "https:") {
        return url.origin;
      }
    } catch {
      // Ignore malformed origin values
    }
  }
  return null;
}

export async function POST(req: NextRequest) {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    console.error("RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is not configured");
    return NextResponse.json({ error: "Razorpay API keys are not configured" }, { status: 500 });
  }

  let basePath = "";
  try {
    const body = (await req.json()) as { basePath?: unknown };
    if (body.basePath === "/yantra") {
      basePath = "/yantra";
    }
  } catch {
    // Empty or non-JSON body defaults to root basePath
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const httpsOrigin = resolveHttpsOrigin(req);

  const payload: Record<string, unknown> = {
    amount: INDIVIDUAL_PLAN_AMOUNT_PAISE,
    currency: "INR",
    accept_partial: false,
    description: "Yantra MCP Hub — Individual Plan (₹1/month)",
    notes: {
      plan: "individual",
    },
  };

  // Razorpay Payment Links require a public HTTPS callback_url; omit for local http://localhost testing
  if (httpsOrigin) {
    payload.callback_url = `${httpsOrigin}${basePath}/pricing?payment=success`;
    payload.callback_method = "get";
  }

  const res = await fetch("https://api.razorpay.com/v1/payment_links", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    console.error("Razorpay payment link creation failed:", res.status, errorBody);
    return NextResponse.json({ error: "Failed to create Razorpay payment link" }, { status: 502 });
  }

  const data = (await res.json()) as { short_url?: string };
  if (!data.short_url) {
    return NextResponse.json({ error: "Razorpay did not return a payment URL" }, { status: 502 });
  }

  return NextResponse.json({ url: data.short_url });
}
