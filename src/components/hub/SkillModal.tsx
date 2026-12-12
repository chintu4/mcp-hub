"use client";

import type React from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { SkillTier } from "@/types/hub-ui";
import type { McpServerConfig } from "@/types/mcp";

export interface SkillModalProps {
  skillFormId?: string;
  skillName: string;
  setSkillName: (v: string) => void;
  skillDescription: string;
  setSkillDescription: (v: string) => void;
  skillInstructions: string;
  setSkillInstructions: (v: string) => void;
  skillTier: SkillTier;
  setSkillTier: (v: SkillTier) => void;
  skillAttachmentMode: "independent" | "attached";
  setSkillAttachmentMode: (v: "independent" | "attached") => void;
  skillAttachedServerIds: string[];
  setSkillAttachedServerIds: React.Dispatch<React.SetStateAction<string[]>>;
  skillAttachedToolsMap: Record<string, string>;
  setSkillAttachedToolsMap: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  skillFormError: string | null;
  servers: McpServerConfig[];
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

/**
 * Accessible dialog for creating or editing reusable AI skills/playbooks, either standalone
 * or attached to specific MCP servers and tool names.
 */
export default function SkillModal({
  skillFormId,
  skillName,
  setSkillName,
  skillDescription,
  setSkillDescription,
  skillInstructions,
  setSkillInstructions,
  skillTier,
  setSkillTier,
  skillAttachmentMode,
  setSkillAttachmentMode,
  skillAttachedServerIds,
  setSkillAttachedServerIds,
  skillAttachedToolsMap,
  setSkillAttachedToolsMap,
  skillFormError,
  servers,
  onClose,
  onSubmit,
}: SkillModalProps) {
  const errorId = skillFormError ? "skill-form-error" : undefined;

  return (
    <Modal title={skillFormId ? "Edit Agent Skill" : "Teach AI a New Skill"} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        {skillFormError && (
          <div
            id="skill-form-error"
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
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
            // biome-ignore lint/a11y/noAutofocus: initial focus on primary field inside native <dialog>
            autoFocus
            value={skillName}
            onChange={(e) => setSkillName(e.target.value)}
            aria-invalid={Boolean(skillFormError)}
            aria-describedby={errorId}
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
            aria-invalid={Boolean(skillFormError)}
            aria-describedby={errorId}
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

        <fieldset className="space-y-2 border-0 p-0">
          <legend className="mb-1 block text-xs font-medium text-zinc-700">
            Link to Apps / MCPs
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              aria-pressed={skillAttachmentMode === "independent"}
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
              aria-pressed={skillAttachmentMode === "attached"}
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
                          aria-label={`Optional specific tool names for ${srv.name}`}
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
        </fieldset>

        <div className="flex justify-end gap-2 border-t border-zinc-200 pt-4">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" className="bg-indigo-600 text-white hover:bg-indigo-500">
            {skillFormId ? "Save Skill" : "Create Skill"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
