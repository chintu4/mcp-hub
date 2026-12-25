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
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  AuditLogItem,
  AuditSummary,
  AuthState,
  OrgApiKeyItem,
  OrgItem,
  OrgMember,
  PersonalAccessTokenItem,
} from "@/types/hub-ui";

type SettingsTab = "observability" | "b2b" | "tokens";

interface SettingsModalProps {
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
      icon={<ShieldCheck className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />}
      onClose={onClose}
      className="max-w-3xl"
      bodyClassName="space-y-5 p-0"
    >
      <div
        role="tablist"
        aria-label="Settings sections"
        className="flex gap-4 overflow-x-auto border-b border-border bg-card px-6 pt-3"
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
          className={`shrink-0 border-b-2 pb-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
            settingsTab === "tokens"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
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
          className={`shrink-0 border-b-2 pb-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
            settingsTab === "observability"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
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
          className={`shrink-0 border-b-2 pb-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
            settingsTab === "b2b"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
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
          <Alert
            variant="warning"
            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
          >
            <span>{activeError}</span>
            {authState && !authState.authenticated && authState.googleConfigured && (
              <a
                href={`${apiBase}/oauth/google/login?return_to=${encodeURIComponent(returnToPath)}`}
                className="rounded bg-primary px-2.5 py-1 font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                Sign in with Google
              </a>
            )}
          </Alert>
        )}

        <div
          id={tokensPanelId}
          role="tabpanel"
          aria-labelledby={tokensTabId}
          hidden={settingsTab !== "tokens"}
          className={settingsTab === "tokens" ? "space-y-5" : "hidden"}
        >
          <Card className="rounded bg-secondary/50 p-4 shadow-none">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <Terminal className="h-4 w-4 text-primary" aria-hidden="true" />
                  Authenticate agy &amp; CLI Agents
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Generate a personal access token to connect <code className="font-mono">agy</code>{" "}
                  or any MCP client directly to your Yantra account with a Bearer header.
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 rounded border border-light-outline-variant bg-light-inverse-surface px-3 py-2 text-light-inverse-on-surface">
              <code className="select-all overflow-x-auto whitespace-nowrap font-mono text-[11px] text-light-inverse-primary">
                {templateCommand}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => copyText(templateCommand, "template")}
                className="h-6 shrink-0 border-light-outline bg-light-inverse-surface px-2 text-[11px] text-light-inverse-on-surface hover:bg-light-inverse-surface/80 hover:text-light-inverse-on-surface"
              >
                {copiedTarget === "template" ? (
                  <>
                    <Check className="h-3 w-3 text-success" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    Copy
                  </>
                )}
              </Button>
            </div>
          </Card>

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
            <Input
              type="text"
              aria-label="Access token label"
              value={newTokenName}
              onChange={(e) => setNewTokenName(e.target.value)}
              placeholder="Token label (e.g. My Laptop agy)"
              maxLength={120}
              className="min-w-48 flex-1"
            />
            <Button type="submit" size="sm" disabled={creatingToken}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {creatingToken ? "Generating..." : "Generate Token"}
            </Button>
          </form>

          {createdAccessToken && (
            <Alert role="status" variant="success" className="space-y-3 rounded p-4">
              <p className="font-semibold text-on-success-container">
                Token generated — copy it now (shown once for security):
              </p>
              <div className="flex items-center justify-between gap-2 rounded border border-success/30 bg-card px-3 py-2">
                <code className="select-all break-all font-mono text-[11px] text-foreground">
                  {createdAccessToken}
                </code>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => copyText(createdAccessToken, "token")}
                  className="h-auto shrink-0 border-success/30 bg-success-container px-2.5 py-1 text-[11px] text-on-success-container hover:bg-success-container hover:text-on-success-container"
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
                </Button>
              </div>
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-on-success-container">
                  Run this command to add Yantra to agy:
                </p>
                <div className="flex items-center justify-between gap-2 rounded border border-light-outline bg-light-inverse-surface px-3 py-2 text-light-inverse-on-surface">
                  <code className="select-all break-all font-mono text-[11px] text-success">
                    {resolvedCommand}
                  </code>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => copyText(resolvedCommand, "command")}
                    className="h-auto shrink-0 border-light-outline bg-light-inverse-surface px-2.5 py-1 text-[11px] text-light-inverse-on-surface hover:bg-light-inverse-surface/80 hover:text-light-inverse-on-surface"
                  >
                    {copiedTarget === "command" ? (
                      <>
                        <Check className="h-3 w-3 text-success" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        Copy Command
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </Alert>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-foreground">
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
              <div className="rounded border border-border bg-muted/50 p-6 text-center text-xs text-muted-foreground">
                {tokensLoading
                  ? "Loading access tokens..."
                  : "No personal access tokens yet. Generate one above to connect agy."}
              </div>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {accessTokens.map((tok) => (
                  <div
                    key={tok.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded border border-border bg-card px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">
                          {tok.name || "Agent Token"}
                        </span>
                        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                          {tok.tokenPrefix}...
                        </code>
                        {tok.revokedAt ? (
                          <Badge variant="destructive" className="px-2 py-0.5 text-[10px]">
                            Revoked
                          </Badge>
                        ) : (
                          <Badge variant="success" className="px-2 py-0.5 text-[10px]">
                            Active
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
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
                        className="h-7 border-destructive/30 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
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
          <Card className="flex items-center justify-between gap-4 p-4">
            <div>
              <p id={obsSwitchLabelId} className="text-sm font-semibold text-foreground">
                Tool Call Observability ({activeOrg ? activeOrg.name : "Personal"})
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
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
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 ${
                observabilityEnabled ? "bg-primary" : "bg-input"
              }`}
            >
              <span
                aria-hidden="true"
                className={`inline-block h-5 w-5 transform rounded-full bg-card shadow transition-transform ${
                  observabilityEnabled ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </Card>

          {auditSummary && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Card className="p-3 shadow-none">
                <p className="text-[11px] text-muted-foreground">Total Calls</p>
                <p className="text-lg font-semibold text-foreground">{auditSummary.totalCalls}</p>
              </Card>
              <Card className="p-3 shadow-none">
                <p className="text-[11px] text-muted-foreground">Success</p>
                <p className="text-lg font-semibold text-success">{auditSummary.successCount}</p>
              </Card>
              <Card className="p-3 shadow-none">
                <p className="text-[11px] text-muted-foreground">Auth Errors</p>
                <p className="text-lg font-semibold text-warning">{auditSummary.authErrorCount}</p>
              </Card>
              <Card className="p-3 shadow-none">
                <p className="text-[11px] text-muted-foreground">Avg Latency</p>
                <p className="text-lg font-semibold text-primary">{auditSummary.avgLatencyMs} ms</p>
              </Card>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-foreground">Recent Tool Calls</h2>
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
                  className="h-7 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  Clear
                </Button>
              </div>
            </div>

            {auditLogs.length === 0 ? (
              <div className="rounded border border-border bg-muted/50 p-6 text-center text-xs text-muted-foreground">
                No audit logs recorded yet.
              </div>
            ) : (
              <div className="max-h-60 overflow-auto rounded border border-border bg-card">
                <table className="w-full text-left text-xs">
                  <caption className="sr-only">Recent MCP tool call audit logs</caption>
                  <thead className="border-b border-border bg-muted/50 text-[11px] text-muted-foreground">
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
                  <tbody className="divide-y divide-border">
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-3 py-2 font-mono text-[11px] text-foreground">
                          {log.remoteTool ? `${log.toolName} → ${log.remoteTool}` : log.toolName}
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">{log.serverKey || "—"}</td>
                        <td className="px-3 py-2">
                          <Badge
                            variant={
                              log.status === "success"
                                ? "success"
                                : log.status === "auth_error"
                                  ? "warning"
                                  : "destructive"
                            }
                            className="px-2 py-0.5 text-[10px]"
                          >
                            {log.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">{log.latencyMs} ms</td>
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
            <Input
              type="text"
              aria-label="New organization name"
              value={newOrgName}
              onChange={(e) => setNewOrgName(e.target.value)}
              placeholder="New organization name (e.g. Acme Engineering)"
              className="min-w-48 flex-1"
            />
            <Button type="submit" size="sm">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Create Org
            </Button>
          </form>

          {!activeOrg ? (
            <div className="rounded border border-border bg-muted/50 p-6 text-center text-xs text-muted-foreground">
              Create an organization above or select one from the header workspace switcher to
              manage members and B2B API keys.
            </div>
          ) : (
            <>
              <Card className="space-y-3 p-4">
                <h2 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <KeyRound className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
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
                  <Input
                    type="text"
                    aria-label="API key label"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    placeholder="Key label (e.g. CI Agent)"
                    className="min-w-40 flex-1 py-1.5"
                  />
                  <Select
                    value={newKeyRole}
                    onValueChange={(next) => setNewKeyRole(next as "member" | "admin" | "viewer")}
                  >
                    <SelectTrigger aria-label="API key role" className="w-auto py-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="member">member</SelectItem>
                      <SelectItem value="admin">admin</SelectItem>
                      <SelectItem value="viewer">viewer (read-only)</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button type="submit" size="sm">
                    Generate Key
                  </Button>
                </form>

                {createdRawKey && (
                  <Alert role="status" variant="success" className="p-3">
                    <p className="font-semibold">Copy your new Org API key now (shown once):</p>
                    <code className="mt-1 block break-all font-mono text-[11px]">
                      {createdRawKey}
                    </code>
                  </Alert>
                )}

                <div className="space-y-1.5">
                  {orgKeys.map((k) => (
                    <div
                      key={k.id}
                      className="flex items-center justify-between rounded border border-border px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-medium text-foreground">{k.name}</span>
                        <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                          {k.keyPrefix}...
                        </span>
                        <Badge
                          variant="secondary"
                          className="ml-2 rounded px-1.5 py-0.5 text-[10px]"
                        >
                          {k.role}
                        </Badge>
                      </div>
                      {k.revokedAt ? (
                        <span className="text-[11px] text-destructive">Revoked</span>
                      ) : (
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          onClick={() => onRevokeKey(k.id)}
                          aria-label={`Revoke API key ${k.name}`}
                          className="h-auto p-0 text-[11px] text-destructive hover:text-destructive/80"
                        >
                          Revoke
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="space-y-3 p-4">
                <h2 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Users className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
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
                  <Input
                    type="email"
                    aria-label="Teammate email"
                    value={newMemberEmail}
                    onChange={(e) => setNewMemberEmail(e.target.value)}
                    placeholder="teammate@company.com"
                    className="min-w-48 flex-1 py-1.5"
                  />
                  <Select
                    value={newMemberRole}
                    onValueChange={(next) =>
                      setNewMemberRole(next as "member" | "admin" | "viewer")
                    }
                  >
                    <SelectTrigger aria-label="Member role" className="w-auto py-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="member">member</SelectItem>
                      <SelectItem value="admin">admin</SelectItem>
                      <SelectItem value="viewer">viewer</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button type="submit" variant="outline" size="sm">
                    Add Member
                  </Button>
                </form>
                <div className="space-y-1.5">
                  {orgMembers.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded border border-border px-3 py-2 text-xs"
                    >
                      <span className="text-foreground">{m.userEmail || m.userSub}</span>
                      <Badge variant="secondary" className="rounded px-2 py-0.5 text-[10px]">
                        {m.role}
                      </Badge>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
