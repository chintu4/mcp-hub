"use client";

import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { AgentSkillItem } from "@/types/hub-ui";

export interface SkillsSectionProps {
  skills: AgentSkillItem[];
  onCreateSkill: () => void;
  onEditSkill: (skill: AgentSkillItem) => void;
  onDeleteSkill: (id: string) => void;
  embedded?: boolean;
}

const SKILLS_PAGE_SIZE = 6;

/**
 * Displays reusable user-defined AI agent skills/playbooks with a 2x3 desktop / 3x2 mobile
 * initial grid, "Show all" expansion, and IntersectionObserver lazy paginated scrolling.
 */
export default function SkillsSection({
  skills,
  onCreateSkill,
  onEditSkill,
  onDeleteSkill,
  embedded = false,
}: SkillsSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const [visibleCount, setVisibleCount] = useState(SKILLS_PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!expanded) {
      setVisibleCount(SKILLS_PAGE_SIZE);
    }
  }, [expanded]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!expanded || !node || visibleCount >= skills.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((c) => Math.min(c + SKILLS_PAGE_SIZE, skills.length));
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [expanded, visibleCount, skills.length]);

  const visibleSkills = expanded
    ? skills.slice(0, visibleCount)
    : skills.slice(0, SKILLS_PAGE_SIZE);
  const hasMore = visibleSkills.length < skills.length;

  return (
    <section
      className={
        embedded
          ? "space-y-gutter-lg"
          : "space-y-4 border-t border-light-outline-variant pt-8"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-headline-md font-semibold text-light-on-background">
            Your Skills ({skills.length})
          </h2>
          <p className="text-body-sm text-light-on-surface-variant">
            Reusable instructions attached to MCPs/tools or standalone.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={onCreateSkill}
          className="bg-light-primary text-label-lg text-light-on-primary hover:bg-light-primary-container"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New Skill
        </Button>
      </div>

      {skills.length === 0 ? (
        <div className="rounded border border-dashed border-light-outline-variant bg-light-surface-container-low p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
          No custom skills yet. Create a playbook to guide your agent across tools.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-2 lg:grid-cols-3">
            {visibleSkills.map((skill, index) => (
              <article
                key={skill.id}
                className={`flex min-w-0 flex-col justify-between rounded border border-light-outline-variant bg-light-surface-container-low p-gutter-lg ${index >= SKILLS_PAGE_SIZE ? "deferred-card" : ""}`}
              >
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-1.5">
                    <h3 className="truncate font-title text-title-md text-light-on-surface">
                      {skill.name}
                    </h3>
                    <span className="shrink-0 rounded-full border border-light-secondary-container bg-light-secondary-container px-2 py-0.5 text-label-sm uppercase text-light-on-secondary-container">
                      {skill.tier}
                    </span>
                  </div>
                  {skill.description && (
                    <p className="mt-1 line-clamp-1 text-body-sm text-light-on-surface-variant">
                      {skill.description}
                    </p>
                  )}
                  <p className="mt-1.5 line-clamp-2 text-body-sm text-light-on-surface sm:mt-2 sm:line-clamp-3">
                    {skill.instructions}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1 sm:mt-3">
                    {skill.attachedMcps.length === 0 ? (
                      <span className="rounded bg-success-container px-1.5 py-0.5 text-label-sm text-on-success-container">
                        Independent
                      </span>
                    ) : (
                      skill.attachedMcps.slice(0, 2).map((att, idx) => (
                        <span
                          key={`${skill.id}-att-${att.serverId || att.slug || att.url || idx}`}
                          className="max-w-full truncate rounded bg-light-surface-container px-1.5 py-0.5 text-label-sm text-light-on-surface-variant"
                        >
                          {att.serverName || att.slug || att.serverId || att.url}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-end gap-3 border-t border-light-outline-variant/60 pt-2 sm:mt-3 sm:pt-2.5">
                  <button
                    type="button"
                    onClick={() => onEditSkill(skill)}
                    aria-label={`Edit skill ${skill.name}`}
                    className="text-label-lg text-light-primary hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSkill(skill.id)}
                    aria-label={`Delete skill ${skill.name}`}
                    className="text-label-lg text-light-error hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>

          {skills.length > SKILLS_PAGE_SIZE && (
            <div
              ref={sentinelRef}
              className="flex flex-wrap items-center justify-center gap-2 pt-2"
            >
              {!expanded ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setExpanded(true);
                    setVisibleCount(Math.min(SKILLS_PAGE_SIZE * 2, skills.length));
                  }}
                >
                  Show all ({skills.length})
                </Button>
              ) : (
                <>
                  {hasMore && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setVisibleCount((c) => Math.min(c + SKILLS_PAGE_SIZE, skills.length))
                      }
                    >
                      Load more ({skills.length - visibleSkills.length} remaining)
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setExpanded(false)}
                  >
                    Show less
                  </Button>
                </>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
