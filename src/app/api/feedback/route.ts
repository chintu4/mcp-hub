import { type NextRequest, NextResponse } from "next/server";
import { submitFeedbackToGoogleForm, validateFeedbackInput } from "@/lib/feedback-form";

/**
 * POST /api/feedback
 * Submits in-app dashboard feedback (suggestion, error, or general note) under the hood
 * to the configured Google Form response endpoint without exposing Google Forms to the user.
 */
export async function POST(req: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  }

  const validation = validateFeedbackInput(rawBody as Record<string, unknown>);
  if (!validation.ok) {
    return NextResponse.json({ ok: false, error: validation.error }, { status: 400 });
  }

  const result = await submitFeedbackToGoogleForm(validation.data, {
    formUrl: process.env.FEEDBACK_FORM_URL,
    typeEntry: process.env.FEEDBACK_FORM_TYPE_ENTRY,
    messageEntry: process.env.FEEDBACK_FORM_MESSAGE_ENTRY,
    emailEntry: process.env.FEEDBACK_FORM_EMAIL_ENTRY,
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, code: result.code, error: result.error },
      { status: result.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { ok: true, message: "Feedback sent. We respond within 1 hour." },
    { headers: { "Cache-Control": "no-store" } },
  );
}
