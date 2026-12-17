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
  embedded?: boolean;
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
  embedded = false,
}: CatalogSectionProps) {
  const hasMore = visibleCatalog.length < totalFilteredCount;


  const searchInput = (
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
        className="w-full rounded border border-light-outline-variant bg-light-surface-container-low py-gutter-xs pl-8 pr-gutter-md font-body text-body-sm text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:outline-none"
      />
    </div>
  );


  const categoryPills = (
    <fieldset className="m-0 flex flex-wrap gap-1.5 border-0 p-0" aria-label="Catalog categories">
      {catalogCategories.map((cat) => (
        <button
          type="button"
          key={cat}
          aria-pressed={catalogCategory === cat}
          onClick={() => setCatalogCategory(cat)}
          className={`rounded-full border px-gutter-md py-gutter-xs font-label text-label-lg transition duration-state-change ease-state-change ${
            catalogCategory === cat
              ? "border-light-primary bg-light-primary text-light-on-primary"
              : "border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container"
          }`}
        >
          {cat}
        </button>
      ))}
    </fieldset>
  );

  return (
    <section
      id="catalog-section"
      className={
        embedded
          ? "space-y-gutter-xl"
          : "space-y-4 border-t border-light-outline-variant pt-8"
      }
    >
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          {categoryPills}
          {searchInput}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-md font-semibold text-light-on-background">
                MCP Catalog ({totalFilteredCount})
              </h2>
              <p className="text-body-sm text-light-on-surface-variant">
                Prebuilt connectors ready to configure in one click. Each card is one MCP server;
                the badge says how it signs in &mdash; OAuth opens a browser sign-in, API key means
                you paste a token from that vendor&apos;s dashboard.
              </p>
            </div>
            {searchInput}
          </div>
          {categoryPills}
        </>
      )}

      {visibleCatalog.length === 0 ? (
        <div className="rounded border border-dashed border-light-outline-variant bg-light-surface-container-low p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
          No matching MCP templates found.
        </div>
      ) : (
        <div className="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-2 lg:grid-cols-3">
          {visibleCatalog.map((item, index) => (
            <article
              key={item.slug}
              className={`flex min-w-0 flex-col justify-between gap-gutter-lg rounded border border-light-outline-variant bg-light-surface-container-low p-gutter-xl transition duration-state-change ease-state-change hover:border-light-outline ${index >= 6 ? "deferred-card" : ""}`}
            >
              <div className="flex min-w-0 flex-col gap-gutter-sm">
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div className="flex min-w-0 items-center gap-gutter-sm">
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
                  <span className="shrink-0 rounded bg-light-secondary-container px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-secondary-container">
                    {item.category}
                  </span>
                </div>
                <p className="line-clamp-2 text-pretty font-body text-body-sm text-light-on-surface-variant">
                  {item.description}
                </p>
              </div>

              <div className="flex items-center justify-between gap-gutter-sm border-t border-light-outline-variant pt-gutter-md">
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
                  className="inline-flex shrink-0 items-center gap-1 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-xs font-label text-label-lg text-light-on-surface transition duration-state-change ease-state-change hover:bg-light-surface-container"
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
