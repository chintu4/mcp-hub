"use client";

import { Plus, Search } from "lucide-react";
import type React from "react";
import McpIcon from "@/components/hub/McpIcon";
import { Button } from "@/components/ui/button";
import { describeAuthModes, getAuthDisplay } from "@/lib/auth-display";
import { iconCandidates } from "@/lib/mcp-icon";
import type { McpCatalogTemplate } from "@/types/mcp";

interface CatalogSectionProps {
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
    <section id="catalog-section" className="space-y-4 border-t border-light-outline-variant pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-headline-md font-semibold text-light-on-background">
            MCP Catalog ({totalFilteredCount})
          </h2>
          <p className="text-body-sm text-light-on-surface-variant">
            Prebuilt connectors ready to configure in one click. Each card is one MCP server; the
            badge says how it signs in — OAuth opens a browser sign-in, API key means you paste a
            token from that vendor&apos;s dashboard.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-light-outline"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Search MCP catalog"
            value={catalogSearch}
            onChange={(e) => setCatalogSearch(e.target.value)}
            placeholder="Search catalog..."
            className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pl-8 pr-3 text-body-sm text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:outline-none"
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
            className={`rounded-full border px-3 py-1 text-label-lg transition duration-state-change ease-state-change ${
              catalogCategory === cat
                ? "border-light-primary bg-light-primary text-light-on-primary"
                : "border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:border-light-outline hover:text-light-on-surface"
            }`}
          >
            {cat}
          </button>
        ))}
      </fieldset>

      {visibleCatalog.length === 0 ? (
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-6 text-center text-body-sm text-light-on-surface-variant">
          No matching MCP templates found.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3">
          {visibleCatalog.map((item, index) => (
            <article
              key={item.slug}
              className={`flex min-w-0 flex-col justify-between rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-3 shadow-sm transition duration-state-change ease-state-change hover:border-light-outline sm:p-4 ${index >= 6 ? "deferred-card" : ""}`}
            >
              <div className="min-w-0">
                <div className="flex items-start justify-between gap-1.5">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <McpIcon
                      name={item.name}
                      candidates={iconCandidates({
                        url: item.defaultUrl,
                        catalogIconUrl: item.iconUrl,
                      })}
                    />
                    <h3 className="truncate font-title text-title-md text-light-on-surface">
                      {item.name}
                    </h3>
                  </div>
                  <span className="hidden shrink-0 rounded bg-light-surface-container px-2 py-0.5 text-label-sm text-light-on-surface-variant sm:inline-block">
                    {item.category}
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-body-sm leading-relaxed text-light-on-surface-variant sm:mt-2">
                  {item.description}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-light-outline-variant/60 pt-2.5 sm:mt-4 sm:pt-3">
                <div className="hidden min-w-0 flex-col gap-1 sm:flex">
                  <span
                    className="truncate text-label-sm text-light-on-surface-variant"
                    title={`MCP endpoint (${item.transport})`}
                  >
                    {item.defaultUrl.replace(/^https?:\/\//, "")}
                  </span>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span
                      title={item.authNote || getAuthDisplay(item.authType).description}
                      className={`rounded border px-1.5 py-0.5 text-label-sm ${getAuthDisplay(item.authType).badgeClass}`}
                    >
                      {describeAuthModes(item.authModes, item.authType)}
                    </span>
                    {item.docsUrl && (
                      <a
                        href={item.docsUrl}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Official documentation for ${item.name}`}
                        className="rounded px-1 py-0.5 text-label-sm text-light-primary underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
                      >
                        Docs
                      </a>
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onConfigureTemplate(item)}
                  className="ml-auto inline-flex min-h-[36px] items-center gap-1 rounded-md bg-light-surface-container px-2.5 py-1.5 text-label-lg text-light-on-surface transition duration-state-change ease-state-change hover:bg-light-primary hover:text-light-on-primary sm:min-h-0 sm:py-1"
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
