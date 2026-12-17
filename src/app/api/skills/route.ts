import { type NextRequest, NextResponse } from "next/server";
import { timingSafeEqualStr, verifyPayload } from "@/lib/oauth";
import {
  deleteSkill,
  listSkills,
  normalizeSkillTier,
  type SkillMcpAttachment,
  SkillStorageError,
  upsertSkill,
} from "@/lib/skills-store";

function isAuthorized(req: NextRequest): boolean {
  const accessKey = process.env.MCP_HUB_ACCESS_KEY?.trim();
  const providedKey = req.headers.get("x-hub-access-key")?.trim() || "";
  if (accessKey && providedKey && timingSafeEqualStr(providedKey, accessKey)) {
    return true;
  }
  const auth = req.headers.get("authorization") || "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (bearer) {
    const payload = verifyPayload<{ type?: string; exp?: number }>(bearer);
    if (payload?.type === "access_token") return true;
  }
  return process.env.NODE_ENV !== "production";
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const skills = await listSkills();
  return NextResponse.json({ ok: true, skills });
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await req.json()) as {
      id?: string;
      name?: string;
      description?: string;
      instructions?: string;
      tier?: string;
      attachedMcps?: SkillMcpAttachment[];
    };
    const name = String(body.name || "").trim();
    const instructions = String(body.instructions || "").trim();
    if (!name || !instructions) {
      return NextResponse.json(
        { ok: false, error: "Skill name and instructions are required." },
        { status: 400 },
      );
    }
    const skill = await upsertSkill({
      id: body.id,
      name,
      description: body.description,
      instructions,
      tier: normalizeSkillTier(body.tier),
      attachedMcps: Array.isArray(body.attachedMcps) ? body.attachedMcps : [],
    });
    return NextResponse.json({ ok: true, skill });
  } catch (err) {
    if (err instanceof SkillStorageError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 503 });
    }
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to save skill" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const id = req.nextUrl.searchParams.get("id") || "";
  if (!id) {
    return NextResponse.json({ ok: false, error: "Skill id is required" }, { status: 400 });
  }
  try {
    const deleted = await deleteSkill(id);
    return NextResponse.json({ ok: true, deleted });
  } catch (err) {
    if (err instanceof SkillStorageError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 503 });
    }
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to delete skill" },
      { status: 500 },
    );
  }
}
