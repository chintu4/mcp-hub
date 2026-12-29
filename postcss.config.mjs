// PostCSS pipeline for the Next.js app (src/app/globals.css).
//
// Both surfaces are on Tailwind v4 now: the app compiles through
// @tailwindcss/postcss here, and the static Yantra page builds separately via
// @tailwindcss/cli in scripts/build-yantra.mjs. The temporary tailwindcss-v3
// alias that bridged the app while it was still on v3 is gone.
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
