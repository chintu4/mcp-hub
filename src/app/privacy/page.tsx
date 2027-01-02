import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy · Vidhak Yantra MCP Hub",
  description:
    "How Vidhak Yantra MCP Hub accesses, uses, encrypts, stores, and protects Google user data and connected MCP credentials.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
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
        <h1 className="text-3xl font-bold tracking-tight text-light-on-surface">Privacy Policy</h1>
        <p className="mt-2 text-xs text-light-on-surface-variant">
          Effective date: January 2, 2027 &middot; Vidhak Yantra MCP Hub
        </p>

        <p className="mt-6">
          Vidhak (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;us&rdquo;) operates the{" "}
          <strong className="font-semibold text-light-on-surface">Yantra MCP Hub</strong>. This
          Privacy Policy explains how we collect, use, store, and protect information when you sign
          in and connect Model Context Protocol (MCP) servers.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-light-on-surface">
          1. Information We Collect
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5">
          <li>
            <strong className="text-light-on-surface">Google Sign-In profile:</strong> We request{" "}
            <code className="font-mono text-xs">openid</code>,{" "}
            <code className="font-mono text-xs">email</code>, and{" "}
            <code className="font-mono text-xs">profile</code> to identify your account.
          </li>
          <li>
            <strong className="text-light-on-surface">Connected credentials:</strong> Only when you
            explicitly connect a third-party MCP server or Google service (Gmail, Calendar, Sheets,
            Docs, Forms, Slides, Apps Script, Blogger, or GitHub), we store the OAuth tokens or API
            keys you authorize so Yantra can proxy your tool calls.
          </li>
          <li>
            <strong className="text-light-on-surface">Workspace data:</strong> MCP server configs,
            tool indexes, custom skills, and Env files you save in the dashboard.
          </li>
          <li>
            <strong className="text-light-on-surface">Operational metadata:</strong> Basic request
            and error logs without plaintext credential values.
          </li>
        </ul>

        <h2 className="mt-8 text-lg font-semibold text-light-on-surface">
          2. How We Use Information
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5">
          <li>Authenticate your session and isolate workspace data to your account.</li>
          <li>Forward MCP tool calls only to servers you configure and authorize.</li>
          <li>Refresh OAuth tokens automatically so connected AI clients keep working.</li>
          <li>Stream public skill instructions from skills.sh on demand without local installs.</li>
        </ul>

        <div className="mt-6 rounded-xl border border-light-outline-variant bg-light-surface-container-low p-4 text-light-on-surface">
          <strong>Google API Services User Data Policy &mdash; Limited Use:</strong> Yantra MCP
          Hub&rsquo;s use and transfer to any other app of information received from Google APIs
          will adhere to the{" "}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            className="text-light-primary underline"
          >
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements.
        </div>

        <h2 className="mt-8 text-lg font-semibold text-light-on-surface">
          3. Storage, Encryption &amp; Security
        </h2>
        <p className="mt-3">
          Connected OAuth tokens, API keys, and saved Env file contents are encrypted at rest with{" "}
          <strong className="text-light-on-surface">AES-256-GCM</strong> in TiDB Cloud and scoped to
          your account. Session cookies use <code className="font-mono text-xs">HttpOnly</code>,{" "}
          <code className="font-mono text-xs">Secure</code>, and{" "}
          <code className="font-mono text-xs">SameSite=Lax</code>.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-light-on-surface">4. Data Sharing</h2>
        <p className="mt-3">
          We do not sell your personal or Google user data or use it for advertising. Data is sent
          only to the MCP servers and Google APIs you authorize and the hosting providers needed to
          operate the service (Cloudflare and TiDB Cloud).
        </p>

        <h2 className="mt-8 text-lg font-semibold text-light-on-surface">
          5. Retention, Revocation &amp; Deletion
        </h2>
        <p className="mt-3">
          Disconnect any MCP server or delete Env files inside the dashboard anytime, revoke Google
          access at{" "}
          <a
            href="https://myaccount.google.com/permissions"
            className="text-light-primary underline"
          >
            myaccount.google.com/permissions
          </a>
          , or email{" "}
          <a href="mailto:connect@vidhak.com" className="text-light-primary underline">
            connect@vidhak.com
          </a>{" "}
          to request full account deletion.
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
