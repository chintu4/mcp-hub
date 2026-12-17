"use client";

import type React from "react";
import { useState } from "react";
import McpIcon from "@/components/hub/McpIcon";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { getApiBase } from "@/lib/api-base";
import { MCP_CATALOG } from "@/lib/catalog";
import { iconCandidates } from "@/lib/mcp-icon";
import type { ServerFormState } from "@/types/hub-ui";
import type { McpAuthType, McpTransport } from "@/types/mcp";

interface ServerModalProps {
  /** Current server creation or edit form state. */
  form: ServerFormState;
  setForm: React.Dispatch<React.SetStateAction<ServerFormState>>;
  /** Validation or persistence error message displayed inside the form. */
  formError: string | null;
  /** Active organization ID; empty string indicates local Personal (B2C) storage. */
  activeOrgId: string;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  /** Launches OAuth 2.1 auto-discovery + PKCE flow for the configured URL. */
  onStartOAuth?: () => void;
  /** Launches built-in GitHub OAuth flow (available on Yantra Worker gateway). */
  onStartGithubOAuth?: () => void;
  /** True while initializing OAuth discovery/redirect. */
  oauthStarting?: boolean;
}

/**
 * Accessible dialog form for adding or editing a remote MCP server connection,
 * transport mode, and optional authentication credentials.
 */
export default function ServerModal({
  form,
  setForm,
  formError,
  activeOrgId,
  onClose,
  onSubmit,
  onStartOAuth,
  onStartGithubOAuth,
  oauthStarting = false,
}: ServerModalProps) {
  const errorId = formError ? "server-form-error" : undefined;
  const hasValidHttpUrl = /^https?:\/\/[^/\s]+/i.test(form.url.trim());
  let urlHost = "";
  try {
    urlHost = new URL(form.url.trim()).hostname.toLowerCase();
  } catch {
    urlHost = "";
  }
  const isGithubMcp =
    urlHost === "github.com" ||
    urlHost.endsWith(".github.com") ||
    urlHost === "githubcopilot.com" ||
    urlHost.endsWith(".githubcopilot.com") ||
    form.slug === "github-remote-mcp" ||
    form.slug === "github-mcp";
  const oauthHinted =
    Boolean(form.authHint?.toLowerCase().includes("oauth")) ||
    /mcp\.cloudflare\.com/i.test(form.url);
  const hasCustomOAuthConfig = Boolean(
    form.oauthClientId ||
      form.oauthClientSecret ||
      form.oauthScope ||
      form.oauthAuthorizationEndpoint ||
      form.oauthTokenEndpoint ||
      form.oauthResource,
  );
  const [advancedOAuthOpen, setAdvancedOAuthOpen] = useState(hasCustomOAuthConfig);
  const template = MCP_CATALOG.find((c) => c.slug === form.slug);
  const templateDocsUrl = template?.docsUrl;
  const [preflight, setPreflight] = useState<{
    state: "idle" | "running" | "ok" | "error";
    message: string;
  }>({ state: "idle", message: "" });

  const runPreflight = async () => {
    const url = form.url.trim();
    if (!/^https?:\/\//i.test(url)) {
      setPreflight({ state: "error", message: "Enter an http(s) MCP endpoint first." });
      return;
    }
    let customHeaders: Record<string, string> | undefined;
    if (form.authType === "custom-headers") {
      try {
        const parsed = JSON.parse(form.customHeadersJson || "{}") as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          customHeaders = parsed as Record<string, string>;
        }
      } catch {
        setPreflight({ state: "error", message: "Custom headers must be valid JSON." });
        return;
      }
    }
    setPreflight({ state: "running", message: "Contacting the server…" });
    try {
      const res = await fetch(`${getApiBase()}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "connect",
          url,
          transport: form.transport,
          authType: form.authType,
          bearerToken: form.bearerToken || undefined,
          customHeaders,
        }),
        signal: AbortSignal.timeout(20000),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        tools?: unknown[];
      };
      if (!res.ok || !data.ok) {
        setPreflight({
          state: "error",
          message: data.error || `Connection failed (HTTP ${res.status}).`,
        });
        return;
      }
      const count = Array.isArray(data.tools) ? data.tools.length : 0;
      setPreflight({
        state: "ok",
        message: `Connected — ${count} tool${count === 1 ? "" : "s"} available. Nothing has been saved yet.`,
      });
    } catch (err) {
      setPreflight({
        state: "error",
        message: err instanceof Error ? err.message : "Connection test failed.",
      });
    }
  };
  const callbackUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname.startsWith("/yantra") ? "/yantra/api" : "/api"}/oauth/mcp/callback`
      : "/api/oauth/mcp/callback";

  return (
    <Modal
      title={
        <span className="flex min-w-0 items-center gap-2">
          <McpIcon
            name={form.name || template?.name || "MCP"}
            size={18}
            candidates={iconCandidates({
              url: form.url,
              catalogIconUrl: template?.iconUrl,
            })}
          />
          <span className="truncate">{form.id ? "Edit MCP Server" : "Add MCP Server"}</span>
        </span>
      }
      onClose={onClose}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {formError && (
          <div
            id="server-form-error"
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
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
              // biome-ignore lint/a11y/noAutofocus: initial focus on primary field inside native <dialog>
              autoFocus
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              aria-invalid={Boolean(formError)}
              aria-describedby={errorId}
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
          <label htmlFor="server-form-url" className="mb-1 block text-xs font-medium text-zinc-700">
            MCP Endpoint URL
          </label>
          <input
            id="server-form-url"
            type="url"
            value={form.url}
            onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
            aria-invalid={Boolean(formError)}
            aria-describedby={errorId}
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
              How this server authenticates
            </label>
            <select
              id="server-form-auth"
              value={form.authType}
              onChange={(e) => setForm((f) => ({ ...f, authType: e.target.value as McpAuthType }))}
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="none">None</option>
              <option value="oauth">OAuth 2.1 / 2.0 (Auto-Discover or Custom Client)</option>
              <option value="bearer">Bearer Token / API Key</option>
              <option value="custom-headers">Custom Headers (JSON)</option>
            </select>
          </div>
        </div>

        {form.authType === "oauth" && (
          <div className="space-y-2.5 rounded-lg border border-light-outline-variant bg-light-surface-container p-3">
            <p className="text-xs leading-relaxed text-light-on-surface">
              Uses OAuth 2.1 + PKCE with automatic RFC 9728 / 8414 discovery &amp; Dynamic Client
              Registration, or custom pre-registered client credentials below.
            </p>
            {templateDocsUrl && (
              <a
                href={templateDocsUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-medium text-light-primary underline-offset-2 hover:underline"
              >
                Official docs for {form.name || "this server"} →
              </a>
            )}
            {form.bearerToken ? (
              <p className="text-[11px] font-medium text-emerald-700">
                OAuth access token saved. Click Save or Reconnect OAuth to re-authorize.
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              {isGithubMcp && onStartGithubOAuth && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onStartGithubOAuth()}
                  className="bg-zinc-900 text-white hover:bg-zinc-800"
                >
                  Connect with GitHub OAuth (1-click)
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                disabled={!hasValidHttpUrl || !onStartOAuth || oauthStarting}
                onClick={() => onStartOAuth?.()}
                className="bg-light-primary text-light-on-primary hover:bg-light-primary/90"
              >
                {oauthStarting
                  ? "Starting OAuth..."
                  : form.bearerToken
                    ? "Reconnect with OAuth"
                    : "Connect with OAuth"}
              </Button>
              {!hasValidHttpUrl && (
                <span className="text-[11px] text-light-on-surface-variant">
                  Enter a valid https:// MCP endpoint URL first.
                </span>
              )}
            </div>
            {isGithubMcp && (
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-light-on-surface">
                <span>
                  GitHub does not support Dynamic Client Registration. Prefill GitHub App endpoints
                  or use a Personal Access Token:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setForm((f) => ({
                      ...f,
                      oauthAuthorizationEndpoint: "https://github.com/login/oauth/authorize",
                      oauthTokenEndpoint: "https://github.com/login/oauth/access_token",
                      oauthScope: f.oauthScope || "repo read:user",
                    }));
                    setAdvancedOAuthOpen(true);
                  }}
                  className="font-medium text-light-primary hover:underline"
                >
                  Prefill GitHub OAuth endpoints
                </button>
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, authType: "bearer" }))}
                  className="font-medium text-light-primary hover:underline"
                >
                  Use GitHub PAT instead &rarr;
                </button>
              </div>
            )}
            {form.authHint && (
              <p className="text-[11px] text-light-on-surface-variant">{form.authHint}</p>
            )}

            <details
              open={advancedOAuthOpen}
              onToggle={(e) => setAdvancedOAuthOpen(e.currentTarget.open)}
              className="rounded-md border border-light-outline-variant bg-white/80 px-2.5 py-2"
            >
              <summary className="cursor-pointer select-none text-[11px] font-semibold text-light-on-surface">
                Advanced OAuth settings (static Client ID, Secret, Scopes, Endpoints)
              </summary>
              <div className="mt-2.5 space-y-2.5">
                <div>
                  <span className="mb-1 block text-[11px] font-medium text-zinc-600">
                    Redirect / Callback URI (for pre-registered OAuth apps)
                  </span>
                  <input
                    type="text"
                    readOnly
                    value={callbackUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full rounded border border-zinc-200 bg-zinc-50 px-2 py-1 font-mono text-[11px] text-zinc-700"
                  />
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="server-form-oauth-client-id"
                      className="mb-1 block text-[11px] font-medium text-zinc-700"
                    >
                      Client ID (optional)
                    </label>
                    <input
                      id="server-form-oauth-client-id"
                      type="text"
                      value={form.oauthClientId ?? ""}
                      onChange={(e) => setForm((f) => ({ ...f, oauthClientId: e.target.value }))}
                      placeholder="Leave blank for DCR / CIMD"
                      className="w-full rounded border border-zinc-200 bg-white px-2 py-1.5 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="server-form-oauth-client-secret"
                      className="mb-1 block text-[11px] font-medium text-zinc-700"
                    >
                      Client Secret (optional)
                    </label>
                    <input
                      id="server-form-oauth-client-secret"
                      type="password"
                      autoComplete="new-password"
                      value={form.oauthClientSecret ?? ""}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, oauthClientSecret: e.target.value }))
                      }
                      placeholder="Only for confidential clients"
                      className="w-full rounded border border-zinc-200 bg-white px-2 py-1.5 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="server-form-oauth-scope"
                      className="mb-1 block text-[11px] font-medium text-zinc-700"
                    >
                      Scopes (optional)
                    </label>
                    <input
                      id="server-form-oauth-scope"
                      type="text"
                      value={form.oauthScope ?? ""}
                      onChange={(e) => setForm((f) => ({ ...f, oauthScope: e.target.value }))}
                      placeholder="e.g. read write offline_access"
                      className="w-full rounded border border-zinc-200 bg-white px-2 py-1.5 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="server-form-oauth-auth-method"
                      className="mb-1 block text-[11px] font-medium text-zinc-700"
                    >
                      Token Auth Method
                    </label>
                    <select
                      id="server-form-oauth-auth-method"
                      value={form.oauthTokenAuthMethod ?? ""}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, oauthTokenAuthMethod: e.target.value }))
                      }
                      className="w-full rounded border border-zinc-200 bg-white px-2 py-1.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="">Auto</option>
                      <option value="none">none (Public PKCE)</option>
                      <option value="client_secret_post">client_secret_post</option>
                      <option value="client_secret_basic">client_secret_basic</option>
                    </select>
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="server-form-oauth-auth-endpoint"
                      className="mb-1 block text-[11px] font-medium text-zinc-700"
                    >
                      Authorization Endpoint (optional)
                    </label>
                    <input
                      id="server-form-oauth-auth-endpoint"
                      type="url"
                      value={form.oauthAuthorizationEndpoint ?? ""}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, oauthAuthorizationEndpoint: e.target.value }))
                      }
                      placeholder="Auto-discovered if blank"
                      className="w-full rounded border border-zinc-200 bg-white px-2 py-1.5 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="server-form-oauth-token-endpoint"
                      className="mb-1 block text-[11px] font-medium text-zinc-700"
                    >
                      Token Endpoint (optional)
                    </label>
                    <input
                      id="server-form-oauth-token-endpoint"
                      type="url"
                      value={form.oauthTokenEndpoint ?? ""}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, oauthTokenEndpoint: e.target.value }))
                      }
                      placeholder="Auto-discovered if blank"
                      className="w-full rounded border border-zinc-200 bg-white px-2 py-1.5 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="server-form-oauth-resource"
                    className="mb-1 block text-[11px] font-medium text-zinc-700"
                  >
                    OAuth Resource / Audience (optional)
                  </label>
                  <input
                    id="server-form-oauth-resource"
                    type="text"
                    value={form.oauthResource ?? ""}
                    onChange={(e) => setForm((f) => ({ ...f, oauthResource: e.target.value }))}
                    placeholder="Optional RFC 8707 resource indicator"
                    className="w-full rounded border border-zinc-200 bg-white px-2 py-1.5 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            </details>
          </div>
        )}

        {form.authType === "bearer" && (
          <div>
            <label
              htmlFor="server-form-bearer"
              className="mb-1 block text-xs font-medium text-zinc-700"
            >
              Bearer Token / API Key
            </label>
            <input
              id="server-form-bearer"
              type="password"
              value={form.bearerToken}
              onChange={(e) => setForm((f) => ({ ...f, bearerToken: e.target.value }))}
              placeholder="sk-..., ck_..., or scoped API token"
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
            />
            {form.authHint && <p className="mt-1 text-[11px] text-zinc-500">{form.authHint}</p>}
            {isGithubMcp && onStartGithubOAuth ? (
              <button
                type="button"
                onClick={() => onStartGithubOAuth()}
                className="mt-1.5 text-[11px] font-medium text-light-primary hover:underline"
              >
                Or connect via 1-click GitHub OAuth instead &rarr;
              </button>
            ) : (
              oauthHinted &&
              onStartOAuth && (
                <button
                  type="button"
                  disabled={!hasValidHttpUrl}
                  onClick={() => onStartOAuth()}
                  className="mt-1.5 text-[11px] font-medium text-light-primary hover:underline disabled:opacity-50"
                >
                  Or connect via one-click OAuth 2.1 instead &rarr;
                </button>
              )
            )}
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

        {template?.setupNote && (
          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container px-3 py-2 text-[11px] leading-relaxed text-light-on-surface">
            <span className="font-semibold">Before you connect: </span>
            {template.setupNote}
          </div>
        )}

        <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-zinc-600">
              Opens a session and lists the tools without saving anything, so a wrong URL or token
              shows up now instead of after the next step.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void runPreflight()}
              disabled={preflight.state === "running"}
            >
              {preflight.state === "running" ? "Testing…" : "Test connection"}
            </Button>
          </div>
          {(preflight.state === "ok" || preflight.state === "error") && (
            <p
              role="status"
              className={`mt-1.5 text-[11px] ${preflight.state === "ok" ? "text-emerald-700" : "text-rose-700"}`}
            >
              {preflight.message}
            </p>
          )}
        </div>

        {!activeOrgId && form.authType !== "none" && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
            In Personal (local) mode, credentials are stored unencrypted in browser localStorage.
            Sign in and select a cloud workspace for AES-256-GCM encrypted storage.
          </p>
        )}

        <div className="flex justify-end gap-2 border-t border-zinc-200 pt-4">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            className="bg-light-primary text-light-on-primary hover:bg-light-primary/90"
          >
            {form.id ? "Save Changes" : "Save MCP Server"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
