"use client";

import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AgentSkillItem } from "@/types/hub-ui";

interface SkillsSectionProps {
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
    <section className={embedded ? "space-y-gutter-lg" : "space-y-4 border-t border-border pt-8"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-headline-md font-semibold text-foreground">
            Your Skills ({skills.length})
          </h2>
          <p className="text-body-sm text-muted-foreground">
            Reusable instructions attached to MCPs/tools or standalone.
          </p>
        </div>
        <Button type="button" size="sm" onClick={onCreateSkill}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New Skill
        </Button>
      </div>

      {skills.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-muted/50 p-gutter-xl text-center font-body text-body-md text-muted-foreground">
          No custom skills yet. Create a playbook to guide your agent across tools.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-2 lg:grid-cols-3">
            {visibleSkills.map((skill, index) => (
              <article
                key={skill.id}
                className={`flex min-w-0 flex-col justify-between rounded-lg border border-border bg-card p-gutter-lg text-card-foreground shadow-sm ${index >= SKILLS_PAGE_SIZE ? "deferred-card" : ""}`}
              >
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-1.5">
                    <h3 className="truncate font-title text-title-md text-foreground">
                      {skill.name}
                    </h3>
                    <Badge variant="secondary" className="shrink-0 uppercase">
                      {skill.tier}
                    </Badge>
                  </div>
                  {skill.description && (
                    <p className="mt-1 line-clamp-1 text-body-sm text-muted-foreground">
                      {skill.description}
                    </p>
                  )}
                  <p className="mt-1.5 line-clamp-2 text-body-sm text-foreground sm:mt-2 sm:line-clamp-3">
                    {skill.instructions}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1 sm:mt-3">
                    {skill.attachedMcps.length === 0 ? (
                      <Badge variant="success" className="rounded">
                        Independent
                      </Badge>
                    ) : (
                      skill.attachedMcps.slice(0, 2).map((att, idx) => (
                        <Badge
                          key={`${skill.id}-att-${att.serverId || att.slug || att.url || idx}`}
                          variant="outline"
                          className="max-w-full truncate rounded"
                        >
                          {att.serverName || att.slug || att.serverId || att.url}
                        </Badge>
                      ))
                    )}
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-end gap-1 border-t border-border pt-2 sm:mt-3 sm:pt-2.5">
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={() => onEditSkill(skill)}
                    aria-label={`Edit skill ${skill.name}`}
                    className="h-auto p-0"
                  >
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={() => onDeleteSkill(skill.id)}
                    aria-label={`Delete skill ${skill.name}`}
                    className="h-auto p-0 text-destructive hover:text-destructive/80"
                  >
                    Delete
                  </Button>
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
