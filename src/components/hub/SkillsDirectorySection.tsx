"use client";

import { Check, Copy, Download, Eye, Search, Sparkles } from "lucide-react";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { LoadedSkillsShResult, SkillsShEntry } from "@/lib/skills-sh";

export interface SkillsDirectorySectionProps {
  /** Base API prefix (`/api` or `/yantra/api`). */
  apiBase: string;
  /** Called after importing a skills.sh skill so parent state persists it to Yantra Skills. */
  onImportSkill: (skill: LoadedSkillsShResult) => Promise<void>;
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

  return (
    <section id="skills-directory-section" className="space-y-4 border-t border-zinc-200 pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900">Discover Skills from skills.sh</h2>
          <p className="text-xs text-zinc-500">
            Preview <code>SKILL.md</code> playbooks or import in one click.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex w-full gap-2 sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search
              className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Search skills.sh directory"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search skills.sh..."
              className="w-full rounded-lg border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <Button
            type="submit"
            size="sm"
            disabled={loading}
            className="bg-indigo-600 text-xs text-white hover:bg-indigo-500"
          >
            {loading ? "Searching..." : "Search"}
          </Button>
        </form>
      </div>

      <fieldset
        className="m-0 flex flex-wrap gap-1.5 border-0 p-0"
        aria-label="Popular skills.sh topics"
      >
        {QUICK_TOPICS.map((topic) => (
          <button
            type="button"
            key={topic}
            aria-pressed={query.trim().toLowerCase() === topic}
            onClick={() => {
              setQuery(topic);
              setExpanded(false);
              setVisibleCount(SKILLS_SH_PAGE_SIZE);
              runSearch(topic, SKILLS_SH_PAGE_SIZE, false);
            }}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              query.trim().toLowerCase() === topic
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900"
            }`}
          >
            {topic}
          </button>
        ))}
      </fieldset>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          {error}
        </div>
      )}

      {visibleEntries.length === 0 && !loading ? (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-6 text-center text-xs text-zinc-500">
          No matching skills found on skills.sh. Try another keyword (2+ characters).
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3">
            {visibleEntries.map((entry, index) => (
              <article
                key={entry.id}
                className={`flex min-w-0 flex-col justify-between rounded-xl border border-zinc-200 bg-white p-3 shadow-sm sm:p-4 ${index >= SKILLS_SH_PAGE_SIZE ? "deferred-card" : ""}`}
              >
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-1.5">
                    <h3 className="truncate text-xs font-semibold text-zinc-900 sm:text-sm">
                      {entry.name}
                    </h3>
                    <span className="hidden shrink-0 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 sm:inline-block">
                      {entry.installs.toLocaleString()} installs
                    </span>
                  </div>
                  <p className="mt-1 truncate font-mono text-[10px] text-zinc-500 sm:text-[11px]">
                    {entry.source}
                  </p>
                  <code className="mt-2 hidden truncate rounded bg-zinc-50 px-2 py-1 font-mono text-[10px] text-zinc-600 sm:block">
                    {entry.cliCommand}
                  </code>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-zinc-100 pt-2.5 sm:mt-4 sm:pt-3">
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyKey === `preview:${entry.id}`}
                      onClick={() => handlePreview(entry)}
                      className="h-7 px-2 text-[11px]"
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
                      className="hidden h-7 px-2 text-[11px] sm:inline-flex"
                    >
                      {copiedId === entry.id ? (
                        <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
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
                    className="h-7 bg-indigo-600 px-2 text-[11px] text-white hover:bg-indigo-500 sm:px-2.5"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    {busyKey === `import:${entry.id}` ? "Adding..." : "Add"}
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
          icon={<Sparkles className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />}
          onClose={() => setPreviewSkill(null)}
          className="max-w-2xl"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600">
              <span className="font-mono">{previewSkill.source}</span>
              <a
                href={previewSkill.rawUrl}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-indigo-600 hover:underline"
              >
                View raw SKILL.md ↗
              </a>
            </div>
            {previewSkill.description && (
              <p className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-3 text-xs text-zinc-700">
                {previewSkill.description}
              </p>
            )}
            <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono text-[11px] text-zinc-800">
              {previewSkill.markdown}
            </pre>
            <div className="flex justify-end gap-2 border-t border-zinc-200 pt-3">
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
                className="bg-indigo-600 text-white hover:bg-indigo-500"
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
