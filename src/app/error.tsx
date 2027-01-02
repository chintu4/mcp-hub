"use client";

import * as Sentry from "@sentry/nextjs";
import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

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
        <span className="mb-3 inline-flex items-center rounded-full border border-destructive/30 bg-destructive/10 px-3 py-1 font-label text-label-sm font-semibold uppercase tracking-wide text-destructive">
          Error 500
        </span>
        <h1 className="mb-2 font-headline text-2xl font-bold tracking-tight text-foreground">
          Something went wrong
        </h1>
        <p className="mb-4 font-body text-sm leading-relaxed text-muted-foreground">
          An unexpected error occurred while rendering this page. Please try again or return to the
          home page.
        </p>
        {error.digest ? (
          <p className="mb-6 font-mono text-xs text-muted-foreground">
            Reference ID: {error.digest}
          </p>
        ) : (
          <div className="mb-6" />
        )}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-transparent px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Back to Hub
          </Link>
        </div>
      </div>
    </main>
  );
}
