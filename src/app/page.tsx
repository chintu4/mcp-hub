"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Download,
  Layers,
  Play,
  Plug,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Terminal,
  Trash2,
  Unplug,
  Upload,
  X,
  AlertCircle,
} from "lucide-react";
import { MCP_CATALOG } from "@/lib/catalog";
import {
  McpAuthType,
  McpCatalogTemplate,
  McpServerConfig,
  McpTool,
  McpTransport,
} from "@/types/mcp";

const STORAGE_KEY = "mcp_hub_servers_v1";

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

export default function McpHubPage() {
  const [servers, setServers] = useState<McpServerConfig[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [connectedBanner, setConnectedBanner] = useState<string | null>(null);

  const [selectedServerId, setSelectedServerId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"tools" | "resources" | "prompts">(
    "tools"
  );
  const [toolSearch, setToolSearch] = useState("");
  const [selectedTool, setSelectedTool] = useState<McpTool | null>(null);
  const [toolArgsInput, setToolArgsInput] = useState("{}");
  const [toolRunning, setToolRunning] = useState(false);
  const [toolOutput, setToolOutput] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState<ServerFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const [isExportOpen, setIsExportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [copiedFlag, setCopiedFlag] = useState(false);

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
          if (parsed.length > 0) {
            setSelectedServerId(parsed[0].id);
          }
        }
      }
    } catch {
      // ignore corrupted storage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(servers));
    } catch {
      // ignore quota errors
    }
  }, [servers, hydrated]);

  const selectedServer = useMemo(
    () => servers.find((s) => s.id === selectedServerId) ?? null,
    [servers, selectedServerId]
  );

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
      (t) =>
        t.name.toLowerCase().includes(q) ||
        (t.description ?? "").toLowerCase().includes(q)
    );
  }, [selectedServer, toolSearch]);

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

  function handleSaveServer(e: React.FormEvent) {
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
        parsedHeaders = JSON.parse(form.customHeadersJson || "{}") as Record<
          string,
          string
        >;
      } catch {
        setFormError("Custom headers must be valid JSON.");
        return;
      }
    }

    if (form.id) {
      setServers((prev) =>
        prev.map((s) =>
          s.id === form.id
            ? {
                ...s,
                name: form.name.trim(),
                description: form.description.trim(),
                category: form.category.trim() || "Custom",
                url: form.url.trim(),
                transport: form.transport,
                authType: form.authType,
                bearerToken:
                  form.authType === "bearer" ? form.bearerToken : undefined,
                customHeaders: parsedHeaders,
              }
            : s
        )
      );
    } else {
      const newId = `mcp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const newServer: McpServerConfig = {
        id: newId,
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
      setServers((prev) => [newServer, ...prev]);
      setSelectedServerId(newId);
    }

    setIsModalOpen(false);
  }

  async function handleConnect(server: McpServerConfig) {
    setServers((prev) =>
      prev.map((s) =>
        s.id === server.id
          ? { ...s, status: "connecting", lastError: undefined }
          : s
      )
    );

    try {
      const res = await fetch("/api/mcp", {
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
                sessionId: data.sessionId,
                serverInfo: data.serverInfo,
                tools: data.tools ?? [],
                resources: data.resources ?? [],
                prompts: data.prompts ?? [],
                lastConnectedAt: new Date().toISOString(),
                lastError: undefined,
              }
            : s
        )
      );
      setSelectedServerId(server.id);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Connection failed";
      setServers((prev) =>
        prev.map((s) =>
          s.id === server.id
            ? { ...s, status: "error", lastError: message }
            : s
        )
      );
    }
  }

  async function handleDisconnect(server: McpServerConfig) {
    try {
      await fetch("/api/mcp", {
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
          ? {
              ...s,
              status: "disconnected",
              sessionId: undefined,
              lastError: undefined,
            }
          : s
      )
    );

    if (selectedServerId === server.id) {
      setSelectedTool(null);
      setToolOutput(null);
    }
  }

  function handleDeleteServer(id: string) {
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

      const res = await fetch("/api/mcp", {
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
      setToolOutput(JSON.stringify(data, null, 2));
    } catch (err) {
      setToolOutput(
        JSON.stringify(
          {
            ok: false,
            error:
              err instanceof Error ? err.message : "Failed to execute tool",
          },
          null,
          2
        )
      );
    } finally {
      setToolRunning(false);
    }
  }

  function buildMcpJsonExport(onlyConnected: boolean) {
    const list = onlyConnected
      ? servers.filter((s) => s.status === "connected")
      : servers;

    const mcpServers: Record<string, unknown> = {};
    for (const s of list) {
      const slug = s.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      const entry: Record<string, unknown> = {
        url: s.url,
      };
      if (s.authType === "bearer" && s.bearerToken) {
        entry.headers = {
          Authorization: s.bearerToken.startsWith("Bearer ")
            ? s.bearerToken
            : `Bearer ${s.bearerToken}`,
        };
      } else if (s.authType === "custom-headers" && s.customHeaders) {
        entry.headers = s.customHeaders;
      }
      mcpServers[slug || s.id] = entry;
    }
    return JSON.stringify({ mcpServers }, null, 2);
  }

  function handleImportMcpJson() {
    try {
      const parsed = JSON.parse(importText) as {
        mcpServers?: Record<
          string,
          { url?: string; headers?: Record<string, string> }
        >;
      };
      if (!parsed.mcpServers || typeof parsed.mcpServers !== "object") {
        alert("Expected JSON with a top-level 'mcpServers' object.");
        return;
      }

      const imported: McpServerConfig[] = [];
      for (const [key, val] of Object.entries(parsed.mcpServers)) {
        if (!val?.url) continue;
        const authHeader =
          val.headers?.Authorization ?? val.headers?.authorization;
        imported.push({
          id: `mcp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: key,
          category: "Imported",
          url: val.url,
          transport: val.url.includes("/sse") ? "sse" : "streamable-http",
          authType: authHeader
            ? "bearer"
            : val.headers
              ? "custom-headers"
              : "none",
          bearerToken: authHeader
            ? authHeader.replace(/^Bearer\s+/i, "")
            : undefined,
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
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight text-zinc-900">
                  Yantra MCP Hub
                </h1>
                <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700">
                  Vidhak
                </span>
              </div>
              <p className="text-xs text-zinc-500">
                Powered by Vidhak &middot; Connect, disconnect &amp; inspect all your MCP servers
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsExportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
            >
              <Download className="h-3.5 w-3.5" />
              Import / Export
            </button>
            <button
              onClick={() => openNewModal()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Add MCP Server
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6">
        {connectedBanner && (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>{connectedBanner}</span>
            </div>
            <button
              onClick={() => setConnectedBanner(null)}
              className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4">
            <p className="text-xs font-medium text-zinc-500">Configured MCPs</p>
            <p className="mt-1 text-2xl font-semibold text-zinc-900">
              {stats.total}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4">
            <p className="text-xs font-medium text-zinc-500">Connected</p>
            <p className="mt-1 text-2xl font-semibold text-emerald-600">
              {stats.connected}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4">
            <p className="text-xs font-medium text-zinc-500">Active Tools</p>
            <p className="mt-1 text-2xl font-semibold text-indigo-600">
              {stats.totalTools}
            </p>
          </div>
          <div className="flex flex-col justify-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4">
            <button
              onClick={handleConnectAll}
              disabled={servers.length === 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-40"
            >
              <Plug className="h-3.5 w-3.5" />
              Connect All
            </button>
            <button
              onClick={handleDisconnectAll}
              disabled={stats.connected === 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-40"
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
                Your MCP Servers
              </h2>
              <span className="text-xs text-zinc-500">
                Saved in browser storage
              </span>
            </div>

            {servers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-8 text-center">
                <Plug className="mx-auto h-8 w-8 text-zinc-400" />
                <p className="mt-3 text-sm font-medium text-zinc-800">
                  No MCP servers added yet
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Pick a template from the catalog below or add a custom remote
                  MCP URL.
                </p>
                <button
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
                    <div
                      key={server.id}
                      onClick={() => {
                        setSelectedServerId(server.id);
                        setSelectedTool(null);
                        setToolOutput(null);
                      }}
                      className={`cursor-pointer rounded-xl border p-4 transition ${
                        isSelected
                          ? "border-indigo-500 bg-indigo-50/40 ring-1 ring-indigo-500/30"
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
                          <p className="mt-0.5 truncate text-xs text-zinc-500">
                            {server.url}
                          </p>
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
                          {isConnected && (
                            <CheckCircle2 className="h-3 w-3" />
                          )}
                          {isConnecting && (
                            <RefreshCw className="h-3 w-3 animate-spin" />
                          )}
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

                        <div
                          className="flex items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => openEditModal(server)}
                            title="Edit server"
                            className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                          >
                            <Settings2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteServer(server.id)}
                            title="Remove server"
                            className="rounded-md p-1.5 text-zinc-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>

                          {isConnected ? (
                            <button
                              onClick={() => handleDisconnect(server)}
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Unplug className="h-3.5 w-3.5" />
                              Disconnect
                            </button>
                          ) : (
                            <button
                              onClick={() => handleConnect(server)}
                              disabled={isConnecting}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
                            >
                              <Plug className="h-3.5 w-3.5" />
                              {isConnecting ? "Connecting..." : "Connect"}
                            </button>
                          )}
                        </div>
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
                    Connect to a server to browse its tools, resources, and
                    prompts.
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
                          onClick={() => handleDisconnect(selectedServer)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Unplug className="h-3.5 w-3.5" />
                          Disconnect
                        </button>
                      ) : (
                        <button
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
                      {(["tools", "resources", "prompts"] as const).map(
                        (tab) => (
                          <button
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
                        )
                      )}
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
                      <span className="font-medium text-zinc-900">
                        {selectedServer.status}
                      </span>
                      . Click <strong>Connect</strong> to load tools and run
                      requests.
                    </div>
                  ) : activeTab === "tools" ? (
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                        {filteredTools.length === 0 ? (
                          <p className="py-6 text-center text-xs text-zinc-500">
                            No tools found.
                          </p>
                        ) : (
                          filteredTools.map((tool) => (
                            <button
                              key={tool.name}
                              onClick={() => {
                                setSelectedTool(tool);
                                setToolArgsInput("{}");
                                setToolOutput(null);
                              }}
                              className={`w-full rounded-lg border p-3 text-left transition ${
                                selectedTool?.name === tool.name
                                  ? "border-indigo-500 bg-indigo-50/60"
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

                      <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
                        {!selectedTool ? (
                          <p className="py-12 text-center text-xs text-zinc-500">
                            Select a tool to inspect its schema and test it.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-xs font-semibold text-zinc-900">
                                {selectedTool.name}
                              </span>
                              <button
                                onClick={handleRunTool}
                                disabled={toolRunning}
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                              >
                                <Play className="h-3 w-3" />
                                {toolRunning ? "Running..." : "Run"}
                              </button>
                            </div>

                            {selectedTool.inputSchema && (
                              <details className="rounded border border-zinc-200 bg-white p-2 text-[11px]">
                                <summary className="cursor-pointer font-medium text-zinc-700">
                                  Input Schema
                                </summary>
                                <pre className="mt-2 max-h-36 overflow-auto text-zinc-600">
                                  {JSON.stringify(
                                    selectedTool.inputSchema,
                                    null,
                                    2
                                  )}
                                </pre>
                              </details>
                            )}

                            <div>
                              <label className="mb-1 block text-[11px] font-medium text-zinc-600">
                                Arguments (JSON)
                              </label>
                              <textarea
                                rows={4}
                                value={toolArgsInput}
                                onChange={(e) =>
                                  setToolArgsInput(e.target.value)
                                }
                                className="w-full rounded-md border border-zinc-200 bg-white p-2 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                              />
                            </div>

                            {toolOutput && (
                              <div>
                                <label className="mb-1 block text-[11px] font-medium text-zinc-600">
                                  Result
                                </label>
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
                            className="rounded-lg border border-zinc-200 bg-zinc-50 p-3"
                          >
                            <p className="text-xs font-semibold text-zinc-900">
                              {res.name}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-indigo-600">
                              {res.uri}
                            </p>
                            {res.description && (
                              <p className="mt-1 text-xs text-zinc-600">
                                {res.description}
                              </p>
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
                            className="rounded-lg border border-zinc-200 bg-zinc-50 p-3"
                          >
                            <p className="font-mono text-xs font-semibold text-indigo-700">
                              {prompt.name}
                            </p>
                            {prompt.description && (
                              <p className="mt-1 text-xs text-zinc-600">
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
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Vidhak Yantra MCP Catalog
              </h2>
              <p className="text-xs text-zinc-500">
                Quick-add templates across Social, Cloud, Developer, Databases,
                Productivity, AI, and Aggregators.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MCP_CATALOG.map((item) => (
              <div
                key={item.slug}
                className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-zinc-300"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-zinc-900">
                      {item.name}
                    </span>
                    <span className="rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600">
                      {item.category}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                    {item.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3">
                  <span className="text-[11px] text-zinc-500">
                    {item.transport}
                  </span>
                  <button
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

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h3 className="text-base font-semibold text-zinc-900">
                {form.id ? "Edit MCP Server" : "Add MCP Server"}
              </h3>
              <button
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
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Name
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, name: e.target.value }))
                    }
                    placeholder="e.g. Composio GitHub"
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Category
                  </label>
                  <input
                    type="text"
                    value={form.category}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, category: e.target.value }))
                    }
                    placeholder="Custom"
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  MCP Endpoint URL
                </label>
                <input
                  type="url"
                  value={form.url}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, url: e.target.value }))
                  }
                  placeholder="https://mcp.composio.dev/..."
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Transport
                  </label>
                  <select
                    value={form.transport}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        transport: e.target.value as McpTransport,
                      }))
                    }
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="streamable-http">Streamable HTTP</option>
                    <option value="sse">SSE</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Authentication
                  </label>
                  <select
                    value={form.authType}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        authType: e.target.value as McpAuthType,
                      }))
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
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Bearer Token
                  </label>
                  <input
                    type="password"
                    value={form.bearerToken}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, bearerToken: e.target.value }))
                    }
                    placeholder="sk-... or OAuth token"
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}

              {form.authType === "custom-headers" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Custom Headers (JSON)
                  </label>
                  <textarea
                    rows={3}
                    value={form.customHeadersJson}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        customHeadersJson: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-zinc-200 bg-white p-2 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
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

      {isExportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h3 className="text-base font-semibold text-zinc-900">
                Import / Export mcp.json
              </h3>
              <button
                onClick={() => setIsExportOpen(false)}
                className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-5">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-700">
                    Export Connected MCPs (Cursor / Claude Desktop format)
                  </span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(buildMcpJsonExport(true));
                      setCopiedFlag(true);
                      setTimeout(() => setCopiedFlag(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs text-zinc-700 hover:bg-zinc-100"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedFlag ? "Copied!" : "Copy Connected"}
                  </button>
                </div>
                <pre className="max-h-44 overflow-auto rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono text-[11px] text-zinc-800">
                  {buildMcpJsonExport(true)}
                </pre>
              </div>

              <div className="border-t border-zinc-200 pt-4">
                <label className="mb-2 block text-xs font-medium text-zinc-700">
                  Import from mcp.json
                </label>
                <textarea
                  rows={5}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder='{"mcpServers": {"my-mcp": {"url": "https://..."}}}'
                  className="w-full rounded-lg border border-zinc-200 bg-white p-3 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                />
                <div className="mt-3 flex justify-end">
                  <button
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
