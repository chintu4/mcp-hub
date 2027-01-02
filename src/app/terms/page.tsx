import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service · Vidhak Yantra MCP Hub",
  description:
    "Terms of Service governing the use of Vidhak Yantra MCP Hub, connected MCP servers, and paid plans.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-light-surface-container-lowest text-light-on-surface">
      <header className="border-b border-light-outline-variant bg-light-surface-container-lowest">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-6 py-3.5">
          <Link href="/" className="flex items-center gap-2.5 text-sm font-semibold">
            <picture>
              <source srcSet="/logo-mark-72.webp" type="image/webp" />
              <img
                src="/logo-mark.png"
                alt="Vidhak Yantra logo"
                width={28}
                height={28}
                className="h-7 w-7 object-contain"
              />
            </picture>
            <span>
              Yantra{" "}
              <span className="text-xs font-medium text-light-on-surface-variant">by Vidhak</span>
            </span>
          </Link>
          <nav className="flex items-center gap-4 text-xs font-medium text-light-on-surface-variant">
            <Link href="/" className="hover:text-light-on-surface">
              Home
            </Link>
            <Link href="/pricing" className="hover:text-light-on-surface">
              Pricing
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-12 text-sm leading-relaxed text-light-on-surface-variant">
        <h1 className="text-3xl font-bold tracking-tight text-light-on-surface">
          Terms of Service
        </h1>
        <p className="mt-2 text-xs text-light-on-surface-variant">
          Effective date: January 2, 2027 &middot; Vidhak Yantra MCP Hub
        </p>

        <p className="mt-6">
          By accessing or using{" "}
          <strong className="font-semibold text-light-on-surface">Vidhak Yantra MCP Hub</strong>,
          you agree to these Terms of Service. If you do not agree, please do not use the service.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-light-on-surface">1. The Service</h2>
        <p className="mt-3">
          Yantra MCP Hub provides a hosted Streamable HTTP gateway for connecting, managing, and
          invoking remote Model Context Protocol (MCP) servers and on-demand agent skills from
          compatible AI clients.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-light-on-surface">
          2. Accounts &amp; Security
        </h2>
        <p className="mt-3">
          You are responsible for keeping your Google account and any Yantra API tokens secure. You
          can revoke issued tokens anytime in the dashboard.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-light-on-surface">3. Acceptable Use</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5">
          <li>
            Comply with all laws and the terms of every connected third-party MCP or Google API.
          </li>
          <li>Do not probe, overload, bypass auth, or target internal or third-party networks.</li>
        </ul>

        <h2 className="mt-8 text-lg font-semibold text-light-on-surface">4. Plans &amp; Billing</h2>
        <p className="mt-3">
          Yantra offers a free Starter plan, an Individual plan (&#8377;1/month), and custom
          Business plans as listed on{" "}
          <Link href="/pricing" className="text-light-primary underline">
            Pricing
          </Link>
          .
        </p>

        <h2 className="mt-8 text-lg font-semibold text-light-on-surface">
          5. Third-Party Services
        </h2>
        <p className="mt-3">
          Connected MCP servers, Google APIs, and public skills from skills.sh are governed by their
          own terms and privacy policies. Vidhak is not responsible for third-party availability or
          AI client outputs.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-light-on-surface">
          6. Disclaimer &amp; Liability
        </h2>
        <p className="mt-3">
          The service is provided &ldquo;as is&rdquo; without warranties of any kind. To the maximum
          extent permitted by law, Vidhak is not liable for indirect, incidental, or consequential
          damages arising from your use of Yantra.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-light-on-surface">7. Contact</h2>
        <p className="mt-3">
          Questions? Email{" "}
          <a href="mailto:connect@vidhak.com" className="text-light-primary underline">
            connect@vidhak.com
          </a>
          .
        </p>
      </main>

      <footer className="border-t border-light-outline-variant py-5 text-xs text-light-on-surface-variant">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-6">
          <span>Yantra MCP Hub &middot; Vidhak</span>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-light-on-surface">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-light-on-surface">
              Terms
            </Link>
            <a href="mailto:connect@vidhak.com" className="hover:text-light-on-surface">
              connect@vidhak.com
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
