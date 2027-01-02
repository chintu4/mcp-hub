import Image from "next/image";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <Image
          src="/illustrations/adobe-logo-no-text-transparent-background.svg"
          alt="Vidhak Yantra logo"
          width={56}
          height={56}
          unoptimized
          className="mx-auto mb-4 h-14 w-14 object-contain"
        />
        <span className="mb-3 inline-flex items-center rounded-full border border-border bg-secondary px-3 py-1 font-label text-label-sm font-semibold uppercase tracking-wide text-secondary-foreground">
          Error 404
        </span>
        <h1 className="mb-2 font-headline text-2xl font-bold tracking-tight text-foreground">
          Page not found
        </h1>
        <p className="mb-6 font-body text-sm leading-relaxed text-muted-foreground">
          The page you requested doesn&apos;t exist or may have moved. Head back to the MCP Hub or
          check our pricing page.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Back to Hub
          </Link>
          <Link
            href="/pricing"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-transparent px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Pricing
          </Link>
        </div>
      </div>
    </main>
  );
}
