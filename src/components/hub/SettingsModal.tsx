"use client";

import { Activity, KeyRound, Plus, RefreshCw, ShieldCheck, Trash2, Users } from "lucide-react";
import type React from "react";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type {
  AuditLogItem,
  AuditSummary,
  AuthState,
  OrgApiKeyItem,
  OrgItem,
  OrgMember,
} from "@/types/hub-ui";

export interface SettingsModalProps {
  onClose: () => void;
  settingsTab: "observability" | "b2b";
  setSettingsTab: (tab: "observability" | "b2b") => void;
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
  } = props;

  const [newOrgName, setNewOrgName] = useState("");
  const [newKeyName, setNewKeyName] = useState("");
  const [newKeyRole, setNewKeyRole] = useState<"member" | "admin" | "viewer">("member");
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<"member" | "admin" | "viewer">("member");

  const obsTabId = useId();
  const b2bTabId = useId();
  const obsPanelId = useId();
  const b2bPanelId = useId();
  const obsSwitchLabelId = useId();
  const obsTabRef = useRef<HTMLButtonElement | null>(null);
  const b2bTabRef = useRef<HTMLButtonElement | null>(null);

  const returnToPath = typeof window !== "undefined" ? window.location.pathname || "/" : "/";

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const next = settingsTab === "observability" ? "b2b" : "observability";
      setSettingsTab(next);
      (next === "observability" ? obsTabRef : b2bTabRef).current?.focus();
    }
  };

  return (
    <Modal
      title="Yantra Settings & Observability"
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
        {settingsError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800"
          >
            <span>{settingsError}</span>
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
