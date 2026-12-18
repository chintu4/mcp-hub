"use client";

import { Check, Copy, Download, Eye, Search, Sparkles } from "lucide-react";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { LoadedSkillsShResult, SkillsShEntry } from "@/lib/skills-sh";

interface SkillsDirectorySectionProps {
  /** Base API prefix (`/api` or `/yantra/api`). */
  apiBase: string;
  /** Called after importing a skills.sh skill so parent state persists it to Yantra Skills. */
  onImportSkill: (skill: LoadedSkillsShResult) => Promise<void>;
  embedded?: boolean;
}

const QUICK_TOPICS = ["react", "nextjs", "typescript", "tailwind", "supabase", "mcp"];
const SKILLS_SH_PAGE_SIZE = 6;
const SKILLS_SH_MAX_LIMIT = 36;

/**
 * Searchable browser for the public `skills.sh` directory.
 * Defaults to a 2x3 desktop / 3x2 mobile view (6 items) with "Show all" + lazy paginated scrolling.
 */
export default function SkillsDirectorySection({
  apiBase,
  onImportSkill,
  embedded = false,
}: SkillsDirectorySectionProps) {
  const [query, setQuery] = useState("react");
  const [results, setResults] = useState<SkillsShEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [previewSkill, setPreviewSkill] = useState<LoadedSkillsShResult | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [visibleCount, setVisibleCount] = useState(SKILLS_SH_PAGE_SIZE);
  const [hasMoreRemote, setHasMoreRemote] = useState(true);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runSearch = useCallback(
    async (nextQuery: string, nextLimit = SKILLS_SH_PAGE_SIZE, append = false) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `${apiBase}/skills/directory?q=${encodeURIComponent(nextQuery.trim())}&limit=${nextLimit}`,
          { cache: "no-store" },
        );
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          skills?: SkillsShEntry[];
          error?: string;
        };
        if (!res.ok || !data.ok) {
          throw new Error(data.error || `Search failed (HTTP ${res.status})`);
        }
        const items = Array.isArray(data.skills) ? data.skills : [];
        setResults(items);
        setHasMoreRemote(items.length >= nextLimit && nextLimit < SKILLS_SH_MAX_LIMIT);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to search skills.sh");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [apiBase],
  );

  useEffect(() => {
    runSearch("react", SKILLS_SH_PAGE_SIZE, false);
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, [runSearch]);

  const loadNextPage = useCallback(() => {
    if (loading || loadingMore) return;
    if (visibleCount < results.length) {
      setVisibleCount((c) => Math.min(c + SKILLS_SH_PAGE_SIZE, results.length));
      return;
    }
    if (hasMoreRemote) {
      const nextLimit = Math.min(results.length + SKILLS_SH_PAGE_SIZE, SKILLS_SH_MAX_LIMIT);
      setVisibleCount(nextLimit);
      runSearch(query, nextLimit, true);
    }
  }, [loading, loadingMore, visibleCount, results.length, hasMoreRemote, query, runSearch]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!expanded || !node || (!hasMoreRemote && visibleCount >= results.length)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadNextPage();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [expanded, hasMoreRemote, visibleCount, results.length, loadNextPage]);

  const fetchFullSkill = async (entry: SkillsShEntry): Promise<LoadedSkillsShResult> => {
    const res = await fetch(`${apiBase}/skills/directory`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source: entry.source, skillId: entry.skillId }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      skill?: LoadedSkillsShResult;
      error?: string;
    };
    if (!res.ok || !data.ok || !data.skill) {
      throw new Error(data.error || "Failed to load SKILL.md");
    }
    return data.skill;
  };

  const handlePreview = async (entry: SkillsShEntry) => {
    setBusyKey(`preview:${entry.id}`);
    setError(null);
    try {
      const loaded = await fetchFullSkill(entry);
      setPreviewSkill(loaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to preview SKILL.md");
    } finally {
      setBusyKey(null);
    }
  };

  const handleImport = async (entry: SkillsShEntry) => {
    setBusyKey(`import:${entry.id}`);
    setError(null);
    try {
      const loaded = await fetchFullSkill(entry);
      await onImportSkill(loaded);
      setPreviewSkill(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to import skill");
    } finally {
      setBusyKey(null);
    }
  };

  const handleCopyCli = async (entry: SkillsShEntry) => {
    try {
      await navigator.clipboard.writeText(entry.cliCommand);
      setCopiedId(entry.id);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setError("Clipboard copy failed. Please copy the CLI command manually.");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setExpanded(false);
    setVisibleCount(SKILLS_SH_PAGE_SIZE);
    runSearch(query, SKILLS_SH_PAGE_SIZE, false);
  };

  const visibleEntries = expanded
    ? results.slice(0, visibleCount)
    : results.slice(0, SKILLS_SH_PAGE_SIZE);

  const searchForm = (
    <form onSubmit={handleSubmit} className="flex w-full gap-2 sm:w-auto">
      <div className="relative flex-1 sm:w-64">
        <Search
          className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="text"
          aria-label="Search skills.sh directory"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Discover from skills.sh..."
          className="bg-muted/50 pl-8"
        />
      </div>
      <Button type="submit" size="sm" disabled={loading}>
        {loading ? "Searching..." : "Search"}
      </Button>
    </form>
  );

  const topicPills = (
    <fieldset
      className="m-0 flex flex-wrap gap-1.5 border-0 p-0"
      aria-label="Popular skills.sh topics"
    >
      {QUICK_TOPICS.map((topic) => {
        const active = query.trim().toLowerCase() === topic;
        return (
          <Button
            key={topic}
            type="button"
            variant={active ? "default" : "outline"}
            size="sm"
            aria-pressed={active}
            onClick={() => {
              setQuery(topic);
              setExpanded(false);
              setVisibleCount(SKILLS_SH_PAGE_SIZE);
              runSearch(topic, SKILLS_SH_PAGE_SIZE, false);
            }}
            className={`h-auto rounded-full px-gutter-md py-gutter-xs font-label text-label-lg ${active ? "" : "bg-muted/50"}`}
          >
            {topic}
          </Button>
        );
      })}
    </fieldset>
  );

  return (
    <section
      id="skills-directory-section"
      className={embedded ? "space-y-gutter-xl" : "space-y-4 border-t border-border pt-8"}
    >
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          {topicPills}
          {searchForm}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-md font-semibold text-foreground">
                Discover Skills from skills.sh
              </h2>
              <p className="text-body-sm text-muted-foreground">
                Preview <code className="font-mono text-mono-sm">SKILL.md</code> playbooks or import
                in one click.
              </p>
            </div>
            {searchForm}
          </div>
          {topicPills}
        </>
      )}

      {error && <Alert variant="destructive">{error}</Alert>}

      {visibleEntries.length === 0 && !loading ? (
        <div className="rounded-lg border border-dashed border-border bg-muted/50 p-gutter-xl text-center font-body text-body-md text-muted-foreground">
          No matching skills found on skills.sh. Try another keyword (2+ characters).
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-2 lg:grid-cols-3">
            {visibleEntries.map((entry, index) => (
              <article
                key={entry.id}
                className={`flex min-w-0 flex-col justify-between gap-gutter-lg rounded-lg border border-border bg-card p-gutter-xl text-card-foreground shadow-sm transition duration-state-change ease-state-change hover:border-primary/40 ${index >= SKILLS_SH_PAGE_SIZE ? "deferred-card" : ""}`}
              >
                <div className="flex min-w-0 flex-col gap-gutter-sm">
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <h3 className="truncate font-title text-title-md text-foreground">
                      {entry.name}
                    </h3>
                    <Badge
                      variant="success"
                      className="hidden shrink-0 rounded tabular-nums sm:inline-flex"
                    >
                      {entry.installs.toLocaleString()} installs
                    </Badge>
                  </div>
                  <p className="truncate font-body text-body-sm text-muted-foreground">
                    {entry.source}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-border pt-gutter-md">
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyKey === `preview:${entry.id}`}
                      onClick={() => handlePreview(entry)}
                      className="h-7 px-2"
                    >
                      <Eye className="h-3 w-3" aria-hidden="true" />
                      <span className="hidden sm:inline">
                        {busyKey === `preview:${entry.id}` ? "Loading..." : "Preview"}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopyCli(entry)}
                      aria-label={`Copy CLI command for ${entry.name}`}
                      className="hidden h-7 px-2 sm:inline-flex"
                    >
                      {copiedId === entry.id ? (
                        <Check className="h-3 w-3 text-success" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3 w-3" aria-hidden="true" />
                      )}
                      {copiedId === entry.id ? "Copied" : "CLI"}
                    </Button>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    disabled={busyKey === `import:${entry.id}`}
                    onClick={() => handleImport(entry)}
                    className="h-7 px-2 sm:px-2.5"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    {busyKey === `import:${entry.id}` ? "Saving..." : "Save"}
                  </Button>
                </div>
              </article>
            ))}
          </div>

          {results.length > 0 && (
            <div
              ref={sentinelRef}
              className="flex flex-wrap items-center justify-center gap-2 pt-2"
            >
              {!expanded ? (
                (hasMoreRemote || results.length > SKILLS_SH_PAGE_SIZE) && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setExpanded(true);
                      const nextLimit = Math.min(SKILLS_SH_PAGE_SIZE * 2, SKILLS_SH_MAX_LIMIT);
                      setVisibleCount(nextLimit);
                      if (results.length < nextLimit && hasMoreRemote) {
                        runSearch(query, nextLimit, true);
                      }
                    }}
                  >
                    Show all skills
                  </Button>
                )
              ) : (
                <>
                  {(hasMoreRemote || visibleCount < results.length) && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={loadingMore}
                      onClick={loadNextPage}
                    >
                      {loadingMore ? "Loading more..." : "Load more skills"}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setExpanded(false);
                      setVisibleCount(SKILLS_SH_PAGE_SIZE);
                    }}
                  >
                    Show less
                  </Button>
                </>
              )}
            </div>
          )}
        </>
      )}

      {previewSkill && (
        <Modal
          title={previewSkill.name}
          icon={<Sparkles className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />}
          onClose={() => setPreviewSkill(null)}
          className="max-w-2xl"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="font-mono">{previewSkill.source}</span>
              <a
                href={previewSkill.rawUrl}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-primary hover:underline"
              >
                View raw SKILL.md ↗
              </a>
            </div>
            {previewSkill.description && (
              <p className="rounded border border-border bg-secondary/50 p-3 text-xs text-foreground">
                {previewSkill.description}
              </p>
            )}
            <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded border border-border bg-muted/50 p-3 font-mono text-[11px] text-foreground">
              {previewSkill.markdown}
            </pre>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreviewSkill(null)}
              >
                Close
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={async () => {
                  await onImportSkill(previewSkill);
                  setPreviewSkill(null);
                }}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Save to Yantra Skills
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
