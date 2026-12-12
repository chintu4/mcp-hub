export interface SkillsShEntry {
  id: string;
  source: string;
  skillId: string;
  name: string;
  installs: number;
  cliCommand: string;
  skillsShUrl: string;
}

export interface LoadedSkillsShResult {
  source: string;
  skillId: string;
  name: string;
  description: string;
  rawUrl: string;
  cliCommand: string;
  markdown: string;
  instructions: string;
}

const SOURCE_RE = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/;
const SKILL_ID_RE = /^[a-zA-Z0-9_.-]+$/;

function parseSkillFrontmatter(markdown: string): {
  name?: string;
  description?: string;
  body: string;
} {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { body: markdown.trim() };
  }
  const yaml = match[1];
  const body = match[2].trim();
  const nameMatch = yaml.match(/^name:\s*["']?(.+?)["']?\s*$/m);
  const descMatch = yaml.match(/^description:\s*["']?(.+?)["']?\s*$/m);
  return {
    name: nameMatch?.[1]?.trim(),
    description: descMatch?.[1]?.trim(),
    body,
  };
}

function normalizeRegistryEntry(raw: Record<string, unknown>): SkillsShEntry | null {
  const source = String(raw.source || "").trim();
  const skillId = String(raw.skillId || raw.slug || raw.name || "").trim();
  const name = String(raw.name || skillId).trim();
  if (!SOURCE_RE.test(source) || !skillId) return null;
  const id = String(raw.id || `${source}/${skillId}`);
  const installs = Number(raw.installs ?? 0) || 0;
  return {
    id,
    source,
    skillId,
    name,
    installs,
    cliCommand: `npx skills add ${source} --skill ${skillId}`,
    skillsShUrl: `https://skills.sh/${source}/${skillId}`,
  };
}

/**
 * Searches the skills.sh directory. Uses authenticated `/api/v1/skills` endpoints when
 * `SKILLS_SH_TOKEN` or `VERCEL_OIDC_TOKEN` is configured, otherwise uses the public
 * `/api/search` endpoint (defaulting short/empty queries to `"skill"`).
 */
export async function searchSkillsSh(
  rawQuery: string,
  limit = 12,
): Promise<{ query: string; searchType: string; skills: SkillsShEntry[] }> {
  const clampedLimit = Math.min(Math.max(Number(limit) || 12, 1), 50);
  const trimmed = rawQuery.trim();
  const token = (process.env.SKILLS_SH_TOKEN || process.env.VERCEL_OIDC_TOKEN || "").trim();

  if (token) {
    const v1Url = trimmed
      ? `https://skills.sh/api/v1/skills/search?q=${encodeURIComponent(trimmed)}&limit=${clampedLimit}`
      : `https://skills.sh/api/v1/skills?limit=${clampedLimit}`;
    const res = await fetch(v1Url, {
      headers: {
        Authorization: `Bearer ${token}`,
        "User-Agent": "vidhak-yantra-mcp-hub",
      },
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as {
        skills?: Record<string, unknown>[];
        searchType?: string;
      };
      const skills = (data.skills ?? [])
        .map(normalizeRegistryEntry)
        .filter((x): x is SkillsShEntry => x !== null);
      return {
        query: trimmed || "popular",
        searchType: data.searchType || (trimmed ? "v1-search" : "leaderboard"),
        skills,
      };
    }
  }

  const effectiveQuery = trimmed.length >= 2 ? trimmed : "skill";
  const url = `https://skills.sh/api/search?q=${encodeURIComponent(effectiveQuery)}&limit=${clampedLimit}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "vidhak-yantra-mcp-hub" },
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`skills.sh search returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    skills?: Record<string, unknown>[];
    searchType?: string;
  };
  const skills = (data.skills ?? [])
    .map(normalizeRegistryEntry)
    .filter((x): x is SkillsShEntry => x !== null);

  return {
    query: effectiveQuery,
    searchType: data.searchType || "fuzzy",
    skills,
  };
}

/**
 * Fetches a skill's raw `SKILL.md` from GitHub (`owner/repo`) on demand, checking common
 * skill directory paths first and falling back to the GitHub Trees API if a repo uses
 * a custom layout (such as `skills/react-best-practices/SKILL.md`).
 */
export async function loadSkillsShMarkdown(
  rawSource: string,
  rawSkillId: string,
): Promise<LoadedSkillsShResult> {
  const source = rawSource.trim();
  const skillId = rawSkillId.trim();
  if (!SOURCE_RE.test(source)) {
    throw new Error("source must be in 'owner/repo' format");
  }
  if (!SKILL_ID_RE.test(skillId)) {
    throw new Error("skillId contains invalid characters");
  }

  const candidatePaths = [
    `skills/${skillId}/SKILL.md`,
    `${skillId}/SKILL.md`,
    `.agents/skills/${skillId}/SKILL.md`,
    `.claude/skills/${skillId}/SKILL.md`,
    "SKILL.md",
  ];

  let resolvedRawUrl: string | null = null;
  let markdown = "";

  for (const branch of ["main", "master"]) {
    for (const filePath of candidatePaths) {
      const url = `https://raw.githubusercontent.com/${source}/${branch}/${filePath}`;
      const res = await fetch(url, {
        headers: { "User-Agent": "vidhak-yantra-mcp-hub" },
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        const text = await res.text();
        if (text.trim()) {
          resolvedRawUrl = url;
          markdown = text;
          break;
        }
      }
    }
    if (resolvedRawUrl) break;
  }

  if (!resolvedRawUrl) {
    const treeRes = await fetch(
      `https://api.github.com/repos/${source}/git/trees/HEAD?recursive=1`,
      {
        headers: { "User-Agent": "vidhak-yantra-mcp-hub" },
        signal: AbortSignal.timeout(10000),
      },
    );
    if (treeRes.ok) {
      const treeData = (await treeRes.json()) as {
        tree?: Array<{ path?: string; type?: string }>;
      };
      const skillFiles = (treeData.tree ?? [])
        .map((n) => n.path || "")
        .filter((p) => p.endsWith("SKILL.md"));

      const lowerId = skillId.toLowerCase();
      const sorted = skillFiles.toSorted((a, b) => {
        const aScore = a.toLowerCase().includes(lowerId)
          ? 2
          : lowerId.includes((a.split("/").slice(-2, -1)[0] || "").toLowerCase())
            ? 1
            : 0;
        const bScore = b.toLowerCase().includes(lowerId)
          ? 2
          : lowerId.includes((b.split("/").slice(-2, -1)[0] || "").toLowerCase())
            ? 1
            : 0;
        return bScore - aScore;
      });

      for (const filePath of sorted.slice(0, 6)) {
        const rawUrl = `https://raw.githubusercontent.com/${source}/HEAD/${filePath}`;
        const res = await fetch(rawUrl, {
          headers: { "User-Agent": "vidhak-yantra-mcp-hub" },
          signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) continue;
        const text = await res.text();
        if (!text.trim()) continue;
        const fm = parseSkillFrontmatter(text);
        const dirSlug = (filePath.split("/").slice(-2, -1)[0] || "").toLowerCase();
        if (
          fm.name?.toLowerCase() === lowerId ||
          dirSlug === lowerId ||
          lowerId.endsWith(dirSlug) ||
          sorted.length === 1
        ) {
          resolvedRawUrl = rawUrl;
          markdown = text;
          break;
        }
      }
    }
  }

  if (!resolvedRawUrl || !markdown) {
    throw new Error(`Could not locate SKILL.md for ${source}/${skillId} on GitHub`);
  }

  const parsed = parseSkillFrontmatter(markdown);
  return {
    source,
    skillId,
    name: parsed.name || skillId,
    description: parsed.description || "",
    rawUrl: resolvedRawUrl,
    cliCommand: `npx skills add ${source} --skill ${skillId}`,
    markdown,
    instructions: parsed.body || markdown,
  };
}
