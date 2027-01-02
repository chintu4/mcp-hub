"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({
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
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>500 — Server Error | Vidhak Yantra</title>
        <style>{`
          :root {
            color-scheme: light dark;
            --bg: #ffffff;
            --card: #fafafa;
            --border: #e4e4e7;
            --text: #09090b;
            --muted: #52525b;
            --accent: #4f46e5;
            --badge-bg: #fff1f2;
            --badge-text: #be123c;
            --badge-border: #fecdd3;
          }
          @media (prefers-color-scheme: dark) {
            :root {
              --bg: #0b0b0f;
              --card: #14141a;
              --border: #2b2b33;
              --text: #fafafa;
              --muted: #bcbcc4;
              --accent: #4f46e5;
              --badge-bg: #2a1119;
              --badge-text: #fda4af;
              --badge-border: #7f2d3f;
            }
          }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 24px;
            background: var(--bg);
            color: var(--text);
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
          }
          main {
            width: 100%;
            max-width: 480px;
            background: var(--card);
            border: 1px solid var(--border);
            border-radius: 16px;
            padding: 36px 28px;
            text-align: center;
          }
          .code {
            display: inline-block;
            padding: 4px 12px;
            border-radius: 9999px;
            background: var(--badge-bg);
            color: var(--badge-text);
            border: 1px solid var(--badge-border);
            font-size: 12px;
            font-weight: 700;
            letter-spacing: 0.04em;
            margin-bottom: 14px;
          }
          h1 { font-size: 24px; font-weight: 700; margin-bottom: 10px; }
          p { font-size: 14px; line-height: 1.6; color: var(--muted); margin-bottom: 20px; }
          .digest { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 12px; }
          .actions { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
          button, a {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-height: 44px;
            padding: 0 18px;
            border-radius: 10px;
            font-size: 14px;
            font-weight: 600;
            text-decoration: none;
            cursor: pointer;
          }
          .primary { background: var(--accent); color: #fff; border: 0; }
          .secondary { background: transparent; color: var(--text); border: 1px solid var(--border); }
        `}</style>
      </head>
      <body>
        <main>
          <span className="code">ERROR 500</span>
          <h1>Something went wrong</h1>
          <p>
            An unexpected server error occurred. Please try again or return to the home page.
          </p>
          {error.digest ? <p className="digest">Reference ID: {error.digest}</p> : null}
          <div className="actions">
            <button type="button" className="primary" onClick={() => reset()}>
              Try again
            </button>
            <a className="secondary" href="/">
              Back to Hub
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
