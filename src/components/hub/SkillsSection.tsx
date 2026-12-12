"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AgentSkillItem } from "@/types/hub-ui";

export interface SkillsSectionProps {
  skills: AgentSkillItem[];
  onCreateSkill: () => void;
  onEditSkill: (skill: AgentSkillItem) => void;
  onDeleteSkill: (id: string) => void;
}

/**
 * Displays reusable user-defined AI agent skills/playbooks and actions to create, edit, or delete them.
 */
export default function SkillsSection({
  skills,
  onCreateSkill,
  onEditSkill,
  onDeleteSkill,
}: SkillsSectionProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900">
            Agent Skills &amp; Playbooks ({skills.length})
          </h2>
          <p className="text-xs text-zinc-500">
            Teach your AI reusable skills. Attach a skill to one or more MCPs/tools (auto-suggested
            when used) or keep it independent on its own.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={onCreateSkill}
          className="bg-indigo-600 text-xs text-white hover:bg-indigo-500"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New Skill
        </Button>
      </div>

      {skills.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-center text-xs text-zinc-500">
          No custom skills yet. Create an independent playbook or attach one to any MCP tool so your
          agent never forgets your preferences.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {skills.map((skill) => (
            <article
              key={skill.id}
              className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-zinc-900">{skill.name}</h3>
                  <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo-700">
                    {skill.tier}
                  </span>
                </div>
                {skill.description && (
                  <p className="mt-1 text-xs text-zinc-500">{skill.description}</p>
                )}
                <p className="mt-2 line-clamp-3 text-xs text-zinc-700">{skill.instructions}</p>
                <div className="mt-3 flex flex-wrap gap-1">
                  {skill.attachedMcps.length === 0 ? (
                    <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                      Independent Skill
                    </span>
                  ) : (
                    skill.attachedMcps.map((att, idx) => (
                      <span
                        key={`${skill.id}-att-${att.serverId || att.slug || att.url || idx}`}
                        className="rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-700"
                      >
                        {att.serverName || att.slug || att.serverId || att.url}
                        {att.toolNames && att.toolNames.length > 0
                          ? ` (${att.toolNames.join(", ")})`
                          : ""}
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-end gap-3 border-t border-zinc-100 pt-2.5">
                <button
                  type="button"
                  onClick={() => onEditSkill(skill)}
                  aria-label={`Edit skill ${skill.name}`}
                  className="text-xs font-medium text-indigo-600 hover:underline"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteSkill(skill.id)}
                  aria-label={`Delete skill ${skill.name}`}
                  className="text-xs font-medium text-rose-600 hover:underline"
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
