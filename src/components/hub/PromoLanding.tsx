"use client";

import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Layers,
  Lock,
  Play,
  Plug,
  ShieldCheck,
  Sparkles,
  Terminal,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface PromoLandingProps {
  apiBase: string;
  returnToPath: string;
}

const FEATURES = [
  {
    icon: Plug,
    title: "Unified MCP Gateway",
    description:
      "Connect Streamable HTTP and SSE Model Context Protocol servers with Bearer, OAuth, or custom header authentication.",
  },
  {
    icon: Terminal,
    title: "Interactive Tool Inspector",
    description:
      "Browse tools, resources, and prompts across every connected server and execute them live from your browser.",
  },
  {
    icon: Sparkles,
    title: "Agent Skills & Directory",
    description:
      "Manage reusable agent skills, attach them to specific MCP tools, and discover new skills from the directory.",
  },
  {
    icon: Building2,
    title: "B2B Workspaces & Audit Logs",
    description:
      "Switch between Personal (B2C) and organization workspaces with role-based access, API keys, and observability.",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Authenticate",
    description: "Sign in with your Google account to unlock your personal or team MCP workspace.",
  },
  {
    step: "02",
    title: "Connect MCP Servers",
    description: "Pick from the curated catalog or add any custom Streamable HTTP / SSE endpoint.",
  },
  {
    step: "03",
    title: "Inspect & Run",
    description:
      "Test tools, attach agent skills, and monitor executions with built-in observability.",
  },
];

export default function PromoLanding({ apiBase, returnToPath }: PromoLandingProps) {
  const loginHref = `${apiBase}/oauth/google/login?return_to=${encodeURIComponent(returnToPath)}`;

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-indigo-600 focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-md"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200">
              <Layers className="h-5 w-5" />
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
                Powered by Vidhak &middot; B2C &amp; B2B MCP Gateway
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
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
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-zinc-200 bg-gradient-to-b from-indigo-50/60 via-white to-white">
          <div className="mx-auto max-w-5xl px-4 py-20 text-center sm:px-6 sm:py-28">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-medium text-indigo-700">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              B2C &amp; B2B Model Context Protocol Gateway
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-zinc-900 sm:text-5xl">
              One Gateway for All Your <span className="text-indigo-600">MCP Servers</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base text-zinc-600 sm:text-lg">
              Connect, inspect, and run tools across every Model Context Protocol server from a
              single workspace. Built for individual developers and teams with skills, org
              workspaces, and audit observability.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <a
                href={loginHref}
                className={cn(
                  buttonVariants({ variant: "default", size: "lg" }),
                  "bg-indigo-600 px-6 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700",
                )}
              >
                <Lock className="mr-2 h-4 w-4" aria-hidden="true" />
                Sign in to Open Dashboard
              </a>
              <Link
                href="/pricing"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "px-6 text-sm font-medium",
                )}
              >
                View Pricing
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-zinc-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Streamable HTTP &amp; SSE
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Curated MCP Catalog
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Personal &amp; Team Workspaces
              </span>
            </div>

            {/* Product Preview */}
            <div className="mx-auto mt-12 max-w-3xl rounded-2xl border border-zinc-200 bg-white p-4 text-left shadow-lg sm:p-6">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                <span className="text-xs font-semibold text-zinc-700">
                  MCP Server Workspace Preview
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                  3 Connected
                </span>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-zinc-200 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-900">Context7 Docs</span>
                    <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-700">
                      No Auth
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">streamable-http &middot; 2 tools</p>
                </div>
                <div className="rounded-xl border border-zinc-200 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-900">GitHub MCP</span>
                    <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-800">
                      Bearer / API Key
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">streamable-http &middot; 18 tools</p>
                </div>
                <div className="rounded-xl border border-zinc-200 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-900">Enterprise Proxy</span>
                    <span className="rounded border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-xs font-medium text-violet-700">
                      Custom Headers
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">sse &middot; 9 tools</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Agent-Friendly Clients & skills.sh */}
        <section className="border-b border-zinc-200 bg-zinc-50/50">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">
                Any agent-friendly MCPs at your fingertips
              </h2>
              <p className="mt-2 text-sm text-zinc-600">
                Connect one MCP to access all{" "}
                <span className="font-medium text-indigo-600">skills.sh</span> skills—or create and
                reuse your own skills across every AI client.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Card className="border-zinc-200 bg-white">
                <CardContent className="flex flex-col items-center p-5 text-center">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200">
                    <svg
                      viewBox="0 0 24 24"
                      className="h-6 w-6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" />
                    </svg>
                  </div>
                  <span className="mt-3 text-sm font-semibold text-zinc-900">Claude</span>
                  <span className="mt-0.5 text-xs text-zinc-500">Desktop &amp; Code</span>
                </CardContent>
              </Card>

              <Card className="border-zinc-200 bg-white">
                <CardContent className="flex flex-col items-center p-5 text-center">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200">
                    <svg
                      viewBox="0 0 24 24"
                      className="h-6 w-6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M5 6h14L5 18h14" />
                    </svg>
                  </div>
                  <span className="mt-3 text-sm font-semibold text-zinc-900">Zed</span>
                  <span className="mt-0.5 text-xs text-zinc-500">Zed Editor</span>
                </CardContent>
              </Card>

              <Card className="border-zinc-200 bg-white">
                <CardContent className="flex flex-col items-center p-5 text-center">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-200">
                    <svg
                      viewBox="0 0 24 24"
                      className="h-6 w-6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M16.5 3.5L20 5.2v13.6l-3.5 1.7L4 14.5l2.5-2.5L16.5 17V7L6.5 12 4 9.5l12.5-6z" />
                    </svg>
                  </div>
                  <span className="mt-3 text-sm font-semibold text-zinc-900">VS Code</span>
                  <span className="mt-0.5 text-xs text-zinc-500">Copilot &amp; MCP</span>
                </CardContent>
              </Card>

              <Card className="border-zinc-200 bg-white">
                <CardContent className="flex flex-col items-center p-5 text-center">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-100 text-zinc-900 ring-1 ring-zinc-300">
                    <svg
                      viewBox="0 0 24 24"
                      className="h-6 w-6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
                      <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
                    </svg>
                  </div>
                  <span className="mt-3 text-sm font-semibold text-zinc-900">Cursor</span>
                  <span className="mt-0.5 text-xs text-zinc-500">Cursor IDE</span>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="text-center">
            <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">
              Everything you need to work with MCP
            </h2>
            <p className="mt-2 text-sm text-zinc-600">
              Sign in to access the full interactive dashboard, server catalog, and skill runner.
            </p>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card
                  key={feature.title}
                  className="border-zinc-200 bg-white shadow-sm transition-shadow hover:shadow-md"
                >
                  <CardHeader className="pb-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <CardTitle className="mt-3 text-sm font-semibold text-zinc-900">
                      {feature.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-xs leading-relaxed text-zinc-600">
                      {feature.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* How it works */}
        <section className="border-t border-zinc-200 bg-zinc-50/70">
          <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
            <div className="text-center">
              <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">
                Get started in three steps
              </h2>
            </div>
            <div className="mt-10 grid gap-6 sm:grid-cols-3">
              {STEPS.map((item) => (
                <Card key={item.step} className="border-zinc-200 bg-white">
                  <CardHeader className="pb-2">
                    <span className="text-xs font-bold tracking-wider text-indigo-600">
                      STEP {item.step}
                    </span>
                    <CardTitle className="mt-1 text-sm font-semibold text-zinc-900">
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
            <div className="mt-10 text-center">
              <a
                href={loginHref}
                className={cn(
                  buttonVariants({ variant: "default", size: "default" }),
                  "bg-indigo-600 text-xs font-semibold text-white hover:bg-indigo-700",
                )}
              >
                <Play className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Sign in with Google
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-zinc-500 sm:px-6">
          <span>Yantra MCP Hub &middot; Powered by Vidhak</span>
          <div className="flex items-center gap-4">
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
