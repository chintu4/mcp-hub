"use client";

import { Check, Copy, MousePointer2, PanelsTopLeft, Terminal } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getLandingJsonLd } from "@/lib/seo";
import { cn } from "@/lib/utils";

interface PromoLandingProps {
  apiBase: string;
  returnToPath: string;
  googleClientId?: string;
  onOneTapSuccess?: () => void | Promise<void>;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          prompt: () => void;
        };
      };
    };
  }
}

type PreviewTab = "config" | "temp-skills" | "auto-add";

const REASONS = [
  {
    index: "01",
    title: "Stream skills without local installs",
    benefit:
      "Load playbooks from skills.sh straight into context—no cloned repos or leftover SKILL.md folders on disk.",
  },
  {
    index: "02",
    title: "Agents expand the hub themselves",
    benefit:
      "Your agent discovers and registers new MCP servers and skills in Yantra, making them live across every client.",
  },
  {
    index: "03",
    title: "One URL instead of 15 JSON configs",
    benefit:
      "Manage OAuth tokens and server definitions in one place instead of duplicating secrets across every IDE.",
  },
  {
    index: "04",
    title: "Index tools without bloating context",
    benefit:
      "Load only the exact tool schema a task needs, with AES-GCM encrypted secrets and auto-refreshing OAuth.",
  },
];

export default function PromoLanding({
  apiBase,
  returnToPath,
  googleClientId,
  onOneTapSuccess,
}: PromoLandingProps) {
  const loginHref = `${apiBase}/oauth/google/login?return_to=${encodeURIComponent(returnToPath)}`;
  const basePrefix = apiBase.replace(/\/api$/, "");
  const mcpPath = `${basePrefix}/mcp`;
  const logoMarkSrc = `${basePrefix}/logo-mark.png`;
  const logoMark72Webp = `${basePrefix}/logo-mark-72.webp`;
  const logoMark160Webp = `${basePrefix}/logo-mark-160.webp`;

  const [gatewayUrl, setGatewayUrl] = useState(mcpPath);
  const [activeTab, setActiveTab] = useState<PreviewTab>("config");
  const [copiedKey, setCopiedKey] = useState<"url" | "snippet" | null>(null);

  useEffect(() => {
    setGatewayUrl(`${window.location.origin}${mcpPath}`);
  }, [mcpPath]);

  useEffect(() => {
    const clientId = (googleClientId || "").trim();
    if (!clientId || typeof window === "undefined") return;

    let cancelled = false;
    const initPrompt = () => {
      if (cancelled || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        auto_select: true,
        cancel_on_tap_outside: false,
        callback: async (response) => {
          if (cancelled || !response?.credential) return;
          try {
            const res = await fetch(`${apiBase}/oauth/google/onetap`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ credential: response.credential }),
            });
            if (!res.ok) return;
            if (onOneTapSuccess) {
              await onOneTapSuccess();
            } else {
              window.location.assign(returnToPath || "/");
            }
          } catch {
            // Fall back to standard Google Sign-In link if One Tap exchange fails
          }
        },
      });
      window.google.accounts.id.prompt();
    };

    if (window.google?.accounts?.id) {
      initPrompt();
      return () => {
        cancelled = true;
      };
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing) {
      existing.addEventListener("load", initPrompt, { once: true });
      return () => {
        cancelled = true;
        existing.removeEventListener("load", initPrompt);
      };
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initPrompt;
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [apiBase, googleClientId, onOneTapSuccess, returnToPath]);

  const mcpSnippet = JSON.stringify({ mcpServers: { yantra: { url: gatewayUrl } } }, null, 2);

  const handleCopy = async (text: string, key: "url" | "snippet") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard permission errors in restricted contexts
    }
  };

  const landingJsonLd = JSON.stringify(getLandingJsonLd());

  return (
    <div className="min-h-screen bg-light-surface-container-lowest text-light-on-surface">
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Static JSON-LD structured data for search crawlers
        dangerouslySetInnerHTML={{ __html: landingJsonLd }}
      />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-light-primary focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-light-on-primary focus:shadow-md"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-light-outline-variant bg-light-surface-container-lowest/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href="/"
            aria-label="Yantra MCP Hub home"
            className="flex min-h-11 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <picture>
              <source srcSet={logoMark72Webp} type="image/webp" />
              <img
                src={logoMarkSrc}
                alt="Vidhak Yantra logo"
                className="h-10 w-10 object-contain"
                width={40}
                height={40}
                decoding="async"
              />
            </picture>
            <span className="flex items-baseline gap-1.5">
              <span className="text-sm font-semibold tracking-tight text-light-on-surface">
                Yantra
              </span>
              <span className="hidden text-xs font-medium text-light-on-surface-variant sm:inline">
                by Vidhak
              </span>
            </span>
          </Link>

          <nav
            aria-label="Landing navigation"
            className="flex min-h-11 flex-wrap items-center gap-2"
          >
            <a
              href="#agents"
              className="hidden min-h-11 items-center rounded px-3 text-sm font-medium text-light-on-surface-variant transition hover:text-light-on-surface sm:inline-flex"
            >
              Agents
            </a>
            <a
              href="#why-yantra"
              className="hidden min-h-11 items-center rounded px-3 text-sm font-medium text-light-on-surface-variant transition hover:text-light-on-surface sm:inline-flex"
            >
              Why Yantra
            </a>
            <Link
              href="/pricing"
              className="inline-flex min-h-11 items-center rounded px-3 text-sm font-medium text-light-on-surface-variant transition hover:text-light-on-surface"
            >
              Pricing
            </Link>
            <a
              href={loginHref}
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "min-h-11 border-light-outline bg-light-surface-container-lowest text-sm font-medium text-light-on-surface hover:bg-light-surface-container-low",
              )}
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="currentColor"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="currentColor"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="currentColor"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span className="hidden sm:inline">Sign in with Google</span>
            </a>
          </nav>
        </div>
      </header>

      <main id="main-content">
        <section className="border-b border-light-outline-variant bg-light-surface-container-lowest">
          <div className="mx-auto max-w-4xl px-4 pb-16 pt-14 text-center sm:px-6 sm:pb-24 sm:pt-18">
            <div className="mb-5 flex flex-col items-center gap-2.5">
              <picture>
                <source srcSet={logoMark160Webp} type="image/webp" />
                <img
                  src={logoMarkSrc}
                  alt=""
                  className="h-20 w-20 object-contain"
                  width={80}
                  height={80}
                  fetchPriority="high"
                  decoding="async"
                />
              </picture>
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-light-on-surface-variant">
                Vidhak Yantra
              </span>
            </div>

            <h1 className="mx-auto max-w-3xl text-[length:var(--text-display)] font-bold leading-[1.08] tracking-tight text-light-on-surface">
              One gateway for every AI agent.
            </h1>

            <p className="mx-auto mt-5 max-w-xl text-[length:var(--text-lead)] leading-relaxed text-light-on-surface-variant">
              Unify your MCP servers behind one URL and stream skills from{" "}
              <strong className="font-semibold text-light-on-surface">skills.sh</strong> on
              demand—with zero local installs.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <a
                href={loginHref}
                className={cn(
                  buttonVariants({ variant: "default", size: "lg" }),
                  "min-h-11 bg-light-primary px-6 text-sm font-semibold text-light-on-primary hover:bg-light-primary-container",
                )}
              >
                Sign in with Google
              </a>
              <a
                href="#explore-hub"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "min-h-11 border-light-outline bg-light-surface-container-lowest px-6 text-sm font-medium text-light-on-surface hover:bg-light-surface-container-low",
                )}
              >
                Explore Hub
              </a>
            </div>

            <Card
              id="explore-hub"
              className="mx-auto mt-12 max-w-4xl scroll-mt-24 overflow-hidden rounded-2xl border-light-outline-variant bg-light-surface-container-lowest text-left shadow-sm"
            >
              <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as PreviewTab)}>
                <CardHeader className="flex flex-col gap-3 space-y-0 border-b border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 text-xs font-medium text-light-on-surface-variant">
                      Endpoint
                    </span>
                    <code className="truncate rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1 font-mono text-xs text-light-on-surface">
                      {gatewayUrl}
                    </code>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopy(gatewayUrl, "url")}
                      aria-label="Copy unified endpoint URL"
                      className="min-h-11 shrink-0 px-2.5 text-xs"
                    >
                      {copiedKey === "url" ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          Copy
                        </>
                      )}
                    </Button>
                  </div>
                  <TabsList
                    aria-label="Product preview tabs"
                    className="inline-flex flex-wrap justify-start gap-1 rounded-xl bg-light-surface-container p-1"
                  >
                    {(
                      [
                        { id: "config", label: "1-Line mcp.json" },
                        { id: "temp-skills", label: "skills.sh On Demand" },
                        { id: "auto-add", label: "Agent Auto-Add" },
                      ] as const
                    ).map((tab) => (
                      <TabsTrigger
                        key={tab.id}
                        value={tab.id}
                        className="min-h-11 rounded-lg px-3 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-[state=active]:bg-light-surface-container-lowest data-[state=active]:font-semibold data-[state=active]:text-light-on-surface data-[state=active]:shadow-sm data-[state=active]:ring-1 data-[state=active]:ring-light-outline-variant data-[state=inactive]:text-light-on-surface-variant data-[state=inactive]:hover:text-light-on-surface"
                      >
                        {tab.label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </CardHeader>

                <CardContent className="p-5 sm:p-6">
                  <TabsContent value="config" className="mt-0">
                    <div className="grid gap-5 md:grid-cols-5 md:items-center">
                      <div className="min-w-0 md:col-span-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-xs text-light-on-surface-variant">
                            <strong className="font-medium text-light-on-surface">
                              You paste once
                            </strong>{" "}
                            in your MCP client config
                          </span>
                          <Button
                            type="button"
                            variant="link"
                            size="sm"
                            onClick={() => handleCopy(mcpSnippet, "snippet")}
                            className="h-auto p-0 text-xs text-light-primary"
                          >
                            {copiedKey === "snippet" ? "Copied!" : "Copy JSON"}
                          </Button>
                        </div>
                        <pre className="overflow-x-auto rounded-xl border border-light-outline bg-light-inverse-surface p-4 font-mono text-xs leading-relaxed text-light-inverse-primary">
                          <code>{mcpSnippet}</code>
                        </pre>
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <p className="text-sm font-semibold text-light-on-surface">
                          One endpoint, synced everywhere
                        </p>
                        <p className="text-sm leading-relaxed text-light-on-surface-variant">
                          Connect GitHub, Google Workspace, or custom MCPs once with OAuth and every
                          connected agent sees them immediately—no local npx bridges.
                        </p>
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="temp-skills" className="mt-0">
                    <div className="grid gap-5 md:grid-cols-5 md:items-center">
                      <div className="min-w-0 md:col-span-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-xs text-light-on-surface-variant">
                            <strong className="font-medium text-light-on-surface">
                              Called automatically by your agent
                            </strong>{" "}
                            &mdash; not an SDK
                          </span>
                        </div>
                        <pre className="overflow-x-auto rounded-xl border border-light-outline bg-light-inverse-surface p-4 font-mono text-xs leading-relaxed text-light-inverse-primary">
                          <code>{`hub_load_skill_sh({\n  source: "vercel-labs/agent-skills",\n  skillId: "react-best-practices",\n  saveToWorkspace: false\n})`}</code>
                        </pre>
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <p className="text-sm font-semibold text-light-on-surface">
                          Zero local disk clutter
                        </p>
                        <p className="text-sm leading-relaxed text-light-on-surface-variant">
                          Stream any <code className="font-mono">SKILL.md</code> straight into your
                          agent&rsquo;s context without cloning repos or saving files locally.
                        </p>
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="auto-add" className="mt-0">
                    <div className="grid gap-5 md:grid-cols-5 md:items-center">
                      <div className="min-w-0 md:col-span-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-xs text-light-on-surface-variant">
                            <strong className="font-medium text-light-on-surface">
                              Called automatically by your agent
                            </strong>{" "}
                            &mdash; you control OAuth
                          </span>
                        </div>
                        <pre className="overflow-x-auto rounded-xl border border-light-outline bg-light-inverse-surface p-4 font-mono text-xs leading-relaxed text-light-inverse-primary">
                          <code>{`1. hub_connect_service({ slug: "supabase-mcp" })\n2. hub_add_skill({\n     name: "safe-sql-migrations",\n     instructions: "Wrap DDL in transactions..."\n   })`}</code>
                        </pre>
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <p className="text-sm font-semibold text-light-on-surface">
                          Self-growing workspace
                        </p>
                        <p className="text-sm leading-relaxed text-light-on-surface-variant">
                          Tell your agent what you need—it registers new MCP servers and skills in
                          Yantra automatically. You approve OAuth and can revoke access anytime.
                        </p>
                      </div>
                    </div>
                  </TabsContent>
                </CardContent>
              </Tabs>
            </Card>
          </div>
        </section>

        <section
          id="agents"
          aria-label="Supported MCP clients"
          className="border-b border-light-outline-variant bg-light-surface-container-low/70"
        >
          <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
            <div className="mx-auto max-w-xl text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-light-on-surface-variant">
                Works with every MCP client
              </p>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              <Card className="border-light-outline-variant bg-light-surface-container-lowest">
                <CardContent className="flex flex-col items-center p-4 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-light-surface-container text-light-on-surface-variant">
                    <PanelsTopLeft className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="mt-2.5 text-sm font-semibold text-light-on-surface">Zed</span>
                </CardContent>
              </Card>

              <Card className="border-light-outline-variant bg-light-surface-container-lowest">
                <CardContent className="flex flex-col items-center p-4 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-light-surface-container text-light-on-surface-variant">
                    <Terminal className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="mt-2.5 text-sm font-semibold text-light-on-surface">
                    Claude Code
                  </span>
                </CardContent>
              </Card>

              <Card className="border-light-outline-variant bg-light-surface-container-lowest">
                <CardContent className="flex flex-col items-center p-4 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-light-surface-container text-light-on-surface-variant">
                    <img
                      src="https://unpkg.com/@lobehub/icons-static-svg@latest/icons/codex.svg"
                      className="h-5 w-5"
                      alt="Codex logo"
                      width={20}
                      height={20}
                    />
                  </div>
                  <span className="mt-2.5 text-sm font-semibold text-light-on-surface">Codex</span>
                </CardContent>
              </Card>

              <Card className="border-light-outline-variant bg-light-surface-container-lowest">
                <CardContent className="flex flex-col items-center p-4 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-light-surface-container text-light-on-surface-variant">
                    <img
                      src="https://raw.githubusercontent.com/PKief/vscode-material-icon-theme/master/icons/vscode.svg"
                      className="h-5 w-5"
                      alt="VS Code logo"
                      width={20}
                      height={20}
                    />
                  </div>
                  <span className="mt-2.5 text-sm font-semibold text-light-on-surface">
                    VS Code
                  </span>
                </CardContent>
              </Card>

              <Card className="col-span-2 border-light-outline-variant bg-light-surface-container-lowest sm:col-span-1">
                <CardContent className="flex flex-col items-center p-4 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-light-surface-container text-light-on-surface-variant">
                    <MousePointer2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="mt-2.5 text-sm font-semibold text-light-on-surface">Cursor</span>
                </CardContent>
              </Card>
            </div>

            <div className="mx-auto mt-8 flex max-w-2xl flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-4 py-3 text-xs text-light-on-surface-variant">
              <span className="font-medium text-light-on-surface">Your clients</span>
              <span aria-hidden="true">&rarr;</span>
              <span className="rounded-md border border-light-outline-variant bg-light-surface-container-low px-2.5 py-1 font-mono text-xs font-medium text-light-on-surface">
                Yantra Gateway (1 HTTP URL)
              </span>
              <span aria-hidden="true">&rarr;</span>
              <span className="font-medium text-light-on-surface">Remote MCPs &amp; skills.sh</span>
            </div>
          </div>
        </section>

        <section id="why-yantra" className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-xl text-center">
            <h2 className="text-[length:var(--text-section)] font-bold leading-[1.2] tracking-tight text-light-on-surface">
              Why Yantra
            </h2>
            <p className="mt-2 text-sm text-light-on-surface-variant">
              Less config maintenance, cleaner local machines, smaller prompts.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {REASONS.map((reason) => (
              <Card
                key={reason.index}
                className="rounded-2xl border-light-outline-variant bg-light-surface-container-lowest"
              >
                <CardHeader className="pb-2">
                  <span className="font-mono text-xs font-medium text-light-on-surface-variant">
                    {reason.index}
                  </span>
                  <CardTitle className="mt-2 text-base font-semibold text-light-on-surface">
                    <h3>{reason.title}</h3>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-light-on-surface-variant">
                    {reason.benefit}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 pb-16 sm:px-6 sm:pb-20">
          <div className="rounded-2xl border border-light-outline-variant bg-light-surface-container-low px-6 py-12 text-center sm:px-12">
            <h2 className="mx-auto max-w-xl text-[length:var(--text-section)] font-bold leading-[1.2] tracking-tight text-light-on-surface">
              Ready to connect once?
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm text-light-on-surface-variant">
              Start free with Google Sign-In and manage all your MCPs and skills from one endpoint.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <a
                href={loginHref}
                className={cn(
                  buttonVariants({ variant: "default", size: "lg" }),
                  "min-h-11 bg-light-primary px-6 text-sm font-semibold text-light-on-primary hover:bg-light-primary-container",
                )}
              >
                Sign in with Google
              </a>
              <Link
                href="/pricing"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "min-h-11 border-light-outline bg-light-surface-container-lowest px-6 text-sm font-medium text-light-on-surface hover:bg-light-surface-container-low",
                )}
              >
                View Pricing
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-light-outline-variant bg-light-surface-container-lowest py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-light-on-surface-variant sm:px-6">
          <div className="flex items-center gap-2">
            <Link
              href="/"
              aria-label="Yantra MCP Hub home"
              className="inline-flex min-h-11 items-center gap-2 rounded transition-colors hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <picture>
                <source srcSet={logoMark72Webp} type="image/webp" />
                <img
                  src={logoMarkSrc}
                  alt=""
                  loading="lazy"
                  className="h-6 w-6 object-contain"
                  width={24}
                  height={24}
                  decoding="async"
                />
              </picture>
              <span>Yantra MCP Hub</span>
            </Link>
            <span>
              &middot;{" "}
              <a href="https://vidhak.com" className="hover:text-light-on-surface">
                Vidhak
              </a>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="#agents"
              className="inline-flex min-h-11 items-center hover:text-light-on-surface"
            >
              Agents
            </a>
            <a
              href="#why-yantra"
              className="inline-flex min-h-11 items-center hover:text-light-on-surface"
            >
              Why Yantra
            </a>
            <Link
              href="/pricing"
              className="inline-flex min-h-11 items-center hover:text-light-on-surface"
            >
              Pricing
            </Link>
            <Link
              href="/privacy"
              className="inline-flex min-h-11 items-center hover:text-light-on-surface"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className="inline-flex min-h-11 items-center hover:text-light-on-surface"
            >
              Terms
            </Link>
            <a
              href="mailto:connect@vidhak.com"
              className="inline-flex min-h-11 items-center hover:text-light-on-surface"
            >
              connect@vidhak.com
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
