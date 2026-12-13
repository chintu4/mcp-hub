export type FeedbackCategory = "suggestion" | "error" | "other";

export interface FeedbackSubmissionInput {
  category: FeedbackCategory;
  message: string;
  email?: string;
  pageUrl?: string;
  userName?: string;
}

export interface GoogleFormChoice {
  label: string;
  isOther: boolean;
}

export interface GoogleFormField {
  entryId: string;
  title: string;
  itemType: number;
  required: boolean;
  choices: GoogleFormChoice[];
}

export interface GoogleFormMetadata {
  fields: GoogleFormField[];
  emailCollectionType: number;
  fvv: string;
  fbzx: string;
  pageHistory: string;
}

export interface FeedbackEnvOverrides {
  formUrl?: string;
  typeEntry?: string;
  messageEntry?: string;
  emailEntry?: string;
}

export interface FeedbackSubmitResult {
  ok: boolean;
  status: number;
  code?: string;
  error?: string;
}

export const DEFAULT_FEEDBACK_FORM_ID = "1FAIpQLSfHije8-xu1qOv_Ew8QWLfcCaVJESOJuo2bM2GUBWBNz--7Bg";

const CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  suggestion: "Suggestion",
  error: "Error",
  other: "Something else",
};

const CATEGORY_KEYWORDS: Record<FeedbackCategory, string[]> = {
  suggestion: ["suggestion", "suggest", "feature", "idea", "improvement", "request", "feedback"],
  error: ["error", "bug", "issue", "problem", "broken", "crash", "fail"],
  other: ["something else", "other", "general", "question", "misc"],
};

export function normalizeFeedbackCategory(raw: unknown): FeedbackCategory | null {
  const val = String(raw || "")
    .trim()
    .toLowerCase();
  if (val === "suggestion" || val === "suggestions") return "suggestion";
  if (val === "error" || val === "bug") return "error";
  if (val === "other" || val === "something else" || val === "something-else") return "other";
  return null;
}

export function resolveFeedbackFormUrls(overrideUrl?: string): {
  viewformUrl: string;
  formResponseUrl: string;
} {
  const trimmed = String(overrideUrl || "").trim();
  if (!trimmed) {
    const base = `https://docs.google.com/forms/d/e/${DEFAULT_FEEDBACK_FORM_ID}`;
    return {
      viewformUrl: `${base}/viewform`,
      formResponseUrl: `${base}/formResponse`,
    };
  }
  const clean = trimmed.replace(/\/(viewform|formResponse)(\?.*)?$/i, "");
  return {
    viewformUrl: `${clean}/viewform`,
    formResponseUrl: `${clean}/formResponse`,
  };
}

function extractHiddenInput(html: string, name: string): string {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`<input[^>]+name=["']${escaped}["'][^>]*value=["']([^"']*)["']`, "i");
  const m = html.match(re);
  if (m?.[1]) return m[1];
  const revRe = new RegExp(`<input[^>]+value=["']([^"']*)["'][^>]*name=["']${escaped}["']`, "i");
  return html.match(revRe)?.[1] || "";
}

export function parseGoogleFormHtml(html: string): GoogleFormMetadata {
  const fvv = extractHiddenInput(html, "fvv") || "1";
  const fbzx = extractHiddenInput(html, "fbzx");
  const pageHistory = extractHiddenInput(html, "pageHistory") || "0";

  const dataMatch = html.match(/FB_PUBLIC_LOAD_DATA_\s*=\s*(\[[\s\S]*?\]);\s*<\/script>/);
  if (!dataMatch?.[1]) {
    return { fields: [], emailCollectionType: 1, fvv, fbzx, pageHistory };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(dataMatch[1]);
  } catch {
    return { fields: [], emailCollectionType: 1, fvv, fbzx, pageHistory };
  }

  const root = Array.isArray(parsed) ? parsed : [];
  const formBody = Array.isArray(root[1]) ? root[1] : [];
  const rawItems = Array.isArray(formBody[1]) ? formBody[1] : [];
  const settings = Array.isArray(formBody[10]) ? formBody[10] : [];
  const emailCollectionType = Number(settings[6] ?? 1) || 1;

  const fields: GoogleFormField[] = [];
  for (const item of rawItems) {
    if (!Array.isArray(item)) continue;
    const title = typeof item[1] === "string" ? item[1].trim() : "";
    const itemType = Number(item[3] ?? -1);
    const answers = Array.isArray(item[4]) ? item[4] : [];
    const firstAnswer = Array.isArray(answers[0]) ? answers[0] : null;
    const rawEntryId = firstAnswer?.[0];
    if (rawEntryId === null || rawEntryId === undefined || rawEntryId === "") continue;

    const rawChoices = Array.isArray(firstAnswer?.[1]) ? firstAnswer[1] : [];
    const choices: GoogleFormChoice[] = [];
    for (const c of rawChoices) {
      if (!Array.isArray(c)) continue;
      choices.push({
        label: typeof c[0] === "string" ? c[0] : "",
        isOther: Number(c[4] ?? 0) === 1,
      });
    }

    fields.push({
      entryId: String(rawEntryId),
      title,
      itemType,
      required: Number(firstAnswer?.[2] ?? 0) === 1,
      choices,
    });
  }

  return { fields, emailCollectionType, fvv, fbzx, pageHistory };
}

function normalizeEntryName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return trimmed.startsWith("entry.") ? trimmed : `entry.${trimmed}`;
}

function pickChoiceForCategory(
  choices: GoogleFormChoice[],
  category: FeedbackCategory,
): { value: string; otherText?: string } | null {
  if (choices.length === 0) return null;
  const keywords = CATEGORY_KEYWORDS[category];
  const label = CATEGORY_LABELS[category];

  for (const c of choices) {
    if (c.isOther) continue;
    const lower = c.label.toLowerCase();
    if (keywords.some((kw) => lower.includes(kw))) {
      return { value: c.label };
    }
  }

  if (category === "other") {
    const otherChoice = choices.find((c) => c.isOther);
    if (otherChoice) {
      return { value: "__other_option__", otherText: label };
    }
    const lastNormal = [...choices].reverse().find((c) => !c.isOther && c.label);
    if (lastNormal) return { value: lastNormal.label };
  }

  const firstNormal = choices.find((c) => !c.isOther && c.label);
  if (firstNormal) return { value: firstNormal.label };
  if (choices[0]?.isOther) return { value: "__other_option__", otherText: label };
  return null;
}

export function buildGoogleFormPayload(
  meta: GoogleFormMetadata,
  input: FeedbackSubmissionInput,
  overrides?: FeedbackEnvOverrides,
): { params: URLSearchParams; mappedFieldCount: number; missingRequiredEmail: boolean } {
  const params = new URLSearchParams();
  params.set("fvv", meta.fvv || "1");
  params.set("pageHistory", meta.pageHistory || "0");
  if (meta.fbzx) {
    params.set("fbzx", meta.fbzx);
  }

  const categoryLabel = CATEGORY_LABELS[input.category];
  const trimmedEmail = String(input.email || "").trim();
  const trimmedMessage = input.message.trim();

  const overrideTypeEntry = normalizeEntryName(overrides?.typeEntry || "");
  const overrideMessageEntry = normalizeEntryName(overrides?.messageEntry || "");
  const overrideEmailEntry = normalizeEntryName(overrides?.emailEntry || "");

  if (overrideMessageEntry) {
    const bodyLines = [];
    if (!overrideTypeEntry) {
      bodyLines.push(`[${categoryLabel}]`);
    }
    bodyLines.push(trimmedMessage);
    if (!overrideEmailEntry && trimmedEmail) {
      bodyLines.push(`\nReply email: ${trimmedEmail}`);
    }
    if (input.pageUrl) {
      bodyLines.push(`Page: ${input.pageUrl}`);
    }
    params.set(overrideMessageEntry, bodyLines.join("\n"));
    if (overrideTypeEntry) {
      params.set(overrideTypeEntry, categoryLabel);
    }
    if (overrideEmailEntry && trimmedEmail) {
      params.set(overrideEmailEntry, trimmedEmail);
    }
    if (meta.emailCollectionType === 3 && trimmedEmail) {
      params.set("emailAddress", trimmedEmail);
    }
    return {
      params,
      mappedFieldCount: 1 + (overrideTypeEntry ? 1 : 0) + (overrideEmailEntry ? 1 : 0),
      missingRequiredEmail: meta.emailCollectionType === 3 && !trimmedEmail,
    };
  }

  const usedEntryIds = new Set<string>();

  const emailField = meta.fields.find(
    (f) => f.itemType === 0 && /email|e-mail|contact|reply/i.test(f.title),
  );
  if (emailField) {
    usedEntryIds.add(emailField.entryId);
  }

  const choiceFields = meta.fields.filter(
    (f) =>
      !usedEntryIds.has(f.entryId) &&
      (f.itemType === 2 || f.itemType === 3 || f.itemType === 4) &&
      f.choices.length > 0,
  );
  const typeField =
    choiceFields.find((f) => /type|category|topic|kind|reason|feedback/i.test(f.title)) ||
    choiceFields.find((f) =>
      f.choices.some((c) => {
        const lower = c.label.toLowerCase();
        return (
          CATEGORY_KEYWORDS.suggestion.some((kw) => lower.includes(kw)) ||
          CATEGORY_KEYWORDS.error.some((kw) => lower.includes(kw)) ||
          CATEGORY_KEYWORDS.other.some((kw) => lower.includes(kw))
        );
      }),
    ) ||
    choiceFields[0];

  if (typeField) {
    usedEntryIds.add(typeField.entryId);
  }

  const userNameField = meta.fields.find(
    (f) =>
      !usedEntryIds.has(f.entryId) &&
      f.itemType === 0 &&
      /^(user\s*name|name|user)$/i.test(f.title.trim()),
  );
  if (userNameField) {
    usedEntryIds.add(userNameField.entryId);
  }

  const pageUrlField = meta.fields.find(
    (f) =>
      !usedEntryIds.has(f.entryId) &&
      f.itemType === 0 &&
      /^(page(\s*url)?|url|path|route)$/i.test(f.title.trim()),
  );
  if (pageUrlField) {
    usedEntryIds.add(pageUrlField.entryId);
  }

  const textFields = meta.fields.filter(
    (f) => !usedEntryIds.has(f.entryId) && (f.itemType === 1 || f.itemType === 0),
  );
  const messageField =
    textFields.find(
      (f) =>
        f.itemType === 1 ||
        /message|detail|feedback|comment|describe|description|note|issue|suggestion|error/i.test(
          f.title,
        ),
    ) || textFields[0];

  if (messageField) {
    usedEntryIds.add(messageField.entryId);
  }

  let mappedFieldCount = 0;

  if (typeField) {
    const picked = pickChoiceForCategory(typeField.choices, input.category);
    if (picked) {
      params.set(`entry.${typeField.entryId}`, picked.value);
      if (picked.otherText) {
        params.set(`entry.${typeField.entryId}.other_option_response`, picked.otherText);
      }
      mappedFieldCount += 1;
    }
  }

  if (emailField) {
    if (trimmedEmail) {
      params.set(`entry.${emailField.entryId}`, trimmedEmail);
      mappedFieldCount += 1;
    } else if (emailField.required) {
      params.set(`entry.${emailField.entryId}`, "not-provided@yantra.local");
      mappedFieldCount += 1;
    }
  }

  if (meta.emailCollectionType === 3) {
    if (!trimmedEmail) {
      return { params, mappedFieldCount, missingRequiredEmail: true };
    }
    params.set("emailAddress", trimmedEmail);
  }

  if (userNameField && input.userName) {
    params.set(`entry.${userNameField.entryId}`, input.userName);
    mappedFieldCount += 1;
  }

  if (pageUrlField && input.pageUrl) {
    params.set(`entry.${pageUrlField.entryId}`, input.pageUrl);
    mappedFieldCount += 1;
  }

  if (messageField) {
    const parts: string[] = [];
    if (!typeField) {
      parts.push(`[${categoryLabel}]`);
    }
    parts.push(trimmedMessage);

    const extraMeta: string[] = [];
    if (!emailField && meta.emailCollectionType !== 3 && trimmedEmail) {
      extraMeta.push(`Email: ${trimmedEmail}`);
    }
    if (!userNameField && input.userName) {
      extraMeta.push(`User: ${input.userName}`);
    }
    if (!pageUrlField && input.pageUrl) {
      extraMeta.push(`Page: ${input.pageUrl}`);
    }
    if (extraMeta.length > 0) {
      parts.push(`\n---\n${extraMeta.join(" | ")}`);
    }

    params.set(`entry.${messageField.entryId}`, parts.join("\n"));
    mappedFieldCount += 1;
  }

  for (const field of meta.fields) {
    if (usedEntryIds.has(field.entryId) || !field.required) continue;
    if (field.choices.length > 0) {
      const first = field.choices.find((c) => !c.isOther && c.label);
      if (first) {
        params.set(`entry.${field.entryId}`, first.label);
      }
    } else if (field.itemType === 0 || field.itemType === 1) {
      params.set(`entry.${field.entryId}`, "N/A");
    }
  }

  return { params, mappedFieldCount, missingRequiredEmail: false };
}

export function validateFeedbackInput(
  body: Record<string, unknown>,
): { ok: true; data: FeedbackSubmissionInput } | { ok: false; error: string } {
  const category = normalizeFeedbackCategory(body.category ?? "suggestion");
  if (!category) {
    return { ok: false, error: "Please select a valid feedback category." };
  }
  const message = String(body.message || "").trim();
  if (message.length < 2) {
    return { ok: false, error: "Please enter a brief message before submitting." };
  }
  if (message.length > 5000) {
    return { ok: false, error: "Feedback message must be 5,000 characters or fewer." };
  }
  const rawPageUrl = String(body.pageUrl || "").trim();
  const pageUrl = rawPageUrl.startsWith("/") ? rawPageUrl.slice(0, 500) : "";
  return {
    ok: true,
    data: {
      category,
      message,
      pageUrl: pageUrl || undefined,
    },
  };
}

export async function submitFeedbackToGoogleForm(
  input: FeedbackSubmissionInput,
  overrides?: FeedbackEnvOverrides,
  fetchImpl: typeof fetch = fetch,
): Promise<FeedbackSubmitResult> {
  const { viewformUrl, formResponseUrl } = resolveFeedbackFormUrls(overrides?.formUrl);

  let meta: GoogleFormMetadata = {
    fields: [],
    emailCollectionType: 1,
    fvv: "1",
    fbzx: "",
    pageHistory: "0",
  };

  const hasExplicitMessageEntry = Boolean(String(overrides?.messageEntry || "").trim());
  if (!hasExplicitMessageEntry) {
    let viewRes: Response;
    try {
      viewRes = await fetchImpl(viewformUrl, {
        method: "GET",
        headers: { Accept: "text/html" },
        cache: "no-store",
      });
    } catch {
      return {
        ok: false,
        status: 502,
        code: "FORM_FETCH_FAILED",
        error: "Unable to reach the feedback service right now. Please try again shortly.",
      };
    }

    if (!viewRes.ok) {
      return {
        ok: false,
        status: 502,
        code: "FORM_FETCH_FAILED",
        error: "Unable to reach the feedback service right now. Please try again shortly.",
      };
    }

    const html = await viewRes.text();
    meta = parseGoogleFormHtml(html);

    if (meta.fields.length === 0) {
      return {
        ok: false,
        status: 503,
        code: "FORM_NO_FIELDS",
        error: "Feedback intake is currently being finalized. Please try again shortly.",
      };
    }
  }

  const { params, mappedFieldCount, missingRequiredEmail } = buildGoogleFormPayload(
    meta,
    input,
    overrides,
  );

  if (missingRequiredEmail) {
    return {
      ok: false,
      status: 400,
      code: "EMAIL_REQUIRED",
      error: "Please enter a reply email address so we can respond within 1 hour.",
    };
  }

  if (mappedFieldCount === 0) {
    return {
      ok: false,
      status: 503,
      code: "FORM_UNMAPPED_FIELDS",
      error: "Feedback intake is currently being finalized. Please try again shortly.",
    };
  }

  let submitRes: Response;
  try {
    submitRes = await fetchImpl(formResponseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });
  } catch {
    return {
      ok: false,
      status: 502,
      code: "FORM_SUBMIT_FAILED",
      error: "Unable to send feedback right now. Please try again shortly.",
    };
  }

  if (!submitRes.ok) {
    return {
      ok: false,
      status: 502,
      code: "FORM_SUBMIT_REJECTED",
      error: "Unable to record your feedback right now. Please try again shortly.",
    };
  }

  return { ok: true, status: 200 };
}
