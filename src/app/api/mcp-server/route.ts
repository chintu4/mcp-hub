import { type NextRequest, NextResponse } from "next/server";
import {
  buildAgentGuidance,
  findClosestTools,
  isComplexTaskText,
  normalizeToolArguments,
  routeCatalogTemplates,
} from "@/lib/agent-guidance";
import { callMcpToolWithSession, connectMcpServer, disconnectMcpServer } from "@/lib/mcp-client";
import { getOrigin, timingSafeEqualStr, verifyPayload } from "@/lib/oauth";
import { loadSkillsShMarkdown, searchSkillsSh } from "@/lib/skills-sh";
import {
  deleteSkill,
  listSkills,
  matchSkillsForContext,
  normalizeSkillTier,
  type SkillMcpAttachment,
  upsertSkill,
} from "@/lib/skills-store";
import { assertSafeRemoteUrl, UnsafeUrlError } from "@/lib/url-safety";

interface JsonRpcRequest {
  jsonrpc: string;
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

/** Upper bound on a JSON-RPC batch, so one request cannot fan out without limit. */
const MAX_BATCH_SIZE = 20;

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Mcp-Session-Id, MCP-Protocol-Version",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

const HUB_INSTRUCTIONS =
  "MCP Hub Gateway: Use `hub_route_intent` first to discover matching MCP servers, aggregators (Composio, Zapier, Pipedream), and recommended skill tiers (`low`, `weak`, `high`, `max`). Use `hub_connect_and_list_tools` to inspect a server's tools, and `hub_call_remote_tool` to execute a tool. For multi-step, unfamiliar, or specialized tasks, consider calling `hub_search_skills_sh` (then `hub_load_skill_sh` on relevant matches) to apply task-related SKILL.md guidelines while working for better results. If any tool returns `isError: true`, follow `_agentGuidance.nextAction` and `suggestedTools` to self-heal without stopping.";

const HUB_TOOLS = [
  {
    name: "hub_route_intent",
    description:
      "Self-routing and skill recommender: given a task or intent query, returns matching MCP connectors/aggregators, relevant saved and skills.sh skills, recommended skill tiers (low, weak, high, max), and the next tool call to take.",
    inputSchema: {
      type: "object",
      required: ["query"],
      properties: {
        query: {
          type: "string",
          description:
            "Task description or service/tool keyword (e.g. 'github issue', 'slack', 'sql')",
        },
        category: {
          type: "string",
          description:
            "Optional catalog category filter (Aggregator, Developer, Cloud, Databases, Social, Productivity, AI, Payments)",
        },
      },
    },
  },
  {
    name: "hub_list_catalog",
    description:
      "List available MCP integration templates in the MCP Hub (including Composio, Zapier, Pipedream, GitHub, Linear, Notion, Cloudflare). Supports optional query/category filtering.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Optional search keyword" },
        category: { type: "string", description: "Optional category filter" },
      },
    },
  },
  {
    name: "hub_connect_and_list_tools",
    description:
      "Connect to a remote MCP server URL (with automatic /mcp path and streamable-http/sse self-healing) and return its server info, tools, resources, and prompts.",
    inputSchema: {
      type: "object",
      required: ["url"],
      properties: {
        url: {
          type: "string",
          description: "Remote MCP endpoint URL (http:// or https://)",
        },
        transport: {
          type: "string",
          enum: ["streamable-http", "sse"],
          description: "MCP transport (streamable-http or sse)",
        },
        bearerToken: {
          type: "string",
          description: "Optional Bearer token for authentication",
        },
      },
    },
  },
  {
    name: "hub_call_remote_tool",
    description:
      "Invoke a tool on a remote MCP server through the MCP Hub gateway (auto-initializes sessions and provides self-healing guidance on errors).",
    inputSchema: {
      type: "object",
      required: ["url", "toolName"],
      properties: {
        url: { type: "string", description: "Remote MCP endpoint URL" },
        toolName: { type: "string", description: "Name of the tool to invoke" },
        arguments: { type: "object", description: "JSON arguments for the tool" },
        transport: {
          type: "string",
          enum: ["streamable-http", "sse"],
          description: "MCP transport (streamable-http or sse)",
        },
        sessionId: {
          type: "string",
          description: "Optional Mcp-Session-Id from a prior connect call",
        },
        bearerToken: {
          type: "string",
          description: "Optional Bearer token for authentication",
        },
      },
    },
  },
  {
    name: "hub_add_skill",
    description:
      "Create or update an agent skill. Can be attached to one or multiple MCP servers/tools (so it is automatically suggested when that MCP or tool is called) OR saved independently without attaching to any MCP.",
    inputSchema: {
      type: "object",
      required: ["name", "instructions"],
      properties: {
        name: { type: "string", description: "Skill name (e.g. 'Safe Deploy Checklist')" },
        description: { type: "string", description: "Short summary of when to use this skill" },
        instructions: {
          type: "string",
          description: "Step-by-step skill instructions for the agent",
        },
        tier: {
          type: "string",
          enum: ["low", "weak", "high", "max"],
          description: "Recommended reasoning/skill tier (default: low)",
        },
        attachedMcps: {
          type: "array",
          description:
            "Optional list of MCP servers/tools to attach this skill to ({ serverId?, slug?, url?, serverName?, toolNames?: string[] }). Omit or leave empty for an independent standalone skill.",
          items: {
            type: "object",
            properties: {
              serverId: { type: "string" },
              slug: { type: "string" },
              url: { type: "string" },
              serverName: { type: "string" },
              toolNames: { type: "array", items: { type: "string" } },
            },
          },
        },
      },
    },
  },
  {
    name: "hub_list_skills",
    description:
      "List custom agent skills (attached to MCP servers/tools or standalone/independent). Supports optional filtering by url, toolName, or standaloneOnly.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "Optional MCP URL filter" },
        toolName: { type: "string", description: "Optional MCP tool name filter" },
        query: { type: "string", description: "Optional keyword search" },
        standaloneOnly: {
          type: "boolean",
          description: "Return only unattached independent skills",
        },
      },
    },
  },
  {
    name: "hub_remove_skill",
    description: "Delete a saved skill by id or name.",
    inputSchema: {
      type: "object",
      required: ["idOrName"],
      properties: {
        idOrName: { type: "string", description: "Skill ID or exact name" },
      },
    },
  },
  {
    name: "hub_search_skills_sh",
    description:
      "Search the public skills.sh directory (thousands of community & official SKILL.md playbooks). Useful for multi-step, unfamiliar, or specialized tasks: load relevant matches with hub_load_skill_sh and apply their guidelines while working. Returns compact results (source, skillId, installs, cliCommand).",
    inputSchema: {
      type: "object",
      required: ["query"],
      properties: {
        query: {
          type: "string",
          description: "Search query (e.g. 'react best practices', 'supabase', 'playwright')",
        },
        limit: {
          type: "integer",
          description: "Maximum number of results to return (default 10, max 50)",
        },
      },
    },
  },
  {
    name: "hub_load_skill_sh",
    description:
      "Load the full SKILL.md instructions for a skills.sh skill on demand from GitHub (source='owner/repo', skillId='...'), and optionally save it into Yantra's saved skills.",
    inputSchema: {
      type: "object",
      required: ["source", "skillId"],
      properties: {
        source: { type: "string", description: "GitHub repository in 'owner/repo' format" },
        skillId: { type: "string", description: "Skill ID / slug from hub_search_skills_sh" },
        saveToWorkspace: {
          type: "boolean",
          description: "If true, also persist this skill into Yantra saved skills",
        },
        tier: {
          type: "string",
          enum: ["low", "weak", "high", "max"],
          description: "Optional skill tier when saveToWorkspace=true (default: low)",
        },
      },
    },
  },
];

function unauthorizedResponse(req: NextRequest) {
  const origin = getOrigin(req);
  return NextResponse.json(
    { error: "unauthorized", error_description: "Valid Bearer token required" },
    {
      status: 401,
      headers: {
        ...CORS_HEADERS,
        "WWW-Authenticate": `Bearer realm="mcp-hub", resource_metadata="${origin}/.well-known/oauth-protected-resource"`,
      },
    },
  );
}

function isAuthorized(req: NextRequest): boolean {
  const staticKey = process.env.MCP_HUB_ACCESS_KEY?.trim();
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";

  if (!token) return false;
  if (staticKey && timingSafeEqualStr(token, staticKey)) return true;

  const payload = verifyPayload<{ type?: string; exp?: number }>(token);
  return payload?.type === "access_token";
}

function buildRpcSuccess(id: string | number | null | undefined, result: unknown) {
  return { jsonrpc: "2.0", id: id ?? null, result };
}

function buildRpcError(id: string | number | null | undefined, code: number, message: string) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

function jsonRpcError(
  id: string | number | null | undefined,
  code: number,
  message: string,
  status = 400,
) {
  return NextResponse.json(buildRpcError(id, code, message), { status, headers: CORS_HEADERS });
}

async function handleSingleRpc(
  req: NextRequest,
  body: JsonRpcRequest,
): Promise<{
  payload: Record<string, unknown> | null;
  status: number;
  headers?: Record<string, string>;
}> {
  const { id, method, params } = body;

  if (method === "initialize") {
    const sessionId = req.headers.get("mcp-session-id") || crypto.randomUUID();
    return {
      status: 200,
      headers: { "Mcp-Session-Id": sessionId },
      payload: buildRpcSuccess(id, {
        protocolVersion: "2025-03-26",
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "mcp-hub", version: "0.1.0" },
        instructions: HUB_INSTRUCTIONS,
      }),
    };
  }

  if (method === "notifications/initialized") {
    return { status: 202, payload: null };
  }

  if (method === "ping") {
    return { status: 200, payload: buildRpcSuccess(id, {}) };
  }

  if (method === "tools/list") {
    return { status: 200, payload: buildRpcSuccess(id, { tools: HUB_TOOLS }) };
  }

  if (method === "tools/call") {
    const toolName = String(params?.name ?? "").trim();
    const args = normalizeToolArguments(params?.arguments);

    if (toolName === "hub_add_skill") {
      const name = String(args.name ?? "").trim();
      const instructions = String(args.instructions ?? "").trim();
      if (!name || !instructions) {
        return {
          status: 200,
          payload: buildRpcSuccess(id, {
            isError: true,
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  ok: false,
                  error: "Skill name and instructions are required.",
                }),
              },
            ],
          }),
        };
      }
      const attachedMcps: SkillMcpAttachment[] = Array.isArray(args.attachedMcps)
        ? (args.attachedMcps as SkillMcpAttachment[])
        : args.url || args.slug || args.serverId || Array.isArray(args.toolNames)
          ? [
              {
                serverId: args.serverId ? String(args.serverId) : undefined,
                slug: args.slug ? String(args.slug) : undefined,
                url: args.url ? String(args.url) : undefined,
                toolNames: Array.isArray(args.toolNames)
                  ? args.toolNames.map((t) => String(t))
                  : undefined,
              },
            ]
          : [];
      const skill = await upsertSkill({
        id: args.id ? String(args.id) : undefined,
        name,
        description: args.description ? String(args.description) : "",
        instructions,
        tier: normalizeSkillTier(args.tier),
        attachedMcps,
      });
      return {
        status: 200,
        payload: buildRpcSuccess(id, {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  saved: true,
                  independent: skill.attachedMcps.length === 0,
                  skill,
                },
                null,
                2,
              ),
            },
          ],
        }),
      };
    }

    if (toolName === "hub_list_skills") {
      const all = await listSkills();
      const standaloneOnly = args.standaloneOnly === true;
      const filtered = standaloneOnly
        ? all.filter((s) => s.attachedMcps.length === 0)
        : args.url || args.toolName || args.query
          ? (() => {
              const matched = matchSkillsForContext(all, {
                url: args.url ? String(args.url) : undefined,
                toolName: args.toolName ? String(args.toolName) : undefined,
                query: args.query ? String(args.query) : undefined,
              });
              return [...matched.attached, ...matched.independent];
            })()
          : all;
      return {
        status: 200,
        payload: buildRpcSuccess(id, {
          content: [
            {
              type: "text",
              text: JSON.stringify({ count: filtered.length, skills: filtered }, null, 2),
            },
          ],
        }),
      };
    }

    if (toolName === "hub_remove_skill") {
      const idOrName = String(args.idOrName ?? "").trim();
      if (!idOrName) {
        return {
          status: 200,
          payload: buildRpcSuccess(id, {
            isError: true,
            content: [
              { type: "text", text: JSON.stringify({ ok: false, error: "idOrName is required" }) },
            ],
          }),
        };
      }
      const removed = await deleteSkill(idOrName);
      return {
        status: 200,
        payload: buildRpcSuccess(id, {
          content: [{ type: "text", text: JSON.stringify({ removed, idOrName }, null, 2) }],
        }),
      };
    }

    if (toolName === "hub_search_skills_sh") {
      const query = String(args.query ?? "").trim();
      const limit = Number(args.limit ?? 10) || 10;
      try {
        const result = await searchSkillsSh(query, limit);
        return {
          status: 200,
          payload: buildRpcSuccess(id, {
            content: [
              {
                type: "text",
                text: JSON.stringify(
                  {
                    ok: true,
                    ...result,
                    nextStep:
                      "Call `hub_load_skill_sh` with `source` and `skillId` to fetch the full SKILL.md instructions.",
                  },
                  null,
                  2,
                ),
              },
            ],
          }),
        };
      } catch (err) {
        return {
          status: 200,
          payload: buildRpcSuccess(id, {
            isError: true,
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  ok: false,
                  error: err instanceof Error ? err.message : "Failed to search skills.sh",
                }),
              },
            ],
          }),
        };
      }
    }

    if (toolName === "hub_load_skill_sh") {
      const source = String(args.source ?? "").trim();
      const skillId = String(args.skillId ?? "").trim();
      try {
        const loaded = await loadSkillsShMarkdown(source, skillId);
        let savedSkill: unknown = null;
        if (args.saveToWorkspace === true) {
          savedSkill = await upsertSkill({
            name: loaded.name,
            description: loaded.description || `Imported from skills.sh (${source}/${skillId})`,
            instructions: loaded.instructions,
            tier: normalizeSkillTier(args.tier),
            attachedMcps: [],
          });
        }
        return {
          status: 200,
          payload: buildRpcSuccess(id, {
            content: [
              {
                type: "text",
                text: JSON.stringify(
                  {
                    ok: true,
                    ...loaded,
                    ...(savedSkill ? { savedSkill } : {}),
                  },
                  null,
                  2,
                ),
              },
            ],
          }),
        };
      } catch (err) {
        return {
          status: 200,
          payload: buildRpcSuccess(id, {
            isError: true,
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  ok: false,
                  error: err instanceof Error ? err.message : "Failed to load SKILL.md",
                }),
              },
            ],
          }),
        };
      }
    }

    if (toolName === "hub_route_intent") {
      const query = String(args.query ?? "");
      const category = args.category ? String(args.category) : undefined;
      const matches = routeCatalogTemplates(query, category).slice(0, 8);
      const aggregators = routeCatalogTemplates("", "Aggregator");
      const allSkills = await listSkills();
      const matchedSkills = matchSkillsForContext(allSkills, { query });
      const shouldSearchSkills = isComplexTaskText(query) && query.trim().length >= 2;
      const registrySkills = shouldSearchSkills
        ? await searchSkillsSh(query, 5)
            .then((r) => r.skills)
            .catch(() => [])
        : [];
      const guidance = buildAgentGuidance({
        intent: query,
        toolName,
        matchedTemplates: matches.length > 0 ? matches : aggregators,
        hasSkillMatches: registrySkills.length > 0,
        skillSearchPerformed: shouldSearchSkills,
      });
      return {
        status: 200,
        payload: buildRpcSuccess(id, {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  query,
                  matchedServers: matches,
                  aggregatorFallbacks: aggregators.map((a) => ({
                    slug: a.slug,
                    name: a.name,
                    defaultUrl: a.defaultUrl,
                    authHint: a.authHint,
                  })),
                  matchedSkills: [...matchedSkills.attached, ...matchedSkills.independent],
                  skillsShMatches: registrySkills,
                  _agentGuidance: guidance,
                },
                null,
                2,
              ),
            },
          ],
        }),
      };
    }

    if (toolName === "hub_list_catalog") {
      const query = String(args.query ?? "");
      const category = args.category ? String(args.category) : undefined;
      const items = routeCatalogTemplates(query, category);
      const guidance = buildAgentGuidance({
        intent: query || "catalog",
        toolName,
        matchedTemplates: items.slice(0, 3),
      });
      return {
        status: 200,
        payload: buildRpcSuccess(id, {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                { count: items.length, servers: items, _agentGuidance: guidance },
                null,
                2,
              ),
            },
          ],
        }),
      };
    }

    if (toolName === "hub_connect_and_list_tools") {
      const rawUrl = String(args.url ?? "").trim();
      try {
        const safeUrl = await assertSafeRemoteUrl(rawUrl);
        const transport = args.transport === "sse" ? "sse" : "streamable-http";
        const bearerToken = args.bearerToken ? String(args.bearerToken) : undefined;
        const info = await connectMcpServer({
          url: safeUrl.toString(),
          transport,
          authType: bearerToken ? "bearer" : "none",
          bearerToken,
        });
        // Discovery sessions are not reused by this tool; close them so remote servers do not accumulate sessions.
        if (info.sessionId) {
          await disconnectMcpServer({
            url: safeUrl.toString(),
            transport,
            authType: bearerToken ? "bearer" : "none",
            bearerToken,
            sessionId: info.sessionId,
          }).catch(() => ({ terminated: false }));
        }
        const publicInfo = { ...info };
        delete publicInfo.sessionId;
        const allSkills = await listSkills();
        const skillMatches = matchSkillsForContext(allSkills, { url: safeUrl.toString() });
        const guidance = buildAgentGuidance({
          intent: `connected ${info.tools.length} tools`,
          toolName,
          hasConnectedUrl: true,
        });
        return {
          status: 200,
          payload: buildRpcSuccess(id, {
            content: [
              {
                type: "text",
                text: JSON.stringify(
                  {
                    ...publicInfo,
                    ...(skillMatches.attached.length > 0
                      ? { _attachedSkills: skillMatches.attached }
                      : {
                          _skillSuggestion:
                            "Optional: for multi-step or specialized tasks with this server, call hub_search_skills_sh, then hub_load_skill_sh on relevant matches, and apply their SKILL.md guidelines while working.",
                        }),
                    _agentGuidance: guidance,
                  },
                  null,
                  2,
                ),
              },
            ],
          }),
        };
      } catch (err) {
        if (err instanceof UnsafeUrlError) {
          return { status: err.status, payload: buildRpcError(id, -32602, err.message) };
        }
        const message =
          err instanceof Error ? err.message : "Failed to connect to remote MCP server";
        const guidance = buildAgentGuidance({
          intent: rawUrl,
          toolName,
          errorText: message,
          matchedTemplates: routeCatalogTemplates(rawUrl),
        });
        return {
          status: 200,
          payload: buildRpcSuccess(id, {
            isError: true,
            content: [
              {
                type: "text",
                text: JSON.stringify(
                  { ok: false, error: message, _agentGuidance: guidance },
                  null,
                  2,
                ),
              },
            ],
          }),
        };
      }
    }

    if (toolName === "hub_call_remote_tool") {
      const rawUrl = String(args.url ?? "").trim();
      const remoteTool = String(args.toolName ?? "").trim();
      const remoteArgs = normalizeToolArguments(args.arguments);
      const transport = args.transport === "sse" ? "sse" : "streamable-http";
      const sessionId = args.sessionId ? String(args.sessionId) : undefined;
      const bearerToken = args.bearerToken ? String(args.bearerToken) : undefined;

      try {
        const safeUrl = await assertSafeRemoteUrl(rawUrl);
        if (!remoteTool) {
          throw new Error("toolName is required");
        }
        const { data: res, sessionId: resolvedSessionId } = await callMcpToolWithSession(
          {
            url: safeUrl.toString(),
            transport,
            authType: bearerToken ? "bearer" : "none",
            bearerToken,
            sessionId,
          },
          remoteTool,
          remoteArgs,
        );
        const allSkills = await listSkills();
        const skillMatches = matchSkillsForContext(allSkills, {
          url: safeUrl.toString(),
          toolName: remoteTool,
          query: remoteTool,
        });
        return {
          status: 200,
          payload: buildRpcSuccess(id, {
            content: [
              {
                type: "text",
                text: JSON.stringify(
                  {
                    result: res,
                    ...(resolvedSessionId ? { sessionId: resolvedSessionId } : {}),
                    ...(skillMatches.attached.length > 0
                      ? { _attachedSkills: skillMatches.attached }
                      : {}),
                    ...(skillMatches.independent.length > 0
                      ? { _suggestedIndependentSkills: skillMatches.independent }
                      : {}),
                  },
                  null,
                  2,
                ),
              },
            ],
          }),
        };
      } catch (err) {
        if (err instanceof UnsafeUrlError) {
          return { status: err.status, payload: buildRpcError(id, -32602, err.message) };
        }
        const message = err instanceof Error ? err.message : "Failed to call remote MCP tool";
        let closestTools: Array<{ name: string; description?: string }> = [];
        if (rawUrl && /unknown|not found|invalid.*tool|-32601|-32602/i.test(message)) {
          try {
            const safeUrl = await assertSafeRemoteUrl(rawUrl);
            const info = await connectMcpServer({
              url: safeUrl.toString(),
              transport,
              authType: bearerToken ? "bearer" : "none",
              bearerToken,
            });
            closestTools = findClosestTools(remoteTool, info.tools).map((t) => ({
              name: t.name,
              description: t.description,
            }));
          } catch {
            // ignore discovery failure during error enrichment
          }
        }
        const guidance = buildAgentGuidance({
          intent: `${remoteTool} ${rawUrl}`,
          toolName,
          errorText: message,
          hasConnectedUrl: Boolean(rawUrl),
          skillQuery: remoteTool,
        });
        return {
          status: 200,
          payload: buildRpcSuccess(id, {
            isError: true,
            content: [
              {
                type: "text",
                text: JSON.stringify(
                  {
                    ok: false,
                    error: message,
                    ...(closestTools.length > 0 ? { closestTools } : {}),
                    _agentGuidance: guidance,
                  },
                  null,
                  2,
                ),
              },
            ],
          }),
        };
      }
    }

    return { status: 404, payload: buildRpcError(id, -32601, `Unknown tool: ${toolName}`) };
  }

  return { status: 404, payload: buildRpcError(id, -32601, `Method not found: ${method}`) };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) return unauthorizedResponse(req);
  return NextResponse.json(
    {
      name: "mcp-hub",
      protocol: "MCP Streamable HTTP (JSON-RPC 2.0)",
      endpoint: "/mcp",
      status: "ready",
    },
    { headers: CORS_HEADERS },
  );
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) return unauthorizedResponse(req);

  try {
    const rawBody = (await req.json()) as JsonRpcRequest | JsonRpcRequest[];
    if (Array.isArray(rawBody)) {
      if (rawBody.length === 0) {
        return jsonRpcError(null, -32600, "Empty JSON-RPC batch", 400);
      }
      if (rawBody.length > MAX_BATCH_SIZE) {
        return jsonRpcError(
          null,
          -32600,
          `Batch too large: at most ${MAX_BATCH_SIZE} requests per call.`,
          413,
        );
      }
      const results = await Promise.all(rawBody.map((item) => handleSingleRpc(req, item)));
      const payloads = results.map((r) => r.payload).filter(Boolean);
      if (payloads.length === 0) {
        return new NextResponse(null, { status: 202, headers: CORS_HEADERS });
      }
      return NextResponse.json(payloads, { headers: CORS_HEADERS });
    }

    const res = await handleSingleRpc(req, rawBody);
    if (!res.payload) {
      return new NextResponse(null, { status: res.status, headers: CORS_HEADERS });
    }
    return NextResponse.json(res.payload, {
      status: res.status,
      headers: res.headers ? { ...CORS_HEADERS, ...res.headers } : CORS_HEADERS,
    });
  } catch (err) {
    return jsonRpcError(
      null,
      -32603,
      err instanceof Error ? err.message : "Internal MCP error",
      500,
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!isAuthorized(req)) return unauthorizedResponse(req);
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}
