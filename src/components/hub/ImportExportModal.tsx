"use client";

import { Copy, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

export interface ImportExportModalProps {
  /** Serialized `mcp.json` configuration for currently connected servers. */
  exportedJson: string;
  /** Whether exported output includes unredacted bearer tokens and custom headers. */
  includeSecretsInExport: boolean;
  setIncludeSecretsInExport: (v: boolean) => void;
  /** Transient confirmation state shown after copying exported JSON. */
  copiedFlag: boolean;
  /** Optional clipboard failure feedback message. */
  copyError?: string | null;
  onCopy: () => void;
  importText: string;
  setImportText: (v: string) => void;
  /** Inline validation error message for JSON import. */
  importError?: string | null;
  onImport: () => void;
  onClose: () => void;
}

/**
 * Modal for exporting connected MCP servers to Cursor/Claude Desktop `mcp.json`
 * format and importing remote MCP server definitions from pasted JSON.
 */
export default function ImportExportModal({
  exportedJson,
  includeSecretsInExport,
  setIncludeSecretsInExport,
  copiedFlag,
  copyError,
  onCopy,
  importText,
  setImportText,
  importError,
  onImport,
  onClose,
}: ImportExportModalProps) {
  return (
    <Modal title="Import / Export mcp.json" onClose={onClose} className="max-w-2xl">
      <div className="space-y-5">
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-light-on-surface">
              Export Connected MCPs (Cursor / Claude Desktop format)
            </span>
            <div className="flex items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-light-on-surface-variant">
                <input
                  type="checkbox"
                  checked={includeSecretsInExport}
                  onChange={(e) => setIncludeSecretsInExport(e.target.checked)}
                  className="rounded border-light-outline text-light-primary focus:ring-light-primary"
                />
                Include secrets
              </label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onCopy}
                className="h-7 text-xs"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
                {copiedFlag ? "Copied!" : "Copy Connected"}
              </Button>
            </div>
          </div>
          <output aria-live="polite" className="sr-only">
            {copiedFlag ? "Exported mcp.json copied to clipboard." : copyError || ""}
          </output>
          {copyError && (
            <p role="alert" className="mb-2 text-xs text-light-on-error-container">
              {copyError}
            </p>
          )}
          <pre className="max-h-44 overflow-auto rounded border border-light-outline-variant bg-light-surface-container-low p-3 font-mono text-[11px] text-light-on-surface">
            {exportedJson}
          </pre>
        </div>

        <div className="border-t border-light-outline-variant pt-4">
          <label htmlFor="import-mcp-json" className="mb-2 block text-xs font-medium text-light-on-surface">
            Import from mcp.json
          </label>
          {importError && (
            <div
              id="import-mcp-error"
              role="alert"
              className="mb-2 rounded border border-light-error/30 bg-light-error-container px-3 py-2 text-xs text-light-on-error-container"
            >
              {importError}
            </div>
          )}
          <textarea
            id="import-mcp-json"
            rows={5}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            aria-invalid={Boolean(importError)}
            aria-describedby={importError ? "import-mcp-error" : undefined}
            placeholder='{"mcpServers": {"my-mcp": {"url": "https://..."}}}'
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest p-3 font-mono text-xs text-light-on-surface focus:border-light-primary focus:outline-none"
          />
          <div className="mt-3 flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!importText.trim()}
              onClick={onImport}
              className="bg-light-primary text-light-on-primary hover:bg-light-primary-container"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import Servers
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
