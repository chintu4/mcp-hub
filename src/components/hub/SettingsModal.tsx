"use client";

import {
  Activity,
  Check,
  Copy,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Trash2,
  Users,
} from "lucide-react";
import type React from "react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type {
  AuditLogItem,
  AuditSummary,
  AuthState,
  OrgApiKeyItem,
  OrgItem,
  OrgMember,
  PersonalAccessTokenItem,
} from "@/types/hub-ui";

export type SettingsTab = "observability" | "b2b" | "tokens";

export interface SettingsModalProps {
  onClose: () => void;
  settingsTab: SettingsTab;
  setSettingsTab: (tab: SettingsTab) => void;
  settingsError: string | null;
  settingsLoading: boolean;
  authState: AuthState | null;
  apiBase: string;
  activeOrg: OrgItem | null;
  observabilityEnabled: boolean;
  onToggleObservability: (next: boolean) => void;
  auditSummary: AuditSummary | null;
  auditLogs: AuditLogItem[];
  onRefreshLogs: () => void;
  onClearLogs: () => void;
  onCreateOrg: (name: string) => Promise<boolean>;
  onCreateApiKey: (name: string, role: "member" | "admin" | "viewer") => Promise<boolean>;
  createdRawKey: string | null;
  orgKeys: OrgApiKeyItem[];
  onRevokeKey: (keyId: string) => void;
  onAddMember: (email: string, role: "member" | "admin" | "viewer") => Promise<boolean>;
  orgMembers: OrgMember[];
  accessTokens: PersonalAccessTokenItem[];
  createdAccessToken: string | null;
  createdAccessCommand: string | null;
  tokensLoading: boolean;
  tokensError: string | null;
  onRefreshAccessTokens: () => void;
  onCreateAccessToken: (name: string) => Promise<boolean>;
  onRevokeAccessToken: (tokenId: string) => Promise<void> | void;
}

/**
 * Settings dialog for tool-call observability/audit logs and B2B organization,
 * API key, and member RBAC management. Manages local form drafts internally.
 */
export default function SettingsModal(props: SettingsModalProps) {
  const {
    onClose,
    settingsTab,
    setSettingsTab,
    settingsError,
    settingsLoading,
    authState,
    apiBase,
    activeOrg,
    observabilityEnabled,
    onToggleObservability,
    auditSummary,
    auditLogs,
    onRefreshLogs,
    onClearLogs,
    onCreateOrg,
    onCreateApiKey,
    createdRawKey,
    orgKeys,
    onRevokeKey,
    onAddMember,
    orgMembers,
    accessTokens,
    createdAccessToken,
    createdAccessCommand,
    tokensLoading,
    tokensError,
    onRefreshAccessTokens,
    onCreateAccessToken,
    onRevokeAccessToken,
  } = props;

  const [newOrgName, setNewOrgName] = useState("");
  const [newKeyName, setNewKeyName] = useState("");
  const [newKeyRole, setNewKeyRole] = useState<"member" | "admin" | "viewer">("member");
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<"member" | "admin" | "viewer">("member");
  const [newTokenName, setNewTokenName] = useState("");
  const [creatingToken, setCreatingToken] = useState(false);
  const [revokingTokenId, setRevokingTokenId] = useState<string | null>(null);
  const [copiedTarget, setCopiedTarget] = useState<"token" | "command" | "template" | null>(null);
  const copyResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const obsTabId = useId();
  const b2bTabId = useId();
  const tokensTabId = useId();
  const obsPanelId = useId();
  const b2bPanelId = useId();
  const tokensPanelId = useId();
  const obsSwitchLabelId = useId();
  const obsTabRef = useRef<HTMLButtonElement | null>(null);
  const b2bTabRef = useRef<HTMLButtonElement | null>(null);
  const tokensTabRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    return () => {
      if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
    };
  }, []);

  const returnToPath = typeof window !== "undefined" ? window.location.pathname || "/" : "/";
  const mcpEndpointUrl =
    typeof window !== "undefined" && !window.location.hostname.includes("vidhak.com")
      ? `${window.location.origin}/yantra/mcp`
      : "https://vidhak.com/yantra/mcp";
  const resolvedCommand =
    createdAccessCommand ||
    (createdAccessToken
      ? `agy mcp add --header "Authorization: Bearer ${createdAccessToken}" yantra ${mcpEndpointUrl}`
      : "");
  const templateCommand = `agy mcp add --header "Authorization: Bearer YOUR_TOKEN" yantra ${mcpEndpointUrl}`;

  const copyText = async (value: string, target: "token" | "command" | "template") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTarget(target);
      if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
      copyResetTimerRef.current = setTimeout(() => setCopiedTarget(null), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts; text remains selectable.
    }
  };

  const formatTimestamp = (ts: number | null) => {
    if (!ts) return "Never used";
    try {
      return new Date(ts).toLocaleString();
    } catch {
      return String(ts);
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const order: SettingsTab[] = ["tokens", "observability", "b2b"];
    const refMap: Record<SettingsTab, React.RefObject<HTMLButtonElement | null>> = {
      tokens: tokensTabRef,
      observability: obsTabRef,
      b2b: b2bTabRef,
    };
    const idx = order.indexOf(settingsTab);
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = order[(idx + 1) % order.length];
      setSettingsTab(next);
      refMap[next].current?.focus();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const next = order[(idx - 1 + order.length) % order.length];
      setSettingsTab(next);
      refMap[next].current?.focus();
    }
  };

  const activeError = settingsTab === "tokens" ? tokensError : settingsError;

  return (
    <Modal
      title="Yantra Settings & Access Tokens"
      icon={<ShieldCheck className="h-5 w-5 shrink-0 text-indigo-600" aria-hidden="true" />}
      onClose={onClose}
      className="max-w-3xl"
      bodyClassName="space-y-5 p-0"
    >
      <div
        role="tablist"
        aria-label="Settings sections"
        className="flex gap-4 overflow-x-auto border-b border-zinc-200 bg-white px-6 pt-3"
      >
        <button
          ref={tokensTabRef}
          id={tokensTabId}
          type="button"
          role="tab"
          aria-selected={settingsTab === "tokens"}
          tabIndex={settingsTab === "tokens" ? 0 : -1}
          onClick={() => setSettingsTab("tokens")}
          onKeyDown={handleTabKeyDown}
          className={`shrink-0 border-b-2 pb-2.5 text-xs font-semibold transition-colors ${
            settingsTab === "tokens"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-zinc-500 hover:text-zinc-800"
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            Access Tokens
          </span>
        </button>
        <button
          ref={obsTabRef}
          id={obsTabId}
          type="button"
          role="tab"
          aria-selected={settingsTab === "observability"}
          tabIndex={settingsTab === "observability" ? 0 : -1}
          onClick={() => setSettingsTab("observability")}
          onKeyDown={handleTabKeyDown}
          className={`shrink-0 border-b-2 pb-2.5 text-xs font-semibold transition-colors ${
            settingsTab === "observability"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-zinc-500 hover:text-zinc-800"
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            Observability &amp; Audit
          </span>
        </button>
        <button
          ref={b2bTabRef}
          id={b2bTabId}
          type="button"
          role="tab"
          aria-selected={settingsTab === "b2b"}
          tabIndex={settingsTab === "b2b" ? 0 : -1}
          onClick={() => setSettingsTab("b2b")}
          onKeyDown={handleTabKeyDown}
          className={`shrink-0 border-b-2 pb-2.5 text-xs font-semibold transition-colors ${
            settingsTab === "b2b"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-zinc-500 hover:text-zinc-800"
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            B2B Organizations &amp; API Keys
          </span>
        </button>
      </div>

      <div className="space-y-5 px-6 pb-6">
        {activeError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800"
          >
            <span>{activeError}</span>
            {authState && !authState.authenticated && authState.googleConfigured && (
              <a
                href={`${apiBase}/oauth/google/login?return_to=${encodeURIComponent(returnToPath)}`}
                className="rounded-md bg-indigo-600 px-2.5 py-1 font-medium text-white hover:bg-indigo-500"
              >
                Sign in with Google
              </a>
            )}
          </div>
        )}

        <div
          id={tokensPanelId}
          role="tabpanel"
          aria-labelledby={tokensTabId}
          hidden={settingsTab !== "tokens"}
          className={settingsTab === "tokens" ? "space-y-5" : "hidden"}
        >
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
                  <Terminal className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                  Authenticate agy &amp; CLI Agents
                </h2>
                <p className="mt-1 text-xs text-zinc-600">
                  Generate a personal access token to connect <code className="font-mono">agy</code>{" "}
                  or any MCP client directly to your Yantra account with a Bearer header.
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-950 px-3 py-2 text-zinc-100">
              <code className="select-all overflow-x-auto whitespace-nowrap font-mono text-[11px] text-indigo-200">
                {templateCommand}
              </code>
              <button
                type="button"
                onClick={() => copyText(templateCommand, "template")}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] font-medium text-zinc-200 hover:bg-zinc-800"
              >
                {copiedTarget === "template" ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (creatingToken) return;
              setCreatingToken(true);
              try {
                const ok = await onCreateAccessToken(newTokenName.trim() || "Agent Token");
                if (ok) setNewTokenName("");
              } finally {
                setCreatingToken(false);
              }
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              type="text"
              aria-label="Access token label"
              value={newTokenName}
              onChange={(e) => setNewTokenName(e.target.value)}
              placeholder="Token label (e.g. My Laptop agy)"
              maxLength={120}
              className="min-w-48 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
            />
            <Button
              type="submit"
              size="sm"
              disabled={creatingToken}
              className="bg-indigo-600 text-white hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {creatingToken ? "Generating..." : "Generate Token"}
            </Button>
          </form>

          {createdAccessToken && (
            <div
              role="status"
              className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950"
            >
              <p className="font-semibold text-emerald-900">
                Token generated — copy it now (shown once for security):
              </p>
              <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2">
                <code className="select-all break-all font-mono text-[11px] text-zinc-900">
                  {createdAccessToken}
                </code>
                <button
                  type="button"
                  onClick={() => copyText(createdAccessToken, "token")}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100"
                >
                  {copiedTarget === "token" ? (
                    <>
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Copy Token
                    </>
                  )}
                </button>
              </div>
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-emerald-900">
                  Run this command to add Yantra to agy:
                </p>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-zinc-100">
                  <code className="select-all break-all font-mono text-[11px] text-emerald-300">
                    {resolvedCommand}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(resolvedCommand, "command")}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-100 hover:bg-zinc-800"
                  >
                    {copiedTarget === "command" ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        Copy Command
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-zinc-700">
                Your Access Tokens ({accessTokens.filter((t) => !t.revokedAt).length} active)
              </h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRefreshAccessTokens}
                disabled={tokensLoading}
                className="h-7 text-xs"
              >
                <RefreshCw
                  className={`h-3 w-3 ${tokensLoading ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                Refresh
              </Button>
            </div>

            {accessTokens.length === 0 ? (
              <div className="rounded-lg border border-zinc-200 bg-zinc-50/50 p-6 text-center text-xs text-zinc-500">
                {tokensLoading
                  ? "Loading access tokens..."
                  : "No personal access tokens yet. Generate one above to connect agy."}
              </div>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {accessTokens.map((tok) => (
                  <div
                    key={tok.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-zinc-900">
                          {tok.name || "Agent Token"}
                        </span>
                        <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-600">
                          {tok.tokenPrefix}...
                        </code>
                        {tok.revokedAt ? (
                          <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-700">
                            Revoked
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-500">
                        Created {formatTimestamp(tok.createdAt)} &middot; Last used:{" "}
                        {formatTimestamp(tok.lastUsedAt)}
                        {tok.revokedAt ? ` · Revoked ${formatTimestamp(tok.revokedAt)}` : ""}
                      </p>
                    </div>

                    {!tok.revokedAt && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={revokingTokenId === tok.id}
                        aria-label={`Revoke access token ${tok.name || tok.tokenPrefix}`}
                        onClick={async () => {
                          setRevokingTokenId(tok.id);
                          try {
                            await onRevokeAccessToken(tok.id);
                          } finally {
                            setRevokingTokenId(null);
                          }
                        }}
                        className="h-7 border-rose-200 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        {revokingTokenId === tok.id ? "Revoking..." : "Revoke"}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div
          id={obsPanelId}
          role="tabpanel"
          aria-labelledby={obsTabId}
          hidden={settingsTab !== "observability"}
          className={settingsTab === "observability" ? "space-y-5" : "hidden"}
        >
          <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-4">
            <div>
              <p id={obsSwitchLabelId} className="text-sm font-semibold text-zinc-900">
                Tool Call Observability ({activeOrg ? activeOrg.name : "Personal"})
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Off by default. When enabled, Yantra logs tool name, server, latency, status, and
                recovery hints asynchronously after responses are sent—zero impact on tool speed.
                Arguments and secrets are never stored.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={observabilityEnabled}
              aria-labelledby={obsSwitchLabelId}
              disabled={settingsLoading}
              onClick={() => onToggleObservability(!observabilityEnabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-50 ${
                observabilityEnabled ? "bg-indigo-600" : "bg-zinc-200"
              }`}
            >
              <span
                aria-hidden="true"
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  observabilityEnabled ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {auditSummary && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-zinc-200 bg-white p-3">
                <p className="text-[11px] text-zinc-500">Total Calls</p>
                <p className="text-lg font-semibold text-zinc-900">{auditSummary.totalCalls}</p>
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
              <h2 className="text-xs font-semibold text-zinc-700">Recent Tool Calls</h2>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onRefreshLogs}
                  className="h-7 text-xs"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  Refresh
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onClearLogs}
                  className="h-7 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  Clear
                </Button>
              </div>
            </div>

            {auditLogs.length === 0 ? (
              <div className="rounded-lg border border-zinc-200 bg-zinc-50/50 p-6 text-center text-xs text-zinc-500">
                No audit logs recorded yet.
              </div>
            ) : (
              <div className="max-h-60 overflow-auto rounded-lg border border-zinc-200 bg-white">
                <table className="w-full text-left text-xs">
                  <caption className="sr-only">Recent MCP tool call audit logs</caption>
                  <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] text-zinc-500">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Tool
                      </th>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Server
                      </th>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Status
                      </th>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Latency
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-3 py-2 font-mono text-[11px] text-zinc-900">
                          {log.remoteTool ? `${log.toolName} → ${log.remoteTool}` : log.toolName}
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
        </div>

        <div
          id={b2bPanelId}
          role="tabpanel"
          aria-labelledby={b2bTabId}
          hidden={settingsTab !== "b2b"}
          className={settingsTab === "b2b" ? "space-y-6" : "hidden"}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newOrgName.trim()) return;
              const ok = await onCreateOrg(newOrgName.trim());
              if (ok) setNewOrgName("");
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              type="text"
              aria-label="New organization name"
              value={newOrgName}
              onChange={(e) => setNewOrgName(e.target.value)}
              placeholder="New organization name (e.g. Acme Engineering)"
              className="min-w-48 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
            />
            <Button
              type="submit"
              size="sm"
              className="bg-indigo-600 text-white hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Create Org
            </Button>
          </form>

          {!activeOrg ? (
            <div className="rounded-lg border border-zinc-200 bg-zinc-50/50 p-6 text-center text-xs text-zinc-500">
              Create an organization above or select one from the header workspace switcher to
              manage members and B2B API keys.
            </div>
          ) : (
            <>
              <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4">
                <h2 className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900">
                  <KeyRound className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                  B2B Org API Keys ({activeOrg.name})
                </h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const ok = await onCreateApiKey(
                      newKeyName.trim() || "B2B Agent Key",
                      newKeyRole,
                    );
                    if (ok) setNewKeyName("");
                  }}
                  className="flex flex-wrap gap-2"
                >
                  <input
                    type="text"
                    aria-label="API key label"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    placeholder="Key label (e.g. CI Agent)"
                    className="min-w-40 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                  <select
                    aria-label="API key role"
                    value={newKeyRole}
                    onChange={(e) => setNewKeyRole(e.target.value as "member" | "admin" | "viewer")}
                    className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-800"
                  >
                    <option value="member">member</option>
                    <option value="admin">admin</option>
                    <option value="viewer">viewer (read-only)</option>
                  </select>
                  <Button
                    type="submit"
                    size="sm"
                    className="bg-indigo-600 text-white hover:bg-indigo-500"
                  >
                    Generate Key
                  </Button>
                </form>

                {createdRawKey && (
                  <div
                    role="status"
                    className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900"
                  >
                    <p className="font-semibold">Copy your new Org API key now (shown once):</p>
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
                          onClick={() => onRevokeKey(k.id)}
                          aria-label={`Revoke API key ${k.name}`}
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
                <h2 className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900">
                  <Users className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                  Members ({orgMembers.length})
                </h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newMemberEmail.trim()) return;
                    const ok = await onAddMember(newMemberEmail.trim(), newMemberRole);
                    if (ok) setNewMemberEmail("");
                  }}
                  className="flex flex-wrap gap-2"
                >
                  <input
                    type="email"
                    aria-label="Teammate email"
                    value={newMemberEmail}
                    onChange={(e) => setNewMemberEmail(e.target.value)}
                    placeholder="teammate@company.com"
                    className="min-w-48 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                  <select
                    aria-label="Member role"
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
                  <Button type="submit" variant="outline" size="sm">
                    Add Member
                  </Button>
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
      </div>
    </Modal>
  );
}
