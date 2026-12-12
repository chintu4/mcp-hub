"use client";

import {
  Activity,
  AlertCircle,
  Building2,
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  Layers,
  Play,
  Plug,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  Unplug,
  Upload,
  Users,
  X,
} from "lucide-react";
import type React from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { MCP_CATALOG } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import type {
  McpAuthType,
  McpCatalogTemplate,
  McpServerConfig,
  McpTool,
  McpTransport,
} from "@/types/mcp";

const STORAGE_KEY = "mcp_hub_servers_v1";
const SKILLS_STORAGE_KEY = "mcp_hub_skills_v1";

type SkillTier = "weak" | "low" | "high" | "max";

interface SkillAttachmentItem {
  serverId?: string;
  slug?: string;
  url?: string;
  serverName?: string;
  toolNames?: string[];
}

interface AgentSkillItem {
  id: string;
  name: string;
  description: string;
  instructions: string;
  tier: SkillTier;
  attachedMcps: SkillAttachmentItem[];
  createdAt: number;
  updatedAt: number;
}

interface ServerFormState {
  id?: string;
  name: string;
  description: string;
  category: string;
  url: string;
  transport: McpTransport;
  authType: McpAuthType;
  bearerToken: string;
  customHeadersJson: string;
}

interface AuthState {
  authenticated: boolean;
  dbConfigured: boolean;
  user?: { sub?: string; name?: string; email?: string; picture?: string } | null;
}

interface OrgItem {
  id: string;
  name: string;
  slug: string;
  role: string;
}

interface OrgMember {
  id: string;
  userSub: string;
  userEmail: string;
  role: string;
}

interface OrgApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  role: string;
  revokedAt: number | null;
  createdAt: number;
}

interface AuditLogItem {
  id: string;
  actorId?: string;
  toolName: string;
  serverKey: string;
  remoteTool: string;
  status: string;
  latencyMs: number;
  errorType: string;
  errorSummary: string;
  recoveryAction: string;
  createdAt: number;
}

interface AuditSummary {
  totalCalls: number;
  successCount: number;
  errorCount: number;
  authErrorCount: number;
  avgLatencyMs: number;
}

const EMPTY_FORM: ServerFormState = {
  name: "",
  description: "",
  category: "Custom",
  url: "",
  transport: "streamable-http",
  authType: "none",
  bearerToken: "",
  customHeadersJson: '{\n  "x-api-key": ""\n}',
};

function getApiBase() {
  if (typeof window === "undefined") return "/api";
  return window.location.pathname.startsWith("/yantra") ? "/yantra/api" : "/api";
}

export default function McpHubPage() {
  const [servers, setServers] = useState<McpServerConfig[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [connectedBanner, setConnectedBanner] = useState<string | null>(null);

  const [selectedServerId, setSelectedServerId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"tools" | "resources" | "prompts">("tools");
  const [toolSearch, setToolSearch] = useState("");
  const [selectedTool, setSelectedTool] = useState<McpTool | null>(null);
  const [toolArgsInput, setToolArgsInput] = useState("{}");
  const [toolRunning, setToolRunning] = useState(false);
  const [toolOutput, setToolOutput] = useState<string | null>(null);

  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogCategory, setCatalogCategory] = useState("All");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState<ServerFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const [isExportOpen, setIsExportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [copiedFlag, setCopiedFlag] = useState(false);
  const [includeSecretsInExport, setIncludeSecretsInExport] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [quickGoal, setQuickGoal] = useState("");
  const [useAdvancedJsonArgs, setUseAdvancedJsonArgs] = useState(false);

  const [skills, setSkills] = useState<AgentSkillItem[]>([]);
  const [isSkillModalOpen, setIsSkillModalOpen] = useState(false);
  const [skillFormId, setSkillFormId] = useState<string | undefined>(undefined);
  const [skillName, setSkillName] = useState("");
  const [skillDescription, setSkillDescription] = useState("");
  const [skillInstructions, setSkillInstructions] = useState("");
  const [skillTier, setSkillTier] = useState<SkillTier>("low");
  const [skillAttachmentMode, setSkillAttachmentMode] = useState<"independent" | "attached">(
    "independent",
  );
  const [skillAttachedServerIds, setSkillAttachedServerIds] = useState<string[]>([]);
  const [skillAttachedToolsMap, setSkillAttachedToolsMap] = useState<Record<string, string>>({});
  const [skillFormError, setSkillFormError] = useState<string | null>(null);

  const [authState, setAuthState] = useState<AuthState | null>(null);
  const [orgs, setOrgs] = useState<OrgItem[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string>("");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<"observability" | "b2b">("observability");
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const [observabilityEnabled, setObservabilityEnabled] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [auditSummary, setAuditSummary] = useState<AuditSummary | null>(null);

  const [newOrgName, setNewOrgName] = useState("");
  const [orgMembers, setOrgMembers] = useState<OrgMember[]>([]);
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<"member" | "admin" | "viewer">("member");
  const [orgKeys, setOrgKeys] = useState<OrgApiKeyItem[]>([]);
  const [newKeyName, setNewKeyName] = useState("");
  const [newKeyRole, setNewKeyRole] = useState<"member" | "admin" | "viewer">("member");
  const [createdRawKey, setCreatedRawKey] = useState<string | null>(null);

  const activeOrg = useMemo(
    () => orgs.find((o) => o.id === activeOrgId) ?? null,
    [orgs, activeOrgId],
  );

  const loadWorkspaceContext = useCallback(async () => {
    const api = getApiBase();
    try {
      const meRes = await fetch(`${api}/oauth/me`, { cache: "no-store" });
      if (meRes.ok) {
        const meData = (await meRes.json()) as AuthState;
        setAuthState(meData);
        if (meData.authenticated && meData.dbConfigured) {
          const orgRes = await fetch(`${api}/orgs`, { cache: "no-store" });
          if (orgRes.ok) {
            const orgData = await orgRes.json();
            if (Array.isArray(orgData.orgs)) setOrgs(orgData.orgs);
          }
        }
      }
      const skillsRes = await fetch(`${api}/skills`, { cache: "no-store" });
      if (skillsRes.ok) {
        const skillsData = await skillsRes.json();
        if (Array.isArray(skillsData.skills)) {
          setSkills(skillsData.skills as AgentSkillItem[]);
        }
      }
    } catch {
      // ignore if worker endpoints are unavailable
    }
    try {
      const api = getApiBase();
      const skillsRes = await fetch(`${api}/skills`, { cache: "no-store" });
      if (skillsRes.ok) {
        const skillsData = await skillsRes.json();
        if (Array.isArray(skillsData.skills)) {
          setSkills(skillsData.skills as AgentSkillItem[]);
        }
      }
    } catch {
      // keep local skills if backend skills API is unavailable
    }
  }, []);

  const loadSettingsAndLogs = useCallback(
    async (orgIdOverride?: string) => {
      const api = getApiBase();
      const targetOrg = orgIdOverride !== undefined ? orgIdOverride : activeOrgId;
      const qs = targetOrg ? `?orgId=${encodeURIComponent(targetOrg)}` : "";
      setSettingsLoading(true);
      setSettingsError(null);
      try {
        const [setRes, obsRes] = await Promise.all([
          fetch(`${api}/settings${qs}`, { cache: "no-store" }),
          fetch(`${api}/observability${qs}`, { cache: "no-store" }),
        ]);
        if (setRes.status === 401) {
          setSettingsError("Sign in with Google to manage settings and audit logs.");
          return;
        }
        if (setRes.ok) {
          const sData = await setRes.json();
          setObservabilityEnabled(Boolean(sData?.settings?.observabilityEnabled));
        }
        if (obsRes.ok) {
          const oData = await obsRes.json();
          setAuditLogs(Array.isArray(oData?.logs) ? oData.logs : []);
          setAuditSummary(oData?.summary ?? null);
        }
        if (targetOrg) {
          const [memRes, keyRes] = await Promise.all([
            fetch(`${api}/orgs/${encodeURIComponent(targetOrg)}/members`, { cache: "no-store" }),
            fetch(`${api}/orgs/${encodeURIComponent(targetOrg)}/keys`, { cache: "no-store" }),
          ]);
          if (memRes.ok) {
            const mData = await memRes.json();
            setOrgMembers(Array.isArray(mData.members) ? mData.members : []);
          }
          if (keyRes.ok) {
            const kData = await keyRes.json();
            setOrgKeys(Array.isArray(kData.keys) ? kData.keys : []);
          }
        } else {
          setOrgMembers([]);
          setOrgKeys([]);
        }
      } catch (err) {
        setSettingsError(err instanceof Error ? err.message : "Failed to load Yantra settings");
      } finally {
        setSettingsLoading(false);
      }
    },
    [activeOrgId],
  );

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const ghUser = params.get("gh_connected");
      if (ghUser) {
        setConnectedBanner(`GitHub (@${ghUser}) connected to Vidhak Yantra.`);
      }
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as McpServerConfig[];
        if (Array.isArray(parsed)) {
          setServers(parsed);
          if (parsed.length > 0) setSelectedServerId(parsed[0].id);
        }
      }
      const rawSkills = localStorage.getItem(SKILLS_STORAGE_KEY);
      if (rawSkills) {
        const parsedSkills = JSON.parse(rawSkills) as AgentSkillItem[];
        if (Array.isArray(parsedSkills)) {
          setSkills(parsedSkills);
        }
      }
    } catch {
      // ignore corrupted storage
    } finally {
      setHydrated(true);
    }
    loadWorkspaceContext();
  }, [loadWorkspaceContext]);

  useEffect(() => {
    if (!hydrated || activeOrgId) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(servers));
    } catch {
      // ignore quota errors
    }
  }, [servers, hydrated, activeOrgId]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(SKILLS_STORAGE_KEY, JSON.stringify(skills));
    } catch {
      // ignore quota errors
    }
  }, [skills, hydrated]);

  const selectedServer = useMemo(
    () => servers.find((s) => s.id === selectedServerId) ?? null,
    [servers, selectedServerId],
  );

  const matchingSkillsForSelection = useMemo(() => {
    if (!selectedServer) return [];
    const srvUrl = selectedServer.url.toLowerCase();
    const srvId = selectedServer.id.toLowerCase();
    const toolName = selectedTool?.name.toLowerCase() ?? "";
    return skills.filter((skill) => {
      if (!skill.attachedMcps || skill.attachedMcps.length === 0) return false;
      return skill.attachedMcps.some((att) => {
        const srvMatch =
          (att.serverId && att.serverId.toLowerCase() === srvId) ||
          (att.url &&
            (srvUrl.includes(att.url.toLowerCase()) || att.url.toLowerCase().includes(srvUrl)));
        const tools = (att.toolNames ?? []).map((t) => t.toLowerCase());
        const toolMatch = tools.length === 0 || (toolName ? tools.includes(toolName) : true);
        return Boolean(srvMatch && toolMatch);
      });
    });
  }, [skills, selectedServer, selectedTool]);

  const parsedToolArgsObject = useMemo(() => {
    try {
      const parsed = JSON.parse(toolArgsInput || "{}") as unknown;
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }, [toolArgsInput]);

  const selectedToolSchemaProps = useMemo(() => {
    const schema = selectedTool?.inputSchema as
      | {
          properties?: Record<string, { type?: string; description?: string }>;
          required?: string[];
        }
      | undefined;
    if (!schema?.properties || typeof schema.properties !== "object") return [];
    const requiredSet = new Set(Array.isArray(schema.required) ? schema.required : []);
    return Object.entries(schema.properties).map(([key, prop]) => ({
      key,
      type: prop?.type || "string",
      description: prop?.description || "",
      required: requiredSet.has(key),
    }));
  }, [selectedTool]);

  const stats = useMemo(() => {
    const connected = servers.filter((s) => s.status === "connected");
    const totalTools = connected.reduce((acc, s) => acc + s.tools.length, 0);
    return {
      total: servers.length,
      connected: connected.length,
      totalTools,
    };
  }, [servers]);

  const filteredTools = useMemo(() => {
    if (!selectedServer) return [];
    const q = toolSearch.trim().toLowerCase();
    if (!q) return selectedServer.tools;
    return selectedServer.tools.filter(
      (t) => t.name.toLowerCase().includes(q) || (t.description ?? "").toLowerCase().includes(q),
    );
  }, [selectedServer, toolSearch]);

  const catalogCategories = useMemo(() => {
    const cats = Array.from(new Set(MCP_CATALOG.map((c) => c.category)));
    return ["All", ...cats];
  }, []);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return MCP_CATALOG.filter((item) => {
      const matchCat = catalogCategory === "All" || item.category === catalogCategory;
      const matchQ =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [catalogSearch, catalogCategory]);

  async function handleSwitchWorkspace(nextOrgId: string) {
    setActiveOrgId(nextOrgId);
    setSelectedTool(null);
    setToolOutput(null);
    if (!nextOrgId) {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? (JSON.parse(raw) as McpServerConfig[]) : [];
        setServers(Array.isArray(parsed) ? parsed : []);
        setSelectedServerId(parsed?.[0]?.id ?? null);
      } catch {
        setServers([]);
      }
      return;
    }
    try {
      const res = await fetch(`${getApiBase()}/servers?orgId=${encodeURIComponent(nextOrgId)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to load organization MCP servers");
      }
      const data = await res.json();
      const orgServers = Array.isArray(data.servers) ? (data.servers as McpServerConfig[]) : [];
      setWorkspaceError(null);
      setServers(orgServers);
      setSelectedServerId(orgServers[0]?.id ?? null);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : "Failed to load organization MCP servers",
      );
      setServers([]);
    }
  }

  function openNewModal(template?: McpCatalogTemplate) {
    setFormError(null);
    if (template) {
      setForm({
        name: template.name,
        description: template.description,
        category: template.category,
        url: template.defaultUrl,
        transport: template.transport,
        authType: template.authType,
        bearerToken: "",
        customHeadersJson: '{\n  "x-api-key": ""\n}',
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setIsModalOpen(true);
  }

  function openEditModal(server: McpServerConfig) {
    setFormError(null);
    setForm({
      id: server.id,
      name: server.name,
      description: server.description ?? "",
      category: server.category ?? "Custom",
      url: server.url,
      transport: server.transport,
      authType: server.authType,
      bearerToken: server.bearerToken ?? "",
      customHeadersJson: server.customHeaders
        ? JSON.stringify(server.customHeaders, null, 2)
        : '{\n  "x-api-key": ""\n}',
    });
    setIsModalOpen(true);
  }

  async function handleSaveServer(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!form.name.trim()) {
      setFormError("Server name is required.");
      return;
    }

    try {
      const parsedUrl = new URL(form.url.trim());
      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        setFormError("URL must start with http:// or https://");
        return;
      }
    } catch {
      setFormError("Please enter a valid MCP server URL.");
      return;
    }

    let parsedHeaders: Record<string, string> | undefined;
    if (form.authType === "custom-headers") {
      try {
        parsedHeaders = JSON.parse(form.customHeadersJson || "{}") as Record<string, string>;
      } catch {
        setFormError("Custom headers must be valid JSON.");
        return;
      }
    }

    const serverPayload: McpServerConfig = {
      id: form.id || `mcp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: form.name.trim(),
      description: form.description.trim(),
      category: form.category.trim() || "Custom",
      url: form.url.trim(),
      transport: form.transport,
      authType: form.authType,
      bearerToken: form.authType === "bearer" ? form.bearerToken : undefined,
      customHeaders: parsedHeaders,
      status: "disconnected",
      tools: [],
      resources: [],
      prompts: [],
    };

    if (activeOrgId) {
      try {
        const res = await fetch(
          `${getApiBase()}/servers?orgId=${encodeURIComponent(activeOrgId)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(serverPayload),
          },
        );
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          setFormError(errData.error || "Failed to save MCP server to workspace.");
          return;
        }
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : "Failed to save MCP server to workspace.",
        );
        return;
      }
    }

    if (form.id) {
      setServers((prev) =>
        prev.map((s) =>
          s.id === form.id
            ? {
                ...s,
                ...serverPayload,
                status: s.status,
                tools: s.tools,
                resources: s.resources,
                prompts: s.prompts,
              }
            : s,
        ),
      );
    } else {
      setServers((prev) => [serverPayload, ...prev]);
      setSelectedServerId(serverPayload.id);
    }

    setWorkspaceError(null);
    setIsModalOpen(false);
  }

  async function handleConnect(server: McpServerConfig) {
    setServers((prev) =>
      prev.map((s) =>
        s.id === server.id ? { ...s, status: "connecting", lastError: undefined } : s,
      ),
    );

    try {
      const res = await fetch(`${getApiBase()}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "connect",
          url: server.url,
          transport: server.transport,
          authType: server.authType,
          bearerToken: server.bearerToken,
          customHeaders: server.customHeaders,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to connect to MCP server");
      }

      setServers((prev) =>
        prev.map((s) =>
          s.id === server.id
            ? {
                ...s,
                status: "connected",
                url: data.resolvedUrl || s.url,
                transport: data.resolvedTransport || s.transport,
                sessionId: data.sessionId,
                serverInfo: data.serverInfo,
                tools: data.tools ?? [],
                resources: data.resources ?? [],
                prompts: data.prompts ?? [],
                lastConnectedAt: new Date().toISOString(),
                lastError: undefined,
              }
            : s,
        ),
      );
      setSelectedServerId(server.id);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Connection failed";
      setServers((prev) =>
        prev.map((s) => (s.id === server.id ? { ...s, status: "error", lastError: message } : s)),
      );
    }
  }

  async function handleDisconnect(server: McpServerConfig) {
    try {
      await fetch(`${getApiBase()}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "disconnect",
          url: server.url,
          transport: server.transport,
          authType: server.authType,
          bearerToken: server.bearerToken,
          customHeaders: server.customHeaders,
          sessionId: server.sessionId,
        }),
      });
    } catch {
      // Best-effort remote session termination
    }

    setServers((prev) =>
      prev.map((s) =>
        s.id === server.id
          ? { ...s, status: "disconnected", sessionId: undefined, lastError: undefined }
          : s,
      ),
    );

    if (selectedServerId === server.id) {
      setSelectedTool(null);
      setToolOutput(null);
    }
  }

  async function handleDeleteServer(id: string) {
    if (activeOrgId) {
      try {
        const res = await fetch(
          `${getApiBase()}/servers?orgId=${encodeURIComponent(activeOrgId)}&id=${encodeURIComponent(id)}`,
          {
            method: "DELETE",
          },
        );
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          setWorkspaceError(errData.error || "Failed to delete MCP server from workspace.");
          return;
        }
      } catch (err) {
        setWorkspaceError(
          err instanceof Error ? err.message : "Failed to delete MCP server from workspace.",
        );
        return;
      }
    }

    setWorkspaceError(null);
    setServers((prev) => prev.filter((s) => s.id !== id));
    if (selectedServerId === id) {
      setSelectedServerId(null);
      setSelectedTool(null);
      setToolOutput(null);
    }
  }

  async function handleConnectAll() {
    const targets = servers.filter((s) => s.status !== "connected");
    await Promise.all(targets.map((s) => handleConnect(s)));
  }

  async function handleDisconnectAll() {
    const targets = servers.filter((s) => s.status === "connected");
    await Promise.all(targets.map((s) => handleDisconnect(s)));
  }

  async function handleRunTool() {
    if (!selectedServer || !selectedTool) return;
    setToolRunning(true);
    setToolOutput(null);

    try {
      const parsedArgs = toolArgsInput.trim()
        ? (JSON.parse(toolArgsInput) as Record<string, unknown>)
        : {};

      const res = await fetch(`${getApiBase()}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "call-tool",
          url: selectedServer.url,
          transport: selectedServer.transport,
          authType: selectedServer.authType,
          bearerToken: selectedServer.bearerToken,
          customHeaders: selectedServer.customHeaders,
          sessionId: selectedServer.sessionId,
          toolName: selectedTool.name,
          toolArgs: parsedArgs,
        }),
      });

      const data = await res.json();
      if (data.sessionId && data.sessionId !== selectedServer.sessionId) {
        setServers((prev) =>
          prev.map((s) => (s.id === selectedServer.id ? { ...s, sessionId: data.sessionId } : s)),
        );
      }
      setToolOutput(JSON.stringify(data, null, 2));
    } catch (err) {
      setToolOutput(
        JSON.stringify(
          { ok: false, error: err instanceof Error ? err.message : "Failed to execute tool" },
          null,
          2,
        ),
      );
    } finally {
      setToolRunning(false);
    }
  }

  async function handleToggleObservability(nextVal: boolean) {
    const api = getApiBase();
    const qs = activeOrgId ? `?orgId=${encodeURIComponent(activeOrgId)}` : "";
    setObservabilityEnabled(nextVal);
    setSettingsError(null);
    try {
      const res = await fetch(`${api}/settings${qs}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ observabilityEnabled: nextVal }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to save observability setting");
      }
    } catch (err) {
      setObservabilityEnabled(!nextVal);
      setSettingsError(err instanceof Error ? err.message : "Failed to save setting");
    }
  }

  async function handleClearLogs() {
    const api = getApiBase();
    const qs = activeOrgId ? `?orgId=${encodeURIComponent(activeOrgId)}` : "";
    setSettingsError(null);
    try {
      const res = await fetch(`${api}/observability${qs}`, { method: "DELETE" });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to clear audit logs");
      }
      setAuditLogs([]);
      setAuditSummary({
        totalCalls: 0,
        successCount: 0,
        errorCount: 0,
        authErrorCount: 0,
        avgLatencyMs: 0,
      });
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : "Failed to clear audit logs");
    }
  }

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!newOrgName.trim()) return;
    setSettingsError(null);
    try {
      const res = await fetch(`${getApiBase()}/orgs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newOrgName.trim() }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to create organization");
      }
      const data = await res.json();
      if (data.org) {
        setOrgs((prev) => [...prev, data.org]);
        setNewOrgName("");
        setActiveOrgId(data.org.id);
        loadSettingsAndLogs(data.org.id);
      }
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : "Failed to create organization");
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!activeOrgId || !newMemberEmail.trim()) return;
    setSettingsError(null);
    try {
      const res = await fetch(`${getApiBase()}/orgs/${encodeURIComponent(activeOrgId)}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userEmail: newMemberEmail.trim(), role: newMemberRole }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to add member");
      }
      setNewMemberEmail("");
      loadSettingsAndLogs(activeOrgId);
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : "Failed to add member");
    }
  }

  async function handleCreateApiKey(e: React.FormEvent) {
    e.preventDefault();
    if (!activeOrgId) return;
    setSettingsError(null);
    try {
      const res = await fetch(`${getApiBase()}/orgs/${encodeURIComponent(activeOrgId)}/keys`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newKeyName.trim() || "B2B Agent Key", role: newKeyRole }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to generate API key");
      }
      const data = await res.json();
      setCreatedRawKey(data.apiKey || null);
      setNewKeyName("");
      loadSettingsAndLogs(activeOrgId);
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : "Failed to generate API key");
    }
  }

  async function handleRevokeKey(keyId: string) {
    if (!activeOrgId) return;
    setSettingsError(null);
    try {
      const res = await fetch(
        `${getApiBase()}/orgs/${encodeURIComponent(activeOrgId)}/keys?id=${encodeURIComponent(keyId)}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to revoke API key");
      }
      loadSettingsAndLogs(activeOrgId);
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : "Failed to revoke API key");
    }
  }

  function openNewSkillModal(existing?: AgentSkillItem) {
    setSkillFormError(null);
    if (existing) {
      setSkillFormId(existing.id);
      setSkillName(existing.name);
      setSkillDescription(existing.description);
      setSkillInstructions(existing.instructions);
      setSkillTier(existing.tier);
      const isAttached = existing.attachedMcps.length > 0;
      setSkillAttachmentMode(isAttached ? "attached" : "independent");
      setSkillAttachedServerIds(existing.attachedMcps.map((a) => a.serverId || "").filter(Boolean));
      const toolsMap: Record<string, string> = {};
      for (const att of existing.attachedMcps) {
        if (att.serverId && att.toolNames?.length) {
          toolsMap[att.serverId] = att.toolNames.join(", ");
        }
      }
      setSkillAttachedToolsMap(toolsMap);
    } else {
      setSkillFormId(undefined);
      setSkillName("");
      setSkillDescription("");
      setSkillInstructions("");
      setSkillTier("low");
      setSkillAttachmentMode(selectedServer ? "attached" : "independent");
      setSkillAttachedServerIds(selectedServer ? [selectedServer.id] : []);
      setSkillAttachedToolsMap(
        selectedServer && selectedTool ? { [selectedServer.id]: selectedTool.name } : {},
      );
    }
    setIsSkillModalOpen(true);
  }

  async function handleSaveSkill(e: React.FormEvent) {
    e.preventDefault();
    setSkillFormError(null);
    if (!skillName.trim() || !skillInstructions.trim()) {
      setSkillFormError("Please enter a skill name and what the AI should do.");
      return;
    }

    const attachedMcps: SkillAttachmentItem[] =
      skillAttachmentMode === "attached"
        ? skillAttachedServerIds
            .map((sid) => {
              const srv = servers.find((s) => s.id === sid);
              if (!srv) return null;
              const rawTools = skillAttachedToolsMap[sid] || "";
              const toolNames = rawTools
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean);
              return {
                serverId: srv.id,
                serverName: srv.name,
                url: srv.url,
                toolNames,
              };
            })
            .filter((x): x is NonNullable<typeof x> => x !== null)
        : [];

    if (skillAttachmentMode === "attached" && attachedMcps.length === 0) {
      setSkillFormError(
        "Pick at least one app/MCP to attach this skill to, or switch to Independent Skill.",
      );
      return;
    }

    const payload = {
      id: skillFormId,
      name: skillName.trim(),
      description: skillDescription.trim(),
      instructions: skillInstructions.trim(),
      tier: skillTier,
      attachedMcps,
    };

    try {
      const res = await fetch(`${getApiBase()}/skills`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.skill) {
          const savedSkill = data.skill as AgentSkillItem;
          setSkills((prev) => {
            const exists = prev.some((s) => s.id === savedSkill.id);
            return exists
              ? prev.map((s) => (s.id === savedSkill.id ? savedSkill : s))
              : [savedSkill, ...prev];
          });
          setIsSkillModalOpen(false);
          return;
        }
      }
    } catch {
      // fall through to local skill persistence when offline/unauthenticated
    }

    const now = Date.now();
    const localSkill: AgentSkillItem = {
      id: skillFormId || `skill-${now}-${Math.random().toString(36).slice(2, 6)}`,
      name: payload.name,
      description: payload.description,
      instructions: payload.instructions,
      tier: payload.tier,
      attachedMcps: payload.attachedMcps,
      createdAt: now,
      updatedAt: now,
    };
    setSkills((prev) => {
      const exists = prev.some((s) => s.id === localSkill.id);
      return exists
        ? prev.map((s) => (s.id === localSkill.id ? localSkill : s))
        : [localSkill, ...prev];
    });
    setIsSkillModalOpen(false);
  }

  async function handleDeleteSkill(id: string) {
    setSkills((prev) => prev.filter((s) => s.id !== id));
    await fetch(`${getApiBase()}/skills?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    }).catch(() => {});
  }

  async function handleOneClickTemplateConnect(slug: string) {
    const template = MCP_CATALOG.find((c) => c.slug === slug);
    if (!template) return;
    if (template.authType === "none" && !template.defaultUrl.includes("your-")) {
      const quickServer: McpServerConfig = {
        id: `mcp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: template.name,
        description: template.description,
        category: template.category,
        url: template.defaultUrl,
        transport: template.transport,
        authType: "none",
        status: "disconnected",
        tools: [],
        resources: [],
        prompts: [],
      };
      setServers((prev) => [quickServer, ...prev]);
      setSelectedServerId(quickServer.id);
      await handleConnect(quickServer);
      return;
    }
    openNewModal(template);
  }

  function handleQuickGoalSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = quickGoal.trim();
    if (!q) return;
    setCatalogSearch(q);
    setCatalogCategory("All");
    const el = document.getElementById("catalog-section");
    el?.scrollIntoView({ behavior: "smooth" });
  }

  function updateToolArgField(key: string, value: unknown) {
    const next = { ...parsedToolArgsObject, [key]: value };
    if (value === "" || value === undefined) {
      delete next[key];
    }
    setToolArgsInput(JSON.stringify(next, null, 2));
  }

  function buildMcpJsonExport(onlyConnected: boolean, includeSecrets: boolean) {
    const list = onlyConnected ? servers.filter((s) => s.status === "connected") : servers;
    const mcpServers: Record<string, unknown> = {};
    for (const s of list) {
      const slug = s.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      const entry: Record<string, unknown> = { url: s.url };
      if (s.authType === "bearer" && s.bearerToken) {
        entry.headers = {
          Authorization: includeSecrets
            ? s.bearerToken.startsWith("Bearer ")
              ? s.bearerToken
              : `Bearer ${s.bearerToken}`
            : "Bearer <REDACTED>",
        };
      } else if (s.authType === "custom-headers" && s.customHeaders) {
        entry.headers = includeSecrets
          ? s.customHeaders
          : Object.fromEntries(Object.keys(s.customHeaders).map((k) => [k, "<REDACTED>"]));
      }
      mcpServers[slug || s.id] = entry;
    }
    return JSON.stringify({ mcpServers }, null, 2);
  }

  function handleImportMcpJson() {
    try {
      const parsed = JSON.parse(importText) as {
        mcpServers?: Record<string, { url?: string; headers?: Record<string, string> }>;
      };
      if (!parsed.mcpServers || typeof parsed.mcpServers !== "object") {
        alert("Expected JSON with a top-level 'mcpServers' object.");
        return;
      }

      const imported: McpServerConfig[] = [];
      for (const [key, val] of Object.entries(parsed.mcpServers)) {
        if (!val?.url) continue;
        const authHeader = val.headers?.Authorization ?? val.headers?.authorization;
        imported.push({
          id: `mcp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: key,
          category: "Imported",
          url: val.url,
          transport: val.url.includes("/sse") ? "sse" : "streamable-http",
          authType: authHeader ? "bearer" : val.headers ? "custom-headers" : "none",
          bearerToken: authHeader ? authHeader.replace(/^Bearer\s+/i, "") : undefined,
          customHeaders: !authHeader && val.headers ? val.headers : undefined,
          status: "disconnected",
          tools: [],
          resources: [],
          prompts: [],
        });
      }

      if (imported.length === 0) {
        alert("No remote MCP entries with a valid 'url' were found.");
        return;
      }

      setServers((prev) => [...imported, ...prev]);
      setSelectedServerId(imported[0].id);
      setImportText("");
      setIsExportOpen(false);
    } catch {
      alert("Invalid JSON format.");
    }
  }

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-primary-foreground focus:shadow-md"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight text-zinc-900">
                  Yantra MCP Hub
                </h1>
                <Badge
                  variant="secondary"
                  className="border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] uppercase tracking-wide text-indigo-700"
                >
                  Vidhak
                </Badge>
              </div>
              <p className="text-xs text-zinc-500">
                Powered by Vidhak &middot; B2C &amp; B2B MCP Gateway
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs">
              <Building2 className="h-3.5 w-3.5 text-zinc-400" />
              <select
                value={activeOrgId}
                onChange={(e) => handleSwitchWorkspace(e.target.value)}
                aria-label="Workspace"
                className="bg-transparent font-medium text-zinc-800 focus:outline-none"
              >
                <option value="">Personal (B2C)</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.role})
                  </option>
                ))}
              </select>
            </div>

            <a
              href="/pricing"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "text-xs")}
            >
              Pricing
            </a>

            <button
              type="button"
              onClick={() => {
                setIsSettingsOpen(true);
                loadSettingsAndLogs();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Settings
            </button>

            <button
              type="button"
              onClick={() => setIsExportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
            >
              <Download className="h-3.5 w-3.5" />
              Import / Export
            </button>

            <button
              type="button"
              onClick={() => openNewModal()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Add MCP Server
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-7xl space-y-8 bg-white px-4 py-6 sm:px-6">
        {workspaceError && (
          <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-rose-600" />
              <span>{workspaceError}</span>
            </div>
            <button
              type="button"
              onClick={() => setWorkspaceError(null)}
              className="rounded p-1 text-rose-700 hover:bg-rose-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {connectedBanner && (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>{connectedBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setConnectedBanner(null)}
              className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <section className="rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50/70 via-white to-emerald-50/50 p-5 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                <Sparkles className="h-3 w-3" />
                No Technical Setup Needed
              </div>
              <h2 className="text-base font-semibold text-zinc-900">
                What do you want your AI to do today?
              </h2>
              <p className="text-xs text-zinc-600">
                Search an app below, connect in one click, or create a plain-English skill that your
                AI follows automatically.
              </p>
            </div>
            <form onSubmit={handleQuickGoalSubmit} className="flex w-full max-w-md gap-2">
              <input
                type="text"
                value={quickGoal}
                onChange={(e) => setQuickGoal(e.target.value)}
                placeholder="e.g. Gmail, GitHub, Slack, Search web..."
                className="flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
              >
                Find App
              </button>
            </form>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleOneClickTemplateConnect("exa-mcp")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
            >
              <Plug className="h-3.5 w-3.5" />
              1-Click Public Web Search (No Login)
            </button>
            <button
              type="button"
              onClick={() => handleOneClickTemplateConnect("deepwiki-mcp")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
            >
              <Plug className="h-3.5 w-3.5" />
              1-Click GitHub Docs Reader (No Login)
            </button>
            <button
              type="button"
              onClick={() => handleOneClickTemplateConnect("composio-mcp")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <Layers className="h-3.5 w-3.5 text-indigo-600" />
              Connect 250+ Apps (Composio)
            </button>
            <button
              type="button"
              onClick={() => openNewSkillModal()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Teach AI a New Skill
            </button>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-zinc-500">Configured MCPs</p>
            <p className="mt-1 text-2xl font-semibold text-zinc-900">{stats.total}</p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-zinc-500">Connected</p>
            <p className="mt-1 text-2xl font-semibold text-emerald-600">{stats.connected}</p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-zinc-500">Active Tools</p>
            <p className="mt-1 text-2xl font-semibold text-indigo-600">{stats.totalTools}</p>
          </div>
          <div className="flex flex-col justify-center gap-2 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
            <button
              type="button"
              onClick={handleConnectAll}
              disabled={servers.length === 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-40"
            >
              <Plug className="h-3.5 w-3.5" />
              Connect All
            </button>
            <button
              type="button"
              onClick={handleDisconnectAll}
              disabled={stats.connected === 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-40"
            >
              <Unplug className="h-3.5 w-3.5" />
              Disconnect All
            </button>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900">
                {activeOrg ? `${activeOrg.name} MCP Servers` : "Your MCP Servers"}
              </h2>
              <span className="text-xs text-zinc-500">
                {activeOrg ? `Role: ${activeOrg.role}` : "Saved locally"}
              </span>
            </div>

            {servers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center">
                <Plug className="mx-auto h-8 w-8 text-zinc-400" />
                <p className="mt-3 text-sm font-medium text-zinc-800">No MCP servers added yet</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Pick a template from the catalog below or add any custom remote MCP URL.
                </p>
                <button
                  type="button"
                  onClick={() => openNewModal()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Your First MCP
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {servers.map((server) => {
                  const isSelected = server.id === selectedServerId;
                  const isConnected = server.status === "connected";
                  const isConnecting = server.status === "connecting";
                  const isError = server.status === "error";

                  return (
                    // biome-ignore lint/a11y/useSemanticElements: card contains nested action buttons
                    <div
                      key={server.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setSelectedServerId(server.id);
                        setSelectedTool(null);
                        setToolOutput(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedServerId(server.id);
                          setSelectedTool(null);
                          setToolOutput(null);
                        }
                      }}
                      className={`cursor-pointer rounded-xl border p-4 transition ${
                        isSelected
                          ? "border-indigo-500 bg-indigo-50/30 ring-1 ring-indigo-500/20"
                          : "border-zinc-200 bg-white hover:border-zinc-300"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold text-zinc-900">
                              {server.name}
                            </span>
                            <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600">
                              {server.category || "Custom"}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-zinc-500">{server.url}</p>
                        </div>

                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            isConnected
                              ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                              : isConnecting
                                ? "border border-amber-200 bg-amber-50 text-amber-700"
                                : isError
                                  ? "border border-rose-200 bg-rose-50 text-rose-700"
                                  : "bg-zinc-100 text-zinc-600"
                          }`}
                        >
                          {isConnected && <CheckCircle2 className="h-3 w-3" />}
                          {isConnecting && <RefreshCw className="h-3 w-3 animate-spin" />}
                          {isError && <AlertCircle className="h-3 w-3" />}
                          {server.status}
                        </span>
                      </div>

                      {server.lastError && (
                        <p className="mt-2 rounded-md bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">
                          {server.lastError}
                        </p>
                      )}

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-100 pt-3">
                        <div className="flex items-center gap-3 text-xs text-zinc-500">
                          <span>{server.tools.length} tools</span>
                          <span>{server.resources.length} resources</span>
                        </div>

                        <fieldset
                          className="m-0 flex items-center gap-1.5 border-0 p-0"
                          onClick={(e) => e.stopPropagation()}
                          onKeyDown={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openEditModal(server)}
                            title="Edit server"
                            className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                          >
                            <Settings2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteServer(server.id)}
                            title="Remove server"
                            className="rounded-md p-1.5 text-zinc-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>

                          {isConnected ? (
                            <button
                              type="button"
                              onClick={() => handleDisconnect(server)}
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Unplug className="h-3.5 w-3.5" />
                              Disconnect
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleConnect(server)}
                              disabled={isConnecting}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
                            >
                              <Plug className="h-3.5 w-3.5" />
                              {isConnecting ? "Connecting..." : "Connect"}
                            </button>
                          )}
                        </fieldset>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
              {!selectedServer ? (
                <div className="py-16 text-center">
                  <Terminal className="mx-auto h-8 w-8 text-zinc-400" />
                  <p className="mt-3 text-sm font-medium text-zinc-800">
                    Select an MCP server to inspect
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Connect to a server to browse its tools, resources, and prompts.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4">
                    <div>
                      <h3 className="text-base font-semibold text-zinc-900">
                        {selectedServer.name}
                      </h3>
                      <p className="text-xs text-zinc-500">
                        {selectedServer.serverInfo?.name
                          ? `${selectedServer.serverInfo.name} v${selectedServer.serverInfo.version ?? "?"} · Protocol ${selectedServer.serverInfo.protocolVersion ?? "MCP"}`
                          : selectedServer.url}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedServer.status === "connected" ? (
                        <button
                          type="button"
                          onClick={() => handleDisconnect(selectedServer)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Unplug className="h-3.5 w-3.5" />
                          Disconnect
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleConnect(selectedServer)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                        >
                          <Plug className="h-3.5 w-3.5" />
                          Connect
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex gap-1 rounded-lg bg-zinc-100 p-1">
                      {(["tools", "resources", "prompts"] as const).map((tab) => (
                        <button
                          type="button"
                          key={tab}
                          onClick={() => setActiveTab(tab)}
                          className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition ${
                            activeTab === tab
                              ? "bg-white text-zinc-900 shadow-sm"
                              : "text-zinc-600 hover:text-zinc-900"
                          }`}
                        >
                          {tab} (
                          {tab === "tools"
                            ? selectedServer.tools.length
                            : tab === "resources"
                              ? selectedServer.resources.length
                              : selectedServer.prompts.length}
                          )
                        </button>
                      ))}
                    </div>

                    {activeTab === "tools" && (
                      <div className="relative w-52">
                        <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-400" />
                        <input
                          type="text"
                          value={toolSearch}
                          onChange={(e) => setToolSearch(e.target.value)}
                          placeholder="Filter tools..."
                          className="w-full rounded-lg border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  {selectedServer.status !== "connected" ? (
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-6 text-center text-xs text-zinc-600">
                      This server is currently{" "}
                      <span className="font-medium text-zinc-900">{selectedServer.status}</span>.
                      Click <strong>Connect</strong> to load tools and run requests.
                    </div>
                  ) : activeTab === "tools" ? (
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                        {filteredTools.length === 0 ? (
                          <p className="py-6 text-center text-xs text-zinc-500">No tools found.</p>
                        ) : (
                          filteredTools.map((tool) => (
                            <button
                              type="button"
                              key={tool.name}
                              onClick={() => {
                                setSelectedTool(tool);
                                setToolArgsInput("{}");
                                setToolOutput(null);
                              }}
                              className={`w-full rounded-lg border p-3 text-left transition ${
                                selectedTool?.name === tool.name
                                  ? "border-indigo-500 bg-indigo-50/50"
                                  : "border-zinc-200 bg-white hover:border-zinc-300"
                              }`}
                            >
                              <p className="font-mono text-xs font-semibold text-indigo-700">
                                {tool.name}
                              </p>
                              {tool.description && (
                                <p className="mt-1 line-clamp-2 text-xs text-zinc-600">
                                  {tool.description}
                                </p>
                              )}
                            </button>
                          ))
                        )}
                      </div>

                      <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3.5">
                        {!selectedTool ? (
                          <p className="py-12 text-center text-xs text-zinc-500">
                            Select a tool to inspect its schema and test it.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold text-zinc-900">
                                {selectedTool.name}
                              </span>
                              <div className="flex items-center gap-2">
                                {selectedToolSchemaProps.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setUseAdvancedJsonArgs((v) => !v)}
                                    className="text-[11px] font-medium text-indigo-600 hover:underline"
                                  >
                                    {useAdvancedJsonArgs ? "Simple Form" : "Advanced JSON"}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={handleRunTool}
                                  disabled={toolRunning}
                                  className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                                >
                                  <Play className="h-3 w-3" />
                                  {toolRunning ? "Running..." : "Run"}
                                </button>
                              </div>
                            </div>

                            {matchingSkillsForSelection.length > 0 && (
                              <div className="rounded-md border border-indigo-200 bg-indigo-50/70 p-2 text-[11px] text-indigo-900">
                                <p className="font-semibold">
                                  Suggested Skills for this MCP / Tool:
                                </p>
                                <ul className="mt-1 space-y-1">
                                  {matchingSkillsForSelection.map((sk) => (
                                    <li key={sk.id}>
                                      <span className="font-medium">{sk.name}</span>{" "}
                                      <span className="rounded bg-white px-1 py-0.5 text-[10px] uppercase text-indigo-700">
                                        {sk.tier}
                                      </span>
                                      {sk.instructions && (
                                        <span className="text-indigo-800">
                                          {" "}
                                          — {sk.instructions.slice(0, 90)}
                                        </span>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {selectedTool.inputSchema && (
                              <details className="rounded border border-zinc-200 bg-white p-2 text-[11px]">
                                <summary className="cursor-pointer font-medium text-zinc-700">
                                  Technical Input Schema
                                </summary>
                                <pre className="mt-2 max-h-36 overflow-auto text-zinc-600">
                                  {JSON.stringify(selectedTool.inputSchema, null, 2)}
                                </pre>
                              </details>
                            )}

                            {!useAdvancedJsonArgs && selectedToolSchemaProps.length > 0 ? (
                              <div className="space-y-2.5">
                                {selectedToolSchemaProps.map((field) => {
                                  const rawVal = parsedToolArgsObject[field.key];
                                  return (
                                    <div key={field.key}>
                                      <label
                                        htmlFor={`tool-arg-${field.key}`}
                                        className="mb-1 block text-[11px] font-medium text-zinc-700"
                                      >
                                        {field.key}
                                        {field.required && (
                                          <span className="ml-1 text-rose-600">*</span>
                                        )}
                                      </label>
                                      {field.type === "boolean" ? (
                                        <label className="inline-flex items-center gap-2 text-xs text-zinc-700">
                                          <input
                                            id={`tool-arg-${field.key}`}
                                            type="checkbox"
                                            checked={Boolean(rawVal)}
                                            onChange={(e) =>
                                              updateToolArgField(field.key, e.target.checked)
                                            }
                                            className="rounded border-zinc-300 text-indigo-600"
                                          />
                                          {field.description || "Enable"}
                                        </label>
                                      ) : (
                                        <input
                                          id={`tool-arg-${field.key}`}
                                          type={
                                            field.type === "number" || field.type === "integer"
                                              ? "number"
                                              : "text"
                                          }
                                          value={
                                            rawVal === undefined || rawVal === null
                                              ? ""
                                              : typeof rawVal === "object"
                                                ? JSON.stringify(rawVal)
                                                : String(rawVal)
                                          }
                                          onChange={(e) => {
                                            const v = e.target.value;
                                            if (
                                              (field.type === "number" ||
                                                field.type === "integer") &&
                                              v !== ""
                                            ) {
                                              updateToolArgField(field.key, Number(v));
                                            } else {
                                              updateToolArgField(field.key, v);
                                            }
                                          }}
                                          placeholder={field.description || `Enter ${field.key}...`}
                                          className="w-full rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                                        />
                                      )}
                                      {field.description && field.type !== "boolean" && (
                                        <p className="mt-0.5 text-[10px] text-zinc-500">
                                          {field.description}
                                        </p>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div>
                                <label
                                  htmlFor="tool-args-json"
                                  className="mb-1 block text-[11px] font-medium text-zinc-600"
                                >
                                  Arguments (JSON)
                                </label>
                                <textarea
                                  id="tool-args-json"
                                  rows={4}
                                  value={toolArgsInput}
                                  onChange={(e) => setToolArgsInput(e.target.value)}
                                  className="w-full rounded-md border border-zinc-200 bg-white p-2 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                                />
                              </div>
                            )}

                            {toolOutput && (
                              <div>
                                <p className="mb-1 block text-[11px] font-medium text-zinc-600">
                                  Result
                                </p>
                                <pre className="max-h-44 overflow-auto rounded-md border border-zinc-200 bg-white p-2 font-mono text-[11px] text-emerald-700">
                                  {toolOutput}
                                </pre>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : activeTab === "resources" ? (
                    <div className="space-y-2">
                      {selectedServer.resources.length === 0 ? (
                        <p className="py-6 text-center text-xs text-zinc-500">
                          No resources advertised by this server.
                        </p>
                      ) : (
                        selectedServer.resources.map((res) => (
                          <div
                            key={res.uri}
                            className="rounded-lg border border-zinc-200 bg-white p-3"
                          >
                            <p className="text-xs font-semibold text-zinc-900">{res.name}</p>
                            <p className="mt-0.5 font-mono text-[11px] text-indigo-600">
                              {res.uri}
                            </p>
                            {res.description && (
                              <p className="mt-1 text-xs text-zinc-600">{res.description}</p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {selectedServer.prompts.length === 0 ? (
                        <p className="py-6 text-center text-xs text-zinc-500">
                          No prompts advertised by this server.
                        </p>
                      ) : (
                        selectedServer.prompts.map((prompt) => (
                          <div
                            key={prompt.name}
                            className="rounded-lg border border-zinc-200 bg-white p-3"
                          >
                            <p className="font-mono text-xs font-semibold text-indigo-700">
                              {prompt.name}
                            </p>
                            {prompt.description && (
                              <p className="mt-1 text-xs text-zinc-600">{prompt.description}</p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Agent Skills &amp; Playbooks ({skills.length})
              </h2>
              <p className="text-xs text-zinc-500">
                Teach your AI reusable skills. Attach a skill to one or more MCPs/tools
                (auto-suggested when used) or keep it independent on its own.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openNewSkillModal()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              New Skill
            </button>
          </div>

          {skills.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-center text-xs text-zinc-500">
              No custom skills yet. Create an independent playbook or attach one to any MCP tool so
              your agent never forgets your preferences.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {skills.map((skill) => (
                <div
                  key={skill.id}
                  className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold text-zinc-900">{skill.name}</span>
                      <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo-700">
                        {skill.tier}
                      </span>
                    </div>
                    {skill.description && (
                      <p className="mt-1 text-xs text-zinc-500">{skill.description}</p>
                    )}
                    <p className="mt-2 line-clamp-3 text-xs text-zinc-700">{skill.instructions}</p>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {skill.attachedMcps.length === 0 ? (
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                          Independent Skill
                        </span>
                      ) : (
                        skill.attachedMcps.map((att, idx) => (
                          <span
                            key={`${skill.id}-att-${att.serverId || att.slug || att.url || idx}`}
                            className="rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-700"
                          >
                            {att.serverName || att.slug || att.serverId || att.url}
                            {att.toolNames && att.toolNames.length > 0
                              ? ` (${att.toolNames.join(", ")})`
                              : ""}
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-end gap-2 border-t border-zinc-100 pt-2.5">
                    <button
                      type="button"
                      onClick={() => openNewSkillModal(skill)}
                      className="text-xs font-medium text-indigo-600 hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSkill(skill.id)}
                      className="text-xs font-medium text-rose-600 hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section id="catalog-section" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">Vidhak Yantra MCP Catalog</h2>
              <p className="text-xs text-zinc-500">
                Quick-add templates across Social, Cloud, Developer, Databases, Productivity, AI,
                and Aggregators.
              </p>
            </div>
            <div className="relative w-64">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-400" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Search catalog (e.g. cloudflare, x)..."
                className="w-full rounded-lg border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {catalogCategories.map((cat) => (
              <button
                type="button"
                key={cat}
                onClick={() => setCatalogCategory(cat)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  catalogCategory === cat
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCatalog.map((item) => (
              <div
                key={item.slug}
                className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-zinc-300"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-zinc-900">{item.name}</span>
                    <span className="rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600">
                      {item.category}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-600">{item.description}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3">
                  <span className="text-[11px] text-zinc-500">{item.transport}</span>
                  <button
                    type="button"
                    onClick={() => openNewModal(item)}
                    className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-800 transition hover:bg-indigo-600 hover:text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Configure
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {isSettingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-2xl border border-zinc-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-indigo-600" />
                <h3 className="text-base font-semibold text-zinc-900">
                  Yantra Settings &amp; Observability
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex gap-2 border-b border-zinc-200 bg-white px-6 pt-3">
              <button
                type="button"
                onClick={() => setSettingsTab("observability")}
                className={`border-b-2 pb-2.5 text-xs font-semibold transition ${
                  settingsTab === "observability"
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-zinc-500 hover:text-zinc-800"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5" />
                  Observability &amp; Audit
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSettingsTab("b2b")}
                className={`border-b-2 pb-2.5 text-xs font-semibold transition ${
                  settingsTab === "b2b"
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-zinc-500 hover:text-zinc-800"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  B2B Organizations &amp; API Keys
                </span>
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto bg-white p-6">
              {settingsError && (
                <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                  <span>{settingsError}</span>
                  {authState && !authState.authenticated && (
                    <a
                      href={`${getApiBase()}/oauth/google/login?return_to=${encodeURIComponent(window.location.pathname || "/yantra")}`}
                      className="rounded-md bg-indigo-600 px-2.5 py-1 font-medium text-white hover:bg-indigo-500"
                    >
                      Sign in with Google
                    </a>
                  )}
                </div>
              )}

              {settingsTab === "observability" ? (
                <>
                  <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-4">
                    <div>
                      <p className="text-sm font-semibold text-zinc-900">
                        Tool Call Observability ({activeOrg ? activeOrg.name : "Personal"})
                      </p>
                      <p className="mt-1 text-xs text-zinc-500">
                        Off by default. When enabled, Yantra logs tool name, server, latency,
                        status, and recovery hints asynchronously after responses are sent—zero
                        impact on tool speed. Arguments and secrets are never stored.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={observabilityEnabled}
                      disabled={settingsLoading}
                      onClick={() => handleToggleObservability(!observabilityEnabled)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                        observabilityEnabled ? "bg-indigo-600" : "bg-zinc-200"
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                          observabilityEnabled ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  {auditSummary && (
                    <div className="grid grid-cols-4 gap-3">
                      <div className="rounded-lg border border-zinc-200 bg-white p-3">
                        <p className="text-[11px] text-zinc-500">Total Calls</p>
                        <p className="text-lg font-semibold text-zinc-900">
                          {auditSummary.totalCalls}
                        </p>
                      </div>
                      <div className="rounded-lg border border-zinc-200 bg-white p-3">
                        <p className="text-[11px] text-zinc-500">Success</p>
                        <p className="text-lg font-semibold text-emerald-600">
                          {auditSummary.successCount}
                        </p>
                      </div>
                      <div className="rounded-lg border border-zinc-200 bg-white p-3">
                        <p className="text-[11px] text-zinc-500">Auth Errors</p>
                        <p className="text-lg font-semibold text-amber-600">
                          {auditSummary.authErrorCount}
                        </p>
                      </div>
                      <div className="rounded-lg border border-zinc-200 bg-white p-3">
                        <p className="text-[11px] text-zinc-500">Avg Latency</p>
                        <p className="text-lg font-semibold text-indigo-600">
                          {auditSummary.avgLatencyMs} ms
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-zinc-700">Recent Tool Calls</h4>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => loadSettingsAndLogs()}
                          className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs text-zinc-700 hover:bg-zinc-50"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Refresh
                        </button>
                        <button
                          type="button"
                          onClick={handleClearLogs}
                          className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3 w-3" />
                          Clear
                        </button>
                      </div>
                    </div>

                    {auditLogs.length === 0 ? (
                      <div className="rounded-lg border border-zinc-200 bg-zinc-50/50 p-6 text-center text-xs text-zinc-500">
                        No audit logs recorded yet.
                      </div>
                    ) : (
                      <div className="max-h-60 overflow-auto rounded-lg border border-zinc-200 bg-white">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] text-zinc-500">
                            <tr>
                              <th className="px-3 py-2 font-medium">Tool</th>
                              <th className="px-3 py-2 font-medium">Server</th>
                              <th className="px-3 py-2 font-medium">Status</th>
                              <th className="px-3 py-2 font-medium">Latency</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100">
                            {auditLogs.map((log) => (
                              <tr key={log.id}>
                                <td className="px-3 py-2 font-mono text-[11px] text-zinc-900">
                                  {log.remoteTool
                                    ? `${log.toolName} → ${log.remoteTool}`
                                    : log.toolName}
                                </td>
                                <td className="px-3 py-2 text-zinc-600">{log.serverKey || "—"}</td>
                                <td className="px-3 py-2">
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                      log.status === "success"
                                        ? "bg-emerald-50 text-emerald-700"
                                        : log.status === "auth_error"
                                          ? "bg-amber-50 text-amber-700"
                                          : "bg-rose-50 text-rose-700"
                                    }`}
                                  >
                                    {log.status}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-zinc-500">{log.latencyMs} ms</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="space-y-6">
                  <form onSubmit={handleCreateOrg} className="flex gap-2">
                    <input
                      type="text"
                      value={newOrgName}
                      onChange={(e) => setNewOrgName(e.target.value)}
                      placeholder="New organization name (e.g. Acme Engineering)"
                      className="flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Create Org
                    </button>
                  </form>

                  {!activeOrg ? (
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50/50 p-6 text-center text-xs text-zinc-500">
                      Create an organization above or select one from the header workspace switcher
                      to manage members and B2B API keys.
                    </div>
                  ) : (
                    <>
                      <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4">
                        <h4 className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900">
                          <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
                          B2B Org API Keys ({activeOrg.name})
                        </h4>
                        <form onSubmit={handleCreateApiKey} className="flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={newKeyName}
                            onChange={(e) => setNewKeyName(e.target.value)}
                            placeholder="Key label (e.g. CI Agent)"
                            className="flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                          />
                          <select
                            value={newKeyRole}
                            onChange={(e) =>
                              setNewKeyRole(e.target.value as "member" | "admin" | "viewer")
                            }
                            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-800"
                          >
                            <option value="member">member</option>
                            <option value="admin">admin</option>
                            <option value="viewer">viewer (read-only)</option>
                          </select>
                          <button
                            type="submit"
                            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                          >
                            Generate Key
                          </button>
                        </form>

                        {createdRawKey && (
                          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                            <p className="font-semibold">
                              Copy your new Org API key now (shown once):
                            </p>
                            <code className="mt-1 block break-all font-mono text-[11px]">
                              {createdRawKey}
                            </code>
                          </div>
                        )}

                        <div className="space-y-1.5">
                          {orgKeys.map((k) => (
                            <div
                              key={k.id}
                              className="flex items-center justify-between rounded-lg border border-zinc-100 px-3 py-2 text-xs"
                            >
                              <div>
                                <span className="font-medium text-zinc-900">{k.name}</span>
                                <span className="ml-2 font-mono text-[11px] text-zinc-500">
                                  {k.keyPrefix}...
                                </span>
                                <span className="ml-2 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-600">
                                  {k.role}
                                </span>
                              </div>
                              {k.revokedAt ? (
                                <span className="text-[11px] text-rose-600">Revoked</span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleRevokeKey(k.id)}
                                  className="text-[11px] text-rose-600 hover:underline"
                                >
                                  Revoke
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4">
                        <h4 className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900">
                          <Users className="h-3.5 w-3.5 text-indigo-600" />
                          Members ({orgMembers.length})
                        </h4>
                        <form onSubmit={handleAddMember} className="flex flex-wrap gap-2">
                          <input
                            type="email"
                            value={newMemberEmail}
                            onChange={(e) => setNewMemberEmail(e.target.value)}
                            placeholder="teammate@company.com"
                            className="flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                          />
                          <select
                            value={newMemberRole}
                            onChange={(e) =>
                              setNewMemberRole(e.target.value as "member" | "admin" | "viewer")
                            }
                            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-800"
                          >
                            <option value="member">member</option>
                            <option value="admin">admin</option>
                            <option value="viewer">viewer</option>
                          </select>
                          <button
                            type="submit"
                            className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
                          >
                            Add Member
                          </button>
                        </form>
                        <div className="space-y-1.5">
                          {orgMembers.map((m) => (
                            <div
                              key={m.id}
                              className="flex items-center justify-between rounded-lg border border-zinc-100 px-3 py-2 text-xs"
                            >
                              <span className="text-zinc-800">{m.userEmail || m.userSub}</span>
                              <span className="rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600">
                                {m.role}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h3 className="text-base font-semibold text-zinc-900">
                {form.id ? "Edit MCP Server" : "Add MCP Server"}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveServer} className="mt-4 space-y-4">
              {formError && (
                <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="server-form-name"
                    className="mb-1 block text-xs font-medium text-zinc-700"
                  >
                    Name
                  </label>
                  <input
                    id="server-form-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. Cloudflare API MCP"
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="server-form-category"
                    className="mb-1 block text-xs font-medium text-zinc-700"
                  >
                    Category
                  </label>
                  <input
                    id="server-form-category"
                    type="text"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    placeholder="Custom"
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="server-form-url"
                  className="mb-1 block text-xs font-medium text-zinc-700"
                >
                  MCP Endpoint URL
                </label>
                <input
                  id="server-form-url"
                  type="url"
                  value={form.url}
                  onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
                  placeholder="https://mcp.cloudflare.com/mcp"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="server-form-transport"
                    className="mb-1 block text-xs font-medium text-zinc-700"
                  >
                    Connection Method (keep default if unsure)
                  </label>
                  <select
                    id="server-form-transport"
                    value={form.transport}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, transport: e.target.value as McpTransport }))
                    }
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="streamable-http">Streamable HTTP</option>
                    <option value="sse">SSE</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="server-form-auth"
                    className="mb-1 block text-xs font-medium text-zinc-700"
                  >
                    Authentication
                  </label>
                  <select
                    id="server-form-auth"
                    value={form.authType}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, authType: e.target.value as McpAuthType }))
                    }
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="none">None</option>
                    <option value="bearer">Bearer Token</option>
                    <option value="custom-headers">Custom Headers (JSON)</option>
                  </select>
                </div>
              </div>

              {form.authType === "bearer" && (
                <div>
                  <label
                    htmlFor="server-form-bearer"
                    className="mb-1 block text-xs font-medium text-zinc-700"
                  >
                    Bearer Token
                  </label>
                  <input
                    id="server-form-bearer"
                    type="password"
                    value={form.bearerToken}
                    onChange={(e) => setForm((f) => ({ ...f, bearerToken: e.target.value }))}
                    placeholder="sk-... or OAuth token"
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}

              {form.authType === "custom-headers" && (
                <div>
                  <label
                    htmlFor="server-form-headers"
                    className="mb-1 block text-xs font-medium text-zinc-700"
                  >
                    Custom Headers (JSON)
                  </label>
                  <textarea
                    id="server-form-headers"
                    rows={3}
                    value={form.customHeadersJson}
                    onChange={(e) => setForm((f) => ({ ...f, customHeadersJson: e.target.value }))}
                    className="w-full rounded-lg border border-zinc-200 bg-white p-2 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}

              {!activeOrgId && form.authType !== "none" && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                  In Personal (local) mode, credentials are stored unencrypted in browser
                  localStorage. Sign in and select a cloud workspace for AES-256-GCM encrypted
                  storage.
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-zinc-200 pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-zinc-200 px-3.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  {form.id ? "Save Changes" : "Save MCP Server"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isSkillModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h3 className="text-base font-semibold text-zinc-900">
                {skillFormId ? "Edit Agent Skill" : "Teach AI a New Skill"}
              </h3>
              <button
                type="button"
                onClick={() => setIsSkillModalOpen(false)}
                className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSkill} className="mt-4 space-y-4">
              {skillFormError && (
                <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {skillFormError}
                </div>
              )}

              <div>
                <label
                  htmlFor="skill-name-input"
                  className="mb-1 block text-xs font-medium text-zinc-700"
                >
                  Skill Name
                </label>
                <input
                  id="skill-name-input"
                  type="text"
                  value={skillName}
                  onChange={(e) => setSkillName(e.target.value)}
                  placeholder="e.g. Polite Customer Reply, Safe DB Check"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="skill-desc-input"
                  className="mb-1 block text-xs font-medium text-zinc-700"
                >
                  When should the AI use this? (optional)
                </label>
                <input
                  id="skill-desc-input"
                  type="text"
                  value={skillDescription}
                  onChange={(e) => setSkillDescription(e.target.value)}
                  placeholder="e.g. Whenever replying to a support ticket or email"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="skill-instructions-input"
                  className="mb-1 block text-xs font-medium text-zinc-700"
                >
                  Step-by-step Instructions (plain English)
                </label>
                <textarea
                  id="skill-instructions-input"
                  rows={4}
                  value={skillInstructions}
                  onChange={(e) => setSkillInstructions(e.target.value)}
                  placeholder="Tell the AI what rules, checks, or steps to follow..."
                  className="w-full rounded-lg border border-zinc-200 bg-white p-2.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="skill-tier-select"
                  className="mb-1 block text-xs font-medium text-zinc-700"
                >
                  Thinking Depth (Skill Tier)
                </label>
                <select
                  id="skill-tier-select"
                  value={skillTier}
                  onChange={(e) => setSkillTier(e.target.value as SkillTier)}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="weak">Weak — Quick &amp; light simple check</option>
                  <option value="low">Low — Standard everyday tasks</option>
                  <option value="high">High — Thorough multi-step work</option>
                  <option value="max">Max — Deep careful reasoning / critical actions</option>
                </select>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-zinc-700">Link to Apps / MCPs</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSkillAttachmentMode("independent")}
                    className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                      skillAttachmentMode === "independent"
                        ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                        : "border-zinc-200 bg-white text-zinc-700"
                    }`}
                  >
                    <p className="font-semibold">Independent Skill</p>
                    <p className="text-[11px] opacity-80">Works on its own without any MCP</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSkillAttachmentMode("attached")}
                    className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                      skillAttachmentMode === "attached"
                        ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                        : "border-zinc-200 bg-white text-zinc-700"
                    }`}
                  >
                    <p className="font-semibold">Attach to MCP / Tools</p>
                    <p className="text-[11px] opacity-80">Auto-suggested when called</p>
                  </button>
                </div>

                {skillAttachmentMode === "attached" && (
                  <div className="max-h-48 space-y-2 overflow-y-auto rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                    {servers.length === 0 ? (
                      <p className="text-xs text-zinc-500">
                        Add an MCP server first, or save as an Independent Skill.
                      </p>
                    ) : (
                      servers.map((srv) => {
                        const checked = skillAttachedServerIds.includes(srv.id);
                        return (
                          <div
                            key={srv.id}
                            className="space-y-1.5 rounded-md border border-zinc-200 bg-white p-2.5"
                          >
                            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-900">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSkillAttachedServerIds((prev) => [...prev, srv.id]);
                                  } else {
                                    setSkillAttachedServerIds((prev) =>
                                      prev.filter((id) => id !== srv.id),
                                    );
                                  }
                                }}
                                className="rounded border-zinc-300 text-indigo-600"
                              />
                              <span>{srv.name}</span>
                            </label>
                            {checked && (
                              <input
                                type="text"
                                value={skillAttachedToolsMap[srv.id] || ""}
                                onChange={(e) =>
                                  setSkillAttachedToolsMap((prev) => ({
                                    ...prev,
                                    [srv.id]: e.target.value,
                                  }))
                                }
                                placeholder="Optional specific tool names (comma-separated, blank = whole MCP)"
                                className="w-full rounded border border-zinc-200 px-2 py-1 text-[11px] text-zinc-800 focus:border-indigo-500 focus:outline-none"
                              />
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-zinc-200 pt-4">
                <button
                  type="button"
                  onClick={() => setIsSkillModalOpen(false)}
                  className="rounded-lg border border-zinc-200 px-3.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  {skillFormId ? "Save Skill" : "Create Skill"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isExportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h3 className="text-base font-semibold text-zinc-900">Import / Export mcp.json</h3>
              <button
                type="button"
                onClick={() => setIsExportOpen(false)}
                className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-5">
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-700">
                    Export Connected MCPs (Cursor / Claude Desktop format)
                  </span>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-zinc-600">
                      <input
                        type="checkbox"
                        checked={includeSecretsInExport}
                        onChange={(e) => setIncludeSecretsInExport(e.target.checked)}
                        className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      Include secrets
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(
                          buildMcpJsonExport(true, includeSecretsInExport),
                        );
                        setCopiedFlag(true);
                        setTimeout(() => setCopiedFlag(false), 1800);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs text-zinc-700 hover:bg-zinc-50"
                    >
                      <Copy className="h-3 w-3" />
                      {copiedFlag ? "Copied!" : "Copy Connected"}
                    </button>
                  </div>
                </div>
                <pre className="max-h-44 overflow-auto rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono text-[11px] text-zinc-800">
                  {buildMcpJsonExport(true, includeSecretsInExport)}
                </pre>
              </div>

              <div className="border-t border-zinc-200 pt-4">
                <label
                  htmlFor="import-mcp-json"
                  className="mb-2 block text-xs font-medium text-zinc-700"
                >
                  Import from mcp.json
                </label>
                <textarea
                  id="import-mcp-json"
                  rows={5}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder='{"mcpServers": {"my-mcp": {"url": "https://..."}}}'
                  className="w-full rounded-lg border border-zinc-200 bg-white p-3 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                />
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={handleImportMcpJson}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Import Servers
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
