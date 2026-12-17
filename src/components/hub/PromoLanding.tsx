"use client";

import {
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  CloudDownload,
  Copy,
  KeyRound,
  Lock,
  Play,
  Plug,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

const STRONG_REASONS = [
  {
    icon: CloudDownload,
    badge: "01 · Zero Local Clutter",
    title: "Temporarily fetch skills from skills.sh — zero files saved locally",
    pain: "Normally, using community skills means cloning repos, copying SKILL.md folders into every project, and cluttering your local machine.",
    benefit:
      "Yantra fetches any playbook from skills.sh on demand into your agent's context—your agent uses it immediately without ever saving a single file to your computer.",
  },
  {
    icon: Bot,
    badge: "02 · Self-Growing Hub",
    title: "Agents add new MCPs & skills to Yantra automatically",
    pain: "Every time you need a new tool or workflow, you have to stop coding, hunt for config docs, edit JSON files, and restart your IDE.",
    benefit:
      "Your AI agent can discover and add new MCP servers and skills to Yantra on its own—automatically making them available across Zed, Claude Code, Codex, VS Code, and Cursor.",
  },
  {
    icon: Plug,
    badge: "03 · End Config Chaos",
    title: "One URL replaces 15 fragile JSON configs across every agent",
    pain: "You copy-paste tokens and server blocks separately into every IDE—and update all of them whenever a key rotates or a local npx bridge breaks.",
    benefit:
      "Paste one Streamable HTTP endpoint once. Connect GitHub, Blogger, Forms, Composio, or custom MCPs in Yantra with 1-click OAuth and every agent gets them instantly.",
  },
  {
    icon: Zap,
    badge: "04 · Zero Context Bloat",
    title: "Index 2,000+ tools on the edge without burning tokens",
    pain: "Wiring 15+ MCP servers directly dumps hundreds of tool schemas into every prompt, burning tokens and slowing down your model.",
    benefit:
      "Yantra indexes tools on Cloudflare Edge and loads only the exact schema needed for the current task—plus AES-GCM encrypted secrets and auto-refreshing OAuth.",
  },
];

const METRICS = [
  { value: "1 URL", label: "Zed · Claude Code · Codex · VS Code · Cursor" },
  { value: "0 Files", label: "Saved locally when fetching skills.sh" },
  { value: "1,140+", label: "Official MCP Registry servers" },
  { value: "Auto", label: "Agents add MCPs & skills themselves" },
];

const STEPS = [
  {
    step: "01",
    title: "Sign in with Google",
    description:
      "Unlock your personal or team Yantra workspace with AES-GCM encrypted cloud sync in under 10 seconds.",
  },
  {
    step: "02",
    title: "Paste 1 URL in Any Agent",
    description:
      "Connect Zed, Claude Code, Codex, VS Code, or Cursor to your unified Yantra Streamable HTTP endpoint once.",
  },
  {
    step: "03",
    title: "Let Your Agent Fetch Skills & Add MCPs",
    description:
      "Temporarily stream skills from skills.sh with zero local installs, or let your agent auto-register new MCPs and skills in Yantra.",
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
  const logoWithTextSrc = `${basePrefix}/logo-with-text-transparent-background.png`;
  const logoMarkSrc = `${basePrefix}/logo-mark.png`;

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

      <header className="sticky top-0 z-30 border-b border-light-outline-variant bg-light-surface-container-lowest/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Image
              src={logoMarkSrc}
              alt="Yantra logo"
              className="h-9 w-9 rounded object-contain"
              width={36}
              height={36}
              unoptimized
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold tracking-tight text-light-on-surface">
                  Yantra MCP Hub
                </span>
                <Badge
                  variant="secondary"
                  className="border-warning/30 bg-warning-container px-2 py-0.5 text-[10px] uppercase tracking-wide text-on-warning-container"
                >
                  Vidhak
                </Badge>
              </div>
              <p className="text-xs text-light-on-surface-variant">
                Unified MCP Gateway &amp; On-Demand Agent Skills
              </p>
            </div>
          </div>

          <nav aria-label="Landing navigation" className="flex items-center gap-2">
            <a
              href="#agents"
              className="hidden rounded px-3 py-1.5 text-xs font-medium text-light-on-surface-variant transition hover:bg-light-surface-container hover:text-light-on-surface sm:inline-flex"
            >
              Agents
            </a>
            <a
              href="#why-yantra"
              className="hidden rounded px-3 py-1.5 text-xs font-medium text-light-on-surface-variant transition hover:bg-light-surface-container hover:text-light-on-surface sm:inline-flex"
            >
              Why Yantra
            </a>
            <Link
              href="/pricing"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "text-xs")}
            >
              Pricing
            </Link>
            <a
              href={loginHref}
              className={cn(
                buttonVariants({ variant: "default", size: "sm" }),
                "bg-light-primary text-xs text-light-on-primary hover:bg-light-primary-container",
              )}
            >
              Sign in with Google
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </nav>
        </div>
      </header>

      <main id="main-content">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-light-outline-variant bg-[radial-gradient(ellipse_at_top,_rgba(0,40,142,0.10),_transparent_62%)]">
          <div className="mx-auto max-w-6xl px-4 pb-16 pt-12 text-center sm:px-6 sm:pb-20 sm:pt-16">
            {/* Brand Logo with Text */}
            <div className="mb-5 flex justify-center">
              <picture>
                <source
                  srcSet={`${basePrefix}/logo-with-text-transparent-background.webp`}
                  type="image/webp"
                />
                <img
                  src={logoWithTextSrc}
                  alt="Vidhak Yantra MCP Hub"
                  width={512}
                  height={534}
                  fetchPriority="high"
                  decoding="async"
                  className="h-32 w-auto select-none object-contain sm:h-40"
                />
              </picture>
            </div>

            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-light-outline-variant bg-light-secondary-container/90 px-3.5 py-1 text-xs font-medium text-light-primary shadow-sm">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Zero-Install skills.sh &middot; Self-Growing MCP Hub &middot; Works With Every Agent
            </div>

            <h1 className="mx-auto max-w-4xl text-4xl font-bold tracking-tight text-light-on-surface sm:text-5xl sm:leading-[1.1]">
              Connect Yantra Once.{" "}
              <span className="bg-gradient-to-r from-light-primary via-light-primary-container to-light-primary bg-clip-text text-transparent">
                Power Every AI Agent Effortlessly.
              </span>
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-light-on-surface-variant sm:text-lg">
              Stream skills from <strong className="font-semibold text-light-on-surface">skills.sh</strong>{" "}
              temporarily without saving a single file locally—and let your agents automatically add
              new MCP servers and skills to Yantra across Zed, Claude Code, Codex, VS Code, and
              Cursor.
            </p>

            {/* CTAs */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <a
                href={loginHref}
                className={cn(
                  buttonVariants({ variant: "default", size: "lg" }),
                  "bg-light-primary px-6 text-sm font-semibold text-light-on-primary shadow-md shadow-light-primary/20 hover:bg-light-primary-container",
                )}
              >
                <Lock className="mr-2 h-4 w-4" aria-hidden="true" />
                Get Started Free with Google
              </a>
              <a
                href="#why-yantra"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "border-light-outline bg-light-surface-container-lowest px-6 text-sm font-medium text-light-on-surface hover:bg-light-surface-container-low",
                )}
              >
                Why You Need Yantra
              </a>
            </div>

            {/* Copyable Gateway Pill */}
            <div className="mx-auto mt-6 inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded border border-light-outline-variant bg-light-surface-container-lowest/95 px-3 py-2 shadow-sm">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-light-on-surface-variant">
                <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
                Unified Endpoint:
              </span>
              <code className="truncate font-mono text-xs font-medium text-light-primary">
                {gatewayUrl}
              </code>
              <button
                type="button"
                onClick={() => handleCopy(gatewayUrl, "url")}
                className="inline-flex items-center gap-1 rounded border border-light-outline-variant bg-light-surface-container-low px-2.5 py-1 text-xs font-medium text-light-on-surface transition hover:bg-light-surface-container"
              >
                {copiedKey === "url" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
            </div>

            {/* unDraw-style Gateway Architecture Illustration */}
            <div className="mx-auto mt-9 max-w-2xl">
              <Image
                src={`${basePrefix}/illustrations/yantra-gateway.svg`}
                alt="Unified MCP gateway connecting AI agents to MCP servers and skills"
                className="mx-auto h-auto w-full max-w-xl rounded object-contain"
                width={640}
                height={420}
                unoptimized
              />
            </div>

            {/* Interactive Tabbed Product Preview */}
            <div className="mx-auto mt-12 max-w-4xl overflow-hidden rounded border border-light-outline-variant bg-light-surface-container-lowest text-left shadow-xl shadow-light-on-surface/5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant bg-light-surface-container-low/80 px-4 py-3 sm:px-5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-light-error/80" aria-hidden="true" />
                  <span className="h-2.5 w-2.5 rounded-full bg-warning/80" aria-hidden="true" />
                  <span className="h-2.5 w-2.5 rounded-full bg-success/80" aria-hidden="true" />
                  <span className="ml-2 text-xs font-semibold text-light-on-surface">
                    How Yantra Supercharges Your Agents
                  </span>
                </div>
                <div
                  role="tablist"
                  aria-label="Product preview tabs"
                  className="flex flex-wrap gap-1"
                >
                  {(
                    [
                      { id: "config", label: "1-Line mcp.json" },
                      { id: "temp-skills", label: "Zero-Install skills.sh" },
                      { id: "auto-add", label: "Agent Auto-Add" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        "rounded px-3 py-1.5 text-xs font-medium transition",
                        activeTab === tab.id
                          ? "bg-light-primary text-light-on-primary shadow-sm"
                          : "text-light-on-surface-variant hover:bg-light-surface-container-high hover:text-light-on-surface",
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-5 sm:p-6">
                {activeTab === "config" && (
                  <div className="grid gap-5 md:grid-cols-5 md:items-center">
                    <div className="md:col-span-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-medium text-light-on-surface-variant">
                          Paste once in Zed, Claude Code, Codex, VS Code, or Cursor
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(mcpSnippet, "snippet")}
                          className="inline-flex items-center gap-1 text-xs font-medium text-light-primary hover:underline"
                        >
                          {copiedKey === "snippet" ? "Copied!" : "Copy JSON"}
                        </button>
                      </div>
                      <pre className="overflow-x-auto rounded bg-light-inverse-surface p-4 font-mono text-xs leading-relaxed text-light-inverse-primary">
                        <code>{mcpSnippet}</code>
                      </pre>
                    </div>
                    <div className="space-y-3 md:col-span-2">
                      <p className="text-sm font-semibold text-light-on-surface">
                        One endpoint, every AI agent
                      </p>
                      <ul className="space-y-2 text-xs text-light-on-surface-variant">
                        <li className="flex items-start gap-2">
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success"
                            aria-hidden="true"
                          />
                          No npx crashes or local Node dependencies
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success"
                            aria-hidden="true"
                          />
                          1-click OAuth for GitHub, Blogger, Forms &amp; more
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success"
                            aria-hidden="true"
                          />
                          Synced across laptop, desktop &amp; cloud agents
                        </li>
                      </ul>
                    </div>
                  </div>
                )}

                {activeTab === "temp-skills" && (
                  <div className="grid gap-5 md:grid-cols-5 md:items-center">
                    <div className="md:col-span-3">
                      <pre className="overflow-x-auto rounded bg-light-inverse-surface p-4 font-mono text-xs leading-relaxed text-light-inverse-primary">
                        <code>{`// Agent fetches a skill temporarily on demand:\nhub_load_skill_sh({\n  source: "vercel-labs/agent-skills",\n  skillId: "react-best-practices",\n  saveToWorkspace: false // Zero files saved locally!\n})`}</code>
                      </pre>
                    </div>
                    <div className="space-y-2.5 md:col-span-2">
                      <span className="inline-flex rounded-full bg-success-container px-2.5 py-0.5 text-[11px] font-semibold text-on-success-container">
                        0 Local Disk Clutter
                      </span>
                      <p className="text-sm font-semibold text-light-on-surface">
                        Stream skills.sh directly into your agent
                      </p>
                      <p className="text-xs leading-relaxed text-light-on-surface-variant">
                        Yantra temporarily fetches any <code className="font-mono">SKILL.md</code>{" "}
                        from skills.sh so your agent applies it right now—without ever downloading
                        or polluting your local computer.
                      </p>
                    </div>
                  </div>
                )}

                {activeTab === "auto-add" && (
                  <div className="grid gap-5 md:grid-cols-5 md:items-center">
                    <div className="md:col-span-3">
                      <pre className="overflow-x-auto rounded bg-light-inverse-surface p-4 font-mono text-xs leading-relaxed text-light-inverse-primary">
                        <code>{`// Your agent expands Yantra automatically:\n1. hub_connect_service({ slug: "supabase-mcp" })\n2. hub_add_skill({\n     name: "safe-sql-migrations",\n     instructions: "Always wrap DDL in transactions..."\n   })\n// -> Immediately live in Zed, Claude Code, Codex & Cursor!`}</code>
                      </pre>
                    </div>
                    <div className="space-y-2.5 md:col-span-2">
                      <span className="inline-flex rounded-full bg-light-secondary-container px-2.5 py-0.5 text-[11px] font-semibold text-light-primary">
                        Autonomous Setup
                      </span>
                      <p className="text-sm font-semibold text-light-on-surface">
                        Agents register new MCPs &amp; skills themselves
                      </p>
                      <p className="text-xs leading-relaxed text-light-on-surface-variant">
                        Just tell your agent what you need—it connects new MCP servers and saves new
                        reusable skills into Yantra automatically with zero manual JSON editing.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Agent Logos Showcase: Zed, Claude Code, Codex, VS Code, Cursor */}
        <section id="agents" className="border-b border-light-outline-variant bg-light-surface-container-low/70">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <span className="inline-flex items-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1 text-xs font-semibold text-light-on-surface shadow-sm">
                Effortless Multi-Agent Compatibility
              </span>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-light-on-surface sm:text-3xl">
                Connects to any AI agent and works effortlessly
              </h2>
              <p className="mt-2 text-sm text-light-on-surface-variant">
                One Yantra gateway seamlessly powers your favorite coding agents, editors, and
                desktop assistants—no per-client reconfiguration.
              </p>
            </div>

            <div className="mt-9 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {/* Zed */}
              <Card className="border-light-outline-variant bg-light-surface-container-lowest transition hover:-translate-y-0.5 hover:shadow-md">
                <CardContent className="flex flex-col items-center p-5 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded bg-[#084CCF]/10 text-[#084CCF] ring-1 ring-[#084CCF]/20">
                    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
                      <path
                        d="M4 5.5h15.5L8.5 18.5H20"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M4 10.5h7.5M12.5 13.5H20"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                  <span className="mt-3 text-sm font-semibold text-light-on-surface">Zed</span>
                  <span className="mt-0.5 text-xs text-light-on-surface-variant">Zed Editor</span>
                </CardContent>
              </Card>

              {/* Claude Code */}
              <Card className="border-light-outline-variant bg-light-surface-container-lowest transition hover:-translate-y-0.5 hover:shadow-md">
                <CardContent className="flex flex-col items-center p-5 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded bg-[#D97757]/10 text-[#D97757] ring-1 ring-[#D97757]/25">
                    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
                      <path
                        d="M12 2.5v19M2.5 12h19M5.3 5.3l13.4 13.4M18.7 5.3L5.3 18.7"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                  <span className="mt-3 text-sm font-semibold text-light-on-surface">Claude Code</span>
                  <span className="mt-0.5 text-xs text-light-on-surface-variant">CLI &amp; Desktop</span>
                </CardContent>
              </Card>

              {/* Codex */}
              <Card className="border-light-outline-variant bg-light-surface-container-lowest transition hover:-translate-y-0.5 hover:shadow-md">
                <CardContent className="flex flex-col items-center p-5 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded bg-success-container text-on-success-container ring-1 ring-success/30">
                    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
                      <path
                        d="M12 3a4.5 4.5 0 0 1 4.24 3 4.5 4.5 0 0 1 3.76 6.75A4.5 4.5 0 0 1 16.5 20a4.5 4.5 0 0 1-8.74-1A4.5 4.5 0 0 1 4 12.25 4.5 4.5 0 0 1 7.76 6 4.5 4.5 0 0 1 12 3Z"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M9.5 10.5 7.5 12l2 1.5M14.5 10.5l2 1.5-2 1.5"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                  <span className="mt-3 text-sm font-semibold text-light-on-surface">Codex</span>
                  <span className="mt-0.5 text-xs text-light-on-surface-variant">OpenAI Codex CLI</span>
                </CardContent>
              </Card>

              {/* VS Code */}
              <Card className="border-light-outline-variant bg-light-surface-container-lowest transition hover:-translate-y-0.5 hover:shadow-md">
                <CardContent className="flex flex-col items-center p-5 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded bg-[#007ACC]/10 text-[#007ACC] ring-1 ring-[#007ACC]/20">
                    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
                      <path
                        d="M16.8 3.2 20.5 5v14l-3.7 1.8L4 14.5l2.2-2.5 10.6 5.2V6.8L6.2 12 4 9.5l12.8-6.3Z"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                  <span className="mt-3 text-sm font-semibold text-light-on-surface">VS Code</span>
                  <span className="mt-0.5 text-xs text-light-on-surface-variant">Copilot &amp; MCP</span>
                </CardContent>
              </Card>

              {/* Cursor */}
              <Card className="col-span-2 border-light-outline-variant bg-light-surface-container-lowest transition hover:-translate-y-0.5 hover:shadow-md sm:col-span-1">
                <CardContent className="flex flex-col items-center p-5 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded bg-light-inverse-surface text-light-on-primary shadow-sm">
                    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
                      <path
                        d="M12 3 20 7.5v9L12 21l-8-4.5v-9L12 3Z"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M12 12 20 7.5M12 12v9M12 12 4 7.5"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                  <span className="mt-3 text-sm font-semibold text-light-on-surface">Cursor</span>
                  <span className="mt-0.5 text-xs text-light-on-surface-variant">Cursor IDE</span>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* Metrics Strip */}
        <section className="border-b border-light-outline-variant bg-light-surface-container-lowest">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-4">
            {METRICS.map((m) => (
              <div key={m.label} className="text-center">
                <div className="text-2xl font-bold tracking-tight text-light-primary sm:text-3xl">
                  {m.value}
                </div>
                <div className="mt-1 text-xs font-medium text-light-on-surface-variant">{m.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* 4 Strong Reasons Why Users Must Use Yantra */}
        <section id="why-yantra" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center rounded-full border border-light-outline-variant bg-light-secondary-container px-3 py-1 text-xs font-semibold text-light-primary">
              Why Yantra?
            </span>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-light-on-surface sm:text-4xl">
              4 serious reasons to run every agent through Yantra
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-light-on-surface-variant sm:text-base">
              Stop installing skill files locally and editing brittle JSON configs in five different
              IDEs. Yantra turns your entire MCP &amp; skill stack into one automated cloud gateway.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {STRONG_REASONS.map((reason) => {
              const Icon = reason.icon;
              return (
                <Card
                  key={reason.title}
                  className="border-light-outline-variant bg-light-surface-container-lowest shadow-sm transition-shadow hover:shadow-md"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded bg-light-secondary-container text-light-primary ring-1 ring-light-outline-variant">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="rounded-full bg-light-surface-container px-2.5 py-0.5 text-xs font-semibold text-light-on-surface-variant">
                        {reason.badge}
                      </span>
                    </div>
                    <CardTitle className="mt-3 text-lg font-semibold text-light-on-surface">
                      <h3>{reason.title}</h3>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="rounded border border-light-error/20 bg-light-error-container/60 p-3 text-xs leading-relaxed text-light-on-surface">
                      <span className="font-semibold text-light-on-error-container">The problem: </span>
                      {reason.pain}
                    </div>
                    <div className="rounded border border-success/20 bg-success-container/60 p-3 text-xs leading-relaxed text-light-on-surface">
                      <span className="font-semibold text-on-success-container">With Yantra: </span>
                      {reason.benefit}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* How it works + Final CTA */}
        <section className="border-t border-light-outline-variant bg-light-surface-container-low/60">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="text-center">
              <h2 className="text-2xl font-bold tracking-tight text-light-on-surface sm:text-3xl">
                Live in under 60 seconds
              </h2>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-3">
              {STEPS.map((item) => (
                <Card key={item.step} className="border-light-outline-variant bg-light-surface-container-lowest">
                  <CardHeader className="pb-2">
                    <span className="text-xs font-bold tracking-wider text-light-primary">
                      STEP {item.step}
                    </span>
                    <CardTitle className="mt-1 text-base font-semibold text-light-on-surface">
                      <h3>{item.title}</h3>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-xs leading-relaxed text-light-on-surface-variant">
                      {item.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* High-contrast final CTA */}
            <div className="mt-14 overflow-hidden rounded-3xl bg-light-inverse-surface px-6 py-12 text-center text-light-on-primary shadow-xl sm:px-12">
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-light-outline bg-light-inverse-surface px-3 py-1 text-xs font-medium text-light-inverse-primary">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Zero Local Installs &middot; Automated Agent MCP Hub
              </div>
              <h2 className="mx-auto max-w-2xl text-2xl font-bold tracking-tight sm:text-3xl">
                Ready to connect Zed, Claude Code, Codex, VS Code &amp; Cursor to one gateway?
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-light-inverse-on-surface">
                Start free with Google Sign-In. Stream skills.sh on demand and let your agents
                automatically add new MCPs and skills in seconds.
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <a
                  href={loginHref}
                  className={cn(
                    buttonVariants({ variant: "default", size: "lg" }),
                    "bg-light-primary px-6 text-sm font-semibold text-light-on-primary hover:bg-light-primary-container",
                  )}
                >
                  <Play className="mr-2 h-4 w-4" aria-hidden="true" />
                  Sign in with Google — Free
                </a>
                <Link
                  href="/pricing"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "border-light-outline bg-transparent px-6 text-sm font-medium text-light-on-primary hover:bg-light-on-surface/10",
                  )}
                >
                  <KeyRound className="mr-2 h-4 w-4" aria-hidden="true" />
                  Compare Personal &amp; Team Plans
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-light-outline-variant bg-light-surface-container-lowest py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-light-on-surface-variant sm:px-6">
          <div className="flex items-center gap-2">
            <Image
              src={logoMarkSrc}
              alt=""
              loading="lazy"
              className="h-5 w-5 object-contain"
              width={20}
              height={20}
              unoptimized
            />
            <span>
              Yantra MCP Hub &middot; Powered by <a href="https://vidhak.com">Vidhak</a>
            </span>
          </div>
          <div className="flex items-center gap-4">
            <a href="#agents" className="hover:text-light-on-surface">
              Agents
            </a>
            <a href="#why-yantra" className="hover:text-light-on-surface">
              Why Yantra
            </a>
            <Link href="/pricing" className="hover:text-light-on-surface">
              Pricing
            </Link>
            <a href={loginHref} className="hover:text-light-on-surface">
              Sign in with Google
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
