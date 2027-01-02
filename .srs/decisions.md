# Yantra MCP Hub — Design & Architecture Decisions

This log records key routing, build, asset, UX, and branding decisions so future changes stay consistent and avoid regressions.

---

## D1 — Canonical URLs & Local Dev Proxy
- **Status:** Accepted & Verified
- **Context:** Production serves Yantra at `https://vidhak.com/yantra` via Cloudflare Worker (`worker/index.js`), which strips `/yantra` and proxies static assets from Cloudflare Pages (`PAGES_ORIGIN`). Running `npx wrangler pages dev public --port 8787` directly served `public/` at `/`, causing `/yantra` and `/yantra/*` assets (e.g., `/yantra/logo-mark-72.webp`, `/yantra/yantra.js`) to 404.
- **Decision:**
  - Canonical promotion page: `/yantra`
  - Canonical dashboard route: `/yantra/mcp-hub`
  - Legacy hash alias `#mcp-hub` removed from `yantra-src/yantra.js` (and rebuilt into `public/yantra.js`) so only one dashboard URL exists.
  - `make run` starts local `wrangler pages dev public --ip 127.0.0.1 --port 8788 --persist-to .wrangler/pages-state` and runs `wrangler dev --port 8787 --var PAGES_ORIGIN:http://127.0.0.1:8788`.
  - Separate `--persist-to .wrangler/pages-state` prevents `SQLITE_BUSY` locking on `.wrangler/state/v3/observability/miniflare-wobs-trace-store` between the two Wrangler instances.
  - Google Sign-In links and Worker OAuth `return_to` defaults point to `/yantra/mcp-hub` so sign-in lands on the dashboard, not the promo page.
- **Notes:** `GET /.well-known/appspecific/com.chrome.devtools.json 404` in dev logs is a harmless Chrome DevTools probe on `localhost`.

## D2 — Inline Script CSP Hash Line-Ending Normalization
- **Status:** Accepted & Verified
- **Context:** Per the HTML spec, browsers normalize `\r\n` / `\r` to `\n` before hashing inline `<script>` elements for CSP. Hashing raw CRLF text on Windows in `scripts/build-yantra.mjs` produced a mismatched hash and blocked the pre-paint script in Chrome.
- **Decision:** Normalize `scripts[0].replace(/\r\n?/g, "\n")` before computing the SHA-256 hash in `scripts/build-yantra.mjs`, which writes the matching policy to both `public/_headers` and `worker/index.js`.
- **Also fixed:** `catalogSlugs()` in `scripts/build-yantra.mjs` now accepts Biome-formatted `CATALOG` output (optional indentation before `];`, single or double quotes on `slug`).

## D3 — Logo Format (`logo-mark-72.webp` vs Auto-Traced SVG)
- **Status:** Accepted
- **Context:** DevTools suggested migrating the `32×32` raster logo to SVG. Checking the repo showed no `public/logo-mark.svg`, and the existing `public/illustrations/adobe-logo-no-text-transparent-background.svg` is auto-traced at **428.7 KB raw / 164.5 KB gzipped** (7,485 lines), vs `public/logo-mark-72.webp` at **1.3 KB** (`72×72` px, already 2.25× DPI for `32×32`).
- **Decision:** Keep `<picture>` with `logo-mark-72.webp` (+ `logo-mark.png` fallback) on the promo page. Do **not** inline or substitute the 428.7 KB auto-traced SVG.
- **Follow-up:** Consider replacing the 428.7 KB SVG in `#hubApp`, `public/404.html`, `public/500.html`, and the Worker error HTML template with `logo-mark-72.webp` (or commissioning a hand-drawn geometric SVG `< 3 KB`).

## D4 — Landing Page Structure & Cognitive Load Reduction
- **Status:** Accepted & Verified
- **Context:** The original `#promoLanding` stacked 8–9 blocks in the hero (duplicate 160px logo, pill badge, multi-color gradient headline, subtitle, 2 CTAs, separate endpoint pill + helper text, large gateway SVG, and 3-tab code box), repeated the 5 agent names ~7 times, and used competing red/green/amber/indigo/blue/orange/sky cards.
- **Decision:** Simplify both `public/index.html` (`#promoLanding`) and `src/components/hub/PromoLanding.tsx`:
  - Keep the **interactive tabbed code preview** in the hero and move the copyable **Unified Endpoint** into the preview card header bar.
  - Drop the duplicate giant hero logo, hero pill badge, floating endpoint pill, gateway SVG diagram, redundant metrics strip, and red/green "Problem vs. With Yantra" boxes.
  - Replace the 4 benefit cards with a calm 2×2 grid (`01`–`04`, short title + 1-line benefit).
  - Reserve the primary brand accent **strictly** for conversion CTAs (`Sign in with Google` in the hero and closing CTA) and inline link actions (`Copy JSON`).
  - Use a neutral segmented control (`bg-zinc-200/60 p-1` track + white active pill) for preview tabs.
  - Demote header `Sign in with Google` to an outlined button and remove duplicate header `Explore Hub`.
  - Use a `12px` uppercase tracked eyebrow (`Works with every MCP client`) for `#agents` so main section hierarchy reads: **Hero (`48px`) → Why Yantra (`30px`) → Closing CTA (`30px`)**.

## D5 — Yantra / Vidhak Brand Identity on Landing Page
- **Status:** Accepted & Verified
- **Context:** Simplification removed too much brand identity — `Vidhak` disappeared from above the fold, generic Tailwind `indigo-600` (`#4f46e5`) clashed with the actual **deep navy + antique gold** geometric Yantra emblem (`public/logo-mark.png`), and the hero lacked a recognizable brand anchor.
- **Decision:** Keep the calm layout from D4 while making the page unmistakably **Vidhak Yantra**:
  - **Primary landing accent:** Deep Vidhak navy **`#00288E`** (hover `#001F6E`) across **both** `public/index.html` (`#promoLanding`) and `src/components/hub/PromoLanding.tsx` (matching `--color-light-primary` in `src/app/globals.css`).
  - **Header wordmark:** `[32×32 logo] Yantra` + muted `by Vidhak` (no amber badge).
  - **Hero brand anchor:** Compact centered `48×48` Yantra emblem (`logo-mark-72.webp` / `logo-mark.png`) paired with a quiet tracked eyebrow `VIDHAK YANTRA` directly above the headline.
  - **Dark-mode safety:** Notice `public/index.html` dashboard (`#hubApp`) keeps its existing `#4f46e5` token (`--accent`) for now until a full theme-token pass is requested.

## D6 — Visual Model Clarity Pass
- **Status:** Accepted & Verified
- **Context:** After simplifying the hero and removing the oversized SVG, first-time visitors lacked: (1) a compact system picture showing Yantra is a proxy hub, (2) clarity on who runs the preview snippets (`mcp.json` vs. agent tool calls), (3) an OAuth/revoke boundary on Agent Auto-Add, and (4) dark-mode separation for the deep-navy Yantra emblem and `zinc-950` code block.
- **Decision:**
  - Add a compact 1-line 3-node flow strip inside `#agents` (`Your clients → Yantra Gateway (1 HTTP URL) → Remote MCPs & skills.sh`).
  - Label preview snippets explicitly: **`You paste once`** (`mcp.json`) vs. **`Called automatically by your agent`** (`skills.sh On Demand` & `Agent Auto-Add`).
  - Add the control boundary to Agent Auto-Add copy (*"You approve OAuth and can revoke access anytime."*).
  - Keep logo marks transparent in **both** light and dark modes (removed the white `dark:bg-[#f4f4f5]` box that shrank the star inside a sticker frame); use subtle `dark:brightness-110` + warm gold `drop-shadow` in dark mode so the antique-gold rim reads cleanly against `#0b0b0f`. Add `border-zinc-800` on dark code blocks.
  - Cropped and centered logo marks from `asserts/logo-with-transparent-background.png` (`2048×2048`, trimmed `702×806` filling ~92% of square): `logo-mark-72.webp` (header `40×40`, footer `24×24`), `logo-mark-160.webp` (hero `80×80`), and `logo-mark.png` (fallback/JSON-LD).

## D7 — Open Blindspots / Backlog
- **Trust & OAuth compliance:** Add `/privacy` and `/terms` pages + footer links + `connect@vidhak.com`, concise security/scope note (Google Sign-In uses `openid email profile`), and a compact `<details>` FAQ (stdio/local MCPs, revoking tokens, data logging, pricing).
- **Developer clarity:** Show concrete client config filenames (`.cursor/mcp.json`, `.vscode/mcp.json`, `~/.claude.json`), mention `Streamable HTTP`, and clarify mobile `"Sign in"` label + `Explore Hub` expectations.
- **Asset reliability:** Localize third-party CDN agent icons (`unpkg.com` Codex, `raw.githubusercontent.com` VS Code) into `public/illustrations/` and switch `#hubApp`/error pages away from the 428.7 KB SVG.
- **SEO & social sharing:** Generate a branded `1200×630` landscape `og:image` (`Vidhak Yantra`), update `src/lib/seo.ts` and `public/index.html`, and verify dark-mode contrast on the landing page.
- **Analytics (deferred):** No third-party tracking script added without explicit provider choice.
