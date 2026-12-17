import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { SkillTier } from "@/lib/agent-guidance";

export interface SkillMcpAttachment {
  serverId?: string;
  slug?: string;
  url?: string;
  serverName?: string;
  toolNames?: string[];
}

interface AgentSkill {
  id: string;
  name: string;
  description: string;
  instructions: string;
  tier: SkillTier;
  attachedMcps: SkillMcpAttachment[];
  createdAt: number;
  updatedAt: number;
}

const DATA_FILE = process.env.MCP_HUB_DATA_DIR
  ? path.join(process.env.MCP_HUB_DATA_DIR, "skills.json")
  : path.join(process.cwd(), ".data", "skills.json");
/** Raised when a skill could not be persisted, so callers can report it. */
export class SkillStorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SkillStorageError";
  }
}

let memorySkills: AgentSkill[] = [];
let loadedFromDisk = false;
let warnedPersistFailure = false;
let opQueue: Promise<unknown> = Promise.resolve();

function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const result = opQueue.then(fn, fn);
  opQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

function urlsMatch(a?: string, b?: string): boolean {
  const left = (a || "").trim();
  const right = (b || "").trim();
  if (!left || !right) return false;
  try {
    return new URL(left).origin === new URL(right).origin;
  } catch {
    return left === right;
  }
}

function normalizeAttachments(raw: unknown): SkillMcpAttachment[] {
  if (!Array.isArray(raw)) return [];
  const out: SkillMcpAttachment[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const serverId = obj.serverId ? String(obj.serverId).trim() : undefined;
    const slug = obj.slug ? String(obj.slug).trim() : undefined;
    const url = obj.url ? String(obj.url).trim() : undefined;
    const serverName = obj.serverName ? String(obj.serverName).trim() : undefined;
    const toolNames = Array.isArray(obj.toolNames)
      ? obj.toolNames.map((t) => String(t).trim()).filter(Boolean)
      : [];
    if (serverId || slug || url || toolNames.length > 0) {
      out.push({ serverId, slug, url, serverName, toolNames });
    }
  }
  return out;
}

export function normalizeSkillTier(raw: unknown): SkillTier {
  const val = String(raw || "low")
    .trim()
    .toLowerCase();
  if (val === "weak" || val === "low" || val === "high" || val === "max") {
    return val;
  }
  return "low";
}

async function readSkills(): Promise<AgentSkill[]> {
  if (loadedFromDisk) return memorySkills;
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as AgentSkill[];
    if (Array.isArray(parsed)) {
      memorySkills = parsed;
    }
  } catch {
    // file does not exist yet or read-only filesystem
  }
  loadedFromDisk = true;
  return memorySkills;
}

async function persistSkills(next: AgentSkill[]): Promise<void> {
  const tmpFile = `${DATA_FILE}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  try {
    await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
    await fs.writeFile(tmpFile, JSON.stringify(next, null, 2), "utf8");
    await fs.rename(tmpFile, DATA_FILE);
    // Only adopt the new list once it is on disk, so a failed write cannot make
    // the in-memory copy disagree with what a restart will read.
    memorySkills = next;
    loadedFromDisk = true;
  } catch (err) {
    await fs.rm(tmpFile, { force: true }).catch(() => {});
    if (!warnedPersistFailure) {
      warnedPersistFailure = true;
      console.warn("[skills-store] Could not persist skills:", err);
    }
    throw new SkillStorageError(
      "Skills could not be saved because this deployment has no writable data directory. Use the Yantra worker gateway (TiDB) for persistent skills.",
    );
  }
}

export async function listSkills(): Promise<AgentSkill[]> {
  return readSkills();
}

export function upsertSkill(input: {
  id?: string;
  name: string;
  description?: string;
  instructions: string;
  tier?: SkillTier;
  attachedMcps?: SkillMcpAttachment[];
}): Promise<AgentSkill> {
  return withLock(async () => {
    const existing = await readSkills();
    const now = Date.now();
    const cleanName = input.name.trim();
    const idx = existing.findIndex(
      (s) => (input.id && s.id === input.id) || s.name.toLowerCase() === cleanName.toLowerCase(),
    );

    const skill: AgentSkill = {
      id:
        idx >= 0 ? existing[idx].id : input.id || `skill-${crypto.randomBytes(6).toString("hex")}`,
      name: cleanName,
      description: (input.description || "").trim(),
      instructions: input.instructions.trim(),
      tier: normalizeSkillTier(input.tier),
      attachedMcps: normalizeAttachments(input.attachedMcps),
      createdAt: idx >= 0 ? existing[idx].createdAt : now,
      updatedAt: now,
    };

    const next = idx >= 0 ? existing.map((s, i) => (i === idx ? skill : s)) : [skill, ...existing];
    await persistSkills(next);
    return skill;
  });
}

export function deleteSkill(idOrName: string): Promise<boolean> {
  return withLock(async () => {
    const needle = idOrName.trim().toLowerCase();
    const existing = await readSkills();
    const next = existing.filter(
      (s) => s.id.toLowerCase() !== needle && s.name.toLowerCase() !== needle,
    );
    if (next.length === existing.length) return false;
    await persistSkills(next);
    return true;
  });
}

export function matchSkillsForContext(
  skills: AgentSkill[],
  ctx: {
    serverId?: string;
    slug?: string;
    url?: string;
    toolName?: string;
    query?: string;
  },
): { attached: AgentSkill[]; independent: AgentSkill[] } {
  const targetUrl = (ctx.url || "").trim().toLowerCase();
  const targetServerId = (ctx.serverId || "").trim().toLowerCase();
  const targetSlug = (ctx.slug || "").trim().toLowerCase();
  const targetTool = (ctx.toolName || "").trim().toLowerCase();
  const queryTokens = (ctx.query || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);

  const attached: AgentSkill[] = [];
  const independent: AgentSkill[] = [];

  for (const skill of skills) {
    if (skill.attachedMcps.length === 0) {
      if (queryTokens.length === 0) {
        independent.push(skill);
      } else {
        const hay = `${skill.name} ${skill.description} ${skill.instructions}`.toLowerCase();
        if (queryTokens.some((tok) => hay.includes(tok))) {
          independent.push(skill);
        }
      }
      continue;
    }

    const matchesAttachment = skill.attachedMcps.some((att) => {
      const attServerMatch =
        (targetServerId && att.serverId?.toLowerCase() === targetServerId) ||
        (targetSlug && att.slug?.toLowerCase() === targetSlug) ||
        (targetUrl && att.url && urlsMatch(targetUrl, att.url));

      const attTools = (att.toolNames || []).map((t) => t.toLowerCase());
      const toolMatch =
        attTools.length === 0 || (targetTool ? attTools.includes(targetTool) : true);

      if (attServerMatch && toolMatch) return true;
      if (!att.serverId && !att.slug && !att.url && targetTool && attTools.includes(targetTool)) {
        return true;
      }
      return false;
    });

    if (matchesAttachment) {
      attached.push(skill);
    }
  }

  return { attached, independent };
}
