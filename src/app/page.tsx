"use client";

import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Copy,
  KeyRound,
  Layers,
  LogOut,
  MessageCircle,
  Play,
  Plug,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Terminal,
  Trash2,
  Unplug,
  UserRound,
  X,
} from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import type React from "react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import CatalogSection from "@/components/hub/CatalogSection";
import McpIcon from "@/components/hub/McpIcon";
import PromoLanding from "@/components/hub/PromoLanding";
import SkillsDirectorySection from "@/components/hub/SkillsDirectorySection";
import SkillsSection from "@/components/hub/SkillsSection";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { getApiBase } from "@/lib/api-base";
import { getAuthDisplay } from "@/lib/auth-display";
import { MCP_CATALOG } from "@/lib/catalog";
import { iconCandidates } from "@/lib/mcp-icon";
import { describeServerStatus, describeTokenExpiry, isDestructiveTool } from "@/lib/server-health";
import type { LoadedSkillsShResult } from "@/lib/skills-sh";
import type {
  AgentSkillItem,
  AuditLogItem,
  AuditSummary,
  AuthState,
  OrgApiKeyItem,
  OrgItem,
  OrgMember,
  PersonalAccessTokenItem,
  ServerFormState,
  SkillAttachmentItem,
  SkillTier,
} from "@/types/hub-ui";
import type { McpCatalogTemplate, McpServerConfig, McpTool, McpTransport } from "@/types/mcp";

const SettingsModal = dynamic(() => import("@/components/hub/SettingsModal"), { ssr: false });
const ServerModal = dynamic(() => import("@/components/hub/ServerModal"), { ssr: false });
const SkillModal = dynamic(() => import("@/components/hub/SkillModal"), { ssr: false });
const ImportExportModal = dynamic(() => import("@/components/hub/ImportExportModal"), {
  ssr: false,
});
const FeedbackModal = dynamic(() => import("@/components/hub/FeedbackModal"), { ssr: false });

const STORAGE_KEY = "mcp_hub_servers_v1";
const SKILLS_STORAGE_KEY = "mcp_hub_skills_v1";
const TOOLS_PAGE_SIZE = 30;
const CATALOG_PAGE_SIZE = 6;

const EMPTY_FORM: ServerFormState = {
  name: "",
  description: "",
  category: "Custom",
  url: "",
  transport: "streamable-http",
  authType: "none",
  bearerToken: "",
  customHeadersJson: '{\n  "x-api-key": ""\n}',
  oauthClientId: "",
  oauthClientSecret: "",
  oauthTokenAuthMethod: "",
  oauthScope: "",
  oauthAuthorizationEndpoint: "",
  oauthTokenEndpoint: "",
  oauthResource: "",
};

function sameOrigin(a: string, b: string): boolean {
  try {
    return new URL(a).origin === new URL(b).origin;
  } catch {
    return a.toLowerCase() === b.toLowerCase();
  }
}

const LEGACY_AGGREGATOR_URL_MAP: Array<[RegExp, string]> = [
  [/^https:\/\/mcp\.composio\.dev\/your-server-id\/?$/i, "https://connect.composio.dev/mcp"],
  [
    /^https:\/\/mcp\.zapier\.com\/api\/mcp\/s\/your-server-key\/mcp\/?$/i,
    "https://mcp.zapier.com/api/v1/connect",
  ],
  [/^https:\/\/mcp\.pipedream\.com\/?$/i, "https://mcp.pipedream.net/v2"],
];

function migrateLegacyServerUrls(list: McpServerConfig[]): McpServerConfig[] {
  return list.map((srv) => {
    const trimmed = srv.url?.trim() || "";
    for (const [pattern, replacement] of LEGACY_AGGREGATOR_URL_MAP) {
      if (pattern.test(trimmed)) return { ...srv, url: replacement };
    }
    return srv;
  });
}

export default function McpHubPage() {
  const [servers, setServers] = useState<McpServerConfig[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [connectedBanner, setConnectedBanner] = useState<string | null>(null);

  const [selectedServerId, setSelectedServerId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"tools" | "resources" | "prompts" | "skills">(
    "tools",
  );
  const [toolSearch, setToolSearch] = useState("");
  const [selectedTool, setSelectedTool] = useState<McpTool | null>(null);
  const [toolArgsInput, setToolArgsInput] = useState("{}");
  const [toolRunning, setToolRunning] = useState(false);
  const [toolOutput, setToolOutput] = useState<string | null>(null);

  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogCategory, setCatalogCategory] = useState("All");
  const [activeDiscoveryTab, setActiveDiscoveryTab] = useState<
    "discover" | "catalog" | "playbooks"
  >("discover");
  const [serverSearch, setServerSearch] = useState("");
  const [serverStatusFilter, setServerStatusFilter] = useState<
    "all" | "connected" | "disconnected"
  >("all");
  const [isCommandSearchOpen, setIsCommandSearchOpen] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState<ServerFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [copiedFlag, setCopiedFlag] = useState(false);
  const [endpointCopied, setEndpointCopied] = useState(false);
  const [endpointCopyError, setEndpointCopyError] = useState<string | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [avatarFailedUrl, setAvatarFailedUrl] = useState<string | null>(null);
  const accountWrapperRef = useRef<HTMLDivElement | null>(null);
  const accountTriggerRef = useRef<HTMLButtonElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const accountMenuFocusModeRef = useRef<"pointer" | "keyboard">("pointer");
  const [copyError, setCopyError] = useState<string | null>(null);
  const [includeSecretsInExport, setIncludeSecretsInExport] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [oauthStarting, setOauthStarting] = useState(false);
  const [quickGoal, setQuickGoal] = useState("");
  const [useAdvancedJsonArgs, setUseAdvancedJsonArgs] = useState(false);
  const [toolArgDrafts, setToolArgDrafts] = useState<Record<string, string>>({});
  const [visibleToolCount, setVisibleToolCount] = useState(TOOLS_PAGE_SIZE);
  const [catalogExpanded, setCatalogExpanded] = useState(false);
  const [visibleCatalogCount, setVisibleCatalogCount] = useState(CATALOG_PAGE_SIZE);
  const toolsSentinelRef = useRef<HTMLDivElement | null>(null);
  const catalogSentinelRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydratedOnceRef = useRef(false);
  const tabRefs = useRef<
    Record<"tools" | "resources" | "prompts" | "skills", HTMLButtonElement | null>
  >({
    tools: null,
    resources: null,
    prompts: null,
    skills: null,
  });
  const serverListRef = useRef<HTMLElement | null>(null);
  const tabListId = useId();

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
  const [authChecked, setAuthChecked] = useState(false);
  const [orgs, setOrgs] = useState<OrgItem[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string>("");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<"observability" | "b2b" | "tokens">(
    "observability",
  );
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const [accessTokens, setAccessTokens] = useState<PersonalAccessTokenItem[]>([]);
  const [createdAccessToken, setCreatedAccessToken] = useState<string | null>(null);
  const [createdAccessCommand, setCreatedAccessCommand] = useState<string | null>(null);
  const [tokensLoading, setTokensLoading] = useState(false);
  const [tokensError, setTokensError] = useState<string | null>(null);

  const [observabilityEnabled, setObservabilityEnabled] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [auditSummary, setAuditSummary] = useState<AuditSummary | null>(null);

  const [orgMembers, setOrgMembers] = useState<OrgMember[]>([]);
  const [orgKeys, setOrgKeys] = useState<OrgApiKeyItem[]>([]);
  const [createdRawKey, setCreatedRawKey] = useState<string | null>(null);

  const activeOrg = useMemo(
    () => orgs.find((o) => o.id === activeOrgId) ?? null,
    [orgs, activeOrgId],
  );

  const loadPersonalServers = useCallback(
    async (dbConfigured: boolean, preferredGithubLogin?: string) => {
      let localServers: McpServerConfig[] = [];
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? (JSON.parse(raw) as McpServerConfig[]) : [];
        localServers = Array.isArray(parsed) ? migrateLegacyServerUrls(parsed) : [];
      } catch {
        localServers = [];
      }

      if (!dbConfigured) {
        setServers(localServers);
        setSelectedServerId((current) =>
          current && localServers.some((server) => server.id === current)
            ? current
            : (localServers[0]?.id ?? null),
        );
        return;
      }

      try {
        const response = await fetch(`${getApiBase()}/servers`, { cache: "no-store" });
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(
            errorData.error || `Failed to load saved MCP servers (${response.status}).`,
          );
        }
        const data = await response.json();
        const cloudServers = Array.isArray(data.servers)
          ? (data.servers as Array<Record<string, unknown>>).map((server) => {
              const template = MCP_CATALOG.find((item) => item.slug === String(server.slug || ""));
              return {
                ...server,
                id: String(server.id || ""),
                name: String(server.name || "MCP Server"),
                description: String(server.description || template?.description || ""),
                category: String(server.category || template?.category || "Developer"),
                url: String(server.url || ""),
                transport: server.transport === "sse" ? "sse" : "streamable-http",
                authType:
                  server.authType === "bearer" ||
                  server.authType === "custom-headers" ||
                  server.authType === "oauth"
                    ? server.authType
                    : "none",
                bearerToken: undefined,
                customHeaders: undefined,
                hasCredentials: Boolean(server.hasCredentials),
                cloudManaged: true,
                status:
                  server.status === "connected" || server.status === "error"
                    ? server.status
                    : "disconnected",
                tools: Array.isArray(server.tools) ? server.tools : [],
                resources: Array.isArray(server.resources) ? server.resources : [],
                prompts: Array.isArray(server.prompts) ? server.prompts : [],
                lastError: typeof server.lastError === "string" ? server.lastError : undefined,
                credentialsUnreadable: server.credentialsUnreadable === true,
                tokenExpiresAt:
                  typeof server.tokenExpiresAt === "number" ? server.tokenExpiresAt : null,
              } as McpServerConfig;
            })
          : [];
        const cloudIds = new Set(cloudServers.map((server) => server.id));
        const mergedServers = [
          ...cloudServers,
          ...localServers.filter((server) => !cloudIds.has(server.id)),
        ];
        setServers(mergedServers);
        setWorkspaceError(null);
        setSelectedServerId((current) => {
          if (preferredGithubLogin) {
            const githubServer = cloudServers.find(
              (server) =>
                server.slug === "github-mcp" ||
                server.name.toLowerCase().includes(preferredGithubLogin.toLowerCase()),
            );
            if (githubServer) return githubServer.id;
          }
          return current && mergedServers.some((server) => server.id === current)
            ? current
            : (mergedServers[0]?.id ?? null);
        });
      } catch (err) {
        setServers(localServers);
        setSelectedServerId((current) =>
          current && localServers.some((server) => server.id === current)
            ? current
            : (localServers[0]?.id ?? null),
        );
        setWorkspaceError(
          err instanceof Error ? err.message : "Failed to load saved MCP servers from Yantra.",
        );
      }
    },
    [],
  );

  const loadWorkspaceContext = useCallback(
    async (preferredGithubLogin?: string) => {
      const api = getApiBase();
      let isAuthenticated = false;
      try {
        const meRes = await fetch(`${api}/oauth/me`, { cache: "no-store" });
        if (meRes.ok) {
          const meData = (await meRes.json()) as AuthState;
          setAuthState(meData);
          isAuthenticated = Boolean(meData.authenticated);
          if (meData.authenticated && meData.dbConfigured) {
            const orgRes = await fetch(`${api}/orgs`, { cache: "no-store" });
            if (orgRes.ok) {
              const orgData = await orgRes.json();
              if (Array.isArray(orgData.orgs)) setOrgs(orgData.orgs);
            }
          }
          await loadPersonalServers(
            Boolean(meData.authenticated && meData.dbConfigured),
            preferredGithubLogin,
          );
        }
      } catch {
        // ignore if worker auth endpoints are unavailable
      }
      try {
        const skillsRes = await fetch(`${api}/skills`, { cache: "no-store" });
        if (skillsRes.ok) {
          const skillsData = await skillsRes.json();
          if (
            Array.isArray(skillsData.skills) &&
            (isAuthenticated || skillsData.skills.length > 0)
          ) {
            setSkills(skillsData.skills as AgentSkillItem[]);
          }
        }
      } catch {
        // keep local skills if backend skills API is unavailable
      } finally {
        setAuthChecked(true);
      }
    },
    [loadPersonalServers],
  );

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
        if (setRes.status === 404) {
          setSettingsError(
            "Cloud workspace settings and audit logs require the Cloudflare Worker gateway.",
          );
          return;
        }
        if (!setRes.ok) {
          const errData = await setRes.json().catch(() => ({}));
          setSettingsError(errData.error || `Failed to load settings (HTTP ${setRes.status}).`);
          return;
        }
        const sData = await setRes.json().catch(() => null);
        setObservabilityEnabled(Boolean(sData?.settings?.observabilityEnabled));
        if (sData?.workerGateway === false) {
          setSettingsError(
            "Running in standalone Next.js local mode. Cloud observability & B2B orgs require the Cloudflare Worker gateway.",
          );
        }
        if (obsRes.ok) {
          const oData = await obsRes.json().catch(() => null);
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

  const loadAccessTokens = useCallback(async () => {
    const api = getApiBase();
    setTokensLoading(true);
    setTokensError(null);
    try {
      const res = await fetch(`${api}/tokens`, { cache: "no-store" });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to load access tokens (HTTP ${res.status}).`);
      }
      const data = await res.json().catch(() => null);
      setAccessTokens(Array.isArray(data?.tokens) ? data.tokens : []);
    } catch (err) {
      setTokensError(err instanceof Error ? err.message : "Failed to load access tokens");
    } finally {
      setTokensLoading(false);
    }
  }, []);

  const startMcpOAuth = useCallback(
    async (target: {
      id?: string;
      slug?: string;
      name: string;
      url: string;
      transport: McpTransport;
      oauthClientId?: string;
      oauthClientSecret?: string;
      oauthCredentialId?: string;
      oauthTokenAuthMethod?: string;
      oauthScope?: string;
      oauthAuthorizationEndpoint?: string;
      oauthTokenEndpoint?: string;
      oauthResource?: string;
    }) => {
      const cleanUrl = target.url.trim();
      try {
        const parsed = new URL(cleanUrl);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          setFormError("URL must start with http:// or https://");
          setWorkspaceError("URL must start with http:// or https://");
          return;
        }
      } catch {
        const msg = "Please enter a valid MCP server URL before connecting with OAuth.";
        setFormError(msg);
        setWorkspaceError(msg);
        return;
      }

      setFormError(null);
      setWorkspaceError(null);
      setOauthStarting(true);
      try {
        const res = await fetch(`${getApiBase()}/oauth/mcp/start`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: cleanUrl,
            name: target.name.trim() || new URL(cleanUrl).hostname,
            transport: target.transport || "streamable-http",
            returnTo: window.location.pathname.startsWith("/yantra") ? "/yantra" : "/",
            slug: target.slug || undefined,
            serverId: target.id || undefined,
            scope: target.oauthScope?.trim() || undefined,
            clientId: target.oauthClientId?.trim() || undefined,
            clientSecret: target.oauthClientSecret?.trim() || undefined,
            credentialId: target.oauthCredentialId || undefined,
            tokenAuthMethod: target.oauthTokenAuthMethod?.trim() || undefined,
            authorizationEndpoint: target.oauthAuthorizationEndpoint?.trim() || undefined,
            tokenEndpoint: target.oauthTokenEndpoint?.trim() || undefined,
            resource: target.oauthResource?.trim() || undefined,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          authorizeUrl?: string;
          loginUrl?: string;
          error?: string;
        };
        if (res.status === 401 && data.loginUrl) {
          window.location.assign(data.loginUrl);
          return;
        }
        if (!res.ok || !data.ok || !data.authorizeUrl) {
          const msg = data.error || "Failed to initialize MCP OAuth flow.";
          setFormError(msg);
          setWorkspaceError(msg);
          if (target.id) {
            setServers((prev) =>
              prev.map((s) => (s.id === target.id ? { ...s, status: "error", lastError: msg } : s)),
            );
          }
          return;
        }
        window.location.assign(data.authorizeUrl);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to initialize MCP OAuth flow.";
        setFormError(msg);
        setWorkspaceError(msg);
      } finally {
        setOauthStarting(false);
      }
    },
    [],
  );

  const refreshLocalOAuthIfNeeded = useCallback(
    async (server: McpServerConfig): Promise<McpServerConfig> => {
      if (
        server.cloudManaged ||
        server.authType !== "oauth" ||
        !server.refreshToken ||
        !server.oauthTokenEndpoint ||
        !server.oauthClientId
      ) {
        return server;
      }
      const expiresAt = Number(server.tokenExpiresAt || 0);
      if (server.bearerToken && (!expiresAt || expiresAt > Date.now() + 2 * 60 * 1000)) {
        return server;
      }
      const res = await fetch(`${getApiBase()}/oauth/mcp/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credentialId: server.oauthCredentialId,
          refreshToken: server.refreshToken,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        accessToken?: string;
        refreshToken?: string;
        tokenExpiresAt?: number | null;
      };
      if (!res.ok || !data.ok || !data.accessToken) {
        const message =
          (data as { error?: string }).error ||
          "Token refresh failed. Reconnect this server to continue.";
        setServers((prev) =>
          prev.map((s) => (s.id === server.id ? { ...s, status: "error", lastError: message } : s)),
        );
        return { ...server, status: "error", lastError: message };
      }
      const updated: McpServerConfig = {
        ...server,
        bearerToken: data.accessToken,
        refreshToken: data.refreshToken || server.refreshToken,
        tokenExpiresAt: data.tokenExpiresAt ?? server.tokenExpiresAt,
      };
      setServers((prev) => prev.map((s) => (s.id === server.id ? updated : s)));
      return updated;
    },
    [],
  );

  const handleConnect = useCallback(
    async (server: McpServerConfig) => {
      if (server.authType === "oauth" && !server.bearerToken && !server.hasCredentials) {
        await startMcpOAuth(server);
        return;
      }

      setServers((prev) =>
        prev.map((s) =>
          s.id === server.id ? { ...s, status: "connecting", lastError: undefined } : s,
        ),
      );

      try {
        const readyServer = await refreshLocalOAuthIfNeeded(server);
        const res = await fetch(`${getApiBase()}/mcp`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "connect",
            serverId: readyServer.cloudManaged ? readyServer.id : undefined,
            url: readyServer.url,
            transport: readyServer.transport,
            authType: readyServer.authType,
            bearerToken: readyServer.bearerToken,
            customHeaders: readyServer.customHeaders,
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
    },
    [refreshLocalOAuthIfNeeded, startMcpOAuth],
  );

  useEffect(() => {
    const firstRun = !hydratedOnceRef.current;
    hydratedOnceRef.current = true;
    if (!firstRun) {
      // Org switch: refresh the cloud list only. Re-reading the localStorage
      // snapshot here would overwrite the live server list.
      void loadWorkspaceContext();
      return;
    }
    let ghUserForSelection: string | undefined;
    let mcpOAuthConnectedName: string | undefined;
    let githubErrorMessage: string | null = null;
    let mcpOAuthPending = false;
    try {
      const params = new URLSearchParams(window.location.search);
      const ghUser = params.get("gh_connected");
      ghUserForSelection = ghUser || undefined;
      if (ghUser) {
        setConnectedBanner(`GitHub (@${ghUser}) connected and saved to Vidhak Yantra.`);
      }
      const mcpOAuthConnected = params.get("mcp_oauth_connected");
      if (mcpOAuthConnected) {
        mcpOAuthConnectedName = mcpOAuthConnected;
        setConnectedBanner(
          `${mcpOAuthConnected} connected via OAuth 2.1 and saved to Vidhak Yantra.`,
        );
      }
      if (params.get("mcp_oauth") === "success") {
        mcpOAuthPending = true;
      }
      const mcpOAuthError = params.get("mcp_oauth_error");
      if (mcpOAuthError) {
        githubErrorMessage = mcpOAuthError;
      }
      const githubError = params.get("gh_error");
      const githubErrorDetail = params.get("gh_error_detail");
      if (githubError) {
        const messages: Record<string, string> = {
          invalid_state: "GitHub connection could not be verified. Start the connection again.",
          yantra_signin_required: "Sign in to Yantra before connecting GitHub.",
          yantra_account_changed:
            "The Yantra account changed during GitHub sign-in. Retry the connection.",
          storage_unavailable:
            "GitHub was not connected because Yantra cloud storage is unavailable.",
          connection_save_failed:
            "GitHub authorized successfully, but Yantra could not save the connection.",
          token_exchange_failed:
            "GitHub authorization could not be completed. Retry the connection.",
          missing_access_token: "GitHub did not return an access token. Retry the connection.",
          access_denied:
            "GitHub authorization was canceled or blocked by an organization OAuth policy. Approve the app in your GitHub org settings or connect with a Personal Access Token.",
          bad_verification_code:
            "GitHub authorization code expired or was already used. Click Connect GitHub again to start a fresh sign-in.",
          redirect_uri_mismatch:
            "GitHub OAuth callback URL mismatch. Verify your GitHub OAuth App callback URL matches this hub.",
          incorrect_client_credentials:
            "GitHub OAuth App credentials are invalid or expired. Check your Client ID and Client Secret.",
          unverified_user_email:
            "Verify your primary email address on GitHub before authorizing this connection.",
          application_suspended: "This GitHub OAuth App is currently suspended on GitHub.",
          temporarily_unavailable:
            "GitHub OAuth is temporarily unavailable. Please retry in a moment.",
        };
        const baseMsg = messages[githubError] || `GitHub connection failed (${githubError}).`;
        githubErrorMessage =
          githubErrorDetail && !baseMsg.includes(githubErrorDetail)
            ? `${baseMsg} (${githubErrorDetail})`
            : baseMsg;
      }
      if (
        ghUser ||
        githubError ||
        githubErrorDetail ||
        mcpOAuthConnected ||
        mcpOAuthPending ||
        mcpOAuthError
      ) {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("gh_connected");
        cleanUrl.searchParams.delete("gh_error");
        cleanUrl.searchParams.delete("gh_error_detail");
        cleanUrl.searchParams.delete("mcp_oauth");
        cleanUrl.searchParams.delete("mcp_oauth_connected");
        cleanUrl.searchParams.delete("mcp_oauth_error");
        window.history.replaceState(
          {},
          "",
          `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`,
        );
      }
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as McpServerConfig[];
        if (Array.isArray(parsed)) {
          const migrated = migrateLegacyServerUrls(parsed);
          setServers(migrated);
          if (migrated.length > 0) setSelectedServerId(migrated[0].id);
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
    void (async () => {
      let oauthConnectedServer: McpServerConfig | null = null;
      if (mcpOAuthPending) {
        try {
          const res = await fetch(`${getApiBase()}/oauth/mcp/result`, { cache: "no-store" });
          const data = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            error?: string;
            connection?: {
              serverId?: string;
              name: string;
              slug?: string;
              url: string;
              transport: "streamable-http" | "sse";
              accessToken: string;
              refreshToken?: string;
              tokenExpiresAt?: number | null;
              oauthClientId?: string;
              oauthCredentialId?: string;
              oauthTokenAuthMethod?: string;
              oauthScope?: string;
              oauthAuthorizationEndpoint?: string;
              oauthTokenEndpoint?: string;
              oauthResource?: string;
            };
          };
          if (res.ok && data.ok && data.connection) {
            const conn = data.connection;
            const raw = localStorage.getItem(STORAGE_KEY);
            const parsed = raw ? (JSON.parse(raw) as McpServerConfig[]) : [];
            const currentList = Array.isArray(parsed) ? migrateLegacyServerUrls(parsed) : [];
            const existing = currentList.find(
              (s) =>
                (conn.serverId && s.id === conn.serverId) ||
                s.url.trim().toLowerCase() === conn.url.trim().toLowerCase(),
            );
            const nextServer: McpServerConfig = existing
              ? {
                  ...existing,
                  name: conn.name || existing.name,
                  slug: conn.slug || existing.slug,
                  url: conn.url,
                  transport: conn.transport,
                  authType: "oauth",
                  bearerToken: conn.accessToken,
                  refreshToken: conn.refreshToken || existing.refreshToken,
                  tokenExpiresAt: conn.tokenExpiresAt ?? existing.tokenExpiresAt,
                  oauthClientId: conn.oauthClientId || existing.oauthClientId,
                  oauthCredentialId: conn.oauthCredentialId || existing.oauthCredentialId,
                  oauthTokenAuthMethod: conn.oauthTokenAuthMethod || existing.oauthTokenAuthMethod,
                  oauthScope: conn.oauthScope || existing.oauthScope,
                  oauthAuthorizationEndpoint:
                    conn.oauthAuthorizationEndpoint || existing.oauthAuthorizationEndpoint,
                  oauthTokenEndpoint: conn.oauthTokenEndpoint || existing.oauthTokenEndpoint,
                  oauthResource: conn.oauthResource || existing.oauthResource,
                  status: "disconnected",
                  lastError: undefined,
                }
              : {
                  id:
                    conn.serverId || `mcp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  slug: conn.slug,
                  name: conn.name || "OAuth MCP Server",
                  category: "Cloud",
                  url: conn.url,
                  transport: conn.transport,
                  authType: "oauth",
                  bearerToken: conn.accessToken,
                  refreshToken: conn.refreshToken,
                  tokenExpiresAt: conn.tokenExpiresAt ?? null,
                  oauthClientId: conn.oauthClientId,
                  oauthCredentialId: conn.oauthCredentialId,
                  oauthTokenAuthMethod: conn.oauthTokenAuthMethod,
                  oauthScope: conn.oauthScope,
                  oauthAuthorizationEndpoint: conn.oauthAuthorizationEndpoint,
                  oauthTokenEndpoint: conn.oauthTokenEndpoint,
                  oauthResource: conn.oauthResource,
                  status: "disconnected",
                  tools: [],
                  resources: [],
                  prompts: [],
                };
            const updatedList = existing
              ? currentList.map((s) => (s.id === existing.id ? nextServer : s))
              : [nextServer, ...currentList];
            localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedList));
            setServers(updatedList);
            setSelectedServerId(nextServer.id);
            setConnectedBanner(`Connected ${nextServer.name} via OAuth 2.1.`);
            oauthConnectedServer = nextServer;
          } else if (data.error) {
            githubErrorMessage = data.error;
          }
        } catch (err) {
          githubErrorMessage =
            err instanceof Error ? err.message : "Failed to complete OAuth connection.";
        }
      }
      await loadWorkspaceContext(ghUserForSelection || mcpOAuthConnectedName);
      if (oauthConnectedServer) {
        void handleConnect(oauthConnectedServer);
      }
      if (githubErrorMessage) setWorkspaceError(githubErrorMessage);
    })();
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, [loadWorkspaceContext, handleConnect]);

  // A pending "remove" confirmation lapses on its own, so a card cannot sit in a
  // half-confirmed state for the rest of the session.
  useEffect(() => {
    if (!confirmDeleteId) return;
    const timer = setTimeout(() => setConfirmDeleteId(null), 5000);
    return () => clearTimeout(timer);
  }, [confirmDeleteId]);

  useEffect(() => {
    if (!hydrated || activeOrgId) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(servers.filter((server) => !server.cloudManaged)),
      );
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
          (att.url && sameOrigin(att.url, srvUrl));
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

  const filteredServers = useMemo(() => {
    const query = serverSearch.trim().toLowerCase();
    return servers.filter((server) => {
      const matchesSearch =
        !query ||
        server.name.toLowerCase().includes(query) ||
        server.url.toLowerCase().includes(query);
      const statusGroup = server.status === "connected" ? "connected" : "disconnected";
      const matchesStatus = serverStatusFilter === "all" || serverStatusFilter === statusGroup;
      return matchesSearch && matchesStatus;
    });
  }, [servers, serverSearch, serverStatusFilter]);

  const selectedServerSkills = useMemo(() => {
    if (!selectedServer) return [];
    const srvUrl = selectedServer.url.toLowerCase();
    const srvId = selectedServer.id.toLowerCase();
    return skills.filter((skill) =>
      (skill.attachedMcps ?? []).some(
        (att) =>
          (att.serverId && att.serverId.toLowerCase() === srvId) ||
          (att.url && sameOrigin(att.url, srvUrl)),
      ),
    );
  }, [skills, selectedServer]);

  const unifiedEndpoint = `${getApiBase()}/mcp`;

  const focusQuickGoal = useCallback(() => {
    setIsCommandSearchOpen(true);
    setTimeout(() => document.getElementById("quick-goal-input")?.focus(), 0);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        focusQuickGoal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [focusQuickGoal]);

  const handleCopyEndpoint = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(unifiedEndpoint);
      setEndpointCopied(true);
      setEndpointCopyError(null);
      setTimeout(() => setEndpointCopied(false), 1600);
    } catch {
      setEndpointCopyError("Could not copy the endpoint. Select the URL and copy it manually.");
    }
  }, [unifiedEndpoint]);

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

  const visibleTools = useMemo(
    () => filteredTools.slice(0, visibleToolCount),
    [filteredTools, visibleToolCount],
  );

  const visibleCatalog = useMemo(
    () => filteredCatalog.slice(0, visibleCatalogCount),
    [filteredCatalog, visibleCatalogCount],
  );

  useEffect(() => {
    void selectedServerId;
    void toolSearch;
    setVisibleToolCount(TOOLS_PAGE_SIZE);
  }, [selectedServerId, toolSearch]);

  useEffect(() => {
    void catalogSearch;
    void catalogCategory;
    setCatalogExpanded(false);
    setVisibleCatalogCount(CATALOG_PAGE_SIZE);
  }, [catalogSearch, catalogCategory]);

  useEffect(() => {
    const node = toolsSentinelRef.current;
    if (!node || visibleToolCount >= filteredTools.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleToolCount((c) => Math.min(c + TOOLS_PAGE_SIZE, filteredTools.length));
        }
      },
      { rootMargin: "120px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visibleToolCount, filteredTools.length]);

  useEffect(() => {
    const node = catalogSentinelRef.current;
    if (!catalogExpanded || !node || visibleCatalogCount >= filteredCatalog.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCatalogCount((c) => Math.min(c + CATALOG_PAGE_SIZE, filteredCatalog.length));
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [catalogExpanded, visibleCatalogCount, filteredCatalog.length]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    if (accountMenuFocusModeRef.current === "keyboard") {
      const frame = requestAnimationFrame(() => {
        const firstItem = accountMenuRef.current?.querySelector<HTMLElement>(
          '[role="menuitem"]:not([disabled])',
        );
        firstItem?.focus();
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [accountMenuOpen]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (accountWrapperRef.current && !accountWrapperRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const handleFocusIn = (event: FocusEvent) => {
      if (accountWrapperRef.current && !accountWrapperRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setAccountMenuOpen(false);
      requestAnimationFrame(() => accountTriggerRef.current?.focus());
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountMenuOpen]);

  const handleAccountTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      accountMenuFocusModeRef.current = "keyboard";
      if (!accountMenuOpen) {
        setAccountMenuOpen(true);
      } else {
        const firstItem = accountMenuRef.current?.querySelector<HTMLElement>(
          '[role="menuitem"]:not([disabled])',
        );
        firstItem?.focus();
      }
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      accountMenuFocusModeRef.current = "keyboard";
    }
  };

  const handleAccountMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Tab") {
      setAccountMenuOpen(false);
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = Array.from(
      accountMenuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ??
        [],
    );
    if (items.length === 0) return;
    event.preventDefault();
    const currentIndex = items.indexOf(document.activeElement as HTMLElement);
    let nextIndex = 0;
    if (event.key === "End") {
      nextIndex = items.length - 1;
    } else if (event.key === "ArrowDown") {
      nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % items.length;
    } else if (event.key === "ArrowUp") {
      nextIndex = currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
    }
    items[nextIndex]?.focus();
  };

  const handleSignOut = async () => {
    setAccountMenuOpen(false);
    setWorkspaceError(null);
    try {
      await fetch(`${getApiBase()}/oauth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // still refresh workspace context below
    }
    setOrgs([]);
    setActiveOrgId("");
    await loadWorkspaceContext();
  };

  async function handleSwitchWorkspace(nextOrgId: string) {
    setActiveOrgId(nextOrgId);
    setSelectedTool(null);
    setToolOutput(null);
    if (!nextOrgId) {
      await loadPersonalServers(Boolean(authState?.authenticated && authState.dbConfigured));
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
      const orgServers = Array.isArray(data.servers)
        ? migrateLegacyServerUrls(data.servers as McpServerConfig[]).map((server) => ({
            ...server,
            cloudManaged: true,
          }))
        : [];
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
        slug: template.slug,
        name: template.name,
        description: template.description,
        category: template.category,
        url: template.defaultUrl,
        transport: template.transport,
        authType: template.authType,
        authHint: template.authHint,
        bearerToken: "",
        customHeadersJson: '{\n  "x-api-key": ""\n}',
        oauthClientId: "",
        oauthClientSecret: "",
        oauthTokenAuthMethod: "",
        oauthScope: "",
        oauthAuthorizationEndpoint: "",
        oauthTokenEndpoint: "",
        oauthResource: "",
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setIsModalOpen(true);
  }

  function openEditModal(server: McpServerConfig) {
    setFormError(null);
    const matchedTemplate = MCP_CATALOG.find((c) => {
      try {
        return new URL(c.defaultUrl).hostname === new URL(server.url).hostname;
      } catch {
        return false;
      }
    });
    setForm({
      id: server.id,
      slug: server.slug,
      name: server.name,
      description: server.description ?? "",
      category: server.category ?? "Custom",
      url: server.url,
      transport: server.transport,
      authType: server.authType,
      authHint: matchedTemplate?.authHint,
      bearerToken: server.bearerToken ?? "",
      customHeadersJson: server.customHeaders
        ? JSON.stringify(server.customHeaders, null, 2)
        : '{\n  "x-api-key": ""\n}',
      oauthClientId: server.oauthClientId ?? "",
      oauthClientSecret: "",
      oauthTokenAuthMethod: server.oauthTokenAuthMethod ?? "",
      oauthScope: server.oauthScope ?? "",
      oauthAuthorizationEndpoint: server.oauthAuthorizationEndpoint ?? "",
      oauthTokenEndpoint: server.oauthTokenEndpoint ?? "",
      oauthResource: server.oauthResource ?? "",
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

    const existingLocal = form.id ? servers.find((s) => s.id === form.id) : undefined;
    const serverPayload: McpServerConfig = {
      id: form.id || `mcp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      slug: form.slug || existingLocal?.slug,
      name: form.name.trim(),
      description: form.description.trim(),
      category: form.category.trim() || "Custom",
      url: form.url.trim(),
      transport: form.transport,
      authType: form.authType,
      bearerToken:
        form.authType === "bearer"
          ? form.bearerToken
          : form.authType === "oauth"
            ? form.bearerToken || existingLocal?.bearerToken
            : undefined,
      refreshToken: form.authType === "oauth" ? existingLocal?.refreshToken : undefined,
      tokenExpiresAt: form.authType === "oauth" ? existingLocal?.tokenExpiresAt : undefined,
      oauthClientId:
        form.authType === "oauth" ? form.oauthClientId?.trim() || undefined : undefined,
      oauthClientSecret: undefined,
      oauthCredentialId: form.authType === "oauth" ? existingLocal?.oauthCredentialId : undefined,
      oauthTokenAuthMethod:
        form.authType === "oauth" ? form.oauthTokenAuthMethod?.trim() || undefined : undefined,
      oauthScope: form.authType === "oauth" ? form.oauthScope?.trim() || undefined : undefined,
      oauthAuthorizationEndpoint:
        form.authType === "oauth"
          ? form.oauthAuthorizationEndpoint?.trim() || undefined
          : undefined,
      oauthTokenEndpoint:
        form.authType === "oauth" ? form.oauthTokenEndpoint?.trim() || undefined : undefined,
      oauthResource:
        form.authType === "oauth" ? form.oauthResource?.trim() || undefined : undefined,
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
        prev.map((s) => {
          if (s.id !== form.id) return s;
          const connectionChanged =
            s.url !== serverPayload.url ||
            s.transport !== serverPayload.transport ||
            s.authType !== serverPayload.authType ||
            s.bearerToken !== serverPayload.bearerToken ||
            JSON.stringify(s.customHeaders ?? null) !==
              JSON.stringify(serverPayload.customHeaders ?? null);
          return connectionChanged
            ? { ...s, ...serverPayload, sessionId: undefined, serverInfo: undefined }
            : {
                ...s,
                ...serverPayload,
                status: s.status,
                tools: s.tools,
                resources: s.resources,
                prompts: s.prompts,
              };
        }),
      );
    } else {
      setServers((prev) => [serverPayload, ...prev]);
      setSelectedServerId(serverPayload.id);
    }

    setWorkspaceError(null);
    setIsModalOpen(false);
  }

  async function handleDisconnect(server: McpServerConfig) {
    try {
      await fetch(`${getApiBase()}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "disconnect",
          serverId: server.cloudManaged ? server.id : undefined,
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
    const targetServer = servers.find((server) => server.id === id);
    if (activeOrgId || targetServer?.cloudManaged) {
      try {
        const query = activeOrgId
          ? `?orgId=${encodeURIComponent(activeOrgId)}&id=${encodeURIComponent(id)}`
          : `?id=${encodeURIComponent(id)}`;
        const res = await fetch(`${getApiBase()}/servers${query}`, { method: "DELETE" });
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
      const readyServer = await refreshLocalOAuthIfNeeded(selectedServer);

      const res = await fetch(`${getApiBase()}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "call-tool",
          serverId: readyServer.cloudManaged ? readyServer.id : undefined,
          url: readyServer.url,
          transport: readyServer.transport,
          authType: readyServer.authType,
          protocolVersion: readyServer.serverInfo?.protocolVersion,
          bearerToken: readyServer.bearerToken,
          customHeaders: readyServer.customHeaders,
          sessionId: readyServer.sessionId,
          toolName: selectedTool.name,
          toolArgs: parsedArgs,
        }),
      });

      const rawText = await res.text();
      let data: { sessionId?: string; [k: string]: unknown };
      try {
        data = JSON.parse(rawText) as { sessionId?: string; [k: string]: unknown };
      } catch {
        throw new Error(
          `Unexpected non-JSON response (HTTP ${res.status}): ${rawText.slice(0, 200)}`,
        );
      }
      if (data.sessionId && data.sessionId !== selectedServer.sessionId) {
        const nextSessionId = data.sessionId;
        setServers((prev) =>
          prev.map((s) => (s.id === selectedServer.id ? { ...s, sessionId: nextSessionId } : s)),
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

  async function handleCreateAccessToken(name: string): Promise<boolean> {
    setTokensError(null);
    try {
      const res = await fetch(`${getApiBase()}/tokens`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() || "Agent Token" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate access token");
      }
      if (typeof data.token === "string") {
        setCreatedAccessToken(data.token);
        setCreatedAccessCommand(typeof data.command === "string" ? data.command : null);
      }
      if (data.tokenInfo) {
        setAccessTokens((prev) => [data.tokenInfo as PersonalAccessTokenItem, ...prev]);
      } else {
        await loadAccessTokens();
      }
      return true;
    } catch (err) {
      setTokensError(err instanceof Error ? err.message : "Failed to generate access token");
      return false;
    }
  }

  async function handleRevokeAccessToken(tokenId: string) {
    setTokensError(null);
    try {
      const res = await fetch(`${getApiBase()}/tokens?id=${encodeURIComponent(tokenId)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to revoke access token");
      }
      if (data.revoked) {
        const revokedAt = typeof data.revokedAt === "number" ? data.revokedAt : Date.now();
        setAccessTokens((prev) =>
          prev.map((token) => (token.id === tokenId ? { ...token, revokedAt } : token)),
        );
      } else {
        await loadAccessTokens();
      }
    } catch (err) {
      setTokensError(err instanceof Error ? err.message : "Failed to revoke access token");
    }
  }

  async function handleCreateOrg(name: string): Promise<boolean> {
    if (!name.trim()) return false;
    setSettingsError(null);
    try {
      const res = await fetch(`${getApiBase()}/orgs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to create organization");
      }
      const data = await res.json();
      if (data.org) {
        setOrgs((prev) => [...prev, data.org]);
        setActiveOrgId(data.org.id);
        loadSettingsAndLogs(data.org.id);
      }
      return true;
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : "Failed to create organization");
      return false;
    }
  }

  async function handleAddMember(
    email: string,
    role: "member" | "admin" | "viewer",
  ): Promise<boolean> {
    if (!activeOrgId || !email.trim()) return false;
    setSettingsError(null);
    try {
      const res = await fetch(`${getApiBase()}/orgs/${encodeURIComponent(activeOrgId)}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userEmail: email.trim(), role }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to add member");
      }
      loadSettingsAndLogs(activeOrgId);
      return true;
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : "Failed to add member");
      return false;
    }
  }

  async function handleCreateApiKey(
    name: string,
    role: "member" | "admin" | "viewer",
  ): Promise<boolean> {
    if (!activeOrgId) return false;
    setSettingsError(null);
    try {
      const res = await fetch(`${getApiBase()}/orgs/${encodeURIComponent(activeOrgId)}/keys`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() || "B2B Agent Key", role }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to generate API key");
      }
      const data = await res.json();
      setCreatedRawKey(data.apiKey || null);
      loadSettingsAndLogs(activeOrgId);
      return true;
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : "Failed to generate API key");
      return false;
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

  async function handleImportSkillsSh(loaded: LoadedSkillsShResult) {
    const payload = {
      name: loaded.name,
      description:
        loaded.description || `Imported from skills.sh (${loaded.source}/${loaded.skillId})`,
      instructions: loaded.instructions,
      tier: "low" as SkillTier,
      attachedMcps: [] as SkillAttachmentItem[],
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
          setConnectedBanner(`Added "${savedSkill.name}" from skills.sh to Yantra Skills.`);
          return;
        }
      }
    } catch {
      // fall through to local persistence
    }
    const now = Date.now();
    const localSkill: AgentSkillItem = {
      id: `skill-${now}-${Math.random().toString(36).slice(2, 6)}`,
      name: payload.name,
      description: payload.description,
      instructions: payload.instructions,
      tier: payload.tier,
      attachedMcps: [],
      createdAt: now,
      updatedAt: now,
    };
    setSkills((prev) => [localSkill, ...prev]);
    setConnectedBanner(`Added "${localSkill.name}" from skills.sh to Yantra Skills.`);
  }

  async function handleDeleteSkill(id: string) {
    const previous = skills;
    setSkills((prev) => prev.filter((s) => s.id !== id));
    try {
      const res = await fetch(`${getApiBase()}/skills?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok && res.status !== 401 && res.status !== 404) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to delete skill from workspace.");
      }
    } catch (err) {
      setSkills(previous);
      setWorkspaceError(err instanceof Error ? err.message : "Failed to delete skill.");
    }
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
    setActiveDiscoveryTab("catalog");
    setIsCommandSearchOpen(false);
    setTimeout(() => {
      const el = document.getElementById("catalog-section");
      el?.scrollIntoView({ behavior: "smooth" });
    }, 0);
  }

  function updateToolArgField(key: string, value: unknown) {
    const next = { ...parsedToolArgsObject, [key]: value };
    if (value === "" || value === undefined) {
      delete next[key];
    }
    setToolArgsInput(JSON.stringify(next, null, 2));
  }

  const buildMcpJsonExport = useCallback(
    (onlyConnected: boolean, includeSecrets: boolean) => {
      const list = onlyConnected ? servers.filter((s) => s.status === "connected") : servers;
      const mcpServers: Record<string, unknown> = {};
      for (const s of list) {
        const slug = s.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "");
        const entry: Record<string, unknown> = { url: s.url };
        if ((s.authType === "bearer" || s.authType === "oauth") && s.bearerToken) {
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
    },
    [servers],
  );

  const exportedMcpJson = useMemo(
    () => (isExportOpen ? buildMcpJsonExport(true, includeSecretsInExport) : ""),
    [isExportOpen, buildMcpJsonExport, includeSecretsInExport],
  );

  function handleImportMcpJson() {
    setImportError(null);
    try {
      const parsed = JSON.parse(importText) as {
        mcpServers?: Record<string, { url?: string; headers?: Record<string, string> }>;
      };
      if (!parsed.mcpServers || typeof parsed.mcpServers !== "object") {
        setImportError("Expected JSON with a top-level 'mcpServers' object.");
        return;
      }

      const imported: McpServerConfig[] = [];
      for (const [key, val] of Object.entries(parsed.mcpServers)) {
        if (!val?.url) continue;
        try {
          const parsedUrl = new URL(val.url.trim());
          if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") continue;
        } catch {
          continue;
        }
        const authHeader = val.headers?.Authorization ?? val.headers?.authorization;
        imported.push({
          id: `mcp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: key,
          category: "Imported",
          url: val.url.trim(),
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
        setImportError("No remote MCP entries with a valid http:// or https:// 'url' were found.");
        return;
      }

      setServers((prev) => [...imported, ...prev]);
      setSelectedServerId(imported[0].id);
      setImportText("");
      setImportError(null);
      setIsExportOpen(false);
    } catch {
      setImportError("Invalid JSON format.");
    }
  }

  if (!authChecked || !authState?.authenticated) {
    return (
      <PromoLanding
        apiBase={hydrated ? getApiBase() : "/api"}
        returnToPath={hydrated && typeof window !== "undefined" ? window.location.pathname : "/"}
        googleClientId={authState?.googleClientId}
        onOneTapSuccess={() => loadWorkspaceContext()}
      />
    );
  }

  return (
    <div className="min-h-screen bg-light-background text-light-on-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-light-primary focus:px-3 focus:py-2 focus:text-label-lg focus:font-semibold focus:text-light-on-primary focus:shadow-md"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-30 border-b border-light-outline-variant bg-light-surface-container-lowest">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-gutter-md px-gutter-xl py-gutter-sm lg:flex-nowrap">
          <div className="flex shrink-0 items-center gap-gutter-sm">
            <Image
              src="/logo-mark.png"
              alt="Yantra logo"
              width={56}
              height={56}
              unoptimized
              className="h-14 w-14 shrink-0 object-contain"
            />
            <div className="flex flex-col">
              <div className="flex items-center gap-gutter-sm">
                <span className="whitespace-nowrap font-headline text-title-md text-light-on-surface">
                  Yantra MCP Hub
                </span>
                <span className="shrink-0 rounded bg-light-secondary-container px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-secondary-container">
                  VIDHAK
                </span>
              </div>
              <p className="whitespace-nowrap font-body text-body-sm text-light-on-surface-variant">
                Unified MCP Gateway &amp; Agent Skills
              </p>
            </div>
          </div>

          <nav
            aria-label="Primary"
            className="flex flex-wrap items-center gap-gutter-sm lg:flex-nowrap"
          >
            <div className="flex items-center gap-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs">
              <Building2 className="h-3.5 w-3.5 shrink-0 text-light-outline" aria-hidden="true" />
              <select
                value={activeOrgId}
                onChange={(e) => handleSwitchWorkspace(e.target.value)}
                aria-label="Workspace"
                className="bg-transparent font-label text-label-sm text-light-on-surface focus:outline-none"
              >
                <option value="">Personal (B2C)</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.role})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              aria-label="Search apps and skills"
              title="Search apps &amp; skills (Ctrl/Cmd+K)"
              onClick={focusQuickGoal}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface transition-colors hover:bg-light-surface-container hover:text-light-primary"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-label="API keys and client config"
              title="API Keys &amp; Client Setup"
              onClick={() => {
                setSettingsTab("tokens");
                setIsSettingsOpen(true);
                setCreatedAccessToken(null);
                setCreatedAccessCommand(null);
                loadAccessTokens();
              }}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface transition-colors hover:bg-light-surface-container hover:text-light-primary"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </button>

            <Link
              href="/pricing"
              className="whitespace-nowrap rounded px-gutter-sm py-gutter-xs font-label text-label-lg text-light-on-surface-variant transition-colors hover:bg-light-surface-container-low hover:text-light-on-surface"
            >
              Pricing
            </Link>

            <button
              type="button"
              onClick={() => setIsFeedbackOpen(true)}
              title="Feedback — typically responds within 1 hour"
              aria-label="Feedback (Responds within 1 hour)"
              className="inline-flex items-center gap-gutter-xs whitespace-nowrap rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs transition-colors hover:bg-light-surface-container-low"
            >
              <MessageCircle className="h-3.5 w-3.5 text-light-primary" aria-hidden="true" />
              <span className="font-label text-label-lg text-light-on-surface">Feedback</span>
              <span className="inline-flex items-center gap-1 rounded bg-success-container px-gutter-xs py-gutter-xs font-label text-label-sm tabular-nums text-on-success-container">
                <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
                ~1h
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setImportError(null);
                setCopyError(null);
                setIsExportOpen(true);
              }}
              className="whitespace-nowrap rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-label text-label-lg text-light-on-surface transition-colors hover:bg-light-surface-container-low"
            >
              Import / Export
            </button>

            <div
              ref={accountWrapperRef}
              className="relative flex items-center border-l border-light-outline-variant pl-gutter-sm"
            >
              <button
                ref={accountTriggerRef}
                id="account-trigger"
                type="button"
                aria-controls="account-menu"
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                aria-label={`Account (${authState?.user?.email ?? "signed in"})`}
                title={authState?.user?.email ?? "Account"}
                onPointerDown={() => {
                  accountMenuFocusModeRef.current = "pointer";
                }}
                onKeyDown={handleAccountTriggerKeyDown}
                onClick={() => setAccountMenuOpen((v) => !v)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-light-outline-variant bg-light-surface-container-low text-light-primary transition-colors hover:bg-light-surface-container"
              >
                {authState?.user?.picture && avatarFailedUrl !== authState.user.picture ? (
                  // biome-ignore lint/performance/noImgElement: Google OAuth profile avatar is an external URL
                  <img
                    src={authState.user.picture}
                    alt=""
                    width={32}
                    height={32}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailedUrl(authState.user?.picture ?? null)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <UserRound className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              {accountMenuOpen && (
                <div
                  ref={accountMenuRef}
                  id="account-menu"
                  role="menu"
                  aria-labelledby="account-trigger"
                  onKeyDown={handleAccountMenuKeyDown}
                  className="absolute right-0 top-full z-40 mt-gutter-xs flex w-64 flex-col gap-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md shadow-sm"
                >
                  <div className="border-b border-light-outline-variant pb-gutter-sm">
                    <p className="font-label text-label-sm text-light-on-surface-variant">
                      Signed in as
                    </p>
                    {authState?.user?.name && (
                      <p className="truncate font-label text-label-lg text-light-on-surface">
                        {authState.user.name}
                      </p>
                    )}
                    <p className="truncate font-body text-body-sm text-light-on-surface-variant">
                      {authState?.user?.email ?? "Local workspace"}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setSettingsTab("observability");
                      setIsSettingsOpen(true);
                      setCreatedAccessToken(null);
                      setCreatedAccessCommand(null);
                      loadSettingsAndLogs();
                      loadAccessTokens();
                    }}
                    className="inline-flex w-full items-center gap-gutter-sm rounded px-gutter-sm py-gutter-xs text-left font-label text-label-lg text-light-on-surface transition-colors hover:bg-light-surface-container-low"
                  >
                    <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Settings
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setSettingsTab("tokens");
                      setIsSettingsOpen(true);
                      setCreatedAccessToken(null);
                      setCreatedAccessCommand(null);
                      loadAccessTokens();
                    }}
                    className="inline-flex w-full items-center gap-gutter-sm rounded px-gutter-sm py-gutter-xs text-left font-label text-label-lg text-light-on-surface transition-colors hover:bg-light-surface-container-low"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    API Tokens
                  </button>
                  {authState?.workerGateway && (
                    <>
                      <hr className="border-light-outline-variant" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          void handleSignOut();
                        }}
                        className="inline-flex w-full items-center gap-gutter-sm rounded px-gutter-sm py-gutter-xs text-left font-label text-label-lg text-light-error transition-colors hover:bg-light-error-container"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        Sign out
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => openNewModal()}
              className="inline-flex shrink-0 items-center justify-center gap-gutter-xs whitespace-nowrap rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors hover:bg-light-primary-container"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add MCP Server
            </button>
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-7xl flex-col gap-section bg-light-background px-gutter-2xl py-section"
      >
        {workspaceError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded border border-light-error/30 bg-light-error-container px-4 py-3 text-xs font-medium text-light-on-error-container"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-light-error" aria-hidden="true" />
              <span>{workspaceError}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss error"
              onClick={() => setWorkspaceError(null)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-light-on-error-container hover:bg-light-error/10"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {connectedBanner && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded border border-success/30 bg-success-container px-4 py-3 text-xs font-medium text-on-success-container"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              <span>{connectedBanner}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setConnectedBanner(null)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-on-success-container hover:bg-success/20"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        <section
          aria-label="Unified MCP Endpoint"
          className="grid grid-cols-1 divide-y divide-light-outline-variant overflow-hidden rounded border border-light-outline-variant bg-light-surface-container-lowest lg:grid-cols-12 lg:divide-x lg:divide-y-0"
        >
          <div className="flex flex-col justify-center gap-gutter-md px-gutter-xl py-gutter-lg lg:col-span-7">
            <div className="flex items-center gap-gutter-sm">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-light-secondary-container text-light-primary"
              >
                <Layers className="h-4 w-4" />
              </span>
              <h1 className="font-title text-title-md text-light-on-surface">
                Unified MCP Endpoint
              </h1>
            </div>
            <div className="relative flex min-h-10 items-center justify-center rounded border border-light-outline-variant bg-light-surface-container-low px-24 py-gutter-xs">
              <code className="truncate text-center font-mono text-mono-sm text-light-primary select-all">
                {unifiedEndpoint}
              </code>
              <button
                type="button"
                onClick={handleCopyEndpoint}
                className="absolute right-1.5 inline-flex shrink-0 items-center gap-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-1 font-label text-label-sm text-light-on-surface transition-colors hover:border-light-primary hover:text-light-primary"
              >
                {endpointCopied ? (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {endpointCopied ? "Copied" : "Copy"}
              </button>
            </div>
            {endpointCopyError && (
              <p role="alert" className="font-body text-body-sm text-light-error">
                {endpointCopyError}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 items-center gap-gutter-sm bg-light-surface-container-low px-gutter-xl py-gutter-lg tabular-nums sm:grid-cols-4 lg:col-span-5">
            <div className="flex flex-col gap-0.5 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm">
              <span className="font-headline text-headline-md leading-tight text-light-on-surface">
                {stats.total}
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant">MCPs</span>
            </div>
            <div className="flex flex-col gap-0.5 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm">
              <span className="font-headline text-headline-md leading-tight text-success">
                {stats.connected}
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Connected
              </span>
            </div>
            <div className="flex flex-col gap-0.5 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm">
              <span className="font-headline text-headline-md leading-tight text-light-primary">
                {stats.totalTools}
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant">Tools</span>
            </div>
            <div className="flex flex-col gap-0.5 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm">
              <span className="font-headline text-headline-md leading-tight text-light-on-surface">
                {skills.length}
              </span>
              <span className="whitespace-nowrap font-label text-label-sm text-light-on-surface-variant">
                Saved Skills
              </span>
            </div>
          </div>
        </section>

        <section
          aria-label="Your MCP Servers"
          className="grid grid-cols-1 items-start gap-gutter-xl lg:grid-cols-12"
        >
          <div className="flex items-center justify-between lg:col-span-12">
            <h2 className="font-headline text-headline-md text-light-on-surface tabular-nums">
              {activeOrg ? `${activeOrg.name} MCP Servers` : "Your MCP Servers"} (
              {filteredServers.length})
            </h2>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {activeOrg ? `Role: ${activeOrg.role}` : "Saved locally"}
            </span>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded border border-light-outline-variant bg-light-surface-container-lowest">
              <div className="flex flex-col gap-gutter-sm border-b border-light-outline-variant bg-light-surface-container-low px-gutter-lg py-gutter-md">
                <label className="relative flex w-full items-center">
                  <span className="sr-only">Filter MCP servers</span>
                  <Search
                    className="pointer-events-none absolute left-gutter-md h-4 w-4 text-light-on-surface-variant"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={serverSearch}
                    onChange={(e) => setServerSearch(e.target.value)}
                    placeholder="Filter servers by name or URL..."
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest py-gutter-xs pl-9 pr-gutter-md font-body text-body-sm text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:outline-none"
                  />
                </label>
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <fieldset className="flex items-center gap-gutter-xs">
                    <legend className="sr-only">Filter servers by status</legend>
                    {(["all", "connected", "disconnected"] as const).map((statusOption) => (
                      <button
                        key={statusOption}
                        type="button"
                        aria-pressed={serverStatusFilter === statusOption}
                        onClick={() => setServerStatusFilter(statusOption)}
                        className={`rounded-full px-gutter-md py-1 font-label text-label-sm capitalize transition-colors duration-state-change ease-state-change ${
                          serverStatusFilter === statusOption
                            ? "bg-light-primary text-light-on-primary"
                            : "border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-on-surface"
                        }`}
                      >
                        {statusOption}
                      </button>
                    ))}
                  </fieldset>
                  <div className="flex items-center gap-gutter-xs">
                    <button
                      type="button"
                      onClick={handleConnectAll}
                      disabled={servers.length === 0}
                      className="inline-flex items-center gap-1 rounded border border-success/30 bg-success-container px-2 py-1 font-label text-label-sm text-on-success-container transition hover:bg-success/20 disabled:opacity-40"
                    >
                      <Plug className="h-3 w-3" aria-hidden="true" />
                      Connect All
                    </button>
                    <button
                      type="button"
                      onClick={handleDisconnectAll}
                      disabled={stats.connected === 0}
                      className="inline-flex items-center gap-1 rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1 font-label text-label-sm text-light-on-surface transition hover:bg-light-surface-container-low disabled:opacity-40"
                    >
                      <Unplug className="h-3 w-3" aria-hidden="true" />
                      Disconnect
                    </button>
                  </div>
                </div>
              </div>

              {servers.length > 0 && (
                <div className="space-y-1 border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-md">
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {activeOrgId
                      ? "Servers and skills for this workspace are synced to your Yantra account."
                      : authState?.workerGateway
                        ? "Saved to your Yantra account. Sign in on another device to see the same servers."
                        : "Saved in this browser only. Sign in to sync across devices, or export a backup from Settings."}
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Connected means the tools are live &middot; Needs attention means the last attempt
                    failed and the reason is on the card &middot; Not connected means saved but idle.
                  </p>
                </div>
              )}

              {filteredServers.length === 0 ? (
                <div className="p-8 text-center">
                  <Plug className="mx-auto h-8 w-8 text-light-outline" aria-hidden="true" />
                  <p className="mt-3 font-title text-title-md text-light-on-surface">
                    {servers.length === 0
                      ? "No MCP servers added yet"
                      : "No servers match this filter"}
                  </p>
                  <p className="mt-1 font-body text-body-sm text-light-on-surface-variant">
                    {servers.length === 0
                      ? "Pick a template from the catalog below or add any custom remote MCP URL."
                      : "Try a different name, URL, or status filter."}
                  </p>
                  {servers.length === 0 && (
                    <button
                      type="button"
                      onClick={() => openNewModal()}
                      className="mt-4 inline-flex items-center gap-1.5 rounded bg-light-primary px-3.5 py-1.5 font-label text-label-lg text-light-on-primary hover:bg-light-primary-container"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add Your First MCP
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <section
                    ref={serverListRef}
                    aria-label="MCP servers list"
                    className="flex max-h-[400px] snap-y snap-mandatory flex-col divide-y divide-light-outline-variant overflow-y-auto overscroll-contain scroll-smooth"
                  >
                    {filteredServers.map((server) => {
                      const isSelected = server.id === selectedServerId;
                      const isConnected = server.status === "connected";
                      const isConnecting = server.status === "connecting";
                      const isError =
                        server.status === "error" || server.credentialsUnreadable === true;
                      const statusNote = describeServerStatus(
                        server.status,
                        server.credentialsUnreadable,
                      );
                      const expiryNote = describeTokenExpiry(server.tokenExpiresAt);
                      const catalogEntry = MCP_CATALOG.find((c) => c.slug === server.slug);
                      const catalogDocsUrl = catalogEntry?.docsUrl;
                      const authDisplay = getAuthDisplay(server.authType);

                      return (
                        <article
                          key={server.id}
                          className={`snap-start shrink-0 p-gutter-lg transition-colors ${
                            isSelected
                              ? "border-l-2 border-light-primary bg-light-primary/5"
                              : "bg-light-surface-container-lowest hover:bg-light-surface-container-low"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-gutter-sm">
                            <button
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => {
                                setSelectedServerId(server.id);
                                setSelectedTool(null);
                                setToolArgDrafts({});
                                setToolOutput(null);
                              }}
                              className="flex min-w-0 flex-1 items-center gap-gutter-md text-left"
                            >
                              <McpIcon
                                name={server.name}
                                size={36}
                                className="border border-light-outline-variant"
                                candidates={iconCandidates({
                                  url: server.url,
                                  serverIcons: server.serverInfo?.icons,
                                  catalogIconUrl: catalogEntry?.iconUrl,
                                })}
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-title text-title-md text-light-on-surface">
                                  {server.name}
                                </span>
                                <span className="block truncate font-mono text-mono-sm text-light-on-surface-variant">
                                  {server.url}
                                </span>
                                <span className="mt-1 flex flex-wrap items-center gap-1.5">
                                  <span
                                    title={authDisplay.description}
                                    className={`rounded border px-1.5 py-0.5 font-label text-label-sm font-medium ${authDisplay.badgeClass}`}
                                  >
                                    {authDisplay.shortLabel}
                                  </span>
                                  <span
                                    title="MCP transport - how the hub talks to this server"
                                    className="rounded bg-light-surface-container px-1.5 py-0.5 font-label text-label-sm font-medium text-light-on-surface-variant"
                                  >
                                    {server.transport === "sse" ? "SSE" : "HTTP"}
                                  </span>
                                  {expiryNote && (
                                    <span
                                      title={expiryNote.title}
                                      className={`rounded border px-1.5 py-0.5 font-label text-label-sm font-medium ${
                                        expiryNote.tone === "error"
                                          ? "border-light-error/30 bg-light-error-container text-light-on-error-container"
                                          : expiryNote.tone === "warning"
                                            ? "border-warning/30 bg-warning-container text-on-warning-container"
                                            : "border-light-outline-variant bg-light-surface-container text-light-on-surface-variant"
                                      }`}
                                    >
                                      {expiryNote.label}
                                    </span>
                                  )}
                                </span>
                              </span>
                            </button>
                            <span
                              role="status"
                              title={statusNote.title}
                              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-gutter-sm py-0.5 font-label text-label-sm ${
                                isConnected
                                  ? "bg-success-container text-on-success-container"
                                  : isConnecting
                                    ? "bg-warning-container text-on-warning-container"
                                    : isError
                                      ? "bg-light-error-container text-light-on-error-container"
                                      : "bg-light-surface-container text-light-on-surface-variant"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  isConnected
                                    ? "bg-success"
                                    : isConnecting
                                      ? "bg-warning"
                                      : isError
                                        ? "bg-light-error"
                                        : "bg-light-outline"
                                }`}
                                aria-hidden="true"
                              />
                              {statusNote.label}
                            </span>
                          </div>

                          {server.lastError && (
                            <div className="mt-2 rounded bg-light-error-container px-2.5 py-1.5 text-xs text-light-on-error-container">
                              <p>{server.lastError}</p>
                              {(server.authType === "oauth" ||
                                /\b401\b|oauth|unauthorized/i.test(server.lastError)) && (
                                <button
                                  type="button"
                                  onClick={() => void startMcpOAuth(server)}
                                  className="mt-1 inline-flex items-center font-label text-label-sm font-medium text-light-primary underline"
                                >
                                  Connect with OAuth 2.1 &rarr;
                                </button>
                              )}
                            </div>
                          )}

                          <div className="mt-gutter-sm flex items-center justify-between gap-gutter-sm pl-12">
                            <span className="truncate font-body text-body-sm text-light-on-surface-variant tabular-nums">
                              {server.tools.length} tools &middot; {server.resources.length} resources
                            </span>
                            <div className="flex shrink-0 items-center gap-gutter-xs">
                              {catalogDocsUrl && (
                                <a
                                  href={catalogDocsUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  aria-label={`Official documentation for ${server.name}`}
                                  className="inline-flex h-7 items-center rounded px-1.5 font-label text-label-sm text-light-primary underline-offset-2 hover:underline"
                                >
                                  Docs
                                </a>
                              )}
                              {!server.cloudManaged && (
                                <button
                                  type="button"
                                  onClick={() => openEditModal(server)}
                                  aria-label={`Edit ${server.name}`}
                                  title="Edit"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface"
                                >
                                  <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                              {confirmDeleteId === server.id ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmDeleteId(null);
                                      void handleDeleteServer(server.id);
                                    }}
                                    className="inline-flex h-7 items-center rounded bg-light-error-container px-2 font-label text-label-sm font-medium text-light-on-error-container"
                                  >
                                    Remove
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="inline-flex h-7 items-center rounded px-2 font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(server.id)}
                                  aria-label={`Remove ${server.name}`}
                                  title="Remove"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded text-light-on-surface-variant hover:bg-light-error-container hover:text-light-error"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                              {isConnected ? (
                                <button
                                  type="button"
                                  onClick={() => handleDisconnect(server)}
                                  className="ml-1 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-1 font-label text-label-sm text-light-on-surface-variant hover:border-light-primary hover:text-light-primary"
                                >
                                  Disconnect
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleConnect(server)}
                                  disabled={isConnecting}
                                  className="ml-1 rounded bg-light-primary px-gutter-md py-1 font-label text-label-sm text-light-on-primary hover:bg-light-primary-container disabled:opacity-50"
                                >
                                  {isConnecting ? "Connecting..." : "Connect"}
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </section>
                  <div className="flex items-center justify-between gap-gutter-md border-t border-light-outline-variant bg-light-surface-container-low px-gutter-lg py-gutter-sm">
                    <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      Showing 1&ndash;{Math.min(3, filteredServers.length)} of{" "}
                      {filteredServers.length}
                    </span>
                    <div className="flex items-center gap-gutter-xs">
                      <button
                        type="button"
                        aria-label="Scroll up one MCP server"
                        onClick={() =>
                          serverListRef.current?.scrollBy({ top: -150, behavior: "smooth" })
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-primary"
                      >
                        <span aria-hidden="true">&uarr;</span>
                      </button>
                      <button
                        type="button"
                        aria-label="Scroll down one MCP server"
                        onClick={() =>
                          serverListRef.current?.scrollBy({ top: 150, behavior: "smooth" })
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary"
                      >
                        <span aria-hidden="true">&darr;</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          <article className="overflow-hidden rounded border border-light-outline-variant bg-light-surface-container-lowest p-5 lg:col-span-7">
              {!selectedServer ? (
                <div className="py-16 text-center">
                  <Terminal className="mx-auto h-8 w-8 text-light-outline" />
                  <p className="mt-3 text-sm font-medium text-light-on-surface">
                    Select an MCP server to inspect
                  </p>
                  <p className="mt-1 text-xs text-light-on-surface-variant">
                    Connect to a server to browse its tools, resources, and prompts.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="-mx-5 -mt-5 mb-4 flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant bg-light-surface-container-low px-gutter-xl py-gutter-lg">
                    <div className="flex min-w-0 flex-1 items-center gap-gutter-md">
                      <span
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded border border-light-outline-variant bg-light-surface-container-lowest font-headline text-headline-md text-light-primary"
                        aria-hidden="true"
                      >
                        {selectedServer.name.charAt(0).toUpperCase()}
                      </span>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <div className="flex flex-wrap items-center gap-gutter-sm">
                          <h3 className="truncate font-headline text-headline-md text-light-on-surface">
                            {selectedServer.name}
                          </h3>
                          <span
                            role="status"
                            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-gutter-sm py-0.5 font-label text-label-sm ${
                              selectedServer.status === "connected"
                                ? "bg-success-container text-on-success-container"
                                : selectedServer.status === "error"
                                  ? "bg-light-error-container text-light-on-error-container"
                                  : selectedServer.status === "connecting"
                                    ? "bg-warning-container text-on-warning-container"
                                    : "bg-light-surface-container text-light-on-surface-variant"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                selectedServer.status === "connected"
                                  ? "bg-success"
                                  : selectedServer.status === "error"
                                    ? "bg-light-error"
                                    : selectedServer.status === "connecting"
                                      ? "bg-warning"
                                      : "bg-light-outline"
                              }`}
                              aria-hidden="true"
                            />
                            {selectedServer.status === "disconnected" &&
                            selectedServer.authType === "oauth"
                              ? "auth required"
                              : selectedServer.status}
                          </span>
                          <span
                            title={getAuthDisplay(selectedServer.authType).description}
                            className={`rounded border px-1.5 py-0.5 text-label-sm font-medium ${getAuthDisplay(selectedServer.authType).badgeClass}`}
                          >
                            {getAuthDisplay(selectedServer.authType).shortLabel}
                          </span>
                        </div>
                        <p className="truncate font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                          {selectedServer.serverInfo?.name
                            ? `${selectedServer.serverInfo.name} v${selectedServer.serverInfo.version ?? "?"} · Protocol ${selectedServer.serverInfo.protocolVersion ?? "MCP"}`
                            : selectedServer.url}
                          {" · "}
                          {selectedServer.tools.length} tools
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {selectedServer.status === "connected" ? (
                        <button
                          type="button"
                          onClick={() => handleDisconnect(selectedServer)}
                          className="inline-flex items-center gap-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-1 font-label text-label-sm text-light-on-surface hover:border-light-error/30 hover:bg-light-error-container hover:text-light-on-error-container"
                        >
                          <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
                          Disconnect
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleConnect(selectedServer)}
                          className="inline-flex items-center gap-1.5 rounded bg-light-primary px-gutter-md py-1 font-label text-label-sm text-light-on-primary hover:bg-light-primary-container"
                        >
                          <Plug className="h-3.5 w-3.5" aria-hidden="true" />
                          Connect
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div
                      role="tablist"
                      aria-label="Server capabilities"
                      className="flex items-center gap-gutter-xl overflow-x-auto border-b border-light-outline-variant"
                    >
                      {(["tools", "resources", "prompts", "skills"] as const).map(
                        (tab, idx, all) => (
                        <button
                          ref={(el) => {
                            tabRefs.current[tab] = el;
                          }}
                          id={`${tabListId}-${tab}`}
                          type="button"
                          role="tab"
                          aria-selected={activeTab === tab}
                          tabIndex={activeTab === tab ? 0 : -1}
                          key={tab}
                          onClick={() => setActiveTab(tab)}
                          onKeyDown={(e) => {
                            if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                              e.preventDefault();
                              const delta = e.key === "ArrowRight" ? 1 : -1;
                              const nextTab = all[(idx + delta + all.length) % all.length];
                              setActiveTab(nextTab);
                              tabRefs.current[nextTab]?.focus();
                            }
                          }}
                          className={`shrink-0 border-b-2 pb-gutter-sm font-label text-label-lg capitalize tabular-nums transition-colors duration-state-change ease-state-change ${
                            activeTab === tab
                              ? "border-light-primary text-light-primary"
                              : "border-transparent text-light-on-surface-variant hover:text-light-on-surface"
                          }`}
                        >
                          {tab} (
                          {tab === "tools"
                            ? selectedServer.tools.length
                            : tab === "resources"
                              ? selectedServer.resources.length
                              : tab === "skills"
                                ? selectedServerSkills.length
                                : selectedServer.prompts.length}
                          )
                        </button>
                        ),
                      )}
                    </div>

                    {activeTab === "tools" && (
                      <div className="relative w-full sm:w-52">
                        <Search
                          className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-light-outline"
                          aria-hidden="true"
                        />
                        <input
                          type="text"
                          aria-label="Filter tools"
                          value={toolSearch}
                          onChange={(e) => setToolSearch(e.target.value)}
                          placeholder="Filter tools..."
                          className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pl-8 pr-3 text-xs text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  {selectedServer.status !== "connected" ? (
                    <div className="flex flex-col items-center gap-gutter-md rounded border border-light-outline-variant bg-light-surface-container-low p-gutter-2xl text-center">
                      <span
                        className="flex h-12 w-12 items-center justify-center rounded-full bg-light-secondary-container text-light-primary"
                        aria-hidden="true"
                      >
                        <Plug className="h-5 w-5" />
                      </span>
                      <div className="flex max-w-lg flex-col items-center gap-gutter-xs">
                        <p className="font-title text-title-md text-light-on-surface">
                          Connect {selectedServer.name} to stream tools
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {selectedServer.authType === "oauth"
                            ? "OAuth authorization is pending. Authorize access to stream its tool definitions into your Unified Endpoint."
                            : "Connect this server to load its tools, resources, prompts, and attached skills."}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          selectedServer.authType === "oauth"
                            ? startMcpOAuth(selectedServer)
                            : handleConnect(selectedServer)
                        }
                        className="inline-flex items-center gap-1.5 rounded bg-light-primary px-gutter-lg py-gutter-xs font-label text-label-lg text-light-on-primary hover:bg-light-primary-container"
                      >
                        {selectedServer.authType === "oauth"
                          ? "Authorize with OAuth"
                          : "Connect Server"}
                      </button>
                    </div>
                  ) : (
                    <div role="tabpanel" aria-labelledby={`${tabListId}-${activeTab}`}>
                      {activeTab === "tools" ? (
                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="max-h-[260px] space-y-2 overflow-y-auto overscroll-contain pr-1">
                            {filteredTools.length === 0 ? (
                              <p className="py-6 text-center text-xs text-light-on-surface-variant">
                                No tools found.
                              </p>
                            ) : (
                              <>
                                {visibleTools.map((tool) => (
                                  <button
                                    type="button"
                                    key={tool.name}
                                    onClick={() => {
                                      setSelectedTool(tool);
                                      setToolArgsInput("{}");
                                      setToolArgDrafts({});
                                      setToolOutput(null);
                                    }}
                                    className={`w-full rounded border p-3 text-left transition ${
                                      selectedTool?.name === tool.name
                                        ? "border-light-primary bg-light-primary/5"
                                        : "border-light-outline-variant bg-light-surface-container-lowest hover:border-light-outline"
                                    }`}
                                  >
                                    <p className="flex flex-wrap items-center gap-1.5 font-mono text-xs font-semibold text-light-primary">
                                      {tool.name}
                                      {isDestructiveTool(tool.name) && (
                                        <span
                                          title="This tool changes or removes data. Check the arguments before running it."
                                          className="rounded border border-light-error/30 bg-light-error-container px-1.5 py-0.5 font-sans text-[10px] font-medium text-light-on-error-container"
                                        >
                                          Destructive
                                        </span>
                                      )}
                                    </p>
                                    {tool.description && (
                                      <p className="mt-1 line-clamp-2 text-xs text-light-on-surface-variant">
                                        {tool.description}
                                      </p>
                                    )}
                                  </button>
                                ))}
                                {visibleToolCount < filteredTools.length && (
                                  <div ref={toolsSentinelRef} className="pt-1 text-center">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setVisibleToolCount((c) =>
                                          Math.min(c + TOOLS_PAGE_SIZE, filteredTools.length),
                                        )
                                      }
                                      className="w-full rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-1.5 text-xs font-medium text-light-on-surface hover:bg-light-surface-container"
                                    >
                                      Show more tools ({filteredTools.length - visibleToolCount}{" "}
                                      remaining)
                                    </button>
                                  </div>
                                )}
                              </>
                            )}
                          </div>

                          <div className="rounded border border-light-outline-variant bg-light-surface-container-low/70 p-3.5">
                            {!selectedTool ? (
                              <p className="py-12 text-center text-xs text-light-on-surface-variant">
                                Select a tool to inspect its schema and test it.
                              </p>
                            ) : (
                              <div className="space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-xs font-semibold text-light-on-surface">
                                    {selectedTool.name}
                                  </span>
                                  <div className="flex items-center gap-2">
                                    {selectedToolSchemaProps.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => setUseAdvancedJsonArgs((v) => !v)}
                                        className="text-[11px] font-medium text-light-primary hover:underline"
                                      >
                                        {useAdvancedJsonArgs ? "Simple Form" : "Advanced JSON"}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={handleRunTool}
                                      disabled={toolRunning}
                                      className="inline-flex items-center gap-1 rounded bg-success px-2.5 py-1 text-xs font-medium text-on-success hover:bg-success/90 disabled:opacity-50"
                                    >
                                      <Play className="h-3 w-3" />
                                      {toolRunning ? "Running..." : "Run"}
                                    </button>
                                  </div>
                                </div>

                                {matchingSkillsForSelection.length > 0 && (
                                  <div className="rounded border border-light-primary/20 bg-light-primary/5 p-2 text-[11px] text-light-primary">
                                    <p className="font-semibold">
                                      Suggested Skills for this MCP / Tool:
                                    </p>
                                    <ul className="mt-1 space-y-1">
                                      {matchingSkillsForSelection.map((sk) => (
                                        <li key={sk.id}>
                                          <span className="font-medium">{sk.name}</span>{" "}
                                          <span className="rounded bg-light-surface-container-lowest px-1 py-0.5 text-[10px] uppercase text-light-primary">
                                            {sk.tier}
                                          </span>
                                          {sk.instructions && (
                                            <span className="text-light-primary">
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
                                  <details className="rounded border border-light-outline-variant bg-light-surface-container-lowest p-2 text-[11px]">
                                    <summary className="cursor-pointer font-medium text-light-on-surface">
                                      Technical Input Schema
                                    </summary>
                                    <pre className="mt-2 max-h-36 overflow-auto text-light-on-surface-variant">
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
                                            className="mb-1 block text-[11px] font-medium text-light-on-surface"
                                          >
                                            {field.key}
                                            {field.required && (
                                              <span className="ml-1 text-light-error">*</span>
                                            )}
                                          </label>
                                          {field.type === "boolean" ? (
                                            <label className="inline-flex items-center gap-2 text-xs text-light-on-surface">
                                              <input
                                                id={`tool-arg-${field.key}`}
                                                type="checkbox"
                                                checked={Boolean(rawVal)}
                                                onChange={(e) =>
                                                  updateToolArgField(field.key, e.target.checked)
                                                }
                                                className="rounded border-light-outline text-light-primary"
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
                                              step={field.type === "integer" ? "1" : "any"}
                                              value={
                                                toolArgDrafts[field.key] !== undefined
                                                  ? toolArgDrafts[field.key]
                                                  : rawVal === undefined || rawVal === null
                                                    ? ""
                                                    : typeof rawVal === "object"
                                                      ? JSON.stringify(rawVal)
                                                      : String(rawVal)
                                              }
                                              onChange={(e) => {
                                                const v = e.target.value;
                                                if (
                                                  field.type === "number" ||
                                                  field.type === "integer"
                                                ) {
                                                  setToolArgDrafts((d) => ({
                                                    ...d,
                                                    [field.key]: v,
                                                  }));
                                                  if (v === "") {
                                                    updateToolArgField(field.key, undefined);
                                                  } else if (
                                                    v !== "-" &&
                                                    !v.endsWith(".") &&
                                                    Number.isFinite(Number(v))
                                                  ) {
                                                    updateToolArgField(field.key, Number(v));
                                                  }
                                                } else if (
                                                  field.type === "object" ||
                                                  field.type === "array"
                                                ) {
                                                  setToolArgDrafts((d) => ({
                                                    ...d,
                                                    [field.key]: v,
                                                  }));
                                                  if (v.trim() === "") {
                                                    updateToolArgField(field.key, undefined);
                                                  } else {
                                                    try {
                                                      updateToolArgField(field.key, JSON.parse(v));
                                                    } catch {
                                                      // keep draft text until valid JSON
                                                    }
                                                  }
                                                } else {
                                                  updateToolArgField(field.key, v);
                                                }
                                              }}
                                              placeholder={
                                                field.description || `Enter ${field.key}...`
                                              }
                                              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-xs text-light-on-surface focus:border-light-primary focus:outline-none"
                                            />
                                          )}
                                          {field.description && field.type !== "boolean" && (
                                            <p className="mt-0.5 text-[10px] text-light-on-surface-variant">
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
                                      className="mb-1 block text-[11px] font-medium text-light-on-surface-variant"
                                    >
                                      Arguments (JSON)
                                    </label>
                                    <textarea
                                      id="tool-args-json"
                                      rows={4}
                                      value={toolArgsInput}
                                      onChange={(e) => setToolArgsInput(e.target.value)}
                                      className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest p-2 font-mono text-xs text-light-on-surface focus:border-light-primary focus:outline-none"
                                    />
                                  </div>
                                )}

                                {toolOutput && (
                                  <div role="status" aria-live="polite">
                                    <p className="mb-1 block text-[11px] font-medium text-light-on-surface-variant">
                                      Result
                                    </p>
                                    <pre className="max-h-44 overflow-auto rounded border border-light-outline-variant bg-light-surface-container-lowest p-2 font-mono text-[11px] text-on-success-container">
                                      {toolOutput}
                                    </pre>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      ) : activeTab === "resources" ? (
                        <div className="max-h-[280px] space-y-2 overflow-y-auto overscroll-contain pr-1">
                          {selectedServer.resources.length === 0 ? (
                            <p className="py-6 text-center text-xs text-light-on-surface-variant">
                              No resources advertised by this server.
                            </p>
                          ) : (
                            selectedServer.resources.map((res) => (
                              <div
                                key={res.uri}
                                className="rounded border border-light-outline-variant bg-light-surface-container-lowest p-3"
                              >
                                <p className="text-xs font-semibold text-light-on-surface">
                                  {res.name}
                                </p>
                                <p className="mt-0.5 font-mono text-[11px] text-light-primary">
                                  {res.uri}
                                </p>
                                {res.description && (
                                  <p className="mt-1 text-xs text-light-on-surface-variant">
                                    {res.description}
                                  </p>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      ) : activeTab === "skills" ? (
                        <div className="max-h-[280px] space-y-2 overflow-y-auto overscroll-contain pr-1">
                          {selectedServerSkills.length === 0 ? (
                            <p className="py-6 text-center text-xs text-light-on-surface-variant">
                              No skills attached to this server yet.
                            </p>
                          ) : (
                            selectedServerSkills.map((skill) => (
                              <div
                                key={skill.id}
                                className="rounded border border-light-outline-variant bg-light-surface-container-lowest p-3"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <p className="font-title text-title-md text-light-on-surface">
                                    {skill.name}
                                  </p>
                                  <span className="rounded-full border border-light-secondary-container bg-light-secondary-container px-2 py-0.5 font-label text-label-sm uppercase text-light-on-secondary-container">
                                    {skill.tier}
                                  </span>
                                </div>
                                {skill.description && (
                                  <p className="mt-1 text-body-sm text-light-on-surface-variant">
                                    {skill.description}
                                  </p>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {selectedServer.prompts.length === 0 ? (
                            <p className="py-6 text-center text-xs text-light-on-surface-variant">
                              No prompts advertised by this server.
                            </p>
                          ) : (
                            selectedServer.prompts.map((prompt) => (
                              <div
                                key={prompt.name}
                                className="rounded border border-light-outline-variant bg-light-surface-container-lowest p-3"
                              >
                                <p className="font-mono text-xs font-semibold text-light-primary">
                                  {prompt.name}
                                </p>
                                {prompt.description && (
                                  <p className="mt-1 text-xs text-light-on-surface-variant">
                                    {prompt.description}
                                  </p>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
          </article>
        </section>

        <section
          aria-label="Discovery, Catalog, and Playbooks"
          className="flex flex-col gap-gutter-xl rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant">
            <div
              role="tablist"
              aria-label="Discovery, Catalog, and Playbooks"
              className="flex flex-wrap items-center gap-gutter-2xl"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeDiscoveryTab === "discover"}
                onClick={() => setActiveDiscoveryTab("discover")}
                className={`border-b-2 pb-gutter-md font-headline text-headline-md transition-colors duration-state-change ease-state-change ${
                  activeDiscoveryTab === "discover"
                    ? "border-light-primary text-light-primary"
                    : "border-transparent text-light-on-surface-variant hover:text-light-on-surface"
                }`}
              >
                Discover Skills from skills.sh
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeDiscoveryTab === "catalog"}
                onClick={() => setActiveDiscoveryTab("catalog")}
                className={`border-b-2 pb-gutter-md font-headline text-headline-md tabular-nums transition-colors duration-state-change ease-state-change ${
                  activeDiscoveryTab === "catalog"
                    ? "border-light-primary text-light-primary"
                    : "border-transparent text-light-on-surface-variant hover:text-light-on-surface"
                }`}
              >
                MCP Catalog ({MCP_CATALOG.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeDiscoveryTab === "playbooks"}
                onClick={() => setActiveDiscoveryTab("playbooks")}
                className={`border-b-2 pb-gutter-md font-headline text-headline-md tabular-nums transition-colors duration-state-change ease-state-change ${
                  activeDiscoveryTab === "playbooks"
                    ? "border-light-primary text-light-primary"
                    : "border-transparent text-light-on-surface-variant hover:text-light-on-surface"
                }`}
              >
                Your Skills ({skills.length})
              </button>
            </div>
          </div>

          {activeDiscoveryTab === "discover" && (
            <div role="tabpanel" aria-label="Discover Skills from skills.sh">
              <SkillsDirectorySection
                apiBase={getApiBase()}
                onImportSkill={handleImportSkillsSh}
                embedded
              />
            </div>
          )}

          {activeDiscoveryTab === "catalog" && (
            <div role="tabpanel" aria-label="MCP Catalog">
              <CatalogSection
                catalogSearch={catalogSearch}
                setCatalogSearch={setCatalogSearch}
                catalogCategory={catalogCategory}
                setCatalogCategory={setCatalogCategory}
                catalogCategories={catalogCategories}
                visibleCatalog={visibleCatalog}
                totalFilteredCount={filteredCatalog.length}
                expanded={catalogExpanded}
                onExpandAll={() => {
                  setCatalogExpanded(true);
                  setVisibleCatalogCount(
                    Math.min(CATALOG_PAGE_SIZE * 2, filteredCatalog.length),
                  );
                }}
                onCollapse={() => {
                  setCatalogExpanded(false);
                  setVisibleCatalogCount(CATALOG_PAGE_SIZE);
                }}
                onShowMore={() =>
                  setVisibleCatalogCount((c) =>
                    Math.min(c + CATALOG_PAGE_SIZE, filteredCatalog.length),
                  )
                }
                onConfigureTemplate={(item) => openNewModal(item)}
                sentinelRef={catalogSentinelRef}
                embedded
              />
            </div>
          )}

          {activeDiscoveryTab === "playbooks" && (
            <div role="tabpanel" aria-label="Your Skills">
              <SkillsSection
                skills={skills}
                onCreateSkill={() => openNewSkillModal()}
                onEditSkill={(skill) => openNewSkillModal(skill)}
                onDeleteSkill={handleDeleteSkill}
                embedded
              />
            </div>
          )}
        </section>
      </main>

      {isCommandSearchOpen && (
        <Modal
          title="What do you want your AI to do today?"
          onClose={() => setIsCommandSearchOpen(false)}
          className="max-w-2xl"
        >
          <div className="flex flex-col gap-gutter-lg">
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Search an app below, connect in one click, or teach your AI a new skill.
            </p>
            <form onSubmit={handleQuickGoalSubmit} className="flex flex-col gap-gutter-sm sm:flex-row">
              <div className="relative flex flex-1 items-center">
                <Search
                  className="pointer-events-none absolute left-gutter-md h-4 w-4 text-light-on-surface-variant"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  id="quick-goal-input"
                  aria-label="Search an app or workflow goal"
                  value={quickGoal}
                  onChange={(e) => setQuickGoal(e.target.value)}
                  placeholder="Search app (e.g. GitHub, Gmail, Slack)..."
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-low py-gutter-sm pl-10 pr-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:outline-none"
                />
              </div>
              <Button
                type="submit"
                className="shrink-0 bg-light-primary px-gutter-xl py-gutter-sm text-light-on-primary hover:bg-light-primary-container"
              >
                Find App
              </Button>
            </form>
            <div className="flex flex-wrap items-center gap-gutter-sm border-t border-light-outline-variant pt-gutter-sm">
              <span className="mr-1 font-label text-label-sm text-light-on-surface-variant">
                Quick add:
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsCommandSearchOpen(false);
                  handleOneClickTemplateConnect("exa-mcp");
                }}
                className="inline-flex items-center gap-1 rounded-full border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-xs font-label text-label-lg text-light-on-surface hover:bg-light-surface-container"
              >
                <Plus className="h-4 w-4 text-light-primary" aria-hidden="true" />
                Web Search
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCommandSearchOpen(false);
                  handleOneClickTemplateConnect("deepwiki-mcp");
                }}
                className="inline-flex items-center gap-1 rounded-full border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-xs font-label text-label-lg text-light-on-surface hover:bg-light-surface-container"
              >
                <Plus className="h-4 w-4 text-light-primary" aria-hidden="true" />
                DeepWiki Docs
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCommandSearchOpen(false);
                  openNewSkillModal();
                }}
                className="inline-flex items-center gap-1 rounded-full border border-light-primary bg-light-secondary-container px-gutter-md py-gutter-xs font-label text-label-lg text-light-on-secondary-container hover:bg-light-secondary-container/80"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                New Skill
              </button>
            </div>
          </div>
        </Modal>
      )}

      {isSettingsOpen && (
        <SettingsModal
          onClose={() => setIsSettingsOpen(false)}
          settingsTab={settingsTab}
          setSettingsTab={setSettingsTab}
          settingsError={settingsError}
          settingsLoading={settingsLoading}
          authState={authState}
          apiBase={getApiBase()}
          activeOrg={activeOrg}
          observabilityEnabled={observabilityEnabled}
          onToggleObservability={handleToggleObservability}
          auditSummary={auditSummary}
          auditLogs={auditLogs}
          onRefreshLogs={() => loadSettingsAndLogs()}
          onClearLogs={handleClearLogs}
          onCreateOrg={handleCreateOrg}
          onCreateApiKey={handleCreateApiKey}
          createdRawKey={createdRawKey}
          orgKeys={orgKeys}
          onRevokeKey={handleRevokeKey}
          onAddMember={handleAddMember}
          orgMembers={orgMembers}
          accessTokens={accessTokens}
          createdAccessToken={createdAccessToken}
          createdAccessCommand={createdAccessCommand}
          tokensLoading={tokensLoading}
          tokensError={tokensError}
          onRefreshAccessTokens={loadAccessTokens}
          onCreateAccessToken={handleCreateAccessToken}
          onRevokeAccessToken={handleRevokeAccessToken}
        />
      )}

      {isModalOpen && (
        <ServerModal
          form={form}
          setForm={setForm}
          formError={formError}
          activeOrgId={activeOrgId}
          onClose={() => setIsModalOpen(false)}
          onSubmit={handleSaveServer}
          onStartOAuth={() => void startMcpOAuth(form)}
          onStartGithubOAuth={
            authState?.workerGateway
              ? () => {
                  const returnTo = window.location.pathname.startsWith("/yantra") ? "/yantra" : "/";
                  window.location.assign(
                    `${getApiBase()}/oauth/github/login?return_to=${encodeURIComponent(returnTo)}`,
                  );
                }
              : undefined
          }
          oauthStarting={oauthStarting}
        />
      )}

      {isSkillModalOpen && (
        <SkillModal
          skillFormId={skillFormId}
          skillName={skillName}
          setSkillName={setSkillName}
          skillDescription={skillDescription}
          setSkillDescription={setSkillDescription}
          skillInstructions={skillInstructions}
          setSkillInstructions={setSkillInstructions}
          skillTier={skillTier}
          setSkillTier={setSkillTier}
          skillAttachmentMode={skillAttachmentMode}
          setSkillAttachmentMode={setSkillAttachmentMode}
          skillAttachedServerIds={skillAttachedServerIds}
          setSkillAttachedServerIds={setSkillAttachedServerIds}
          skillAttachedToolsMap={skillAttachedToolsMap}
          setSkillAttachedToolsMap={setSkillAttachedToolsMap}
          skillFormError={skillFormError}
          servers={servers}
          onClose={() => setIsSkillModalOpen(false)}
          onSubmit={handleSaveSkill}
        />
      )}

      {isExportOpen && (
        <ImportExportModal
          exportedJson={exportedMcpJson}
          includeSecretsInExport={includeSecretsInExport}
          setIncludeSecretsInExport={setIncludeSecretsInExport}
          copiedFlag={copiedFlag}
          copyError={copyError}
          onCopy={async () => {
            setCopyError(null);
            try {
              await navigator.clipboard.writeText(exportedMcpJson);
              setCopiedFlag(true);
              if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
              copyTimerRef.current = setTimeout(() => setCopiedFlag(false), 1800);
            } catch {
              setCopyError("Clipboard copy failed. Please copy the JSON manually.");
            }
          }}
          importText={importText}
          setImportText={(v) => {
            setImportText(v);
            if (importError) setImportError(null);
          }}
          importError={importError}
          onImport={handleImportMcpJson}
          onClose={() => setIsExportOpen(false)}
        />
      )}

      {isFeedbackOpen && (
        <FeedbackModal
          apiBase={getApiBase()}
          accountEmail={authState?.user?.email}
          onClose={() => setIsFeedbackOpen(false)}
        />
      )}
    </div>
  );
}
