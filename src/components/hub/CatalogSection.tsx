"use client";

import { Plus, Search } from "lucide-react";
import type React from "react";
import McpIcon from "@/components/hub/McpIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
        className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        type="text"
        aria-label="Search MCP catalog"
        value={catalogSearch}
        onChange={(e) => setCatalogSearch(e.target.value)}
        placeholder="Search catalog..."
        className="bg-muted/50 pl-8"
      />
    </div>
  );

  const categoryPills = (
    <fieldset className="m-0 flex flex-wrap gap-1.5 border-0 p-0" aria-label="Catalog categories">
      {catalogCategories.map((cat) => {
        const active = catalogCategory === cat;
        return (
          <Button
            key={cat}
            type="button"
            variant={active ? "default" : "outline"}
            size="sm"
            aria-pressed={active}
            onClick={() => setCatalogCategory(cat)}
            className={`h-auto rounded-full px-gutter-md py-gutter-xs font-label text-label-lg ${active ? "" : "bg-muted/50"}`}
          >
            {cat}
          </Button>
        );
      })}
    </fieldset>
  );

  return (
    <section
      id="catalog-section"
      className={embedded ? "space-y-gutter-xl" : "space-y-4 border-t border-border pt-8"}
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
              <h2 className="font-headline text-headline-md font-semibold text-foreground">
                MCP Catalog ({totalFilteredCount})
              </h2>
              <p className="text-body-sm text-muted-foreground">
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
        <div className="rounded-lg border border-dashed border-border bg-muted/50 p-gutter-xl text-center font-body text-body-md text-muted-foreground">
          No matching MCP templates found.
        </div>
      ) : (
        <div className="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-2 lg:grid-cols-3">
          {visibleCatalog.map((item, index) => (
            <article
              key={item.slug}
              className={`flex min-w-0 flex-col justify-between gap-gutter-lg rounded-lg border border-border bg-card p-gutter-xl text-card-foreground shadow-sm transition duration-state-change ease-state-change hover:border-primary/40 ${index >= 6 ? "deferred-card" : ""}`}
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
                    <h3 className="truncate font-title text-title-md text-foreground">
                      {item.name}
                    </h3>
                  </div>
                  <Badge variant="secondary" className="shrink-0 rounded">
                    {item.category}
                  </Badge>
                </div>
                <p className="line-clamp-2 text-pretty font-body text-body-sm text-muted-foreground">
                  {item.description}
                </p>
              </div>

              <div className="flex items-center justify-between gap-gutter-sm border-t border-border pt-gutter-md">
                <div className="hidden min-w-0 flex-col gap-1 sm:flex">
                  <span
                    className="truncate text-label-sm text-muted-foreground"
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
                        className="rounded px-1 py-0.5 text-label-sm text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      >
                        Docs
                      </a>
                    )}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onConfigureTemplate(item)}
                  className="shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Configure
                </Button>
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
