"use client";

import type React from "react";
import { useEffect } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { cn } from "@/lib/utils";
import type { SkillTier } from "@/types/hub-ui";
import type { McpServerConfig } from "@/types/mcp";

interface SkillModalProps {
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
  skillFormErrorField?: "name" | "instructions" | null;
  onClearFieldError?: (field: "name" | "instructions") => void;
  /** True while the skill save request is in flight (prevents double submits). */
  saving?: boolean;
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
  skillFormErrorField = null,
  onClearFieldError,
  saving = false,
  servers,
  onClose,
  onSubmit,
}: SkillModalProps) {
  const errorId = skillFormError ? "skill-form-error" : undefined;

  useEffect(() => {
    if (!skillFormErrorField) return;
    const idMap = {
      name: "skill-name-input",
      instructions: "skill-instructions-input",
    };
    document.getElementById(idMap[skillFormErrorField])?.focus();
  }, [skillFormErrorField]);

  return (
    <Modal title={skillFormId ? "Edit Agent Skill" : "Teach AI a New Skill"} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        {skillFormError && (
          <Alert id="skill-form-error" variant="destructive">
            {skillFormError}
          </Alert>
        )}

        <div>
          <Label htmlFor="skill-name-input">Skill Name</Label>
          <Input
            id="skill-name-input"
            type="text"
            autoFocus
            value={skillName}
            onChange={(e) => {
              setSkillName(e.target.value);
              if (skillFormErrorField === "name") onClearFieldError?.("name");
            }}
            aria-invalid={skillFormErrorField === "name"}
            aria-describedby={skillFormErrorField === "name" ? errorId : undefined}
            placeholder="e.g. Polite Customer Reply, Safe DB Check"
          />
        </div>

        <div>
          <Label htmlFor="skill-desc-input">When should the AI use this? (optional)</Label>
          <Input
            id="skill-desc-input"
            type="text"
            value={skillDescription}
            onChange={(e) => setSkillDescription(e.target.value)}
            placeholder="e.g. Whenever replying to a support ticket or email"
          />
        </div>

        <div>
          <Label htmlFor="skill-instructions-input">
            Step-by-step Instructions (plain English)
          </Label>
          <Textarea
            id="skill-instructions-input"
            rows={4}
            value={skillInstructions}
            onChange={(e) => {
              setSkillInstructions(e.target.value);
              if (skillFormErrorField === "instructions") onClearFieldError?.("instructions");
            }}
            aria-invalid={skillFormErrorField === "instructions"}
            aria-describedby={skillFormErrorField === "instructions" ? errorId : undefined}
            placeholder="Tell the AI what rules, checks, or steps to follow..."
          />
        </div>

        <div>
          <Label htmlFor="skill-tier-select">Thinking Depth (Skill Tier)</Label>
          <Select value={skillTier} onValueChange={(next) => setSkillTier(next as SkillTier)}>
            <SelectTrigger id="skill-tier-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="weak">Weak — Quick &amp; light simple check</SelectItem>
              <SelectItem value="low">Low — Standard everyday tasks</SelectItem>
              <SelectItem value="high">High — Thorough multi-step work</SelectItem>
              <SelectItem value="max">Max — Deep careful reasoning / critical actions</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <fieldset className="space-y-2 border-0 p-0">
          <legend className="mb-1 block text-xs font-medium text-light-on-surface">
            Link to Apps / MCPs
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              aria-pressed={skillAttachmentMode === "independent"}
              onClick={() => setSkillAttachmentMode("independent")}
              className={cn(
                "h-auto w-full flex-col items-start gap-0 whitespace-normal rounded px-3 py-2 text-left text-xs font-normal",
                skillAttachmentMode === "independent"
                  ? "border-light-primary bg-secondary text-foreground hover:bg-secondary/80"
                  : "border-input bg-card text-foreground hover:bg-accent",
              )}
            >
              <p className="font-semibold">Independent Skill</p>
              <p className="text-xs opacity-80">Works on its own without any MCP</p>
            </Button>
            <Button
              type="button"
              variant="outline"
              aria-pressed={skillAttachmentMode === "attached"}
              onClick={() => setSkillAttachmentMode("attached")}
              className={cn(
                "h-auto w-full flex-col items-start gap-0 whitespace-normal rounded px-3 py-2 text-left text-xs font-normal",
                skillAttachmentMode === "attached"
                  ? "border-light-primary bg-secondary text-foreground hover:bg-secondary/80"
                  : "border-input bg-card text-foreground hover:bg-accent",
              )}
            >
              <p className="font-semibold">Attach to MCP / Tools</p>
              <p className="text-xs opacity-80">Auto-suggested when called</p>
            </Button>
          </div>

          {skillAttachmentMode === "attached" && (
            <div className="max-h-48 space-y-2 overflow-y-auto rounded border border-border bg-muted p-3">
              {servers.length === 0 ? (
                <p className="text-xs text-light-on-surface-variant">
                  Add an MCP server first, or save as an Independent Skill.
                </p>
              ) : (
                servers.map((srv) => {
                  const checked = skillAttachedServerIds.includes(srv.id);
                  return (
                    <div
                      key={srv.id}
                      className="space-y-1.5 rounded border border-border bg-card p-2.5"
                    >
                      <label
                        htmlFor={`skill-server-${srv.id}`}
                        className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
                      >
                        <Checkbox
                          id={`skill-server-${srv.id}`}
                          checked={checked}
                          onCheckedChange={(next) => {
                            if (next === true) {
                              setSkillAttachedServerIds((prev) => [...prev, srv.id]);
                            } else {
                              setSkillAttachedServerIds((prev) =>
                                prev.filter((id) => id !== srv.id),
                              );
                            }
                          }}
                        />
                        <span>{srv.name}</span>
                      </label>
                      {checked && (
                        <Input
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
                          className="py-1 text-xs"
                        />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </fieldset>

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={saving} aria-busy={saving}>
            {saving ? "Saving..." : skillFormId ? "Save Skill" : "Create Skill"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
