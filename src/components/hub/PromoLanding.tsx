"use client";

import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Layers,
  Lock,
  Play,
  Plug,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface PromoLandingProps {
  apiBase: string;
  returnToPath: string;
}

type PreviewTab = "config" | "integrations" | "skills";

const STRONG_REASONS = [
  {
    icon: Plug,
    badge: "01 · End Config Chaos",
    title: "One URL replaces 15 fragile JSON configs",
    pain: "You copy-paste tokens and server blocks separately into Claude, Cursor, VS Code, and Zed—and update all of them whenever a key rotates.",
    benefit:
      "Paste one Streamable HTTP endpoint once. Connect GitHub, Blogger, Forms, or custom MCPs in Yantra and every AI client gets them instantly.",
  },
  {
    icon: Zap,
    badge: "02 · Zero Token Waste",
    title: "Index 2,000+ tools without bloating context",
    pain: "Wiring 15+ MCP servers directly dumps hundreds of schemas into every prompt, burning tokens and confusing your model.",
    benefit:
      "Tools are indexed on the edge and discovered on demand—your agent searches and loads only the exact schema needed for the current task.",
  },
  {
    icon: KeyRound,
    badge: "03 · Self-Healing Auth",
    title: "Skip local stdio crashes & expired OAuth tokens",
    pain: "Local npx bridges break across Node versions, and OAuth tokens silently expire mid-workflow with cryptic 401 errors.",
    benefit:
      "One-click Google & GitHub OAuth, AES-GCM encrypted storage, and automatic token refresh running on Cloudflare Edge.",
  },
  {
    icon: Sparkles,
    badge: "04 · Reusable Playbooks",
    title: "Attach skills.sh playbooks directly to tools",
    pain: "You re-explain your coding standards, formatting rules, and multi-step tool workflows at the start of every single chat.",
    benefit:
      "Import community SKILL.md playbooks from skills.sh or write your own—bound directly to MCP tools so agents follow your rules automatically.",
  },
];

const METRICS = [
  { value: "1 URL", label: "For Claude, Cursor, VS Code & Zed" },
  { value: "1,140+", label: "Official MCP Registry servers" },
  { value: "AES-GCM", label: "Encrypted credential vault" },
  { value: "Edge", label: "Cloudflare Workers global routing" },
];

const PREVIEW_INTEGRATIONS = [
  { name: "GitHub MCP", auth: "1-Click OAuth", tone: "emerald", detail: "Repos, PRs & Actions" },
  { name: "Google Blogger", auth: "1-Click OAuth", tone: "emerald", detail: "Drafts & Publishing" },
  { name: "Google Forms", auth: "1-Click OAuth", tone: "emerald", detail: "Forms & Responses" },
  { name: "Composio MCP", auth: "250+ Apps", tone: "indigo", detail: "Gmail, Slack, Drive" },
  { name: "Tavily & Exa", auth: "Search", tone: "amber", detail: "Live Web Research" },
  { name: "Custom / SSE", auth: "Any URL", tone: "violet", detail: "Vercel & CF Workers" },
] as const;

const STEPS = [
  {
    step: "01",
    title: "Sign in with Google",
    description:
      "Unlock your personal or B2B organization workspace with encrypted cloud sync in under 10 seconds.",
  },
  {
    step: "02",
    title: "Connect Apps & Skills",
    description:
      "Enable built-in OAuth integrations, pick from 1,140+ registry servers, or import SKILL.md playbooks from skills.sh.",
  },
  {
    step: "03",
    title: "Paste 1 URL in Your AI Client",
    description:
      "Add your Yantra MCP endpoint to Claude, Cursor, VS Code, or Zed—every tool and skill works immediately.",
  },
];

export default function PromoLanding({ apiBase, returnToPath }: PromoLandingProps) {
  const loginHref = `${apiBase}/oauth/google/login?return_to=${encodeURIComponent(returnToPath)}`;
  const mcpPath = `${apiBase.replace(/\/api$/, "")}/mcp`;
  const [gatewayUrl, setGatewayUrl] = useState(mcpPath);
  const [activeTab, setActiveTab] = useState<PreviewTab>("config");
  const [copiedKey, setCopiedKey] = useState<"url" | "snippet" | null>(null);

  useEffect(() => {
    setGatewayUrl(`${window.location.origin}${mcpPath}`);
  }, [mcpPath]);

  const mcpSnippet = JSON.stringify(
    { mcpServers: { yantra: { url: gatewayUrl } } },
    null,
    2,
  );

  const handleCopy = async (text: string, key: "url" | "snippet") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard permission errors in restricted contexts
    }
  };

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-indigo-600 focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-md"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold tracking-tight text-zinc-900">
                  Yantra MCP Hub
                </span>
                <Badge
                  variant="secondary"
                  className="border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] uppercase tracking-wide text-indigo-700"
                >
                  Vidhak
                </Badge>
              </div>
              <p className="text-xs text-zinc-500">
                Unified MCP Gateway &amp; Agent Skills &middot; Cloudflare Edge
              </p>
            </div>
          </div>

          <nav aria-label="Landing navigation" className="flex items-center gap-2">
            <a
              href="#why-yantra"
              className="hidden rounded-md px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 sm:inline-flex"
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
                "bg-indigo-600 text-xs text-white hover:bg-indigo-700",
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
        <section className="relative overflow-hidden border-b border-zinc-200 bg-[radial-gradient(ellipse_at_top,_rgba(79,70,229,0.12),_transparent_60%)]">
          <div className="mx-auto max-w-6xl px-4 pb-16 pt-16 text-center sm:px-6 sm:pb-24 sm:pt-24">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/90 px-3.5 py-1 text-xs font-medium text-indigo-700 shadow-sm">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              One Gateway URL &middot; 1,140+ MCP Servers &middot; Built-in skills.sh
            </div>

            <h1 className="mx-auto max-w-4xl text-4xl font-bold tracking-tight text-zinc-950 sm:text-6xl sm:leading-[1.08]">
              Stop Juggling MCP Configs.{" "}
              <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 bg-clip-text text-transparent">
                Connect Once, Run Everywhere.
              </span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-zinc-600 sm:text-lg">
              Yantra unifies all your remote MCP servers, 1-click OAuth integrations, and reusable
              AI skills behind a single Streamable HTTP endpoint—so Claude, Cursor, VS Code, and Zed
              stay fast, synced, and free of context bloat.
            </p>

            {/* CTAs */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <a
                href={loginHref}
                className={cn(
                  buttonVariants({ variant: "default", size: "lg" }),
                  "bg-indigo-600 px-6 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-700",
                )}
              >
                <Lock className="mr-2 h-4 w-4" aria-hidden="true" />
                Get Started Free with Google
              </a>
              <a
                href="#why-yantra"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "border-zinc-300 bg-white px-6 text-sm font-medium text-zinc-800 hover:bg-zinc-50",
                )}
              >
                See 4 Reasons Why Yantra
              </a>
            </div>

            {/* Copyable Gateway Pill */}
            <div className="mx-auto mt-6 inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 shadow-sm">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                Gateway:
              </span>
              <code className="truncate font-mono text-xs font-medium text-indigo-700">
                {gatewayUrl}
              </code>
              <button
                type="button"
                onClick={() => handleCopy(gatewayUrl, "url")}
                className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100"
              >
                {copiedKey === "url" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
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

            {/* Interactive Tabbed Product Preview */}
            <div className="mx-auto mt-12 max-w-4xl overflow-hidden rounded-2xl border border-zinc-200 bg-white text-left shadow-xl shadow-zinc-900/5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50/80 px-4 py-3 sm:px-5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400" aria-hidden="true" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" aria-hidden="true" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" aria-hidden="true" />
                  <span className="ml-2 text-xs font-semibold text-zinc-700">
                    Yantra Live Gateway Preview
                  </span>
                </div>
                <div role="tablist" aria-label="Product preview tabs" className="flex gap-1">
                  {(
                    [
                      { id: "config", label: "1-Line mcp.json" },
                      { id: "integrations", label: "Built-in OAuth" },
                      { id: "skills", label: "Agent Skills" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        "rounded-lg px-3 py-1.5 text-xs font-medium transition",
                        activeTab === tab.id
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900",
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
                        <span className="text-xs font-medium text-zinc-500">
                          Paste once in Claude, Cursor, VS Code, or Zed
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(mcpSnippet, "snippet")}
                          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                        >
                          {copiedKey === "snippet" ? "Copied!" : "Copy JSON"}
                        </button>
                      </div>
                      <pre className="overflow-x-auto rounded-xl bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-indigo-200">
                        <code>{mcpSnippet}</code>
                      </pre>
                    </div>
                    <div className="space-y-3 md:col-span-2">
                      <p className="text-sm font-semibold text-zinc-900">
                        Zero local servers to maintain
                      </p>
                      <ul className="space-y-2 text-xs text-zinc-600">
                        <li className="flex items-start gap-2">
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                            aria-hidden="true"
                          />
                          No npx crashes or local Node dependencies
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                            aria-hidden="true"
                          />
                          Add or revoke servers from one browser tab
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                            aria-hidden="true"
                          />
                          Synced across laptop, desktop &amp; cloud agents
                        </li>
                      </ul>
                    </div>
                  </div>
                )}

                {activeTab === "integrations" && (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {PREVIEW_INTEGRATIONS.map((item) => (
                      <div
                        key={item.name}
                        className="rounded-xl border border-zinc-200 bg-zinc-50/50 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-zinc-900">{item.name}</span>
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[11px] font-medium",
                              item.tone === "emerald" && "bg-emerald-50 text-emerald-700",
                              item.tone === "indigo" && "bg-indigo-50 text-indigo-700",
                              item.tone === "amber" && "bg-amber-50 text-amber-800",
                              item.tone === "violet" && "bg-violet-50 text-violet-700",
                            )}
                          >
                            {item.auth}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-zinc-500">{item.detail}</p>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === "skills" && (
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-zinc-900">
                          react-best-practices
                        </span>
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                          skills.sh · high
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                        Automatically loaded whenever your agent calls GitHub PR or code tools—zero
                        copy-pasting guidelines into prompts.
                      </p>
                    </div>
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-zinc-900">
                          seo-blog-publisher
                        </span>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Attached → Blogger MCP
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                        Custom plain-English playbook that drafts HTML, checks headings, and
                        publishes directly to Google Blogger in one command.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Metrics Strip */}
        <section className="border-b border-zinc-200 bg-zinc-50/70">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-4">
            {METRICS.map((m) => (
              <div key={m.label} className="text-center">
                <div className="text-2xl font-bold tracking-tight text-indigo-600 sm:text-3xl">
                  {m.value}
                </div>
                <div className="mt-1 text-xs font-medium text-zinc-600">{m.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* 4 Strong Reasons Why Users Must Use Yantra */}
        <section id="why-yantra" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              Why Yantra?
            </span>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
              4 reasons serious AI builders switch to Yantra
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-600 sm:text-base">
              Wiring MCP servers one by one slows you down and burns context tokens. Yantra turns
              scattered tools into one fast, secure control plane.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {STRONG_REASONS.map((reason) => {
              const Icon = reason.icon;
              return (
                <Card
                  key={reason.title}
                  className="border-zinc-200 bg-white shadow-sm transition-shadow hover:shadow-md"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-600">
                        {reason.badge}
                      </span>
                    </div>
                    <CardTitle className="mt-3 text-lg font-semibold text-zinc-950">
                      {reason.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="rounded-lg border border-rose-100 bg-rose-50/50 p-3 text-xs leading-relaxed text-zinc-700">
                      <span className="font-semibold text-rose-700">The problem: </span>
                      {reason.pain}
                    </div>
                    <div className="rounded-lg border border-emerald-100 bg-emerald-50/50 p-3 text-xs leading-relaxed text-zinc-800">
                      <span className="font-semibold text-emerald-700">With Yantra: </span>
                      {reason.benefit}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Agent-Friendly Clients & skills.sh */}
        <section className="border-y border-zinc-200 bg-zinc-50/60">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-bold tracking-tight text-zinc-900">
                Works with every MCP-compatible AI client
              </h2>
              <p className="mt-2 text-sm text-zinc-600">
                Connect once to unlock your tools and{" "}
                <span className="font-semibold text-indigo-600">skills.sh</span> playbooks across
                every IDE and desktop assistant.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Card className="border-zinc-200 bg-white">
                <CardContent className="flex flex-col items-center p-5 text-center">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200">
                    <Terminal className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="mt-3 text-sm font-semibold text-zinc-900">Claude</span>
                  <span className="mt-0.5 text-xs text-zinc-500">Desktop &amp; Code</span>
                </CardContent>
              </Card>
              <Card className="border-zinc-200 bg-white">
                <CardContent className="flex flex-col items-center p-5 text-center">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200">
                    <Zap className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="mt-3 text-sm font-semibold text-zinc-900">Zed</span>
                  <span className="mt-0.5 text-xs text-zinc-500">Zed Editor</span>
                </CardContent>
              </Card>
              <Card className="border-zinc-200 bg-white">
                <CardContent className="flex flex-col items-center p-5 text-center">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-200">
                    <Plug className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="mt-3 text-sm font-semibold text-zinc-900">VS Code</span>
                  <span className="mt-0.5 text-xs text-zinc-500">Copilot &amp; MCP</span>
                </CardContent>
              </Card>
              <Card className="border-zinc-200 bg-white">
                <CardContent className="flex flex-col items-center p-5 text-center">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-100 text-zinc-900 ring-1 ring-zinc-300">
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="mt-3 text-sm font-semibold text-zinc-900">Cursor</span>
                  <span className="mt-0.5 text-xs text-zinc-500">Cursor IDE</span>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* How it works + Final CTA */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">
              Live in under 60 seconds
            </h2>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            {STEPS.map((item) => (
              <Card key={item.step} className="border-zinc-200 bg-white">
                <CardHeader className="pb-2">
                  <span className="text-xs font-bold tracking-wider text-indigo-600">
                    STEP {item.step}
                  </span>
                  <CardTitle className="mt-1 text-base font-semibold text-zinc-900">
                    {item.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-xs leading-relaxed text-zinc-600">
                    {item.description}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* High-contrast final CTA */}
          <div className="mt-14 overflow-hidden rounded-3xl bg-zinc-950 px-6 py-12 text-center text-white shadow-xl sm:px-12">
            <h2 className="mx-auto max-w-2xl text-2xl font-bold tracking-tight sm:text-3xl">
              Ready to give your AI agents one clean gateway?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-zinc-300">
              Start free with Google Sign-In. Connect GitHub, Blogger, Forms, Composio, and your
              favorite skills.sh playbooks in minutes.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <a
                href={loginHref}
                className={cn(
                  buttonVariants({ variant: "default", size: "lg" }),
                  "bg-indigo-500 px-6 text-sm font-semibold text-white hover:bg-indigo-400",
                )}
              >
                <Play className="mr-2 h-4 w-4" aria-hidden="true" />
                Sign in with Google — Free
              </a>
              <Link
                href="/pricing"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "border-zinc-700 bg-transparent px-6 text-sm font-medium text-white hover:bg-zinc-900",
                )}
              >
                Compare Personal &amp; Team Plans
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-zinc-500 sm:px-6">
          <span>Yantra MCP Hub &middot; Powered by Vidhak</span>
          <div className="flex items-center gap-4">
            <a href="#why-yantra" className="hover:text-zinc-900">
              Why Yantra
            </a>
            <Link href="/pricing" className="hover:text-zinc-900">
              Pricing
            </Link>
            <a href={loginHref} className="hover:text-zinc-900">
              Sign in
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
