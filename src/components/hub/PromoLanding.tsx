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

      <main>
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
                <div
                  key={feature.title}
                  className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-zinc-900">{feature.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
                    {feature.description}
                  </p>
                </div>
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
                <div key={item.step} className="rounded-xl border border-zinc-200 bg-white p-5">
                  <span className="text-xs font-bold tracking-wider text-indigo-600">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-2 text-sm font-semibold text-zinc-900">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">{item.description}</p>
                </div>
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
