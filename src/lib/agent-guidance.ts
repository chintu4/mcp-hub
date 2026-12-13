import { MCP_CATALOG } from "@/lib/catalog";
import type { McpCatalogTemplate, McpTool } from "@/types/mcp";

export type SkillTier = "low" | "weak" | "high" | "max";

export interface AgentGuidance {
  skillTier: SkillTier;
  tierReason: string;
  recommendedSkills: string[];
  suggestedTools: Array<{ tool: string; reason: string; arguments?: Record<string, unknown> }>;
  skillSuggestion?: string;
  nextAction?: { tool: string; arguments?: Record<string, unknown>; reason: string };
}

const COMPLEX_TASK_RE =
  /debug|migrate|deploy|refactor|multi|orchestrat|workflow|delete|drop|refund|payment|publish|write|create|update|patch/;

/**
 * Heuristic shared by the skill-tier logic and the routing tools so we only pay
 * for a skills.sh lookup when the task actually looks multi-step or state-changing.
 */
export function isComplexTaskText(text: string): boolean {
  return COMPLEX_TASK_RE.test(text.toLowerCase());
}

function extractSkillSearchQuery(raw?: string): string | undefined {
  const cleaned = (raw ?? "")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80)
    .trim();
  return cleaned.length >= 2 ? cleaned : undefined;
}

export function normalizeToolArguments(rawArgs: unknown): Record<string, unknown> {
  if (rawArgs === undefined || rawArgs === null || rawArgs === "") {
    return {};
  }
  if (typeof rawArgs === "string") {
    const trimmed = rawArgs.trim();
    if (!trimmed) return {};
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
    return {};
  }
  if (typeof rawArgs === "object" && !Array.isArray(rawArgs)) {
    return rawArgs as Record<string, unknown>;
  }
  return {};
}

export function findClosestTools(
  requestedName: string,
  availableTools: McpTool[],
  limit = 3,
): McpTool[] {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const needle = norm(requestedName);
  if (!needle) return availableTools.slice(0, limit);

  return [...availableTools]
    .map((tool) => {
      const candidate = norm(tool.name);
      const needleWords = requestedName
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(Boolean);
      const toolText = `${tool.name} ${tool.description ?? ""}`.toLowerCase();
      const score =
        candidate === needle
          ? 100
          : candidate.includes(needle) || needle.includes(candidate)
            ? 70
            : needleWords.reduce((acc, w) => (toolText.includes(w) ? acc + 15 : acc), 0);
      return { tool, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.tool);
}

export function routeCatalogTemplates(query: string, category?: string): McpCatalogTemplate[] {
  const q = query.trim().toLowerCase();
  const catFilter = category?.trim().toLowerCase();
  const tokens = q.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);

  return MCP_CATALOG.filter((item) => {
    if (catFilter && catFilter !== "all" && item.category.toLowerCase() !== catFilter) {
      return false;
    }
    if (!q) return true;
    const hay = `${item.slug} ${item.name} ${item.category} ${item.description}`.toLowerCase();
    return hay.includes(q) || tokens.some((t) => hay.includes(t));
  });
}

export function buildAgentGuidance(opts: {
  intent?: string;
  toolName?: string;
  errorText?: string;
  matchedTemplates?: McpCatalogTemplate[];
  hasConnectedUrl?: boolean;
  skillQuery?: string;
  hasSkillMatches?: boolean;
  skillSearchPerformed?: boolean;
}): AgentGuidance {
  const text = `${opts.intent ?? ""} ${opts.toolName ?? ""} ${opts.errorText ?? ""}`.toLowerCase();
  const isAuthError =
    /401|403|unauthorized|forbidden|bearer|oauth|token|credentials|authorization required|invalid[_ ]?api[_ ]?key/i.test(
      text,
    );
  const isFailure = Boolean(opts.errorText);
  const isComplex = isComplexTaskText(text);
  const isSimpleRead =
    !isFailure &&
    !isComplex &&
    /list|get|search|read|catalog|ping|inspect|discover|status/.test(text);

  let skillTier: SkillTier = "low";
  let tierReason = "Simple discovery or single-step read operation.";
  let recommendedSkills = ["fast-lookup", "schema-inspection"];

  if (isFailure && isAuthError) {
    skillTier = "high";
    tierReason =
      "Authentication or permission failure requires credential recovery or aggregator rerouting.";
    recommendedSkills = ["oauth-recovery", "aggregator-fallback"];
  } else if (isFailure) {
    skillTier = "max";
    tierReason =
      "Tool execution failed; escalate to full diagnostic reasoning, schema verification, and fallback routing.";
    recommendedSkills = ["investigate-first", "self-healing-retry", "aggregator-fallback"];
  } else if (isComplex) {
    skillTier = "high";
    tierReason =
      "Multi-step or state-mutating workflow requires careful parameter validation and verification.";
    recommendedSkills = ["safe-execution", "parameter-validation", "verify-and-stop"];
  } else if (isSimpleRead) {
    skillTier = "weak";
    tierReason = "Lightweight read/discovery call can use minimal reasoning effort.";
    recommendedSkills = ["direct-read"];
  }

  const suggestedTools: AgentGuidance["suggestedTools"] = [];
  const templates = opts.matchedTemplates ?? [];

  if (templates.length > 0) {
    const first = templates[0];
    suggestedTools.push({
      tool: "hub_connect_and_list_tools",
      reason: `Inspect tools on ${first.name} (${first.defaultUrl}).`,
      arguments: { url: first.defaultUrl, transport: first.transport },
    });
  }

  if (isFailure || !opts.hasConnectedUrl) {
    suggestedTools.push({
      tool: "hub_route_intent",
      reason:
        "Discover matching MCP servers, aggregators (Composio/Zapier/Pipedream), and skills for your goal.",
      arguments: { query: opts.intent || opts.toolName || "" },
    });
  }

  if (isFailure) {
    suggestedTools.push({
      tool: "hub_list_catalog",
      reason: "Fall back to an aggregator (Composio, Zapier, Pipedream) or alternate connector.",
      arguments: { category: "Aggregator" },
    });
  }

  let skillSuggestion: string | undefined;
  if (skillTier === "high" || skillTier === "max") {
    if (opts.hasSkillMatches) {
      skillSuggestion =
        "Optional: load a relevant match from skillsShMatches with hub_load_skill_sh (saveToWorkspace: false) and apply its guidelines while working.";
    } else if (opts.skillSearchPerformed) {
      skillSuggestion =
        "Optional: no relevant skills.sh matches were found for this task; continue with the recommended built-in skills.";
    } else {
      const skillQuery = extractSkillSearchQuery(opts.skillQuery || opts.intent || opts.toolName);
      suggestedTools.push({
        tool: "hub_search_skills_sh",
        reason:
          "Optional: search task-related SKILL.md playbooks and apply their guidelines while working to improve results.",
        ...(skillQuery ? { arguments: { query: skillQuery, limit: 5 } } : {}),
      });
      skillSuggestion =
        "Optional: check hub_search_skills_sh (then hub_load_skill_sh) for task-related guidelines to apply while working.";
    }
  }

  const nextAction = isFailure
    ? isAuthError
      ? {
          tool: "hub_list_catalog",
          arguments: { category: "Aggregator" },
          reason:
            "Provide valid Bearer/OAuth credentials or reroute through an authenticated aggregator.",
        }
      : {
          tool: "hub_connect_and_list_tools",
          reason: "Re-verify available remote tool names and input schemas before retrying.",
        }
    : templates[0]
      ? {
          tool: "hub_connect_and_list_tools",
          arguments: { url: templates[0].defaultUrl, transport: templates[0].transport },
          reason: `Connect to ${templates[0].name} to inspect its live tools.`,
        }
      : undefined;

  return {
    skillTier,
    tierReason,
    recommendedSkills,
    suggestedTools,
    ...(skillSuggestion ? { skillSuggestion } : {}),
    ...(nextAction ? { nextAction } : {}),
  };
}
