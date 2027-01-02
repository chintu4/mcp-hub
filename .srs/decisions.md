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

## D8 — Dashboard Topbar Simplification (Both Hubs)
- **Status:** Accepted & Verified
- **Context:** Both dashboard headers were overloaded on desktop (`1280px–1440px`):
  - `public/index.html` (`#hubApp`) packed a `64px` 428 KB auto-traced SVG logo, `Vidhak` badge, inline `#shellEndpoint` URL bar + copy button, 4 nav links (`Pricing`, `API Tokens`, `Feedback`, `Import / Export`), signed-in email + inline `Sign out`, a separate `⋯` menu duplicating those links + `Sign out`, and a secondary-styled `Add MCP Server` button.
  - `src/app/page.tsx` packed a `56px` SVG, `VIDHAK` badge, 2-line subtitle, workspace `<Select>`, search icon, duplicate `KeyRound` icon, `Pricing`, `Feedback` + `~1h` badge, `Import / Export`, divider + account avatar menu, and `Add MCP Server`.
- **Decision:**
  - Switch both dashboard headers to the `36×36` `logo-mark-72.webp` mark (`logo-mark.png` fallback on static hub; resolves the D3 `#hubApp` follow-up) and drop the competing `Vidhak` badge and subtitle.
  - **Static hub (`public/index.html` + `yantra-src/yantra.js`):** Remove `#shellEndpoint` from the header (it remains in `#endpointSection`), keep 2 nav links (`API Tokens`, `Import / Export`), promote `+ Add MCP Server` to `btn-primary`, and merge the signed-in pill into `#hubMoreMenu` (avatar + chevron trigger showing user header, `Connect a client`, `Feedback`, `Pricing`, `Theme` `menuitemradio` group, and single `Sign out`). Add item-click and outside-click close handlers.
  - **Next.js hub (`src/app/page.tsx`):** Move the workspace `<Select>` beside the brand behind a hairline divider (context left, actions right), remove the duplicate `KeyRound` button, keep `Search`, `Import / Export`, Account avatar menu (holding `Settings`, `API Tokens`, mobile `Import / Export`, `Feedback` + `~1h`, `Pricing`, `Sign out`), and `Add MCP Server`.
- **Verification:** `61px` header height with `overflow: false` at `1440px`, `1280px`, `1024px`, and `390px`.

## D9 — 5-Step Operate Modular Type Scale (`12 / 14 / 16 / 20 / 24px`)
- **Status:** Accepted & Verified
- **Context:** Both dashboards clustered 4 roles within 3px (`12 → 13 → 14 → 15px`, ~`1.07–1.08×` flat steps), and Next.js components contained 69 `text-[10px]` / `text-[11px]` occurrences (concentrated in `ServerModal.tsx` and `SettingsModal.tsx`).
- **Decision:** Standardize both `src/yantra-input.css` (`--type-*`) and `src/app/globals.css` (`--text-*`) on a 5-step Operate modular scale (~`1.14–1.25×` ratios):
  - `12px` (`0.75rem`) — label / meta / mono (`lh: 16px`, mono `18px`) — minimum readable floor
  - `14px` (`0.875rem`) — body / body-sm / label-lg (`lh: 20–22px`; merged `13px` micro-step)
  - `16px` (`1rem`) — subtitle / title-md (`lh: 22px`)
  - `20px` (`1.25rem`) — section title / headline-md (`lh: 26px`)
  - `24px` (`1.5rem`) — page heading / headline-lg (`lh: 30px`)
  - Lift all **69** `text-[10px]` / `text-[11px]` usages across `src/app/page.tsx` and `src/components/hub/*.tsx` (plus `#inspMeta` in `public/index.html`) to `text-xs` (`12px`).
  - Standardize static status-strip label casing: `tools` → `Tools` (singular `Tool`) in both `public/index.html` and `yantra-src/yantra.js`.
- **Follow-up:** Next.js loads `Plus Jakarta Sans` + `Instrument Sans` + `Source Code Pro`; static hub uses `Plus Jakarta Sans` + system mono to avoid an extra webfont payload. Keep separate unless bundle budget allows unifying.

## D10 — Leading, `55ch` Measure & Text Wrapping
- **Status:** Accepted & Verified
- **Context:** Live `1280px` measurements showed full-width prose inside `#endpointSection` and the Skills empty state stretching to `1190–1232px`, while `.empty-state__body` (`34ch`) wrapped tightly at `44` chars/line, `#inspMeta`/`#gatewayUrl` used `leading-snug` (`1.375×`), and subtitle leading was loose (`24px` on `16px` = `1.50×`).
- **Decision:**
  - Tighten `--type-subtitle-lh` / `--text-title-md--line-height` from `24px` → `22px` (`1.375×`).
  - Widen `.empty-state__body` from `34ch` → `42ch` (`420px`, ~`59` chars/line).
  - Cap wide prose blocks (`#endpointSection` intro `<p>`, `.endpoint-steps`, and empty-skills `<p>`) at **`55ch`** (set explicit `font-size: var(--type-body-sm-size)` on `.endpoint-steps` so `55ch` resolves against `14px` → `550px`, not `16px` → `780px`; in `Plus Jakarta Sans`, `1ch` is wider than average lowercase width, so `55ch` lands inside the ideal `60–75` char range).
  - Switch `#inspMeta` and `#gatewayUrl` to `.t-mono` (`12px / 18px`, `1.50×`).
  - Apply `text-wrap: balance` to headings and `text-wrap: pretty` to body/helper prose (`.t-body`, `.t-body-sm`, `.empty-state__body`, `.endpoint-steps li`, and global `p` in `src/app/globals.css`).

## D11 — Gestalt Layout, Figure–Ground & Visual Hierarchy
- **Status:** Accepted & Verified
- **Context:** Full-page `1280px` screenshot review showed pure `#ffffff` canvas-on-cards (flat figure–ground), tight `24px` section spacing, centered `#hubStatusStrip` with unbordered counters, `Discovery` description pushed `~600px` away from its heading, **3 competing `btn-primary` CTAs** on the empty dashboard, bold colored `0` counters out-shouting section headings, inconsistent empty states, a decorative green dot beside `UNIFIED MCP ENDPOINT`, and a CSS cascade tie where `.btn-secondary` overrode Tailwind's `.hidden` utility.
- **Decision:**
  - **Figure–ground:** Add scoped `--hub-canvas: #f4f6fa` (`#0b0b0f` in dark mode) via `.hub-canvas` on `#hubApp` and `#hub-main-content` so white cards pop cleanly without changing `#promoLanding`.
  - **Proximity:** Increase major section separation on `#hub-main-content` from `24px` → `32px` (`gap-8`) and Discovery top padding to `pt-8`.
  - **Single primary focal anchor:** Keep only header `+ Add MCP Server` as `btn-primary` on the static hub; demote empty-state `+ Add MCP Server` and bottom `Connect a client` to `btn-secondary`.
  - **Heading ladder & muted zeros:** Step header wordmark (`Yantra MCP Hub`) and Inspector `<h3>` (`#inspName`) to `16px` (`t-subtitle` / `text-title-md`); promote `Your MCP Servers` to the top visual lead (`24px`, `<h1>` in `page.tsx`, `t-headline` in static hub); demote bottom `Unified MCP Endpoint` in `page.tsx` to `<h2>` (`20px`); step Discovery tabs in `page.tsx` to `16px`; step stat numerals to `20px` and mute `0` values to neutral gray (accent color activates only when `> 0`).
  - **Continuity & consistency:** Left-align `#hubStatusStrip` with bordered white pills (`min-height: 40px`); stack `Discovery` description directly under its heading; make `.badge--alpha` neutral gray; standardize the Skills empty state (`empty-state` + embedded `+ Add Skill`) and toggle the toolbar `#addSkillBtn` with the native **`hidden` attribute** (`addSkillBtn.hidden = !skills.length`) so Tailwind's `[hidden]{display:none!important}` wins over `.btn-secondary`.
  - **Balanced `#endpointSection`:** Remove the decorative green dot and use a `7 / 5` 2-column grid on `lg+` (`239px` → `171px` tall).

## D12 — MCP Icon Host Normalization & Tunnel Skip List
- **Status:** Accepted & Verified
- **Context:** API subdomains (`api.weirapp.io`), brand-TLD gateways (`mcp.svc.cloud.microsoft`), Cloudflare MCP subdomains (`*.mcp.cloudflare.com`), Google Workspace API hosts (`*.googleapis.com`), and ephemeral tunnel/placeholder hosts (`*.trycloudflare.com`, `*.ngrok-free.app`, `*.ngrok.io`, `*.loca.lt`, `*.example.com`, `*.workers.dev`, `localhost`) do not host useful favicons, causing generic globes or 404s. Also, the static hub used `www.google.com/s2/favicons` (extra redirect) at `sz=64`.
- **Decision:** Add matching `normalizeIconHost(hostname)` logic to both `src/lib/mcp-icon.ts` and `yantra-src/yantra.js` with zero new dependencies and no CSP changes (`https://*.googleusercontent.com` is already allowed in `img-src`):
  1. **Exact host overrides first:** `api.githubcopilot.com` → `github.com`, `agents.cloudflare.com` → `cloudflare.com`, `netlify-mcp.netlify.app` → `netlify.com`, Google Workspace/Maps APIs (`calendarmcp` → `calendar.google.com`, `gmailmcp` → `mail.google.com`, `mapstools` → `maps.google.com`, `docs`/`forms`/`script`/`sheets`/`slides.googleapis.com` → `*.google.com`, `blogger.googleapis.com` → `blogger.com`).
  2. **Skip list (`""`):** Return `""` for `localhost`, `127.0.0.1`, `[::1]`, `::1`, `.trycloudflare.com`, `.ngrok-free.app`, `.ngrok.io`, `.loca.lt`, `.example.com`, and `.workers.dev` so the static hub skips the favicon request and renders its bundled `simple-icons` SVG (or glyph), and the Next.js hub uses `serverInfo.icons` or the monogram.
  3. **Suffix overrides:** `.microsoft` → `microsoft.com`, `.mcp.cloudflare.com` → `cloudflare.com`, `.googleapis.com` → `google.com`.
  4. **Prefix stripping:** Strip leading `api.` / `mcp.` / `auth.` / `app.` only when at least 2 domain labels remain (`api.weirapp.io` → `weirapp.io`; `api.io` stays `api.io`).
  - Point static hub `ICON_PROXY_URL` at `https://s2.googleusercontent.com/s2/favicons?domain=` with `ICON_PROXY_SIZE = "&sz=128"`.
  - Keep `.vercel.app` and `.netlify.app` eligible (custom deployed apps can host favicons).
  - Catalog note: Microsoft deprecated `/enterprise` on `mcp.svc.cloud.microsoft` in favor of `/admin` — left unchanged here since migrating endpoint URLs is separate from icon resolution.
- **Verification:** `tests/mcp-icon.test.ts` (8/8 passed), `biome lint` clean, `npm run build:yantra` passed.
