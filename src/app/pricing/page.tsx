import Link from "next/link";
import { Check, Layers, Mail } from "lucide-react";

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-white text-zinc-900">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold tracking-tight text-zinc-900">
                  Yantra MCP Hub
                </span>
                <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700">
                  Vidhak
                </span>
              </div>
              <p className="text-xs text-zinc-500">
                Powered by Vidhak &middot; B2C &amp; B2B MCP Gateway
              </p>
            </div>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
          >
            Back to Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            Simple, Transparent Pricing
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">
            One gateway for all your MCPs &amp; aggregators
          </h1>
          <p className="mt-3 text-base text-zinc-600">
            Connect GitHub, Composio, Zapier, databases, and custom MCP servers in seconds with encrypted credentials and OAuth 2.1.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          <div className="flex flex-col justify-between rounded-2xl border border-indigo-300 bg-white p-7 shadow-sm ring-1 ring-indigo-100">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Individual
              </p>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-4xl font-bold tracking-tight text-zinc-900">
                  ₹1
                </span>
                <span className="text-sm text-zinc-500">/ month</span>
              </div>
              <p className="mt-2 text-sm text-zinc-600">
                Just ₹1 per month for personal AI workflows, aggregators, and remote MCP tools.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-zinc-700">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-indigo-600" />
                  Unlimited MCP &amp; aggregator connections
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-indigo-600" />
                  One-click OAuth &amp; reauthorization flows
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-indigo-600" />
                  AES-GCM encrypted credential vault
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-indigo-600" />
                  Fast TiDB tool indexing &amp; search
                </li>
              </ul>
            </div>

            <Link
              href="/"
              className="mt-8 inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              Get Started for ₹1/month
            </Link>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Business
              </p>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-4xl font-bold tracking-tight text-zinc-900">
                  Custom
                </span>
              </div>
              <p className="mt-2 text-sm text-zinc-600">
                For teams and enterprises needing shared B2B workspaces, custom integrations, and dedicated support.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-zinc-700">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-indigo-600" />
                  Shared organization workspaces &amp; RBAC
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-indigo-600" />
                  Custom MCP connectors &amp; aggregator bridges
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-indigo-600" />
                  Dedicated Cloudflare &amp; TiDB deployment
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-indigo-600" />
                  Priority onboarding &amp; SLA support
                </li>
              </ul>
            </div>

            <a
              href="mailto:connect@vidhak.com?subject=Vidhak%20Yantra%20Business%20Plan"
              className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-50"
            >
              <Mail className="h-4 w-4" />
              Contact connect@vidhak.com
            </a>
          </div>
        </div>

        <p className="mt-10 text-center text-sm text-zinc-500">
          Questions or custom business requirements? Reach out at{" "}
          <a
            href="mailto:connect@vidhak.com"
            className="font-medium text-indigo-600 hover:underline"
          >
            connect@vidhak.com
          </a>
          .
        </p>
      </main>
    </div>
  );
}
