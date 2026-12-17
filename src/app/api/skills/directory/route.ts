import { type NextRequest, NextResponse } from "next/server";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { loadSkillsShMarkdown, searchSkillsSh } from "@/lib/skills-sh";

/**
 * GET /api/skills/directory?q=<query>&limit=<n>
 * Proxies skills.sh search so portal UI users and clients can browse/search skills.sh cleanly.
 */
export async function GET(req: NextRequest) {
  const rate = rateLimit(clientKey(req, "skills-directory"), 30, 60 * 1000);
  if (!rate.ok) return tooManyRequests(rate.retryAfter);

  const q = req.nextUrl.searchParams.get("q") || "";
  const limit = Number(req.nextUrl.searchParams.get("limit") || "12");
  try {
    const data = await searchSkillsSh(q, limit);
    return NextResponse.json({ ok: true, ...data }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to search skills.sh directory",
      },
      { status: 502 },
    );
  }
}

/**
 * POST /api/skills/directory
 * Body: { source: "owner/repo", skillId: "skill-name" }
 * Resolves and returns the raw SKILL.md markdown and parsed instructions on demand.
 */
export async function POST(req: NextRequest) {
  const rate = rateLimit(clientKey(req, "skills-directory-load"), 20, 60 * 1000);
  if (!rate.ok) return tooManyRequests(rate.retryAfter);

  try {
    const body = (await req.json()) as { source?: string; skillId?: string };
    const source = String(body?.source || "").trim();
    const skillId = String(body?.skillId || "").trim();
    if (!source || !skillId) {
      return NextResponse.json(
        { ok: false, error: "Both source ('owner/repo') and skillId are required." },
        { status: 400 },
      );
    }
    const skill = await loadSkillsShMarkdown(source, skillId);
    return NextResponse.json({ ok: true, skill }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to load SKILL.md",
      },
      { status: 502 },
    );
  }
}
