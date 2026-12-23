// PostCSS pipeline for the Next.js app (src/app/globals.css).
//
// The Next app is still on Tailwind v3: its stylesheet uses the v3
// `@tailwind` directives and tailwind.config.ts. The v4 engine is a dependency
// of the static Yantra page's build (scripts/build-yantra.mjs, via
// @tailwindcss/cli) and lives under the `tailwindcss` name, so the v3 engine
// the app needs is installed as `tailwindcss-v3` (npm alias,
// tailwindcss@3.4.19, pinned exactly) and loaded here.
const config = {
  plugins: {
    "tailwindcss-v3": {},
    autoprefixer: {},
  },
};

export default config;
