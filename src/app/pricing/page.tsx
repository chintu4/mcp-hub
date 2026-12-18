import { Check, Layers, Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { UpgradeButton } from "@/components/pricing/UpgradeButton";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CANONICAL_SITE_URL, getAbsoluteAssetUrl, getPricingJsonLd, SEO_DEFAULTS } from "@/lib/seo";
import { cn } from "@/lib/utils";

const pricingUrl = `${CANONICAL_SITE_URL}/pricing`;
const ogImageUrl = getAbsoluteAssetUrl(SEO_DEFAULTS.ogImagePath);

export const metadata: Metadata = {
  title: SEO_DEFAULTS.pricingTitle,
  description: SEO_DEFAULTS.pricingDescription,
  alternates: {
    canonical: pricingUrl,
  },
  openGraph: {
    type: "website",
    siteName: SEO_DEFAULTS.siteName,
    url: pricingUrl,
    title: SEO_DEFAULTS.pricingTitle,
    description: SEO_DEFAULTS.pricingDescription,
    images: [
      {
        url: ogImageUrl,
        width: SEO_DEFAULTS.ogImageWidth,
        height: SEO_DEFAULTS.ogImageHeight,
        alt: SEO_DEFAULTS.ogImageAlt,
      },
    ],
  },
  twitter: {
    card: "summary",
    title: SEO_DEFAULTS.pricingTitle,
    description: SEO_DEFAULTS.pricingDescription,
    images: [{ url: ogImageUrl, alt: SEO_DEFAULTS.ogImageAlt }],
  },
};

export default function PricingPage() {
  const pricingJsonLd = JSON.stringify(getPricingJsonLd());

  return (
    <div className="min-h-screen bg-light-background text-light-on-background">
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Static JSON-LD structured data for search crawlers
        dangerouslySetInnerHTML={{ __html: pricingJsonLd }}
      />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-light-primary focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-light-on-primary focus:shadow-md"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-30 border-b border-light-outline-variant bg-light-surface-container-lowest/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded bg-light-secondary-container text-light-primary ring-1 ring-light-outline-variant transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              aria-label="Yantra MCP Hub home"
            >
              <Layers className="h-5 w-5" aria-hidden="true" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <Link href="/" className="text-base font-semibold tracking-tight hover:underline">
                  Yantra MCP Hub
                </Link>
                <Badge
                  variant="secondary"
                  className="border-light-outline-variant bg-light-secondary-container text-[10px] uppercase tracking-wide text-light-primary"
                >
                  Vidhak
                </Badge>
              </div>
              <p className="text-xs text-light-on-surface-variant">
                Powered by{" "}
                <a href="https://vidhak.com" className="hover:underline">
                  Vidhak
                </a>{" "}
                &middot; B2C &amp; B2B MCP Gateway
              </p>
            </div>
          </div>

          <Link href="/" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Back to Dashboard
          </Link>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <Badge
            variant="secondary"
            className="border-light-outline-variant bg-light-secondary-container text-light-primary"
          >
            Simple, Transparent Pricing
          </Badge>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
            One gateway for all your MCPs &amp; aggregators
          </h1>
          <blockquote className="mt-3 text-lg font-medium italic text-light-primary">
            “Spend to grow, not just to own.”
          </blockquote>
          <p className="mt-2 text-base text-light-on-surface-variant">
            Start free with basic limits, or unlock unlimited MCPs and aggregators for just
            ₹1/month.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          <Card className="flex flex-col justify-between">
            <div>
              <CardHeader>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-light-on-surface-variant">
                  Starter
                </h2>
                <CardTitle className="mt-2 flex items-baseline gap-1.5 text-4xl font-bold tracking-tight">
                  <span>Free</span>
                </CardTitle>
                <CardDescription className="pt-1">
                  Try Yantra MCP Hub with certain usage limits only.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3 text-sm text-light-on-surface">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-light-primary" aria-hidden="true" />
                    Up to 2 connected MCP servers
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-light-primary" aria-hidden="true" />
                    Limited monthly tool calls
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-light-primary" aria-hidden="true" />
                    AES-GCM encrypted credential vault
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-light-primary" aria-hidden="true" />
                    Standard OAuth 2.1 access
                  </li>
                </ul>
              </CardContent>
            </div>
            <CardFooter>
              <Link
                href="/"
                className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full")}
              >
                Start Free (Limited)
              </Link>
            </CardFooter>
          </Card>

          <Card className="flex flex-col justify-between border-light-outline-variant ring-1 ring-light-outline-variant">
            <div>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-light-primary">
                    Individual
                  </h2>
                  <Badge
                    variant="secondary"
                    className="border-light-outline-variant bg-light-secondary-container text-[10px] text-light-primary"
                  >
                    Best Value
                  </Badge>
                </div>
                <CardTitle className="mt-2 flex items-baseline gap-1.5 text-4xl font-bold tracking-tight">
                  <span>₹1</span>
                  <span className="text-sm font-normal text-light-on-surface-variant">/ month</span>
                </CardTitle>
                <CardDescription className="pt-1">
                  Just ₹1 per month for personal AI workflows, aggregators, and remote MCP tools.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3 text-sm text-light-on-surface">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-light-primary" aria-hidden="true" />
                    Unlimited MCP &amp; aggregator connections
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-light-primary" aria-hidden="true" />
                    One-click OAuth &amp; reauthorization flows
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-light-primary" aria-hidden="true" />
                    AES-GCM encrypted credential vault
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-light-primary" aria-hidden="true" />
                    Fast TiDB tool indexing &amp; search
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-light-primary" aria-hidden="true" />
                    Dedicated customer support — requests accepted immediately
                  </li>
                </ul>
              </CardContent>
            </div>
            <CardFooter>
              <UpgradeButton />
            </CardFooter>
          </Card>

          <Card className="flex flex-col justify-between">
            <div>
              <CardHeader>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-light-primary">
                  Business
                </h2>
                <CardTitle className="mt-2 text-4xl font-bold tracking-tight">Custom</CardTitle>
                <CardDescription className="pt-1">
                  For teams and enterprises needing shared B2B workspaces, custom integrations, and
                  dedicated support.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3 text-sm text-light-on-surface">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-light-primary" aria-hidden="true" />
                    Shared organization workspaces &amp; RBAC
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-light-primary" aria-hidden="true" />
                    Custom MCP connectors &amp; aggregator bridges
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-light-primary" aria-hidden="true" />
                    Dedicated Cloudflare &amp; TiDB deployment
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-light-primary" aria-hidden="true" />
                    Priority onboarding &amp; SLA support
                  </li>
                </ul>
              </CardContent>
            </div>
            <CardFooter>
              <a
                href="mailto:connect@vidhak.com?subject=Vidhak%20Yantra%20Business%20Plan"
                className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full")}
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                Contact connect@vidhak.com
              </a>
            </CardFooter>
          </Card>
        </div>

        <p className="mt-10 text-center text-sm text-light-on-surface-variant">
          Questions or custom business requirements? Reach out at{" "}
          <a
            href="mailto:connect@vidhak.com"
            className="font-medium text-light-primary hover:underline"
          >
            connect@vidhak.com
          </a>
          .
        </p>
      </main>
    </div>
  );
}
