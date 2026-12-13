import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { type NextRequest, NextResponse } from "next/server";
import {
  type FeedbackSubmissionInput,
  submitFeedbackToGoogleForm,
  validateFeedbackInput,
} from "@/lib/feedback-form";

async function saveFeedbackLocally(
  input: FeedbackSubmissionInput,
  googleFormStatus: string,
): Promise<boolean> {
  const dir = process.env.MCP_HUB_DATA_DIR || path.join(process.cwd(), ".data");
  const filePath = path.join(dir, "feedback.jsonl");
  try {
    await fs.mkdir(dir, { recursive: true });
    const entry = {
      id: `fb_${crypto.randomUUID()}`,
      ...input,
      googleFormStatus,
      createdAt: Date.now(),
    };
    await fs.appendFile(filePath, `${JSON.stringify(entry)}\n`, "utf8");
    return true;
  } catch {
    return false;
  }
}

/**
 * POST /api/feedback
 * Submits in-app dashboard feedback (suggestion, error, or general note) under the hood
 * to the configured Google Form response endpoint, falling back to local persistence
 * when the external form is not yet finalized or temporarily unreachable.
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
    const savedLocally =
      result.status >= 500
        ? await saveFeedbackLocally(validation.data, result.code || "failed")
        : false;
    if (!savedLocally) {
      return NextResponse.json(
        { ok: false, code: result.code, error: result.error },
        { status: result.status, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  return NextResponse.json(
    { ok: true, message: "Feedback sent. We respond within 1 hour." },
    { headers: { "Cache-Control": "no-store" } },
  );
}
