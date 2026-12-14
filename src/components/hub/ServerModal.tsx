"use client";

import type React from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { ServerFormState } from "@/types/hub-ui";
import type { McpAuthType, McpTransport } from "@/types/mcp";

export interface ServerModalProps {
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
}: ServerModalProps) {
  const errorId = formError ? "server-form-error" : undefined;
  const hasValidHttpUrl = /^https?:\/\/[^/\s]+/i.test(form.url.trim());
  const oauthHinted =
    Boolean(form.authHint?.toLowerCase().includes("oauth")) ||
    /mcp\.cloudflare\.com/i.test(form.url);

  return (
    <Modal title={form.id ? "Edit MCP Server" : "Add MCP Server"} onClose={onClose}>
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
              Authentication
            </label>
            <select
              id="server-form-auth"
              value={form.authType}
              onChange={(e) => setForm((f) => ({ ...f, authType: e.target.value as McpAuthType }))}
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="none">None</option>
              <option value="oauth">OAuth 2.1 (Cloudflare / Auto-Discover)</option>
              <option value="bearer">Bearer Token / API Key</option>
              <option value="custom-headers">Custom Headers (JSON)</option>
            </select>
          </div>
        </div>

        {form.authType === "oauth" && (
          <div className="space-y-2 rounded-lg border border-indigo-200 bg-indigo-50/70 p-3">
            <p className="text-xs leading-relaxed text-indigo-950">
              Uses standard MCP OAuth 2.1 + PKCE with Dynamic Client Registration (recommended for
              Cloudflare MCP servers).
            </p>
            {form.bearerToken ? (
              <p className="text-[11px] font-medium text-emerald-700">
                OAuth access token saved. Click Save or Reconnect OAuth to re-authorize.
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                disabled={!hasValidHttpUrl || !onStartOAuth}
                onClick={() => onStartOAuth?.()}
                className="bg-indigo-600 text-white hover:bg-indigo-500"
              >
                {form.bearerToken ? "Reconnect with OAuth 2.1" : "Connect with OAuth 2.1"}
              </Button>
              {!hasValidHttpUrl && (
                <span className="text-[11px] text-indigo-800">
                  Enter a valid https:// MCP endpoint URL first.
                </span>
              )}
            </div>
            {form.authHint && <p className="text-[11px] text-indigo-800">{form.authHint}</p>}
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
            {oauthHinted && onStartOAuth && (
              <button
                type="button"
                disabled={!hasValidHttpUrl}
                onClick={() => onStartOAuth()}
                className="mt-1.5 text-[11px] font-medium text-indigo-600 hover:underline disabled:opacity-50"
              >
                Or connect via one-click OAuth 2.1 instead &rarr;
              </button>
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
          <Button type="submit" size="sm" className="bg-indigo-600 text-white hover:bg-indigo-500">
            {form.id ? "Save Changes" : "Save MCP Server"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
