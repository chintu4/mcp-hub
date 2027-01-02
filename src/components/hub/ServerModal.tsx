"use client";

import type React from "react";
import { useEffect, useState } from "react";
import McpIcon from "@/components/hub/McpIcon";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getApiBase } from "@/lib/api-base";
import { MCP_CATALOG } from "@/lib/catalog";
import { iconCandidates } from "@/lib/mcp-icon";
import type { ServerFormState } from "@/types/hub-ui";
import type { McpAuthType, McpTransport } from "@/types/mcp";

/**
 * `@radix-ui/react-select` rejects an empty-string item value, so the "Auto"
 * OAuth token auth method (stored as "") gets a sentinel value that is mapped
 * back to "" on change.
 */
const OAUTH_AUTH_METHOD_AUTO = "__auto__";

const WEIR_AUTH_HINT =
  "Weir OAuth 2.1 (Google sign-in in Yantra, then Weir approval) or Bearer API key (weir_live_...)";

function isWeirMcpUrl(rawUrl: string): boolean {
  try {
    return new URL(rawUrl.trim()).hostname.toLowerCase() === "api.weirapp.io";
  } catch {
    return false;
  }
}

interface ServerModalProps {
  /** Current server creation or edit form state. */
  form: ServerFormState;
  setForm: React.Dispatch<React.SetStateAction<ServerFormState>>;
  /** Validation or persistence error message displayed inside the form. */
  formError: string | null;
  /** Exact field that failed validation, when known. */
  formErrorField?: "name" | "url" | "headers" | null;
  onClearFieldError?: (field: "name" | "url" | "headers") => void;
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
  /** True while the server save request is in flight (prevents double submits). */
  saving?: boolean;
}

/**
 * Accessible dialog form for adding or editing a remote MCP server connection,
 * transport mode, and optional authentication credentials.
 */
export default function ServerModal({
  form,
  setForm,
  formError,
  formErrorField = null,
  onClearFieldError,
  activeOrgId,
  onClose,
  onSubmit,
  onStartOAuth,
  onStartGithubOAuth,
  oauthStarting = false,
  saving = false,
}: ServerModalProps) {
  const errorId = formError ? "server-form-error" : undefined;

  useEffect(() => {
    if (!formErrorField) return;
    const idMap = {
      name: "server-form-name",
      url: "server-form-url",
      headers: "server-form-headers",
    };
    document.getElementById(idMap[formErrorField])?.focus();
  }, [formErrorField]);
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
  const isWeirMcp = isWeirMcpUrl(form.url);
  const oauthHinted =
    Boolean(form.authHint?.toLowerCase().includes("oauth")) ||
    /mcp\.cloudflare\.com/i.test(form.url) ||
    isWeirMcp;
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
    setPreflight({ state: "running", message: "Contacting the server..." });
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
        message: `Connected - ${count} tool${count === 1 ? "" : "s"} available. Nothing has been saved yet.`,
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
          <Alert id="server-form-error" variant="destructive">
            {formError}
          </Alert>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="server-form-name">Name</Label>
            <Input
              id="server-form-name"
              type="text"
              autoFocus
              value={form.name}
              onChange={(e) => {
                setForm((f) => ({ ...f, name: e.target.value }));
                if (formErrorField === "name") onClearFieldError?.("name");
              }}
              aria-invalid={formErrorField === "name"}
              aria-describedby={formErrorField === "name" ? errorId : undefined}
              placeholder="e.g. Cloudflare API MCP"
            />
          </div>
          <div>
            <Label htmlFor="server-form-category">Category</Label>
            <Input
              id="server-form-category"
              type="text"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              placeholder="Custom"
            />
          </div>
        </div>

        <div>
          <Label htmlFor="server-form-url">MCP Endpoint URL</Label>
          <Input
            id="server-form-url"
            type="url"
            value={form.url}
            onChange={(e) => {
              const nextUrl = e.target.value;
              setForm((f) => {
                if (!f.id && f.authType === "none" && isWeirMcpUrl(nextUrl)) {
                  return {
                    ...f,
                    url: nextUrl,
                    authType: "oauth",
                    authHint: f.authHint || WEIR_AUTH_HINT,
                  };
                }
                return { ...f, url: nextUrl };
              });
              if (formErrorField === "url") onClearFieldError?.("url");
            }}
            aria-invalid={formErrorField === "url"}
            aria-describedby={formErrorField === "url" ? errorId : undefined}
            placeholder="https://mcp.cloudflare.com/mcp"
            className="font-mono"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="server-form-transport">
              Connection Method (keep default if unsure)
            </Label>
            <Select
              value={form.transport}
              onValueChange={(next) => setForm((f) => ({ ...f, transport: next as McpTransport }))}
            >
              <SelectTrigger id="server-form-transport">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="streamable-http">Streamable HTTP</SelectItem>
                <SelectItem value="sse">SSE</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="server-form-auth">How this server authenticates</Label>
            <Select
              value={form.authType}
              onValueChange={(next) => setForm((f) => ({ ...f, authType: next as McpAuthType }))}
            >
              <SelectTrigger id="server-form-auth">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                <SelectItem value="oauth">
                  OAuth 2.1 / 2.0 (Auto-Discover or Custom Client)
                </SelectItem>
                <SelectItem value="bearer">Bearer Token / API Key</SelectItem>
                <SelectItem value="custom-headers">Custom Headers (JSON)</SelectItem>
              </SelectContent>
            </Select>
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
                className="text-xs font-medium text-light-primary underline-offset-2 hover:underline"
              >
                Official docs for {form.name || "this server"} &rarr;
              </a>
            )}
            {form.bearerToken ? (
              <p className="text-xs font-medium text-on-success-container">
                OAuth access token saved. Click Save or Reconnect OAuth to re-authorize.
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              {isGithubMcp && onStartGithubOAuth && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => onStartGithubOAuth()}
                  className="bg-light-inverse-surface text-light-inverse-on-surface hover:bg-light-inverse-surface/90"
                >
                  Connect with GitHub OAuth (1-click)
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                disabled={!hasValidHttpUrl || !onStartOAuth || oauthStarting}
                onClick={() => onStartOAuth?.()}
              >
                {oauthStarting
                  ? "Starting OAuth..."
                  : form.bearerToken
                    ? "Reconnect with OAuth"
                    : "Connect with OAuth"}
              </Button>
              {!hasValidHttpUrl && (
                <span className="text-xs text-light-on-surface">
                  Enter a valid https:// MCP endpoint URL first.
                </span>
              )}
            </div>
            {isGithubMcp && (
              <div className="flex flex-wrap items-center gap-3 text-xs text-light-on-surface">
                <span>
                  GitHub does not support Dynamic Client Registration. Prefill GitHub App endpoints
                  or use a Personal Access Token:
                </span>
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  onClick={() => {
                    setForm((f) => ({
                      ...f,
                      oauthAuthorizationEndpoint: "https://github.com/login/oauth/authorize",
                      oauthTokenEndpoint: "https://github.com/login/oauth/access_token",
                      oauthScope: f.oauthScope || "repo read:user",
                    }));
                    setAdvancedOAuthOpen(true);
                  }}
                  className="h-auto p-0 text-xs"
                >
                  Prefill GitHub OAuth endpoints
                </Button>
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  onClick={() => setForm((f) => ({ ...f, authType: "bearer" }))}
                  className="h-auto p-0 text-xs"
                >
                  Use GitHub PAT instead &rarr;
                </Button>
              </div>
            )}
            {isWeirMcp && (
              <p className="text-xs leading-relaxed text-light-on-surface-variant">
                Weir provides public X (Twitter) data only (no Reddit). In Yantra, OAuth signs in
                with Google first and then opens Weir approval.
              </p>
            )}
            {(isWeirMcp || template?.authModes?.includes("bearer")) && (
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={() => setForm((f) => ({ ...f, authType: "bearer" }))}
                className="h-auto p-0 text-xs"
              >
                Or use Bearer Token / API key instead &rarr;
              </Button>
            )}
            {form.authHint && (
              <p className="text-xs text-light-on-surface-variant">{form.authHint}</p>
            )}

            <details
              open={advancedOAuthOpen}
              onToggle={(e) => setAdvancedOAuthOpen(e.currentTarget.open)}
              className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest/80 px-2.5 py-2"
            >
              <summary className="cursor-pointer select-none text-xs font-semibold text-light-on-surface">
                Advanced OAuth settings (static Client ID, Secret, Scopes, Endpoints)
              </summary>
              <div className="mt-2.5 space-y-2.5">
                <div>
                  <span className="mb-1 block text-xs font-medium text-light-on-surface-variant">
                    Redirect / Callback URI (for pre-registered OAuth apps)
                  </span>
                  <Input
                    type="text"
                    readOnly
                    value={callbackUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    className="bg-light-surface-container font-mono text-xs text-light-on-surface-variant"
                  />
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="server-form-oauth-client-id" className="text-xs">
                      Client ID (optional)
                    </Label>
                    <Input
                      id="server-form-oauth-client-id"
                      type="text"
                      value={form.oauthClientId ?? ""}
                      onChange={(e) => setForm((f) => ({ ...f, oauthClientId: e.target.value }))}
                      placeholder="Leave blank for DCR / CIMD"
                      className="py-1.5 font-mono"
                    />
                  </div>
                  <div>
                    <Label htmlFor="server-form-oauth-client-secret" className="text-xs">
                      Client Secret (optional)
                    </Label>
                    <Input
                      id="server-form-oauth-client-secret"
                      type="password"
                      autoComplete="new-password"
                      value={form.oauthClientSecret ?? ""}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, oauthClientSecret: e.target.value }))
                      }
                      placeholder="Only for confidential clients"
                      className="py-1.5 font-mono"
                    />
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="server-form-oauth-scope" className="text-xs">
                      Scopes (optional)
                    </Label>
                    <Input
                      id="server-form-oauth-scope"
                      type="text"
                      value={form.oauthScope ?? ""}
                      onChange={(e) => setForm((f) => ({ ...f, oauthScope: e.target.value }))}
                      placeholder="e.g. read write offline_access"
                      className="py-1.5 font-mono"
                    />
                  </div>
                  <div>
                    <Label htmlFor="server-form-oauth-auth-method" className="text-xs">
                      Token Auth Method
                    </Label>
                    <Select
                      value={form.oauthTokenAuthMethod || OAUTH_AUTH_METHOD_AUTO}
                      onValueChange={(next) =>
                        setForm((f) => ({
                          ...f,
                          oauthTokenAuthMethod: next === OAUTH_AUTH_METHOD_AUTO ? "" : next,
                        }))
                      }
                    >
                      <SelectTrigger id="server-form-oauth-auth-method" className="py-1.5">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={OAUTH_AUTH_METHOD_AUTO}>Auto</SelectItem>
                        <SelectItem value="none">none (Public PKCE)</SelectItem>
                        <SelectItem value="client_secret_post">client_secret_post</SelectItem>
                        <SelectItem value="client_secret_basic">client_secret_basic</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="server-form-oauth-auth-endpoint" className="text-xs">
                      Authorization Endpoint (optional)
                    </Label>
                    <Input
                      id="server-form-oauth-auth-endpoint"
                      type="url"
                      value={form.oauthAuthorizationEndpoint ?? ""}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, oauthAuthorizationEndpoint: e.target.value }))
                      }
                      placeholder="Auto-discovered if blank"
                      className="py-1.5 font-mono"
                    />
                  </div>
                  <div>
                    <Label htmlFor="server-form-oauth-token-endpoint" className="text-xs">
                      Token Endpoint (optional)
                    </Label>
                    <Input
                      id="server-form-oauth-token-endpoint"
                      type="url"
                      value={form.oauthTokenEndpoint ?? ""}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, oauthTokenEndpoint: e.target.value }))
                      }
                      placeholder="Auto-discovered if blank"
                      className="py-1.5 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="server-form-oauth-resource" className="text-xs">
                    OAuth Resource / Audience (optional)
                  </Label>
                  <Input
                    id="server-form-oauth-resource"
                    type="text"
                    value={form.oauthResource ?? ""}
                    onChange={(e) => setForm((f) => ({ ...f, oauthResource: e.target.value }))}
                    placeholder="Optional RFC 8707 resource indicator"
                    className="py-1.5 font-mono"
                  />
                </div>
              </div>
            </details>
          </div>
        )}

        {form.authType === "bearer" && (
          <div>
            <Label htmlFor="server-form-bearer">Bearer Token / API Key</Label>
            <Input
              id="server-form-bearer"
              type="password"
              value={form.bearerToken}
              onChange={(e) => setForm((f) => ({ ...f, bearerToken: e.target.value }))}
              placeholder="sk-..., ck_..., or scoped API token"
              className="font-mono"
            />
            {isWeirMcp && (
              <p className="mt-1 text-xs leading-relaxed text-light-on-surface-variant">
                Weir provides public X (Twitter) data only (no Reddit). Enter your weir_live_...
                API key below or switch to OAuth 2.1.
              </p>
            )}
            {form.authHint && (
              <p className="mt-1 text-xs text-light-on-surface-variant">{form.authHint}</p>
            )}
            {isGithubMcp && onStartGithubOAuth ? (
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={() => onStartGithubOAuth()}
                className="mt-1.5 h-auto p-0 text-xs"
              >
                Or connect via 1-click GitHub OAuth instead &rarr;
              </Button>
            ) : (
              oauthHinted &&
              onStartOAuth && (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  disabled={!hasValidHttpUrl}
                  onClick={() => onStartOAuth()}
                  className="mt-1.5 h-auto p-0 text-xs"
                >
                  Or connect via one-click OAuth 2.1 instead &rarr;
                </Button>
              )
            )}
          </div>
        )}

        {form.authType === "custom-headers" && (
          <div>
            <Label htmlFor="server-form-headers">Custom Headers (JSON)</Label>
            <Textarea
              id="server-form-headers"
              rows={3}
              value={form.customHeadersJson}
              onChange={(e) => {
                setForm((f) => ({ ...f, customHeadersJson: e.target.value }));
                if (formErrorField === "headers") onClearFieldError?.("headers");
              }}
              aria-invalid={formErrorField === "headers"}
              aria-describedby={formErrorField === "headers" ? errorId : undefined}
              className="font-mono"
            />
          </div>
        )}

        {template?.setupNote && (
          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container px-3 py-2 text-xs leading-relaxed text-light-on-surface">
            <span className="font-semibold">Before you connect: </span>
            {template.setupNote}
          </div>
        )}

        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-light-on-surface-variant">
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
              {preflight.state === "running" ? "Testing..." : "Test connection"}
            </Button>
          </div>
          {(preflight.state === "ok" || preflight.state === "error") && (
            <p
              role="status"
              className={`mt-1.5 text-xs ${preflight.state === "ok" ? "text-on-success-container" : "text-light-on-error-container"}`}
            >
              {preflight.message}
            </p>
          )}
        </div>

        {!activeOrgId && form.authType !== "none" && (
          <p className="rounded border border-warning/30 bg-warning-container px-3 py-2 text-xs text-on-warning-container">
            In Personal (local) mode, credentials are stored unencrypted in browser localStorage.
            Sign in and select a cloud workspace for AES-256-GCM encrypted storage.
          </p>
        )}

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={saving} aria-busy={saving}>
            {saving ? "Saving..." : form.id ? "Save Changes" : "Save MCP Server"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
