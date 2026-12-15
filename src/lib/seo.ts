/**
 * Shared SEO metadata constants and JSON-LD structured data builders for Vidhak Yantra.
 */

export const CANONICAL_SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://vidhak.com/yantra"
).replace(/\/+$/, "");

export const SEO_DEFAULTS = {
  siteName: "Vidhak Yantra",
  title: "Vidhak Yantra — Unified MCP Gateway & On-Demand Agent Skills",
  description:
    "Connect Zed, Claude Code, Codex, VS Code, and Cursor to one MCP gateway. Stream skills.sh on demand with zero local files and let agents auto-add MCP servers.",
  pricingTitle: "Pricing · Vidhak Yantra MCP Hub",
  pricingDescription:
    "Simple, transparent pricing for Vidhak Yantra MCP Hub. Start free with 2 MCP servers, upgrade to unlimited MCPs for ₹1/month, or choose a Business plan.",
  ogImagePath: "/logo-with-text.png",
  ogImageWidth: 501,
  ogImageHeight: 520,
  ogImageAlt: "Vidhak Yantra MCP Hub logo",
} as const;

export function getAbsoluteAssetUrl(path: string, baseUrl = CANONICAL_SITE_URL): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}

export function getLandingJsonLd(baseUrl = CANONICAL_SITE_URL) {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const rootDomain = (() => {
    try {
      return new URL(cleanBase).origin;
    } catch {
      return "https://vidhak.com";
    }
  })();

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${rootDomain}/#organization`,
        name: "Vidhak",
        url: rootDomain,
        email: "connect@vidhak.com",
        logo: {
          "@type": "ImageObject",
          url: getAbsoluteAssetUrl("/logo-mark.png", cleanBase),
          width: 160,
          height: 160,
        },
      },
      {
        "@type": "WebSite",
        "@id": `${cleanBase}#website`,
        name: SEO_DEFAULTS.siteName,
        url: cleanBase,
        publisher: {
          "@id": `${rootDomain}/#organization`,
        },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${cleanBase}#app`,
        name: "Yantra MCP Hub",
        alternateName: "Vidhak Yantra",
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Web, macOS, Windows, Linux",
        url: cleanBase,
        image: getAbsoluteAssetUrl(SEO_DEFAULTS.ogImagePath, cleanBase),
        description:
          "Unified Streamable HTTP MCP gateway and on-demand skills.sh hub for Zed, Claude Code, Codex, VS Code, and Cursor.",
        publisher: {
          "@id": `${rootDomain}/#organization`,
        },
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "INR",
          url: `${cleanBase}/pricing`,
          description: "Free Starter plan; paid Individual plan from ₹1/month",
        },
      },
    ],
  };
}

export function getPricingJsonLd(baseUrl = CANONICAL_SITE_URL) {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const pricingUrl = `${cleanBase}/pricing`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Yantra MCP Hub",
            item: cleanBase,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Pricing",
            item: pricingUrl,
          },
        ],
      },
      {
        "@type": "SoftwareApplication",
        name: "Yantra MCP Hub",
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Web, macOS, Windows, Linux",
        url: pricingUrl,
        offers: [
          {
            "@type": "Offer",
            name: "Starter",
            price: "0",
            priceCurrency: "INR",
            description: "Up to 2 connected MCP servers and standard OAuth 2.1 access.",
          },
          {
            "@type": "Offer",
            name: "Individual",
            price: "1",
            priceCurrency: "INR",
            description:
              "Unlimited MCP and aggregator connections, one-click OAuth, and TiDB tool indexing.",
          },
        ],
      },
    ],
  };
}
