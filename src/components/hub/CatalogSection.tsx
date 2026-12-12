"use client";

import { Plus, Search } from "lucide-react";
import type React from "react";
import { Button } from "@/components/ui/button";
import { getAuthDisplay } from "@/lib/auth-display";
import type { McpCatalogTemplate } from "@/types/mcp";

export interface CatalogSectionProps {
  catalogSearch: string;
  setCatalogSearch: (v: string) => void;
  catalogCategory: string;
  setCatalogCategory: (cat: string) => void;
  catalogCategories: string[];
  visibleCatalog: McpCatalogTemplate[];
  totalFilteredCount: number;
  expanded: boolean;
  onExpandAll: () => void;
  onCollapse: () => void;
  onShowMore: () => void;
  onConfigureTemplate: (item: McpCatalogTemplate) => void;
  sentinelRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * Searchable and category-filtered MCP integration catalog.
 * Renders a 2x3 desktop / 3x2 mobile initial grid (6 items) with "Show all" + lazy scroll pagination.
 */
export default function CatalogSection({
  catalogSearch,
  setCatalogSearch,
  catalogCategory,
  setCatalogCategory,
  catalogCategories,
  visibleCatalog,
  totalFilteredCount,
  expanded,
  onExpandAll,
  onCollapse,
  onShowMore,
  onConfigureTemplate,
  sentinelRef,
}: CatalogSectionProps) {
  const hasMore = visibleCatalog.length < totalFilteredCount;

  return (
    <section id="catalog-section" className="space-y-4 border-t border-zinc-200 pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900">
            MCP Catalog ({totalFilteredCount})
          </h2>
          <p className="text-xs text-zinc-500">
            Prebuilt connectors ready to configure in one click.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Search MCP catalog"
            value={catalogSearch}
            onChange={(e) => setCatalogSearch(e.target.value)}
            placeholder="Search catalog..."
            className="w-full rounded-lg border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      <fieldset className="m-0 flex flex-wrap gap-1.5 border-0 p-0" aria-label="Catalog categories">
        {catalogCategories.map((cat) => (
          <button
            type="button"
            key={cat}
            aria-pressed={catalogCategory === cat}
            onClick={() => setCatalogCategory(cat)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              catalogCategory === cat
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900"
            }`}
          >
            {cat}
          </button>
        ))}
      </fieldset>

      {visibleCatalog.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-6 text-center text-xs text-zinc-500">
          No matching MCP templates found.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3">
          {visibleCatalog.map((item, index) => (
            <article
              key={item.slug}
              className={`flex min-w-0 flex-col justify-between rounded-xl border border-zinc-200 bg-white p-3 shadow-sm transition hover:border-zinc-300 sm:p-4 ${index >= 6 ? "deferred-card" : ""}`}
            >
              <div className="min-w-0">
                <div className="flex items-start justify-between gap-1.5">
                  <h3 className="truncate text-xs font-semibold text-zinc-900 sm:text-sm">
                    {item.name}
                  </h3>
                  <span className="hidden shrink-0 rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600 sm:inline-block">
                    {item.category}
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-zinc-600 sm:mt-2 sm:text-xs">
                  {item.description}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-100 pt-2.5 sm:mt-4 sm:pt-3">
                <div className="hidden flex-wrap items-center gap-1.5 sm:flex">
                  <span className="text-xs text-zinc-500">{item.transport}</span>
                  <span
                    title={getAuthDisplay(item.authType).description}
                    className={`rounded border px-1.5 py-0.5 text-xs font-medium ${getAuthDisplay(item.authType).badgeClass}`}
                  >
                    {getAuthDisplay(item.authType).shortLabel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onConfigureTemplate(item)}
                  className="ml-auto inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-zinc-100 px-2.5 py-1.5 text-xs font-medium text-zinc-800 transition hover:bg-indigo-600 hover:text-white sm:min-h-0 sm:py-1"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Configure
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {totalFilteredCount > 6 && (
        <div ref={sentinelRef} className="flex flex-wrap items-center justify-center gap-2 pt-2">
          {!expanded ? (
            <Button type="button" variant="outline" size="sm" onClick={onExpandAll}>
              Show all ({totalFilteredCount})
            </Button>
          ) : (
            <>
              {hasMore && (
                <Button type="button" variant="outline" size="sm" onClick={onShowMore}>
                  Load more connectors ({totalFilteredCount - visibleCatalog.length} remaining)
                </Button>
              )}
              <Button type="button" variant="ghost" size="sm" onClick={onCollapse}>
                Show less
              </Button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
