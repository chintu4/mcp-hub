import crypto from "node:crypto";
import { NextResponse } from "next/server";

type RazorpayWebhookEvent = {
  event: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        amount?: number;
        currency?: string;
        email?: string;
        contact?: string;
        status?: string;
        order_id?: string;
      };
    };
    payment_link?: {
      entity?: {
        id?: string;
        amount?: number;
        amount_paid?: number;
        currency?: string;
        status?: string;
        reference_id?: string;
        notes?: Record<string, string>;
        customer?: {
          name?: string;
          email?: string;
          contact?: string;
        };
      };
    };
  };
};

export async function POST(req: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) {
    console.error("RAZORPAY_WEBHOOK_SECRET is not configured");
    return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
  }

  const signature = req.headers.get("x-razorpay-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  const rawBody = await req.text();
  const expectedSignature = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");

  const sigBuf = Buffer.from(signature, "utf8");
  const expectedBuf = Buffer.from(expectedSignature, "utf8");

  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: RazorpayWebhookEvent;
  try {
    event = JSON.parse(rawBody) as RazorpayWebhookEvent;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const eventId = req.headers.get("x-razorpay-event-id");
  const payment = event.payload?.payment?.entity;
  const paymentLink = event.payload?.payment_link?.entity;

  switch (event.event) {
    case "payment_link.paid":
      console.log("Razorpay payment link paid:", {
        eventId,
        paymentLinkId: paymentLink?.id,
        paymentId: payment?.id,
        amountPaid: paymentLink?.amount_paid ?? payment?.amount,
        currency: paymentLink?.currency ?? payment?.currency,
        email: paymentLink?.customer?.email ?? payment?.email,
        notes: paymentLink?.notes,
      });
      break;
    case "payment.captured":
      console.log("Razorpay payment captured:", {
        eventId,
        id: payment?.id,
        amount: payment?.amount,
        currency: payment?.currency,
        email: payment?.email,
      });
      break;
    case "payment.failed":
      console.warn("Razorpay payment failed:", {
        eventId,
        id: payment?.id,
        email: payment?.email,
      });
      break;
    default:
      break;
  }

  return NextResponse.json({ received: true });
}
