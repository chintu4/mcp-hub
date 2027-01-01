
    const API_PREFIX = window.location.pathname.startsWith('/yantra') ? '/yantra/api' : '/api';
    const API_BASE = `${API_PREFIX}/mcp`;
    const SKILLS_STORAGE_KEY = 'yantra_mcp_skills_v1';
    const gatewayEl = document.getElementById('gatewayUrl');
    gatewayEl.textContent = `${window.location.origin}/yantra/mcp`;
    gatewayEl.title = gatewayEl.textContent;
    setText('shellEndpoint', `${window.location.origin}/yantra/mcp`);

    let CATALOG = [
      { slug: 'composio-mcp', name: 'Composio MCP', category: 'Aggregator', description: '[Official Aggregator] Connect to Composio Connect (connect.composio.dev/mcp) or your Composio Tool Router endpoint (GitHub, Gmail, Google Drive, Slack, Notion, Linear, X, Reddit, and 1,500+ apps).', defaultUrl: 'https://connect.composio.dev/mcp', transport: 'streamable-http', authType: 'bearer', authHint: 'Composio Consumer API key (ck_...), OAuth Bearer token, or Tool Router x-api-key from dashboard.composio.dev' },
      { slug: 'zapier-mcp', name: 'Zapier MCP', category: 'Aggregator', description: '[Official Aggregator] Access 7,000+ app actions (Gmail, Slack, Notion, Google Drive, X, LinkedIn, CRM) via Zapier MCP (Streamable HTTP at mcp.zapier.com/api/v1/connect).', defaultUrl: 'https://mcp.zapier.com/api/v1/connect', transport: 'streamable-http', authType: 'bearer', authHint: 'Zapier MCP Connection Token (Bearer token from mcp.zapier.com → Settings → API token), or paste a custom /api/mcp/s/... URL' },
      { slug: 'pipedream-mcp', name: 'Pipedream MCP', category: 'Aggregator', description: '[Official Aggregator] Access 3,000+ APIs and 10,000+ tools via Pipedream MCP (mcp.pipedream.net/v2 for end users or remote.mcp.pipedream.net/v3 for developer Connect projects).', defaultUrl: 'https://mcp.pipedream.net/v2', transport: 'streamable-http', authType: 'bearer', authHint: 'Pipedream OAuth Bearer token (for mcp.pipedream.net/v2) or Developer JWT + x-pd-* headers (for remote.mcp.pipedream.net/v3)' },
      { slug: 'bluesky-mcp', name: 'Bluesky MCP', category: 'Social', description: '[Community] Search Bluesky posts, read feeds, and inspect profiles via AT Protocol / Bluesky MCP.', defaultUrl: 'https://bluesky.bot/api/mcp', transport: 'streamable-http', authType: 'none' },
      { slug: 'postlake-social-mcp', name: 'PostLake Social MCP (X, LinkedIn, YouTube)', category: 'Social', description: '[Hosted] Publish, schedule, and read analytics across X, LinkedIn, Instagram, TikTok, Threads, Bluesky, and YouTube from one MCP endpoint.', defaultUrl: 'https://api.postlake.dev/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'weir-x-reddit-mcp', name: 'X (Twitter) & Reddit MCP (Weir)', category: 'Social', description: '[Community] Read-only search and data access for X (Twitter) and Reddit posts, threads, profiles, and monitors.', defaultUrl: 'https://api.weirapp.io/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'x-twitter-bridge', name: 'X (Twitter) MCP (Bridge)', category: 'Social', description: '[Community / Bridge] Connect a self-hosted X/Twitter MCP server via supergateway + Cloudflare Tunnel. Verify publisher before granting account access.', defaultUrl: 'https://your-x-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'reddit-bridge', name: 'Reddit MCP (Bridge)', category: 'Social', description: '[Community / Bridge] Browse subreddits, posts, and comments via a self-hosted Reddit MCP tunnel.', defaultUrl: 'https://your-reddit-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'linkedin-bridge', name: 'LinkedIn MCP (Bridge)', category: 'Social', description: '[Community / Bridge] Access LinkedIn profiles, posts, and job search via local/tunnel MCP or Composio.', defaultUrl: 'https://your-linkedin-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'discord-bridge', name: 'Discord MCP (Bridge)', category: 'Social', description: '[Community / Bridge] Read and send Discord messages, manage channels, and inspect servers via Discord Bot MCP.', defaultUrl: 'https://your-discord-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'telegram-bridge', name: 'Telegram MCP (Bridge)', category: 'Social', description: '[Community / Bridge] Read chats and send messages via Telegram Bot API / MTProto MCP tunnel.', defaultUrl: 'https://your-telegram-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'cloudflare-api-mcp', name: 'Cloudflare API MCP', category: 'Cloud', description: '[Official] Full Cloudflare API (2,500+ endpoints across Workers, Pages, R2, DNS, Zero Trust) via Search & Execute.', defaultUrl: 'https://mcp.cloudflare.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'cloudflare-docs-mcp', name: 'Cloudflare Docs MCP', category: 'Cloud', description: '[Official] Search Cloudflare developer documentation, Workers guides, and API references.', defaultUrl: 'https://docs.mcp.cloudflare.com/mcp', transport: 'streamable-http', authType: 'none' },
      { slug: 'cloudflare-browser-mcp', name: 'Cloudflare Browser Run MCP', category: 'Cloud', description: '[Official] Fetch live web pages, convert HTML to Markdown, and capture screenshots via Cloudflare Browser Rendering.', defaultUrl: 'https://browser.mcp.cloudflare.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'cloudflare-observability-mcp', name: 'Cloudflare Observability MCP', category: 'Cloud', description: '[Official] Query Cloudflare Workers logs, invocations, and analytics telemetry.', defaultUrl: 'https://observability.mcp.cloudflare.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'cloudflare-builds-mcp', name: 'Cloudflare Workers Builds MCP', category: 'Cloud', description: '[Official] Inspect and manage Cloudflare Workers CI builds and build logs.', defaultUrl: 'https://builds.mcp.cloudflare.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'cloudflare-radar-mcp', name: 'Cloudflare Radar MCP', category: 'Cloud', description: '[Official] Explore global internet traffic, routing, ASN, and security trends from Cloudflare Radar.', defaultUrl: 'https://radar.mcp.cloudflare.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'cloudflare-containers-mcp', name: 'Cloudflare Containers MCP', category: 'Cloud', description: '[Official] Spin up sandbox development environments and run commands via Cloudflare Containers.', defaultUrl: 'https://containers.mcp.cloudflare.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'cloudflare-dex-mcp', name: 'Cloudflare DEX MCP', category: 'Cloud', description: '[Official] Get quick insight into critical applications and digital experience for your organization.', defaultUrl: 'https://dex.mcp.cloudflare.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'cloudflare-casb-mcp', name: 'Cloudflare One CASB MCP', category: 'Cloud', description: '[Official] Identify SaaS security misconfigurations and safeguard users and data with Cloudflare One CASB.', defaultUrl: 'https://casb.mcp.cloudflare.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'cloudflare-agents-sdk-mcp', name: 'Cloudflare Agents SDK Docs MCP', category: 'Cloud', description: '[Official] Token-efficient search of the Cloudflare Agents SDK documentation.', defaultUrl: 'https://agents.cloudflare.com/mcp', transport: 'streamable-http', authType: 'none' },
      { slug: 'vercel-platform-mcp', name: 'Vercel Official MCP', category: 'Cloud', description: '[Official] Manage Vercel projects, deployments, domains, and build logs.', defaultUrl: 'https://mcp.vercel.com', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'netlify-mcp', name: 'Netlify MCP', category: 'Cloud', description: '[Official] Create, deploy, and manage Netlify sites, builds, and environment variables.', defaultUrl: 'https://netlify-mcp.netlify.app/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'render-mcp', name: 'Render MCP', category: 'Cloud', description: '[Official] Deploy and inspect Render web services, databases, and logs.', defaultUrl: 'https://mcp.render.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'heroku-mcp', name: 'Heroku MCP', category: 'Cloud', description: '[Official] Manage Heroku apps, dynos, add-ons, and release logs.', defaultUrl: 'https://mcp.heroku.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'koyeb-mcp', name: 'Koyeb MCP', category: 'Cloud', description: '[Community] Manage Koyeb apps, services, deployments, and logs via the UsefulAPI-hosted Koyeb MCP (third-party host, not affiliated with Koyeb).', defaultUrl: 'https://koyeb.usefulapi.io/mcp', transport: 'streamable-http', authType: 'oauth', authHint: 'Sign in with your Koyeb API key through OAuth at koyeb.usefulapi.io (this endpoint rejects an Authorization header with 401, so do not paste a key into the Bearer field). Prefer an API key? The official @koyeb/mcp-server is self-hosted over stdio with KOYEB_TOKEN: switch this entry to Bearer Token and point the URL at your own HTTPS bridge.' },
      { slug: 'microsoft-entra-mcp', name: 'Microsoft Enterprise MCP', category: 'Cloud', description: '[Official] Query Microsoft Entra security posture, access governance, and audit telemetry via Graph API.', defaultUrl: 'https://mcp.svc.cloud.microsoft/enterprise', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'aws-mcp-bridge', name: 'AWS MCP (Bridge)', category: 'Cloud', description: '[Official / Bridge] Expose awslabs.aws-api-mcp-server or Bedrock KB Retrieval over HTTPS via supergateway.', defaultUrl: 'https://your-aws-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'azure-mcp-bridge', name: 'Azure MCP (Bridge)', category: 'Cloud', description: '[Official / Bridge] Expose Microsoft @azure/mcp (Storage, Cosmos DB, AKS, Azure CLI) over HTTPS via supergateway.', defaultUrl: 'https://your-azure-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'gcp-mcp-bridge', name: 'Google Cloud MCP (Bridge)', category: 'Cloud', description: '[Official / Bridge] Manage Compute Engine, GKE, BigQuery, and Cloud Run via Google Cloud MCP tunnel.', defaultUrl: 'https://your-gcp-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'github-remote-mcp', name: 'GitHub MCP', category: 'Developer', description: '[Official] Manage repositories, pull requests, issues, Actions, and code search via remote GitHub MCP.', defaultUrl: 'https://api.githubcopilot.com/mcp/', transport: 'streamable-http', authType: 'bearer', iconUrl: 'https://www.google.com/s2/favicons?domain=github.com&sz=128' },
      { slug: 'gitlab-mcp', name: 'GitLab MCP', category: 'Developer', description: '[Official] Manage GitLab projects, issues, merge requests, and CI/CD pipelines.', defaultUrl: 'https://gitlab.com/api/v4/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'sentry-mcp', name: 'Sentry MCP', category: 'Developer', description: '[Official] Inspect Sentry issues, stack traces, and releases across your projects.', defaultUrl: 'https://mcp.sentry.dev/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'rootly-mcp', name: 'Rootly MCP', category: 'Developer', description: '[Official] Manage Rootly incidents, alerts, postmortems, and on-call schedules.', defaultUrl: 'https://mcp.rootly.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'figma-mcp', name: 'Figma MCP', category: 'Developer', description: '[Official] Read Figma design files, inspect frames/tokens, and convert components into code.', defaultUrl: 'https://mcp.figma.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'deepwiki-mcp', name: 'DeepWiki MCP', category: 'Developer', description: '[Official] Ask questions and explore architecture docs for any public GitHub repository.', defaultUrl: 'https://mcp.deepwiki.com/mcp', transport: 'streamable-http', authType: 'none' },
      { slug: 'context7-mcp', name: 'Context7 MCP', category: 'Developer', description: '[Official] Fetch up-to-date, version-specific documentation and code examples for libraries.', defaultUrl: 'https://mcp.context7.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'docker-mcp-bridge', name: 'Docker MCP (Bridge)', category: 'Developer', description: '[Official / Bridge] Manage Docker containers, images, compose stacks, and volumes via Docker MCP Toolkit tunnel.', defaultUrl: 'https://your-docker-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'kubernetes-mcp-bridge', name: 'Kubernetes MCP (Bridge)', category: 'Developer', description: '[Community / Bridge] Inspect Kubernetes pods, logs, deployments, and namespaces via tunnel bridge.', defaultUrl: 'https://your-k8s-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'handoff-mcp', name: 'Handoff MCP', category: 'Developer', description: '[Official] Visual feedback for AI agents: pin an element on a live page and your agent reads the screenshot, selector, computed styles and console over MCP.', defaultUrl: 'https://bhbdmxhgrjzksqpswjye.supabase.co/functions/v1/mcp', transport: 'streamable-http', authType: 'bearer', authHint: 'Agent key from the Handoff browser extension (Connect AI agent). Looks like fbt_ followed by 12 hex characters.' },
      { slug: 'supabase-mcp', name: 'Supabase MCP', category: 'Databases', description: '[Official] Run SQL, inspect schemas, manage migrations, Edge Functions, Auth, and Storage on Supabase.', defaultUrl: 'https://mcp.supabase.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'neon-mcp', name: 'Neon Postgres MCP', category: 'Databases', description: '[Official] Provision and query Neon serverless Postgres projects, branches, and databases.', defaultUrl: 'https://mcp.neon.tech/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'prisma-mcp', name: 'Prisma MCP', category: 'Databases', description: '[Official] Manage Prisma Postgres databases, schemas, and migrations.', defaultUrl: 'https://mcp.prisma.io/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'mongodb-atlas-mcp', name: 'MongoDB Atlas MCP', category: 'Databases', description: '[Official] Query MongoDB Atlas clusters and manage collections and indexes remotely.', defaultUrl: 'https://mcp.mongodb.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'postgres-mcp-bridge', name: 'PostgreSQL MCP (Bridge)', category: 'Databases', description: '[Official / Bridge] Schema inspection and guarded SQL queries against PostgreSQL via supergateway.', defaultUrl: 'https://your-postgres-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'mongodb-mcp-bridge', name: 'MongoDB MCP (Bridge)', category: 'Databases', description: '[Official / Bridge] Query local/self-hosted MongoDB collections, infer schemas, and run aggregation pipelines.', defaultUrl: 'https://your-mongodb-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'redis-mcp-bridge', name: 'Redis MCP (Bridge)', category: 'Databases', description: '[Official / Bridge] Read/write Redis keys, hashes, streams, and inspect server stats via tunnel bridge.', defaultUrl: 'https://your-redis-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'notion-mcp', name: 'Notion MCP', category: 'Productivity', description: '[Official] Search pages, update databases, and manage Notion workspace content.', defaultUrl: 'https://mcp.notion.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'linear-mcp', name: 'Linear MCP', category: 'Productivity', description: '[Official] Create and update Linear issues, projects, cycles, and team workflows.', defaultUrl: 'https://mcp.linear.app/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'atlassian-mcp', name: 'Atlassian (Jira & Confluence) MCP', category: 'Productivity', description: '[Official] Search and update Jira issues, Confluence pages, and Compass components.', defaultUrl: 'https://mcp.atlassian.com/v2/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'asana-mcp', name: 'Asana MCP', category: 'Productivity', description: '[Official] Manage Asana tasks, projects, goals, and team portfolios.', defaultUrl: 'https://mcp.asana.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'clickup-mcp', name: 'ClickUp MCP', category: 'Productivity', description: '[Official] Manage ClickUp tasks, docs, lists, and spaces.', defaultUrl: 'https://mcp.clickup.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'monday-mcp', name: 'monday.com MCP', category: 'Productivity', description: '[Official] Manage monday.com boards, items, columns, and updates.', defaultUrl: 'https://mcp.monday.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'zoho-mail-mcp', name: 'Zoho Mail MCP', category: 'Productivity', description: '[Official] Read, search, draft, and send Zoho Mail from your own Zoho MCP server endpoint (the URL embeds a per-account API key).', defaultUrl: 'https://mcp.zoho.com/mcp/your-server-key', transport: 'streamable-http', authType: 'none' },
      { slug: 'zoho-cliq-mcp', name: 'Zoho Cliq MCP', category: 'Productivity', description: '[Official] Send messages, create channels, and read conversations in Zoho Cliq through your own Zoho MCP server endpoint.', defaultUrl: 'https://mcp.zoho.com/mcp/your-server-key', transport: 'streamable-http', authType: 'none' },
      { slug: 'slack-mcp-bridge', name: 'Slack MCP (Bridge)', category: 'Productivity', description: '[Community / Bridge] Read channels, post messages, and search threads (or use Composio MCP).', defaultUrl: 'https://your-slack-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'gmail-mcp-bridge', name: 'Gmail MCP (Bridge)', category: 'Productivity', description: '[Community / Bridge] Search threads, read messages, and create drafts (or use Composio MCP).', defaultUrl: 'https://your-gmail-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'gmail-mcp', name: 'Gmail MCP', category: 'Productivity', description: '[Official] Search, read, draft, send, reply, forward, and label Gmail messages via the Google-hosted Gmail MCP (gmailmcp.googleapis.com) with Google OAuth in Yantra.', defaultUrl: 'https://gmailmcp.googleapis.com/mcp/v1', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'gdrive-mcp-bridge', name: 'Google Drive MCP (Bridge)', category: 'Productivity', description: '[Community / Bridge] Search and read Google Drive files and Docs (or use Composio MCP).', defaultUrl: 'https://your-gdrive-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'blogger-mcp', name: 'Google Blogger MCP', category: 'Productivity', description: '[Official / Built-in] Manage Google Blogger blogs and posts (list, create, update, publish) via one-click Google OAuth in Yantra.', defaultUrl: 'https://blogger.googleapis.com/v3', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'google-forms-mcp', name: 'Google Forms MCP', category: 'Productivity', description: '[Official / Built-in] Create Google Forms, add questions, manage quiz/publish settings, and read responses via forms.googleapis.com/v1 and one-click Google OAuth in Yantra.', defaultUrl: 'https://forms.googleapis.com/v1', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'google-docs-mcp', name: 'Google Docs MCP', category: 'Productivity', description: '[Official / Built-in] Create, read, and edit Google Docs documents via docs.googleapis.com/v1 and one-click Google OAuth in Yantra.', defaultUrl: 'https://docs.googleapis.com/v1', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'google-apps-script-mcp', name: 'Google Apps Script MCP', category: 'Productivity', description: '[Official / Built-in] Create, read, update, and run Google Apps Script projects and deployments via script.googleapis.com/v1 and one-click Google OAuth in Yantra.', defaultUrl: 'https://script.googleapis.com/v1', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'google-sheets-mcp', name: 'Google Sheets MCP', category: 'Productivity', description: '[Official / Built-in] Create spreadsheets, read/write cell ranges, and batch-update sheets via sheets.googleapis.com/v4 and one-click Google OAuth in Yantra.', defaultUrl: 'https://sheets.googleapis.com/v4', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'google-slides-mcp', name: 'Google Slides MCP', category: 'Productivity', description: '[Official / Built-in] Create presentations, read slides, and batch-update decks via slides.googleapis.com/v1 and one-click Google OAuth in Yantra.', defaultUrl: 'https://slides.googleapis.com/v1', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'google-calendar-mcp', name: 'Google Calendar MCP', category: 'Productivity', description: '[Official] List calendars and events, check availability, and manage events through Google Calendar MCP.', defaultUrl: 'https://calendarmcp.googleapis.com/mcp/v1self', transport: 'streamable-http', authType: 'oauth', iconUrl: 'https://www.gstatic.com/calendar/images/dynamiclogo_2020q4/calendar_31_2x.png' },
      { slug: 'wikimedia-commons-mcp', name: 'Wikimedia Commons MCP', category: 'Media', description: '[Official / Built-in] Search Wikimedia Commons media files, retrieve direct file URLs, licenses, and attribution metadata, and browse categories via commons.wikimedia.org.', defaultUrl: 'https://commons.wikimedia.org/w/api.php', transport: 'streamable-http', authType: 'none' },
      { slug: 'unsplash-mcp', name: 'Unsplash MCP', category: 'Media', description: '[Official / Built-in] Search high-resolution photos & collections, pull random images, retrieve EXIF/attribution metadata, and trigger download tracking via api.unsplash.com.', defaultUrl: 'https://api.unsplash.com', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'razorpay-mcp', name: 'Razorpay MCP', category: 'Payments', description: '[Official] Create and track Razorpay payments, Payment Links, orders, refunds, settlements, payouts, and QR codes.', defaultUrl: 'https://mcp.razorpay.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'tavily-mcp', name: 'Tavily MCP', category: 'AI', description: '[Official] Real-time AI web search, content extraction, site crawl, map, and research via Tavily\'s remote MCP server.', defaultUrl: 'https://mcp.tavily.com/mcp/', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'serpapi-mcp', name: 'SerpApi MCP', category: 'AI', description: '[Official] Multi-engine live search (Google, Bing, Yahoo, DuckDuckGo, YouTube, eBay) with structured JSON & Markdown responses via SerpApi MCP.', defaultUrl: 'https://mcp.serpapi.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'huggingface-mcp', name: 'Hugging Face MCP', category: 'AI', description: '[Official] Search models, datasets, Spaces, and papers, and invoke Gradio Spaces via Hugging Face MCP.', defaultUrl: 'https://huggingface.co/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'exa-mcp', name: 'Exa Search MCP', category: 'AI', description: '[Official] Neural web search and research returning clean, full-page contents.', defaultUrl: 'https://mcp.exa.ai/mcp', transport: 'streamable-http', authType: 'none' },
      { slug: 'brightdata-mcp', name: 'Bright Data MCP', category: 'AI', description: '[Official] Web scraping, structured extraction, and SERP data through a managed proxy network.', defaultUrl: 'https://mcp.brightdata.com/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'openai-mcp-bridge', name: 'OpenAI MCP (Bridge)', category: 'AI', description: '[Community / Bridge] Access OpenAI Responses, Assistants, Vector Stores, and Embeddings via tunnel bridge.', defaultUrl: 'https://your-openai-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'anthropic-mcp-bridge', name: 'Anthropic MCP (Bridge)', category: 'AI', description: '[Community / Bridge] Access Anthropic Messages, Batches, and Files API via tunnel bridge.', defaultUrl: 'https://your-anthropic-tunnel.trycloudflare.com/sse', transport: 'sse', authType: 'none' },
      { slug: 'cloudflare-worker-mcp', name: 'Cloudflare Worker MCP', category: 'Custom / Edge', description: 'Remote Streamable HTTP or SSE MCP server deployed on Cloudflare Workers.', defaultUrl: 'https://your-worker.workers.dev/mcp', transport: 'streamable-http', authType: 'bearer' },
      { slug: 'vercel-mcp', name: 'Vercel Hosted MCP', category: 'Custom / Edge', description: 'Any custom Next.js / TypeScript MCP server deployed on Vercel (/mcp or /api/mcp).', defaultUrl: 'https://your-app.vercel.app/mcp', transport: 'streamable-http', authType: 'none' },
      { slug: 'custom-sse-bridge', name: 'Local / Tunnel Bridge (SSE)', category: 'Bridge', description: 'Connect to any local stdio MCP exposed over HTTPS via supergateway + Cloudflare Tunnel / ngrok.', defaultUrl: 'https://your-tunnel-url.trycloudflare.com/sse', transport: 'sse', authType: 'none' }
    ];

    let servers = [];
    let skills = [];
    let selectedServerId = null;
    // Which server card is showing its back face. One at a time, and never a
    // second source of truth for the selection: flipping a card says nothing
    // about which server the inspector is showing.
    let flippedServerId = null;
    let selectedTool = null;
    let activeInspectorTab = 'tools';
    let toolSearchQuery = '';
    // Master-detail list filters. A filter that matches nothing renders its
    // own empty state with a way back, never a blank panel.
    let serverFilterQuery = '';
    let serverStatusFilter = 'all';
    const GRID_PAGE_SIZE = 6;
    const SKILLS_SH_MAX_LIMIT = 36;
    // Catalog entry the Add MCP Server dialog was opened from, so the saved
    // server records that entry's slug.
    let pendingTemplateSlug = null;
    let catalogSearchQuery = '';
    let selectedCatalogCategory = 'All';
    let catalogExpanded = false;
    let catalogVisibleCount = GRID_PAGE_SIZE;
    // The last filtered catalog size, read back by the live region that
    // announces a category change (renderCatalog runs before the announcement).
    let lastCatalogCount = 0;
    // Inspector tool list: how many rows the panel shows before "Show all", and
    // the server whose list the user already asked to see in full.
    const TOOL_PREVIEW_COUNT = 6;
    let toolsExpandedFor = null;
    let skillsExpanded = false;
    let skillsVisibleCount = GRID_PAGE_SIZE;

    // Async panel state. Each panel renders one of three things: skeleton,
    // error-with-retry, or content (which itself has an empty variant).
    let serversLoading = true;
    let catalogLoading = true;
    let catalogFailed = false;
    let skillsShLoading = true;
    let skillsShFailed = false;
    const gridObservers = new Map();

    // The route is also chosen by the pre-paint script in index.html (see the
    // data-route rules in src/yantra-input.css). Both must agree: the script
    // paints the right view on the first frame, this keeps the DOM in step
    // afterwards.
    function setHubRoute(inHub) {
      document.documentElement.dataset.route = inHub ? 'hub' : '';
      document.getElementById('promoLanding')?.classList.toggle('hidden', inHub);
      document.getElementById('hubApp')?.classList.toggle('hidden', !inHub);
      // The page h1 lives in whichever <main> is on screen (see placePageTitle).
      if (typeof placePageTitle === 'function') placePageTitle();
    }

    // Work that is not needed for the first screen runs in an idle slot, so it
    // does not hold the main thread while the page is still painting. The
    // timeout keeps it from waiting forever behind continuous input.
    function whenIdle(fn) {
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(() => fn(), { timeout: 1500 });
      else window.setTimeout(fn, 16);
    }

    // Cards are appended in small batches with a yield between them. A "Show
    // all" list is 30+ cards, and building them in one task is what turns that
    // click into a long task. The first batch is synchronous, so a six-card
    // page (the default) is still complete when the render returns. A newer
    // render of the same container cancels the batch in flight.
    const CARD_CHUNK = 6;
    const cardRenderTokens = new WeakMap();
    function appendCardsChunked(container, items, buildCard) {
      const token = (cardRenderTokens.get(container) || 0) + 1;
      cardRenderTokens.set(container, token);
      let i = 0;
      const step = () => {
        if (cardRenderTokens.get(container) !== token) return;
        const frag = document.createDocumentFragment();
        const end = Math.min(i + CARD_CHUNK, items.length);
        for (; i < end; i++) {
          const card = buildCard(items[i], i);
          if (card) frag.appendChild(card);
        }
        container.appendChild(frag);
        if (i < items.length) whenIdle(step);
      };
      step();
    }

    function attachLazyPaginationObserver(sentinelEl, shouldObserve, onIntersect) {
      const prev = gridObservers.get(sentinelEl);
      if (prev) {
        prev.disconnect();
        gridObservers.delete(sentinelEl);
      }
      if (!sentinelEl || !shouldObserve || typeof IntersectionObserver === 'undefined') return;
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onIntersect();
        }
      }, { rootMargin: '200px' });
      observer.observe(sentinelEl);
      gridObservers.set(sentinelEl, observer);
    }

    function renderGridPagination(containerId, { total, visible, expanded, hasMoreRemote = false, loadingMore = false, showAllLabel, loadMoreLabel, onExpand, onLoadMore, onCollapse }) {
      const el = document.getElementById(containerId);
      if (!el) return;
      el.replaceChildren();
      const hasMore = visible < total || hasMoreRemote;
      if (total <= GRID_PAGE_SIZE && !hasMoreRemote) {
        attachLazyPaginationObserver(el, false, () => {});
        return;
      }
      if (!expanded) {
        const showBtn = document.createElement('button');
        showBtn.type = 'button';
        showBtn.className = 'inline-flex min-h-11 items-center rounded-lg border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50';
        showBtn.textContent = showAllLabel;
        showBtn.onclick = onExpand;
        el.appendChild(showBtn);
        attachLazyPaginationObserver(el, false, () => {});
        return;
      }
      if (hasMore) {
        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.disabled = loadingMore;
        moreBtn.className = 'inline-flex min-h-11 items-center rounded-lg border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-50';
        moreBtn.textContent = loadingMore ? 'Loading more...' : loadMoreLabel;
        moreBtn.onclick = onLoadMore;
        el.appendChild(moreBtn);
      }
      const lessBtn = document.createElement('button');
      lessBtn.type = 'button';
      lessBtn.className = 'inline-flex min-h-11 items-center rounded-lg px-3 text-xs font-medium text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800';
      lessBtn.textContent = 'Show less';
      lessBtn.onclick = onCollapse;
      el.appendChild(lessBtn);
      attachLazyPaginationObserver(el, hasMore && !loadingMore, onLoadMore);
    }
    let currentUser = null;
    let dbConfigured = false;
    let editingServerId = null;
    let editingSkillId = null;
    let skillAttachmentMode = 'independent';

    function getStorageKey() {
      return currentUser?.email
        ? `yantra_mcp_servers_v1_${currentUser.email.toLowerCase()}`
        : 'yantra_mcp_servers_v1';
    }

    // --- Request failures ----------------------------------------------------
    // One place turns a failed request into a sentence the user can act on.
    // A parser exception ("Unexpected token '<' ... is not valid JSON") says
    // nothing about which field to fix, so every response body is read as text
    // and classified first. The class picks the sentence and the next step;
    // the raw parser, network or stack text never reaches the page.
    //   auth     - the endpoint answered 401/403: the credential is wrong
    //   url      - the endpoint answered with a web page: the URL is not MCP
    //   wrongUrl - the endpoint answered 404/405: the URL is not an endpoint
    //   network  - no answer in time, offline, DNS or CORS failure
    //   server   - the endpoint answered 5xx: the service itself is failing
    const FAILURE_CAUSES = {
      auth: 'The server rejected the credential.',
      url: 'That URL returned a web page, not an MCP endpoint.',
      wrongUrl: 'That URL is not an MCP endpoint.',
      network: 'The server did not answer in time.',
      server: 'The server returned an error instead of a response.',
      unknown: 'The server could not be reached.'
    };
    const FAILURE_NEXT_STEPS = {
      auth: 'Paste a valid token and retry.',
      url: 'Check the URL and edit it, then retry.',
      wrongUrl: 'Check the URL and edit it, then retry.',
      network: 'Check your connection and retry.',
      server: 'Retry in a moment.',
      unknown: 'Retry, or edit the URL if it keeps failing.'
    };

    // `withNextStep: false` is for the places that render their own Retry
    // button right beside the sentence.
    function failureSentence(failureClass, { withNextStep = true } = {}) {
      const key = FAILURE_CAUSES[failureClass] ? failureClass : 'unknown';
      return withNextStep ? `${FAILURE_CAUSES[key]} ${FAILURE_NEXT_STEPS[key]}` : FAILURE_CAUSES[key];
    }

    // Reads the body once, as text, so a JSON parse error can never escape to
    // a caller. `html` marks a body that is a web page rather than the JSON
    // the caller expected.
    async function readResponseBody(res) {
      const text = await res.text().catch(() => '');
      const trimmed = String(text || '').trim();
      if (!trimmed) return { data: null, html: false };
      if (trimmed.startsWith('<')) return { data: null, html: true };
      try {
        return { data: JSON.parse(trimmed), html: false };
      } catch {
        return { data: null, html: false };
      }
    }

    function classifyResponseFailure(res, html) {
      const status = res ? res.status : 0;
      if (status === 401 || status === 403) return 'auth';
      if (html) return 'url';
      if (status === 404 || status === 405) return 'wrongUrl';
      if (status >= 500) return 'server';
      return 'unknown';
    }

    // Thrown by the call sites below; `failureClass` is what the UI keys off.
    function failureError(failureClass) {
      const err = new Error(failureSentence(failureClass));
      err.failureClass = failureClass;
      return err;
    }

    // Any thrown value that reaches the user becomes a sentence, never the
    // parser, network or stack text the browser produced.
    function humanFailure(err, { withNextStep = true } = {}) {
      const options = { withNextStep };
      if (err?.failureClass) return failureSentence(err.failureClass, options);
      // fetch() rejected: offline, DNS, CORS, or the deadline below.
      if (err && (err.isTimeout || err.name === 'AbortError' || err.name === 'TypeError')) {
        return failureSentence('network', options);
      }
      return failureSentence('unknown', options);
    }

    // fetch() with a deadline, so a server that never answers becomes the
    // "did not answer in time" class instead of a Connect button that spins
    // forever.
    const REQUEST_TIMEOUT_MS = 20000;
    async function fetchWithDeadline(url, options, timeoutMs = REQUEST_TIMEOUT_MS) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        return await fetch(url, { ...options, signal: controller.signal });
      } catch (err) {
        if (err && err.name === 'AbortError') {
          const timeout = new Error('Request timed out');
          timeout.isTimeout = true;
          throw timeout;
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }
    }

    // --- Theme preference ----------------------------------------------------
    // The page follows prefers-color-scheme until someone picks Light or Dark
    // in the ⋯ menu. That choice lives in localStorage and on <html> as
    // data-theme="light|dark"; "system" removes the attribute so the media
    // query is back in charge. The same key is read by the inline script in
    // public/index.html before first paint, so keep the two in step.
    const THEME_STORAGE_KEY = 'yantra_theme';

    function getStoredTheme() {
      try {
        const stored = localStorage.getItem(THEME_STORAGE_KEY);
        if (stored === 'light' || stored === 'dark') return stored;
      } catch {}
      return 'system';
    }

    function applyTheme(value) {
      const root = document.documentElement;
      if (value === 'light' || value === 'dark') root.dataset.theme = value;
      else root.removeAttribute('data-theme');
      try {
        if (value === 'light' || value === 'dark') localStorage.setItem(THEME_STORAGE_KEY, value);
        else localStorage.removeItem(THEME_STORAGE_KEY);
      } catch {}
      syncThemeMenu(value);
    }

    function syncThemeMenu(value) {
      for (const item of document.querySelectorAll('[data-theme-value]')) {
        item.setAttribute('aria-checked', item.getAttribute('data-theme-value') === value ? 'true' : 'false');
      }
    }

    function breakableUrl(url) {
      // Break a URL only at path and query boundaries, so a narrow card reads
      // https://bluesky.bot/api/mcp instead of https://bluesky.b / ot/api/mcp.
      return escapeHtml(url).replace(/\//g, '/<wbr>').replace(/\?/g, '<wbr>?');
    }

    function escapeHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    // --- Bulk server actions --------------------------------------------------
    // Connect all / Disconnect all are never silent: every click ends in a
    // banner naming what happened, and with no servers at all both buttons are
    // disabled and say why instead of swallowing the click.
    const BULK_EMPTY_REASON = 'Add a server first: there are no servers to connect or disconnect.';

    function serverNoun(count) {
      return `${count} server${count === 1 ? '' : 's'}`;
    }

    function updateBulkActions() {
      const empty = servers.length === 0;
      const hintEl = document.getElementById('bulkActionsHint');
      if (hintEl) {
        hintEl.textContent = empty ? BULK_EMPTY_REASON : '';
        hintEl.classList.toggle('hidden', !empty);
      }
      for (const action of ['connect-all', 'disconnect-all']) {
        const btn = document.querySelector(`[data-action="${action}"]`);
        if (!btn) continue;
        btn.disabled = empty;
        if (empty) {
          btn.title = BULK_EMPTY_REASON;
          btn.setAttribute('aria-describedby', 'bulkActionsHint');
        } else {
          btn.removeAttribute('title');
          btn.removeAttribute('aria-describedby');
        }
      }
    }

    async function connectAllServers() {
      if (!servers.length) {
        showBanner(BULK_EMPTY_REASON, 'info');
        return;
      }
      const targets = servers.filter((s) => s.status !== 'connected');
      if (!targets.length) {
        showBanner(`All ${serverNoun(servers.length)} already connected.`, 'info');
        return;
      }
      await Promise.all(targets.map((s) => connectServer(s.id).catch(() => {})));
      const connected = targets.filter((s) => s.status === 'connected').length;
      const failed = targets.filter((s) => s.status === 'error').length;
      const awaiting = targets.length - connected - failed;
      if (connected === targets.length) {
        showBanner(`Connected ${serverNoun(connected)}.`);
      } else if (failed) {
        showBanner(
          `Connected ${connected} of ${targets.length} servers. ${serverNoun(failed)} failed: open the server card for the reason.`,
          'error'
        );
      } else if (connected) {
        showBanner(`Connected ${serverNoun(connected)}. ${serverNoun(awaiting)} awaiting sign-in.`, 'info');
      } else {
        showBanner(`Sign in to finish connecting ${serverNoun(awaiting)}.`, 'info');
      }
    }

    function disconnectAllServers() {
      const connected = servers.filter((s) => s.status === 'connected');
      if (!connected.length) {
        showBanner(
          servers.length ? 'No servers are connected, so nothing was disconnected.' : BULK_EMPTY_REASON,
          'info'
        );
        return;
      }
      for (const s of connected) {
        s.status = 'disconnected';
        s.sessionId = undefined;
      }
      saveState();
      render();
      showBanner(`Disconnected ${serverNoun(connected.length)}.`);
    }

    // --- Status banner -------------------------------------------------------
    // Three severities: success/info announce politely and clear themselves,
    // errors are announced assertively and stay until the user dismisses them.
    const BANNER_TONE_CLASSES = ['banner--success', 'banner--info', 'banner--error'];
    let bannerTimer = null;

    function hideBanner() {
      const el = document.getElementById('statusBanner');
      if (bannerTimer) {
        clearTimeout(bannerTimer);
        bannerTimer = null;
      }
      if (el) el.classList.add('hidden');
    }

    function showBanner(msg, tone = 'success') {
      const el = document.getElementById('statusBanner');
      const textEl = document.getElementById('statusBannerText');
      if (!el || !textEl) return;
      const variant = tone === 'error' ? 'error' : tone === 'info' ? 'info' : 'success';
      // Reveal the live region before writing the message: a region that is
      // still display:none when its text changes is not announced.
      el.classList.remove('hidden', ...BANNER_TONE_CLASSES);
      el.classList.add(`banner--${variant}`);
      el.setAttribute('role', variant === 'error' ? 'alert' : 'status');
      el.setAttribute('aria-live', variant === 'error' ? 'assertive' : 'polite');
      textEl.textContent = msg;
      if (bannerTimer) {
        clearTimeout(bannerTimer);
        bannerTimer = null;
      }
      if (variant !== 'error') {
        bannerTimer = setTimeout(() => {
          bannerTimer = null;
          el.classList.add('hidden');
        }, 6000);
      }
    }

    // A dedicated confirmation panel for an OAuth return, in place of the
    // transient toast: it names the service that connected, shows the
    // account, and keeps a button back to the dashboard until dismissed.
    function showOAuthPanel({ tone = 'success', title = '', text = '', actionLabel = 'Back to dashboard', onAction = null } = {}) {
      const el = document.getElementById('oauthPanel');
      if (!el) return;
      const isError = tone === 'error';
      el.classList.remove('hidden', 'oauth-panel--success', 'oauth-panel--error');
      el.classList.add(isError ? 'oauth-panel--error' : 'oauth-panel--success');
      el.setAttribute('role', isError ? 'alert' : 'status');
      el.setAttribute('aria-live', isError ? 'assertive' : 'polite');
      const iconEl = document.getElementById('oauthPanelIcon');
      if (iconEl) iconEl.textContent = isError ? '!' : '\u2713';
      const titleEl = document.getElementById('oauthPanelTitle');
      if (titleEl) titleEl.textContent = title;
      const textEl = document.getElementById('oauthPanelText');
      if (textEl) textEl.textContent = text;
      const actionEl = document.getElementById('oauthPanelAction');
      if (actionEl) {
        actionEl.textContent = actionLabel;
        actionEl.onclick = () => {
          if (typeof onAction === 'function') onAction();
          else hideOAuthPanel();
        };
      }
    }

    function hideOAuthPanel() {
      const el = document.getElementById('oauthPanel');
      if (el) el.classList.add('hidden');
      // Drop the return params so a refresh does not replay the banner.
      try {
        const url = new URL(window.location.href);
        for (const key of [...url.searchParams.keys()]) {
          if (/_connected$/.test(key) || /_error$/.test(key) || key === 'auth_error' || key === 'mcp_oauth_connected' || key === 'mcp_oauth_error') {
            url.searchParams.delete(key);
          }
        }
        window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      } catch {}
    }

    const LEGACY_AGGREGATOR_URL_MAP = [
      [/^https:\/\/mcp\.composio\.dev\/your-server-id\/?$/i, 'https://connect.composio.dev/mcp'],
      [/^https:\/\/mcp\.zapier\.com\/api\/mcp\/s\/your-server-key\/mcp\/?$/i, 'https://mcp.zapier.com/api/v1/connect'],
      [/^https:\/\/mcp\.pipedream\.com\/?$/i, 'https://mcp.pipedream.net/v2']
    ];

    function migrateLegacyServers(list) {
      return (Array.isArray(list) ? list : []).map((srv) => {
        const trimmed = String(srv?.url || '').trim();
        for (const [pattern, replacement] of LEGACY_AGGREGATOR_URL_MAP) {
          if (pattern.test(trimmed)) return { ...srv, url: replacement };
        }
        return srv;
      });
    }

    function loadState() {
      try {
        const raw = localStorage.getItem(getStorageKey());
        servers = raw ? migrateLegacyServers(JSON.parse(raw)) : [];
      } catch {
        servers = [];
      }
      // No seeded server: a new user starts with an empty list and the empty
      // state's "Add MCP Server" CTA, not with someone else's demo entry.
      if (!selectedServerId && servers.length > 0) selectedServerId = servers[0].id;
    }

    function saveState() {
      try {
        localStorage.setItem(getStorageKey(), JSON.stringify(servers));
      } catch {}
      document.getElementById('exportJsonBox').textContent = buildExportJson();
    }

    function loadLocalSkills() {
      try {
        const raw = localStorage.getItem(SKILLS_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        skills = Array.isArray(parsed) ? parsed : [];
      } catch {
        skills = [];
      }
    }

    function saveLocalSkills() {
      try {
        localStorage.setItem(SKILLS_STORAGE_KEY, JSON.stringify(skills));
      } catch {}
    }

    function buildExportJson() {
      const includeSecrets = document.getElementById('includeSecretsToggle')?.getAttribute('aria-checked') === 'true';
      const mcpServers = {};
      for (const s of servers) {
        const slug = s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || s.id;
        const entry = { url: s.url };
        if (s.authType === 'bearer' && s.bearerToken) {
          entry.headers = {
            Authorization: includeSecrets
              ? (s.bearerToken.startsWith('Bearer ') ? s.bearerToken : `Bearer ${s.bearerToken}`)
              : 'Bearer <REDACTED>'
          };
        }
        mcpServers[slug] = entry;
      }
      return JSON.stringify({ mcpServers }, null, 2);
    }

    function setText(id, value) {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    }

    function skeletonCards(count) {
      let html = '';
      for (let i = 0; i < count; i++) html += '<div class="skeleton h-28" aria-hidden="true"></div>';
      return html;
    }

    function renderStats() {
      const connected = servers.filter((s) => s.status === 'connected');
      const totalTools = connected.reduce((acc, s) => acc + (s.tools?.length || 0), 0);
      if (serversLoading) {
        setText('statTotal', '\u2026');
        setText('statConnected', '\u2026');
        setText('statTools', '\u2026');
        setText('statSkills', '\u2026');
        return;
      }
      setText('statTotal', String(servers.length));
      setText('statConnected', String(connected.length));
      setText('statTools', String(totalTools));
      setText('statSkills', String(skills.length));
      setText('statTotalWord', servers.length === 1 ? 'MCP' : 'MCPs');
      setText('statToolsWord', totalTools === 1 ? 'tool' : 'tools');
    }

    function statusBadgeClass(status) {
      if (status === 'connected') return 'badge--connected';
      if (status === 'connecting') return 'badge--connecting';
      if (status === 'error') return 'badge--error';
      return '';
    }

    function toolCountLabel(n) {
      return `${n} ${n === 1 ? 'tool' : 'tools'}`;
    }

    function authLabel(s) {
      if (s.authType === 'oauth') return 'oauth';
      if (s.authType === 'bearer') return 'api key';
      return 'no auth';
    }

    const EMPTY_ICONS = {
      lock: '<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
      search: '<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
      list: '<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
      doc: '<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
      chat: '<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-8 8H8l-4 3v-5.5A8 8 0 0 1 13 4a8 8 0 0 1 8 8z"/></svg>'
    };

    // --- Per-service icons ---------------------------------------------------
    // Every card shows the icon of the service it stands for. The icon is
    // resolved in the DOM, never by a network probe: the <img> starts at the
    // first candidate and advances to the next one on `error`, and the last
    // step is the generic glyph. A dead URL therefore degrades to the glyph
    // instead of leaving a broken-image icon on the card.
    //
    // A product logo declared in the catalog takes priority. Otherwise a known
    // brand mark is drawn from the bundled map. Failed product logos fall
    // through to the server icon, a product-host favicon override, the bundled
    // mark, and finally the generic glyph.
    //
    // A domain that failed is remembered for ICON_MISS_TTL_MS, so the next page
    // load skips straight to the glyph with no request at all. That is what
    // turns "check" into "check once" instead of paying for the same 404 on
    // every visit.
    const ICON_MISS_STORAGE_KEY = 'yantra_icon_misses_v1';
    const ICON_MISS_TTL_MS = 14 * 24 * 60 * 60 * 1000;
    // Google's favicon service. sz=64 so the 16px tile is a downscale of a real
    // asset rather than an upscale of a 16px one. The hostname is always
    // percent-encoded and always validated by iconHostOf() first, so an
    // unusable URL never turns into a request.
    const ICON_PROXY_URL = 'https://www.google.com/s2/favicons?domain=';
    const ICON_PROXY_SIZE = '&sz=64';
    const ICON_DOMAIN_OVERRIDES = Object.freeze({
      'api.githubcopilot.com': 'github.com',
      'calendarmcp.googleapis.com': 'calendar.google.com',
    });
    // Slug -> simple-icons path data for the catalog services that have a
    // brand mark. scripts/build-yantra.mjs generates this map at build time
    // from the simple-icons devDependency and substitutes it for the empty map
    // below, so only the path strings ship — never the package. A slug that is
    // not in the map falls through to the proxy and then to the glyph; it never
    // produces a broken image.
    const BUNDLED_ICONS = Object.create(null);
    const ICON_GLYPH_SVG = '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v6m0 6v6M3 12h6m6 0h6"/><circle cx="12" cy="12" r="2.5"/></svg>';
    // Icons in the first screenful load immediately; everything below it waits
    // until it scrolls near the viewport.
    const ICON_EAGER_COUNT = 3;
    let iconMisses = null;

    function readIconMisses() {
      const fresh = {};
      try {
        const raw = localStorage.getItem(ICON_MISS_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        if (!parsed || typeof parsed !== 'object') return fresh;
        const now = Date.now();
        for (const host of Object.keys(parsed)) {
          const ts = parsed[host];
          if (typeof ts !== 'number') continue;
          const age = now - ts;
          if (age >= 0 && age < ICON_MISS_TTL_MS) fresh[host] = ts;
        }
      } catch {
        return fresh;
      }
      return fresh;
    }

    function iconMissCache() {
      if (!iconMisses) iconMisses = readIconMisses();
      return iconMisses;
    }

    function recordIconMiss(host) {
      if (!host) return;
      const cache = iconMissCache();
      cache[host] = Date.now();
      try {
        localStorage.setItem(ICON_MISS_STORAGE_KEY, JSON.stringify(cache));
      } catch {}
    }

    // The proxy is keyed on the hostname, so an unusable URL must resolve to no
    // candidate at all rather than to a request for "null" or for a relative
    // path on our own origin.
    function iconHostOf(url) {
      try {
        const host = new URL(String(url ?? '')).hostname.toLowerCase();
        const iconHost = ICON_DOMAIN_OVERRIDES[host] || host;
        return iconHost.includes('.') ? iconHost : '';
      } catch {
        return '';
      }
    }

    function iconCandidates({ url, iconUrl, logoUrl }) {
      const list = [];
      const declaredLogo = typeof logoUrl === 'string' && /^(?:https:\/\/|\/)/.test(logoUrl) ? logoUrl : '';
      const declared = typeof iconUrl === 'string' && /^(?:https:\/\/|\/)/.test(iconUrl) ? iconUrl : '';
      if (declaredLogo) list.push(declaredLogo);
      if (declared && !list.includes(declared)) list.push(declared);
      const host = iconHostOf(url);
      // A host already known to have no icon skips the request entirely.
      if (host && !iconMissCache()[host]) {
        list.push(`${ICON_PROXY_URL}${encodeURIComponent(host)}${ICON_PROXY_SIZE}`);
      }
      return { list, host };
    }

    // A bundled brand mark is an <svg> in the document, not an <img>: it is
    // parsed with the document, so it cannot error, cannot show a broken image
    // and costs no request. It fills the same fixed 16px box inside the same
    // fixed tile the <img> did, so the swap moves nothing. currentColor is the
    // tile's own ink (#3f3f46 on the always-light #f4f4f5 tile), which is why
    // the mark stays legible in dark mode without a per-brand colour table.
    function iconSvgHtml(path) {
      return `<svg class="server-logo__svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`;
    }

    function iconTileHtml() {
      return '<span class="server-logo server-logo--icon" aria-hidden="true" data-icon-tile></span>';
    }

    // The tile is in the markup at a fixed size, so it reserves its box before
    // any byte of the icon exists; the <img> then fills 16 of those 32px and
    // the glyph is the same 16px, so the swap moves nothing.
    function hydrateIcon(card, entry, eager) {
      const tile = card.querySelector('[data-icon-tile]');
      if (!tile) return;
      const bundled = BUNDLED_ICONS[entry.slug];
      const catalogLogoUrl = entry.logoUrl || CATALOG.find((item) => item.slug === entry.slug)?.iconUrl;
      if (bundled && !catalogLogoUrl) {
        tile.innerHTML = iconSvgHtml(bundled);
        return;
      }
      const { list, host } = iconCandidates({ ...entry, logoUrl: catalogLogoUrl });
      const useFallback = () => {
        if (host && list.length) recordIconMiss(host);
        tile.innerHTML = bundled ? iconSvgHtml(bundled) : ICON_GLYPH_SVG;
      };
      if (!list.length) {
        useFallback();
        return;
      }
      const img = document.createElement('img');
      img.className = 'server-logo__img';
      // Decorative: the service name is the text right beside it, so the icon
      // must not add a second accessible name.
      img.alt = '';
      img.width = 16;
      img.height = 16;
      img.decoding = 'async';
      img.loading = eager ? 'eager' : 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.draggable = false;
      let next = 0;
      const advance = () => {
        if (next >= list.length) {
          img.removeEventListener('error', advance);
          img.remove();
          useFallback();
          return;
        }
        img.src = list[next];
        next += 1;
      };
      img.addEventListener('error', advance);
      tile.appendChild(img);
      advance();
    }

    function emptyStateHtml({ icon, title, body, action = '' }) {
      return `<div class="empty-state">
        <span class="empty-state__icon" aria-hidden="true">${icon}</span>
        <p class="empty-state__title">${title}</p>
        <p class="empty-state__body">${body}</p>
        ${action}
      </div>`;
    }

    function getVisibleServers() {
      const q = serverFilterQuery.trim().toLowerCase();
      return servers.filter((s) => {
        if (serverStatusFilter === 'connected' && s.status !== 'connected') return false;
        if (serverStatusFilter === 'offline' && s.status === 'connected') return false;
        if (!q) return true;
        return (s.name || '').toLowerCase().includes(q) || (s.url || '').toLowerCase().includes(q);
      });
    }

    function renderServerFilters() {
      setText('serverFilterAllCount', String(servers.length));
      for (const btn of document.querySelectorAll('[data-server-filter]')) {
        const on = btn.getAttribute('data-server-filter') === serverStatusFilter;
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }

    // --- Stat tiles -----------------------------------------------------------
    // The four tiles in the endpoint strip are real buttons; each one goes to
    // the thing it counts. The two filter actions leave focus on the tile (the
    // list re-renders below it), and the other two move focus to what they
    // opened, so a keyboard user lands where the tile went.
    // Clicking a stat tile must always show an outcome. Total/Connected change
    // the list; Tools/Skills only switch a tab, and in the default state that
    // tab is already the active one, so bring its section into view instead.
    function revealStatTarget(el) {
      if (!el) return;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }

    function runStatTileAction(name) {
      if (name === 'total') {
        // Total MCPs: clear the list back to every server, filter and query.
        serverStatusFilter = 'all';
        serverFilterQuery = '';
        const filterInput = document.getElementById('serverFilterInput');
        if (filterInput) filterInput.value = '';
        render();
        revealStatTarget(document.getElementById('serversList'));
        return;
      }
      if (name === 'connected') {
        serverStatusFilter = 'connected';
        render();
        revealStatTarget(document.getElementById('serversList'));
        return;
      }
      if (name === 'tools') {
        // Tools: open the inspector on its Tools tab, keeping the server that
        // is already selected, or taking the first connected one.
        activeInspectorTab = 'tools';
        selectedTool = null;
        if (!selectedServerId || !servers.some((s) => s.id === selectedServerId)) {
          const first = servers.find((s) => s.status === 'connected') || servers[0];
          selectedServerId = first ? first.id : null;
        }
        render();
        revealStatTarget(document.getElementById('inspectorPanel') || document.getElementById('inspectorEmpty'));
        const toolsTab = document.getElementById('inspTab-tools');
        if (selectedServerId && toolsTab) {
          toolsTab.focus();
        } else {
          // Nothing to inspect yet: land on the way to add the first server.
          document.querySelector('#serversList [data-action="open-modal"]')?.focus();
        }
        return;
      }
      if (name === 'skills') {
        activateDiscoveryTab('skills', { focus: true });
        revealStatTarget(document.getElementById('discovery-section'));
      }
    }

    function render() {
      renderStats();
      renderServerFilters();
      // An add or a remove changes which catalog entries are already saved;
      // the catalog is rebuilt here so its Add/Added buttons never go stale.
      syncCatalogAddedState();
      document.getElementById('serverCount').textContent = String(servers.length);
      document.getElementById('storageModeLabel').textContent = currentUser && dbConfigured ? 'Synced to your account' : 'Saved in this browser';
      updateBulkActions();
      // Connect all / Disconnect all act on the list: with an empty list they
      // have nothing to do, so the first screen does not show two dead controls.
      const bulkActions = document.getElementById('serversBulkActions');
      if (bulkActions) {
        bulkActions.classList.toggle('hidden', servers.length === 0);
        bulkActions.classList.toggle('flex', servers.length > 0);
      }
      const listEl = document.getElementById('serversList');
      listEl.replaceChildren();

      if (serversLoading) {
        listEl.setAttribute('aria-busy', 'true');
        listEl.innerHTML = '<div class="skeleton h-28" aria-hidden="true"></div><div class="skeleton h-28" aria-hidden="true"></div>';
        renderInspector();
        renderSkills();
        return;
      }
      listEl.removeAttribute('aria-busy');

      // Master-detail opens on a server at desktop width, where both panes fit;
      // on a phone the list is the screen, so nothing is selected for you.
      if (!selectedServerId && servers.length && window.matchMedia('(min-width: 1024px)').matches) {
        selectedServerId = servers[0].id;
      }

      if (!servers.length) {
        listEl.innerHTML = emptyStateHtml({
          icon: EMPTY_ICONS.list,
          title: 'No MCP servers yet',
          body: 'Add your first server to see its tools here, or add one from the catalog below. Whatever you connect, your AI clients reach all of it through one unified endpoint, /yantra/mcp.',
          action: '<button type="button" data-action="open-modal" class="btn-primary mt-1">+ Add MCP Server</button>'
        });
        renderInspector();
        renderSkills();
        return;
      }

      const visible = getVisibleServers();
      // A filter, a removal or a reload can take the open card off the list; the
      // flip state must not outlive the card it belongs to.
      if (flippedServerId && !visible.some((s) => s.id === flippedServerId)) flippedServerId = null;
      if (!visible.length) {
        const filterLabel = serverFilterQuery.trim()
          ? `\u201c${escapeHtml(serverFilterQuery.trim())}\u201d`
          : serverStatusFilter;
        listEl.innerHTML = emptyStateHtml({
          icon: EMPTY_ICONS.search,
          title: 'No servers match this filter',
          body: `Nothing matches ${filterLabel}. Clear the filter to see all ${servers.length} server${servers.length === 1 ? '' : 's'}.`,
          action: '<button type="button" data-action="clear-server-filter" class="btn-secondary mt-1">Clear filter</button>'
        });
        renderInspector();
        renderSkills();
        return;
      }

      let cardIndex = 0;
      for (const s of visible) {
        const isSelected = s.id === selectedServerId;
        const sid = escapeHtml(s.id);
        const backId = `srv-back-${String(s.id).replace(/[^A-Za-z0-9_-]/g, '-')}`;
        const connecting = s.status === 'connecting';
        const connectLabel = connecting ? 'Connecting\u2026' : s.status === 'connected' ? 'Disconnect' : 'Connect';
        const connectAttrs = connecting ? ' disabled aria-busy="true"' : '';
        const card = document.createElement('article');
        card.className = 'server-card p-2.5';
        card.setAttribute('data-selected', isSelected ? 'true' : 'false');
        card.setAttribute('data-server-card', s.id);
        card.innerHTML = `
          <button type="button" data-flip-server="${sid}" class="card-flip-btn" aria-expanded="false" aria-controls="${backId}" aria-label="More details and actions for ${escapeHtml(s.name)}">
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><circle cx="12" cy="5" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="12" cy="19" r="1.9"/></svg>
          </button>
          <div class="card-stage">
            <div class="card-face card-face-front" data-face="front">
              <button type="button" data-select-server="${sid}" aria-pressed="${isSelected ? 'true' : 'false'}" class="flex min-h-11 w-full items-start gap-2 pr-12 text-left">
                <span class="server-logo server-logo--icon" aria-hidden="true" data-icon-tile></span>
                <span class="min-w-0 flex-1">
                  <span class="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span class="line-clamp-2 t-subtitle text-zinc-900">${escapeHtml(s.name)}</span>
                    <span class="badge">${escapeHtml(authLabel(s))}</span>
                  </span>
                  <span class="mt-0.5 block truncate font-mono text-[12px] leading-snug text-zinc-500" title="${escapeHtml(s.url)}">${escapeHtml(s.url)}</span>
                </span>
                <span class="badge ${statusBadgeClass(s.status)}">${escapeHtml(s.status)}</span>
              </button>
              ${s.lastError ? `<p class="mt-1.5 break-words rounded bg-rose-50 px-2 py-1 text-[12px] text-rose-700" title="${escapeHtml(s.lastError)}">${escapeHtml(s.lastError)}</p>` : ''}
              <div class="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-1.5">
                <span class="t-label tabular-nums text-zinc-500">${toolCountLabel((s.tools || []).length)}</span>
                <!-- Front face: the one action that belongs to the card. Edit and
                     Remove are not repeated here - they live on the back face
                     behind the ⋯ flip, which is where the record already is. -->
                <button type="button" data-toggle-server="${sid}" class="btn-secondary ml-auto">${connectLabel}</button>
              </div>
            </div>
            <div class="card-face card-face-back" data-face="back" id="${backId}">
              <div class="card-back-head pr-12">
                <span class="t-subtitle min-w-0 break-words text-zinc-900">${escapeHtml(s.name)}</span>
                <span class="badge ${statusBadgeClass(s.status)}">${escapeHtml(s.status)}</span>
              </div>
              <dl class="card-detail">
                <div class="card-detail-row card-detail-row--wide">
                  <dt class="t-label">Endpoint</dt>
                  <dd class="card-detail-url">${breakableUrl(s.url)}</dd>
                </div>
                <div class="card-detail-row">
                  <dt class="t-label">Transport</dt>
                  <dd>${escapeHtml(s.transport || 'not set')}</dd>
                </div>
                <div class="card-detail-row">
                  <dt class="t-label">Auth</dt>
                  <dd>${escapeHtml(authLabel(s))}</dd>
                </div>
                <div class="card-detail-row card-detail-row--wide">
                  <dt class="t-label">Capabilities</dt>
                  <dd class="tabular-nums">${(s.tools || []).length} tools \u00b7 ${(s.resources || []).length} resources \u00b7 ${(s.prompts || []).length} prompts</dd>
                </div>
                ${s.lastError ? `<div class="card-detail-row card-detail-row--wide">
                  <dt class="t-label">Last error</dt>
                  <dd class="card-detail-error">${escapeHtml(s.lastError)}</dd>
                </div>` : ''}
              </dl>
              ${/* Read-only: Edit, Remove and Connect live in the inspector, once.
                   The back face repeats the record, never the controls. */ ''}
              <div class="card-back-actions">
                <button type="button" data-flip-back="${sid}" class="btn-secondary">Back</button>
              </div>
            </div>
          </div>
        `;
        syncCardFlip(card, s.id === flippedServerId);
        hydrateIcon(card, { slug: s.slug, url: s.url, iconUrl: s.iconUrl }, cardIndex < ICON_EAGER_COUNT);
        cardIndex += 1;
        listEl.appendChild(card);
      }

      renderInspector();
      renderSkills();
    }

    function getMatchingSkills(server, tool) {
      if (!server) return [];
      const srvUrl = (server.url || '').toLowerCase();
      const srvId = (server.id || '').toLowerCase();
      const toolName = (tool?.name || '').toLowerCase();
      return skills.filter((sk) => {
        const atts = sk.attachedMcps || [];
        if (!atts.length) return false;
        return atts.some((att) => {
          const srvMatch = (att.serverId && att.serverId.toLowerCase() === srvId) ||
            (att.url && (srvUrl.includes(att.url.toLowerCase()) || att.url.toLowerCase().includes(srvUrl)));
          const tools = (att.toolNames || []).map((t) => t.toLowerCase());
          const toolMatch = tools.length === 0 || (toolName ? tools.includes(toolName) : true);
          return Boolean(srvMatch && toolMatch);
        });
      });
    }

    function renderInspector() {
      const s = servers.find((x) => x.id === selectedServerId);
      const emptyEl = document.getElementById('inspectorEmpty');
      const panelEl = document.getElementById('inspectorPanel');
      if (!s) {
        emptyEl.classList.remove('hidden');
        panelEl.classList.add('hidden');
        return;
      }
      emptyEl.classList.add('hidden');
      panelEl.classList.remove('hidden');

      document.getElementById('inspName').textContent = s.name;
      const badgeEl = document.getElementById('inspAuthBadge');
      badgeEl.textContent = authLabel(s);
      badgeEl.className = `badge ${statusBadgeClass(s.status)}`;
      const metaEl = document.getElementById('inspMeta');
      const meta = `${s.url} \u00b7 ${toolCountLabel(s.tools?.length || 0)} \u00b7 ${s.status}`;
      metaEl.textContent = meta;
      metaEl.title = meta;

      const connBtn = document.getElementById('inspConnectBtn');
      const connecting = s.status === 'connecting';
      connBtn.textContent = connecting ? 'Connecting\u2026' : 'Connect';
      connBtn.disabled = connecting;
      connBtn.onclick = () => connectServer(s.id);
      const editBtn = document.getElementById('inspEditBtn');
      if (editBtn) editBtn.onclick = () => openModal(s);
      document.getElementById('inspDeleteBtn').onclick = () => requestDeleteServer(s.id);

      const statusLine = document.getElementById('inspStatusLine');
      if (statusLine) statusLine.textContent = `${s.status} \u00b7 ${toolCountLabel(s.tools?.length || 0)}`;

      const errEl = document.getElementById('inspError');
      const errTextEl = document.getElementById('inspErrorText');
      if (s.lastError) {
        errTextEl.textContent = s.lastError;
        errEl.classList.remove('hidden');
      } else {
        errEl.classList.add('hidden');
      }
      // Retry and Edit sit in the error box itself, so the failed server can
      // be fixed from where the message is read.
      const errRetryBtn = document.getElementById('inspErrorRetryBtn');
      if (errRetryBtn) errRetryBtn.onclick = () => connectServer(s.id);
      const errEditBtn = document.getElementById('inspErrorEditBtn');
      if (errEditBtn) errEditBtn.onclick = () => openModal(s);

      const tools = s.tools || [];
      const resources = s.resources || [];
      const prompts = s.prompts || [];
      document.getElementById('toolCount').textContent = String(tools.length);
      document.getElementById('resourceCount').textContent = String(resources.length);
      document.getElementById('promptCount').textContent = String(prompts.length);

      for (const tabBtn of document.querySelectorAll('[data-insp-tab]')) {
        const isActive = tabBtn.getAttribute('data-insp-tab') === activeInspectorTab;
        tabBtn.setAttribute('tabindex', isActive ? '0' : '-1');
        tabBtn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        tabBtn.className = `insp-tab${isActive ? ' is-active' : ''}`;
      }

      document.getElementById('toolsTabPanel').classList.toggle('hidden', activeInspectorTab !== 'tools');
      document.getElementById('resourcesTabPanel').classList.toggle('hidden', activeInspectorTab !== 'resources');
      document.getElementById('promptsTabPanel').classList.toggle('hidden', activeInspectorTab !== 'prompts');

      const filteredTools = toolSearchQuery
        ? tools.filter((t) => t.name.toLowerCase().includes(toolSearchQuery) || (t.description || '').toLowerCase().includes(toolSearchQuery))
        : tools;

      // One empty state per tab: each says why that tab is empty and offers the
      // one action that changes it, instead of a single grey "nothing here".
      const notConnected = s.status !== 'connected';
      const connectAction = notConnected
        ? '<button type="button" data-action="insp-connect" class="btn-primary mt-1">Connect</button>'
        : '';
      const toolsGrid = document.getElementById('toolsGrid');
      toolsGrid.replaceChildren();
      const runner = document.getElementById('toolRunner');
      if (toolSearchQuery && !filteredTools.length) {
        toolsGrid.innerHTML = emptyStateHtml({
          icon: EMPTY_ICONS.search,
          title: 'No tools match this filter',
          body: `Nothing in ${escapeHtml(s.name)} matches \u201c${escapeHtml(toolSearchQuery)}\u201d.`,
          action: '<button type="button" data-action="clear-tool-filter" class="btn-secondary mt-1">Clear filter</button>'
        });
        runner.classList.add('hidden');
      } else if (!tools.length) {
        toolsGrid.innerHTML = notConnected
          ? emptyStateHtml({
              icon: EMPTY_ICONS.lock,
              title: `Connect ${escapeHtml(s.name)} to stream tools`,
              body: s.authType === 'oauth'
                ? 'OAuth authorization is still pending. Authorize access and its tool definitions stream into your unified endpoint.'
                : 'Its tool definitions stream into your unified endpoint as soon as the connection succeeds.',
              action: connectAction
            })
          : emptyStateHtml({
              icon: EMPTY_ICONS.list,
              title: 'This server exposes no tools',
              body: 'The connection succeeded but the server returned an empty tool list. Resources and prompts may still be available.',
              action: '<button type="button" data-action="insp-connect" class="btn-secondary mt-1">Re-check</button>'
            });
      } else {
        // Progressive disclosure for the tool list: a server that advertises
        // thirty tools used to render thirty buttons at once. Six rows and a
        // "Show all N tools" control is the same list, one click away. A search
        // is never capped - the user asked for those matches.
        const canCollapse = !toolSearchQuery && filteredTools.length > TOOL_PREVIEW_COUNT;
        const expanded = toolsExpandedFor === s.id;
        const shownTools = canCollapse && !expanded ? filteredTools.slice(0, TOOL_PREVIEW_COUNT) : filteredTools;
        for (const t of shownTools) {
          const active = selectedTool && selectedTool.name === t.name;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `w-full rounded-lg border p-3 text-left transition ${active ? 'border-indigo-500 bg-indigo-50/50' : 'border-zinc-200 bg-white hover:border-zinc-300'}`;
          btn.onclick = () => selectTool(t);
          btn.innerHTML = `
            <p class="truncate font-mono text-[12px] font-semibold text-indigo-700">${escapeHtml(t.name)}</p>
            <p class="mt-1 line-clamp-2 t-body-sm text-zinc-600">${escapeHtml(t.description || 'No description')}</p>
          `;
          toolsGrid.appendChild(btn);
        }
        if (canCollapse) {
          const toggle = document.createElement('button');
          toggle.type = 'button';
          toggle.className = 'btn-secondary w-full';
          toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
          toggle.textContent = expanded
            ? `Show fewer tools (first ${TOOL_PREVIEW_COUNT})`
            : `Show all ${filteredTools.length} tools`;
          toggle.onclick = () => {
            toolsExpandedFor = expanded ? null : s.id;
            renderInspector();
          };
          toolsGrid.appendChild(toggle);
        }
      }

      const toolsGridWrap = document.getElementById('toolsTabGrid');
      if (toolsGridWrap) toolsGridWrap.classList.toggle('md:grid-cols-2', Boolean(selectedTool));

      if (selectedTool && activeInspectorTab === 'tools') {
        runner.classList.remove('hidden');
        document.getElementById('runToolName').textContent = selectedTool.name;
        document.getElementById('runToolDesc').textContent = selectedTool.description || '';
        const matched = getMatchingSkills(s, selectedTool);
        const box = document.getElementById('suggestedSkillsBox');
        const list = document.getElementById('suggestedSkillsList');
        list.replaceChildren();
        if (matched.length) {
          box.classList.remove('hidden');
          for (const sk of matched) {
            const li = document.createElement('li');
            li.textContent = `${sk.name} [${sk.tier.toUpperCase()}] \u2014 ${sk.instructions.slice(0, 90)}`;
            list.appendChild(li);
          }
        } else {
          box.classList.add('hidden');
        }
      } else {
        runner.classList.add('hidden');
      }

      const resEl = document.getElementById('resourcesTabPanel');
      resEl.replaceChildren();
      if (!resources.length) {
        resEl.innerHTML = emptyStateHtml({
          icon: EMPTY_ICONS.doc,
          title: notConnected ? 'Connect to read its resources' : 'No resources advertised',
          body: notConnected
            ? 'Resources are read-only documents a server publishes. They appear here after a successful connection.'
            : `${escapeHtml(s.name)} publishes no resources right now. Anything it does expose is on the Tools tab.`,
          action: notConnected ? connectAction : ''
        });
      } else {
        for (const r of resources) {
          const d = document.createElement('div');
          d.className = 'rounded-lg border border-zinc-200 bg-white p-3';
          d.innerHTML = `<p class="t-subtitle text-zinc-900">${escapeHtml(r.name)}</p><p class="mt-0.5 break-words font-mono text-[12px] text-indigo-600">${escapeHtml(r.uri)}</p>`;
          resEl.appendChild(d);
        }
      }

      const prmEl = document.getElementById('promptsTabPanel');
      prmEl.replaceChildren();
      if (!prompts.length) {
        prmEl.innerHTML = emptyStateHtml({
          icon: EMPTY_ICONS.chat,
          title: notConnected ? 'Connect to read its prompts' : 'No prompts advertised',
          body: notConnected
            ? 'Prompts are reusable instructions a server ships. They appear here after a successful connection.'
            : `${escapeHtml(s.name)} publishes no prompts right now.`,
          action: notConnected ? connectAction : ''
        });
      } else {
        for (const p of prompts) {
          const d = document.createElement('div');
          d.className = 'rounded-lg border border-zinc-200 bg-white p-3';
          d.innerHTML = `<p class="font-mono text-[12px] font-semibold text-indigo-700">${escapeHtml(p.name)}</p>${p.description ? `<p class="mt-1 t-body-sm text-zinc-600">${escapeHtml(p.description)}</p>` : ''}`;
          prmEl.appendChild(d);
        }
      }
    }

    // --- Env tab ----------------------------------------------------------------
    // A project owns several named env files (.env, .env.local, .env.prod).
    // The list response carries metadata only - id, project, filename, size,
    // updatedAt - so no secret is on screen, or in this closure, until the
    // user presses Reveal or Edit for one file. That split is the point: a
    // shoulder-surfer sees names, and an accidental screenshot holds no keys.
    const ENV_MAX_BYTES = 64 * 1024;
    let envFiles = [];
    let envLoaded = false;
    let envEditingId = null; // null while the form is creating a new file
    const envRevealed = new Map(); // id -> plaintext, only while revealed

    function setEnvError(msg) {
      const box = document.getElementById('envError');
      if (!box) return;
      if (!msg) {
        box.textContent = '';
        box.classList.add('hidden');
        return;
      }
      box.textContent = msg;
      box.classList.remove('hidden');
    }

    function setEnvStatus(msg) {
      const el = document.getElementById('envStatus');
      if (el) el.textContent = msg || '';
    }

    function formatEnvBytes(n) {
      const bytes = Number(n) || 0;
      if (bytes < 1024) return `${bytes} B`;
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    function formatEnvWhen(ts) {
      const n = Number(ts) || 0;
      if (!n) return 'never';
      try {
        return new Date(n).toLocaleString();
      } catch {
        return 'unknown';
      }
    }

    function groupEnvByProject(files) {
      const byProject = new Map();
      for (const f of files) {
        const key = f.project || 'Unnamed project';
        if (!byProject.has(key)) byProject.set(key, []);
        byProject.get(key).push(f);
      }
      return [...byProject.entries()];
    }

    function envFileRow(f) {
      const li = document.createElement('li');
      li.className = 'min-w-0 p-3';
      const revealed = envRevealed.has(f.id);
      li.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="min-w-0">
            <code class="break-all font-mono text-[13px] font-semibold text-indigo-700">${escapeHtml(f.filename)}</code>
            <p class="t-body-sm text-zinc-500">${escapeHtml(formatEnvBytes(f.bytes))} · updated ${escapeHtml(formatEnvWhen(f.updatedAt))}</p>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" class="btn-secondary" data-env-reveal="${escapeHtml(f.id)}" aria-expanded="${revealed ? 'true' : 'false'}">${revealed ? 'Hide' : 'Reveal'}</button>
            <button type="button" class="btn-ghost" data-env-copy="${escapeHtml(f.id)}" aria-label="Copy ${escapeHtml(f.filename)} for ${escapeHtml(f.project)}">Copy</button>
            <button type="button" class="btn-ghost" data-env-edit="${escapeHtml(f.id)}" aria-label="Edit ${escapeHtml(f.filename)} for ${escapeHtml(f.project)}">Edit</button>
            <button type="button" class="btn-danger-ghost" data-env-delete="${escapeHtml(f.id)}" aria-label="Delete ${escapeHtml(f.filename)} for ${escapeHtml(f.project)}">Delete</button>
          </div>
        </div>
        ${
          revealed
            ? `<pre class="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-zinc-200 bg-zinc-50 p-2 font-mono text-[12px] text-zinc-800" tabindex="0" aria-label="${escapeHtml(f.filename)} contents">${escapeHtml(envRevealed.get(f.id))}</pre>`
            : ''
        }
      `;
      return li;
    }

    function renderEnvList() {
      const listEl = document.getElementById('envList');
      if (!listEl) return;
      const signedOut = document.getElementById('envSignedOut');
      const newBtn = document.getElementById('envNewBtn');
      if (!currentUser) {
        signedOut?.classList.remove('hidden');
        newBtn?.classList.add('hidden');
        listEl.replaceChildren();
        return;
      }
      signedOut?.classList.add('hidden');
      newBtn?.classList.remove('hidden');
      listEl.replaceChildren();
      if (!envFiles.length) {
        listEl.innerHTML = emptyStateHtml({
          icon: EMPTY_ICONS.doc,
          title: 'No env files yet',
          body: 'Add a .env, .env.local or .env.prod for a project. Each file is encrypted at rest in your account.'
        });
        return;
      }
      for (const [project, files] of groupEnvByProject(envFiles)) {
        const section = document.createElement('section');
        section.className = 'min-w-0 overflow-hidden rounded-xl border border-zinc-200 bg-white';
        const heading = document.createElement('h3');
        heading.className = 'break-all border-b border-zinc-100 px-3 py-2 t-subtitle text-zinc-900';
        heading.textContent = project;
        const ul = document.createElement('ul');
        ul.className = 'divide-y divide-zinc-100';
        for (const f of files) ul.appendChild(envFileRow(f));
        section.append(heading, ul);
        listEl.appendChild(section);
      }
    }

    async function loadEnvFiles({ force = false } = {}) {
      if (!currentUser) {
        envFiles = [];
        envLoaded = false;
        renderEnvList();
        return;
      }
      if (envLoaded && !force) {
        renderEnvList();
        return;
      }
      setEnvError('');
      try {
        const res = await fetch(`${API_PREFIX}/env`, {
          credentials: 'same-origin',
          cache: 'no-store'
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `Failed to load env files (HTTP ${res.status}).`);
        }
        envFiles = Array.isArray(data.files) ? data.files : [];
        envLoaded = true;
      } catch (err) {
        setEnvError(err.message || 'Failed to load env files.');
      }
      renderEnvList();
    }

    // The one place the plaintext of a stored file enters the page. Every
    // caller either shows it to the user (Reveal) or puts it in the editor.
    async function fetchEnvFileContent(id) {
      const res = await fetch(`${API_PREFIX}/env/${encodeURIComponent(id)}`, {
        credentials: 'same-origin',
        cache: 'no-store'
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `Could not read that env file (HTTP ${res.status}).`);
      }
      return typeof data.file?.content === 'string' ? data.file.content : '';
    }

    function openEnvForm({ id = null, project = '', filename = '', content = '' } = {}) {
      const form = document.getElementById('envForm');
      if (!form) return;
      envEditingId = id;
      const projectEl = document.getElementById('envProjectInput');
      const filenameEl = document.getElementById('envFilenameInput');
      const contentEl = document.getElementById('envContentInput');
      const saveBtn = document.getElementById('envSaveBtn');
      if (projectEl) projectEl.value = project;
      if (filenameEl) filenameEl.value = filename;
      if (contentEl) contentEl.value = content;
      if (saveBtn) saveBtn.textContent = id ? 'Save changes' : 'Save';
      form.classList.remove('hidden');
      setEnvError('');
      (projectEl && !id ? projectEl : contentEl)?.focus();
    }

    function closeEnvForm() {
      const form = document.getElementById('envForm');
      envEditingId = null;
      form?.classList.add('hidden');
      document.getElementById('envForm')?.reset();
    }

    async function saveEnvForm() {
      const projectEl = document.getElementById('envProjectInput');
      const filenameEl = document.getElementById('envFilenameInput');
      const contentEl = document.getElementById('envContentInput');
      const saveBtn = document.getElementById('envSaveBtn');
      const project = String(projectEl?.value || '').trim();
      const filename = String(filenameEl?.value || '').trim();
      const content = String(contentEl?.value || '');
      if (!project || !filename) {
        setEnvError('Project and filename are both required.');
        return;
      }
      if (new TextEncoder().encode(content).length > ENV_MAX_BYTES) {
        setEnvError('Env file is too large (max 64 KB).');
        return;
      }
      setEnvError('');
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving…';
      }
      try {
        const editing = envEditingId;
        const res = await fetch(
          editing ? `${API_PREFIX}/env/${encodeURIComponent(editing)}` : `${API_PREFIX}/env`,
          {
            method: editing ? 'PATCH' : 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ project, filename, content })
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(data.error || `Could not save the env file (HTTP ${res.status}).`);
        }
        if (editing) envRevealed.delete(editing);
        closeEnvForm();
        await loadEnvFiles({ force: true });
        setEnvStatus(`${filename} saved.`);
      } catch (err) {
        setEnvError(err.message || 'Could not save the env file.');
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = envEditingId ? 'Save changes' : 'Save';
        }
      }
    }

    async function deleteEnvFile(id) {
      const file = envFiles.find((f) => f.id === id);
      if (!file) return;
      setEnvError('');
      try {
        const res = await fetch(`${API_PREFIX}/env/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          credentials: 'same-origin'
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(data.error || `Could not delete the env file (HTTP ${res.status}).`);
        }
        envRevealed.delete(id);
        if (envEditingId === id) closeEnvForm();
        await loadEnvFiles({ force: true });
        setEnvStatus(`${file.filename} deleted.`);
      } catch (err) {
        setEnvError(err.message || 'Could not delete the env file.');
      }
    }

    function wireEnvPanel() {
      const listEl = document.getElementById('envList');
      document.getElementById('envNewBtn')?.addEventListener('click', () => openEnvForm());
      document.getElementById('envCancelBtn')?.addEventListener('click', () => closeEnvForm());
      document.getElementById('envForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        saveEnvForm();
      });
      listEl?.addEventListener('click', async (e) => {
        const revealBtn = e.target.closest('[data-env-reveal]');
        if (revealBtn) {
          const id = revealBtn.getAttribute('data-env-reveal');
          if (envRevealed.has(id)) {
            envRevealed.delete(id);
            renderEnvList();
            setEnvStatus('Contents hidden.');
            return;
          }
          revealBtn.disabled = true;
          try {
            const content = await fetchEnvFileContent(id);
            envRevealed.set(id, content);
            setEnvError('');
            renderEnvList();
          } catch (err) {
            setEnvError(err.message || 'Could not read that env file.');
            renderEnvList();
          }
          return;
        }
        const copyBtn = e.target.closest('[data-env-copy]');
        if (copyBtn) {
          const id = copyBtn.getAttribute('data-env-copy');
          const file = envFiles.find((f) => f.id === id);
          try {
            const content = envRevealed.has(id) ? envRevealed.get(id) : await fetchEnvFileContent(id);
            await copyWithFeedback(copyBtn, content);
            setEnvStatus(`${file?.filename || 'Env file'} copied to the clipboard.`);
          } catch (err) {
            setEnvError(err.message || 'Could not copy that env file.');
          }
          return;
        }
        const editBtn = e.target.closest('[data-env-edit]');
        if (editBtn) {
          const id = editBtn.getAttribute('data-env-edit');
          const file = envFiles.find((f) => f.id === id);
          if (!file) return;
          try {
            const content = envRevealed.has(id) ? envRevealed.get(id) : await fetchEnvFileContent(id);
            openEnvForm({ id, project: file.project, filename: file.filename, content });
          } catch (err) {
            setEnvError(err.message || 'Could not read that env file.');
          }
          return;
        }
        const delBtn = e.target.closest('[data-env-delete]');
        if (delBtn) {
          const id = delBtn.getAttribute('data-env-delete');
          const file = envFiles.find((f) => f.id === id);
          if (!file) return;
          confirmAction({
            title: 'Delete this env file?',
            body: `${file.project} / ${file.filename} will be removed from your account. This cannot be undone.`,
            confirmLabel: 'Delete',
            onConfirm: () => deleteEnvFile(id)
          });
        }
      });
    }

    // --- Discovery drawer ------------------------------------------------------
    // Three discovery panels share one region, as the prototype's drawer does.
    // The panels are static DOM: switching tabs only flips `hidden`,
    // `aria-selected` and the roving tabindex. It never re-renders and never
    // re-fetches, so each panel keeps its own async state - a skills.sh fetch
    // that failed stays failed (with its Retry) while the user looks at the
    // catalog, and a skeleton that was on screen is still on screen on return.
    const DISCOVERY_TABS = ['skills', 'skillssh', 'catalog', 'env'];
    let discoveryTab = 'skills';

    function discoveryTabEl(name) {
      return document.getElementById(`discoveryTab-${name}`);
    }

    function discoveryPanelEl(name) {
      return document.getElementById(`discoveryPanel-${name}`);
    }

    // Only visibility and the tab ARIA change here. Anything that renders into
    // a panel does so from its own loader, which runs whether or not the panel
    // is on screen.
    function activateDiscoveryTab(name, { focus = false } = {}) {
      if (!DISCOVERY_TABS.includes(name)) return;
      discoveryTab = name;
      for (const key of DISCOVERY_TABS) {
        const tab = discoveryTabEl(key);
        const panel = discoveryPanelEl(key);
        const on = key === name;
        if (tab) {
          tab.setAttribute('aria-selected', on ? 'true' : 'false');
          tab.tabIndex = on ? 0 : -1;
        }
        if (panel) panel.hidden = !on;
      }
      // The env panel is the one that needs a fetch: its list lives in the
      // account, not in the page. Loading it on first activation keeps the
      // other tabs' rule (a panel owns its own async state) intact.
      if (name === 'env') loadEnvFiles();
      if (focus) discoveryTabEl(name)?.focus();
    }

    function renderSkills() {
      document.getElementById('skillsCount').textContent = String(skills.length);
      const grid = document.getElementById('skillsGrid');
      grid.replaceChildren();
      if (!skills.length) {
        grid.innerHTML = '<div class="col-span-full rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-center t-body-sm text-zinc-500">No custom skills yet. Create a playbook to guide your agent across tools.</div>';
        renderGridPagination('skillsPagination', { total: 0, visible: 0, expanded: false, showAllLabel: '', loadMoreLabel: '', onExpand: () => {}, onLoadMore: () => {}, onCollapse: () => {} });
        return;
      }
      const limit = skillsExpanded ? Math.min(skillsVisibleCount, skills.length) : Math.min(GRID_PAGE_SIZE, skills.length);
      const slice = skills.slice(0, limit);
      const buildSkillCard = (sk, i) => {
        const card = document.createElement('article');
        card.className = `flex min-w-0 flex-col justify-between rounded-xl border border-zinc-200 bg-white p-3 shadow-xs sm:p-4 ${i >= GRID_PAGE_SIZE ? ' deferred-card' : ''}`;
        const tagsHtml = (!sk.attachedMcps?.length)
          ? '<span class="rounded bg-emerald-50 px-1.5 py-0.5 text-[12px] font-medium text-emerald-700">Independent</span>'
          : sk.attachedMcps.slice(0, 2).map((att) => {
              const owner = att.serverName
                || att.slug
                || (att.serverId ? servers.find((srv) => srv.id === att.serverId)?.name : '')
                || att.url
                || 'Linked server';
              return `<span class="max-w-full truncate rounded bg-zinc-100 px-1.5 py-0.5 text-[12px] font-medium text-zinc-700" title="${escapeHtml(att.serverId || owner)}">${escapeHtml(owner)}</span>`;
            }).join(' ');
        card.innerHTML = `
          <div class="min-w-0">
            <div class="flex items-start justify-between gap-1.5">
              <h3 class="line-clamp-2 t-subtitle text-zinc-900">${escapeHtml(sk.name)}</h3>
              <span class="shrink-0 rounded-full border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[12px] font-semibold uppercase text-indigo-700">${escapeHtml(sk.tier || 'low')}</span>
            </div>
            ${sk.description ? `<p class="mt-1 line-clamp-1 t-body-sm text-zinc-500">${escapeHtml(sk.description)}</p>` : ''}
            <p class="mt-1.5 line-clamp-2 t-body-sm text-zinc-700 sm:mt-2 sm:line-clamp-3">${escapeHtml(sk.instructions)}</p>
            <div class="mt-2.5 flex flex-wrap gap-1 sm:mt-3">${tagsHtml}</div>
          </div>
          <div class="mt-2.5 flex flex-wrap items-center justify-end gap-1 border-t border-zinc-100 pt-2 sm:mt-3 sm:gap-3 sm:pt-2.5">
            <button type="button" data-edit-skill="${escapeHtml(sk.id)}" aria-label="Edit skill ${escapeHtml(sk.name)}" class="btn-ghost">Edit</button>
            <button type="button" data-delete-skill="${escapeHtml(sk.id)}" aria-label="Remove skill ${escapeHtml(sk.name)}" class="btn-danger-ghost">Remove</button>
          </div>
        `;
        return card;
      };
      appendCardsChunked(grid, slice, buildSkillCard);
      renderGridPagination('skillsPagination', {
        total: skills.length,
        visible: slice.length,
        expanded: skillsExpanded,
        showAllLabel: `Show all (${skills.length})`,
        loadMoreLabel: `Load more (${skills.length - slice.length} remaining)`,
        onExpand: () => {
          skillsExpanded = true;
          // "Show all (N)" promises all N: reveal every skill, not a page of them.
          skillsVisibleCount = skills.length;
          renderSkills();
        },
        onLoadMore: () => {
          skillsVisibleCount = Math.min(skillsVisibleCount + GRID_PAGE_SIZE, skills.length);
          renderSkills();
        },
        onCollapse: () => {
          skillsExpanded = false;
          skillsVisibleCount = GRID_PAGE_SIZE;
          renderSkills();
        }
      });
    }

    function selectServer(id) {
      selectedServerId = id;
      selectedTool = null;
      render();
    }

    // --- Card flip ------------------------------------------------------------
    // The flip is a per-card disclosure: it shows the full record for that one
    // server without moving the page. Because render() rebuilds the list, the
    // open card lives in flippedServerId and every rebuild re-applies it.
    function serverCardEl(id) {
      for (const el of document.querySelectorAll('[data-server-card]')) {
        if (el.getAttribute('data-server-card') === id) return el;
      }
      return null;
    }

    // The face that is turned away is aria-hidden AND inert, so a screen reader
    // and the Tab ring both skip it: a card has one face at a time, in every
    // sense. The ⋯ toggle sits outside the faces, so it never goes inert itself.
    function syncCardFlip(card, flipped) {
      if (!card) return;
      card.setAttribute('data-flipped', flipped ? 'true' : 'false');
      const toggle = card.querySelector('[data-flip-server]');
      if (toggle) toggle.setAttribute('aria-expanded', flipped ? 'true' : 'false');
      const faces = [
        [card.querySelector('[data-face="front"]'), flipped],
        [card.querySelector('[data-face="back"]'), !flipped]
      ];
      for (const [face, hidden] of faces) {
        if (!face) continue;
        if (hidden) {
          face.setAttribute('aria-hidden', 'true');
          face.setAttribute('inert', '');
        } else {
          face.removeAttribute('aria-hidden');
          face.removeAttribute('inert');
        }
      }
    }

    function openCardFlip(id, { focus = true } = {}) {
      if (flippedServerId && flippedServerId !== id) syncCardFlip(serverCardEl(flippedServerId), false);
      const card = serverCardEl(id);
      if (!card) {
        flippedServerId = null;
        return;
      }
      flippedServerId = id;
      syncCardFlip(card, true);
      // Focus lands on the back face's first control, which is Back: the way out
      // is the first thing you reach, not the last.
      if (focus) card.querySelector('[data-flip-back]')?.focus();
    }

    function closeCardFlip(id, { focus = true } = {}) {
      const card = serverCardEl(id);
      syncCardFlip(card, false);
      if (flippedServerId === id) flippedServerId = null;
      if (focus) card?.querySelector('[data-flip-server]')?.focus();
    }

    // The back face is read-only, so it holds no action that re-renders the list:
    // the only control on it is Back, which closes the flip and hands focus to
    // the ⋯ toggle.

    function selectTool(tool) {
      selectedTool = tool;
      const sample = {};
      const props = tool.inputSchema?.properties || {};
      for (const [k, v] of Object.entries(props)) {
        if (v.type === 'string') sample[k] = '';
        else if (v.type === 'number' || v.type === 'integer') sample[k] = 0;
        else if (v.type === 'boolean') sample[k] = false;
      }
      document.getElementById('runToolArgs').value = JSON.stringify(sample, null, 2);
      document.getElementById('runToolOutput').textContent = 'Ready.';
      renderInspector();
      syncToolOutputToggle();
    }

    async function toggleConnection(id) {
      const s = servers.find((x) => x.id === id);
      if (!s) return;
      if (s.status === 'connected') {
        s.status = 'disconnected';
        s.sessionId = undefined;
        saveState();
        render();
        fetch(API_BASE, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            action: 'disconnect',
            serverId: s.id,
            url: s.url,
            transport: s.transport,
            authType: s.authType,
            sessionId: s.sessionId
          })
        }).catch(() => {});
      } else {
        await connectServer(id);
      }
    }

    function requestDeleteServer(delId) {
      const srv = servers.find((x) => x.id === delId);
      if (!srv) return;
      const scope = currentUser && dbConfigured ? 'this browser and your account' : 'this browser';
      confirmAction({
        title: 'Remove MCP server?',
        body: `"${srv.name}" and its saved tool list will be removed from ${scope}. This cannot be undone.`,
        confirmLabel: 'Remove server',
        onConfirm: async () => {
          await deleteServerById(delId);
          showBanner(`Removed "${srv.name}".`, 'info');
          focusAfterRemoval('[data-select-server]');
        }
      });
    }

    function requestDeleteSkill(id) {
      const sk = skills.find((x) => x.id === id);
      if (!sk) return;
      const scope = currentUser && dbConfigured ? 'this browser and your account' : 'this browser';
      confirmAction({
        title: 'Remove agent skill?',
        body: `"${sk.name}" will be removed from ${scope}. This cannot be undone.`,
        confirmLabel: 'Remove skill',
        onConfirm: async () => {
          await deleteSkillById(id);
          showBanner(`Removed "${sk.name}".`, 'info');
          focusAfterRemoval('[data-edit-skill]');
        }
      });
    }

    async function deleteServerById(delId) {
      servers = servers.filter((x) => x.id !== delId);
      if (selectedServerId === delId) selectedServerId = servers[0]?.id || null;
      selectedTool = null;
      saveState();
      render();
      if (currentUser && dbConfigured) {
        fetch(`${API_PREFIX}/servers?id=${encodeURIComponent(delId)}`, {
          method: 'DELETE',
          credentials: 'same-origin'
        }).catch(() => {});
      }
    }

    // Google-backed catalog entries (and GitHub) authenticate through a
    // per-service login route on the worker. Those routes take the Google
    // scope and the redirect back to the dashboard, so the browser has to
    // navigate to them — a plain bearer "connect" has no token to send and
    // just fails. Map a server (by catalog slug or endpoint host) to the
    // worker path that starts its real OAuth consent flow.
    const OAUTH_SERVICE_ROUTES = [
      { slug: 'google-sheets-mcp', path: 'gsheets', label: 'Google Sheets', hosts: ['sheets.googleapis.com'] },
      { slug: 'google-docs-mcp', path: 'gdocs', label: 'Google Docs', hosts: ['docs.googleapis.com'] },
      { slug: 'google-forms-mcp', path: 'gforms', label: 'Google Forms', hosts: ['forms.googleapis.com'] },
      { slug: 'google-slides-mcp', path: 'gslides', label: 'Google Slides', hosts: ['slides.googleapis.com'] },
      { slug: 'google-apps-script-mcp', path: 'gappsscript', label: 'Google Apps Script', hosts: ['script.googleapis.com'] },
      { slug: 'gmail-mcp', path: 'gmail', label: 'Gmail', hosts: ['gmailmcp.googleapis.com'] },
      { slug: 'blogger-mcp', path: 'blogger', label: 'Google Blogger', hosts: ['blogger.googleapis.com'] },
      { slug: 'github-remote-mcp', path: 'github', label: 'GitHub', hosts: ['api.githubcopilot.com'] }
    ];

    // The host a server URL points at, lowercased, without scheme, port or
    // path. A value that is not a parseable URL still yields its leading
    // host-ish token, so a bare "sheets.googleapis.com/v4" matches too.
    function urlHost(raw) {
      const u = String(raw || '').trim().toLowerCase();
      if (!u) return '';
      try {
        return new URL(u).hostname;
      } catch {}
      const bare = u.replace(/^[a-z][a-z0-9+.-]*:\/\//, '').split(/[/?#]/)[0];
      return bare.split('@').pop().split(':')[0];
    }

    function oauthServiceFor(s) {
      const slug = String(s?.slug || '').toLowerCase();
      for (const route of OAUTH_SERVICE_ROUTES) if (slug && slug === route.slug) return route;
      // Host matching is what lets a server added by hand - no slug at all, or
      // a slug the catalog never used - still reach its service's login route.
      const host = urlHost(s?.url);
      if (!host) return null;
      for (const route of OAUTH_SERVICE_ROUTES) {
        if (route.hosts.some((h) => host === h || host.endsWith(`.${h}`))) return route;
      }
      return null;
    }

    // A server whose service has a real login route on the worker, and that the
    // caller has not asked to connect quietly (a return from consent).
    function serviceLoginRouteFor(s, opts = {}) {
      if (!s || s.authType === 'none' || opts.skipOAuthRedirect) return null;
      return oauthServiceFor(s);
    }

    function oauthLoginUrl(servicePath) {
      const returnTo = '/yantra/#mcp-hub';
      return `${API_PREFIX}/oauth/${servicePath}/login?return_to=${encodeURIComponent(returnTo)}`;
    }

    function startOAuthLogin(route) {
      window.location.href = oauthLoginUrl(route.path);
    }

    async function connectServer(id, opts = {}) {
      const s = servers.find((x) => x.id === id);
      if (!s) return;
      selectedServerId = id;
      const wasConnected = s.status === 'connected';
      s.status = 'connecting';
      s.lastError = '';
      render();

      // An OAuth server with no token yet cannot be connected by a plain
      // connect call: hand it to the worker's generic MCP OAuth flow
      // (RFC 9728/8414 discovery, dynamic client registration, PKCE), which
      // redirects back to /yantra?mcp_oauth_connected=<name>. A server that
      // already holds credentials server-side (hasCredentials) or is already
      // connected re-connects through the normal path below.
      const hasToken = Boolean(String(s.bearerToken || '').trim());
      const authorizedElsewhere = Boolean(s.hasCredentials) || wasConnected;

      // A Google-backed (or GitHub) catalog MCP has no bearer token to paste:
      // its consent flow lives on the worker's per-service login route. Send
      // the browser there so Google's consent screen opens. A no-auth server
      // (A2) is never sent here, and a server that already holds credentials
      // reconnects through the normal path below.
      const serviceLogin = serviceLoginRouteFor(s, opts);
      // The per-service login route is the only flow that can mint a token for
      // these services: Google's endpoints publish no MCP OAuth metadata, so
      // the generic flow can only answer with a sentence about metadata the
      // user cannot act on. Every failed attempt below therefore falls back to
      // the login route rather than that sentence.
      const fallBackToServiceLogin = () => {
        s.status = 'disconnected';
        saveState();
        startOAuthLogin(serviceLogin);
      };
      if (serviceLogin && !hasToken && !authorizedElsewhere) {
        fallBackToServiceLogin();
        return;
      }

      if (s.authType === 'oauth' && !hasToken && !authorizedElsewhere) {
        try {
          const res = await fetchWithDeadline(`${API_PREFIX}/oauth/mcp/start`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({
              url: s.url,
              name: s.name,
              slug: s.slug,
              serverId: s.id,
              transport: s.transport,
              ...(s.clientId ? { clientId: s.clientId } : {}),
              ...(s.clientSecret ? { clientSecret: s.clientSecret } : {})
            })
          });
          const { data, html } = await readResponseBody(res);
          if (res.ok && data?.authorizeUrl) {
            // Leaving the page: do not leave a stuck "connecting" in local
            // state if the user comes back with the browser Back button.
            s.status = 'disconnected';
            saveState();
            window.location.href = data.authorizeUrl;
            return;
          }
          if (data?.loginUrl) {
            window.location.href = data.loginUrl;
            return;
          }
          // Discovery failed (the host advertises no RFC 9728/8414 document)
          // or the start call was rejected: a service with its own login route
          // gets that route, not the metadata sentence.
          if (serviceLogin) {
            fallBackToServiceLogin();
            return;
          }
          throw failureError(classifyResponseFailure(res, html));
        } catch (err) {
          if (serviceLogin) {
            fallBackToServiceLogin();
            return;
          }
          s.status = 'error';
          s.lastError = humanFailure(err);
        }
        saveState();
        render();
        return;
      }

      try {
        const res = await fetchWithDeadline(API_BASE, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            action: 'connect',
            serverId: s.id,
            slug: s.slug,
            name: s.name,
            url: s.url,
            transport: s.transport,
            authType: s.authType,
            bearerToken: s.bearerToken
          })
        });
        const { data, html } = await readResponseBody(res);
        if (!res.ok || !data?.ok) throw failureError(classifyResponseFailure(res, html));
        s.status = 'connected';
        if (data.resolvedUrl) s.url = data.resolvedUrl;
        s.sessionId = data.sessionId;
        s.serverInfo = data.serverInfo;
        s.tools = data.tools || [];
        s.resources = data.resources || [];
        s.prompts = data.prompts || [];
      } catch (err) {
        // A pasted token, or a credential the worker already held, can be
        // stale: for a service with its own login route, re-consent is the one
        // action that fixes it, so go there instead of reporting a failure.
        if (serviceLogin) {
          fallBackToServiceLogin();
          return;
        }
        // The server stays in the list with its sentence and its Connect /
        // Edit controls, so a failed connect is never a dead end.
        s.status = 'error';
        s.lastError = humanFailure(err);
      }
      saveState();
      render();
    }

    // The response box is capped so the inspector stays usable; the toggle is
    // only offered when there is more text than fits, and says so (aria-expanded).
    function syncToolOutputToggle() {
      const outEl = document.getElementById('runToolOutput');
      const btn = document.getElementById('runToolOutputToggle');
      if (!outEl || !btn) return;
      if (outEl.classList.contains('output-expanded')) {
        btn.classList.remove('hidden');
        btn.setAttribute('aria-expanded', 'true');
        btn.textContent = 'Collapse';
        return;
      }
      const overflowing = outEl.scrollHeight > outEl.clientHeight + 4;
      btn.classList.toggle('hidden', !overflowing);
      btn.setAttribute('aria-expanded', 'false');
      btn.textContent = 'Expand';
    }

    async function executeSelectedTool() {
      const s = servers.find((x) => x.id === selectedServerId);
      if (!s || !selectedTool) return;
      const outEl = document.getElementById('runToolOutput');
      const setOutput = (text, tone) => {
        outEl.textContent = text;
        outEl.classList.remove('text-zinc-700', 'text-emerald-700', 'text-rose-700');
        outEl.classList.add(tone === 'error' ? 'text-rose-700' : tone === 'ok' ? 'text-emerald-700' : 'text-zinc-700');
        syncToolOutputToggle();
      };
      setOutput('Running...', 'idle');
      try {
        let args;
        try {
          args = JSON.parse(document.getElementById('runToolArgs').value || '{}');
        } catch {
          setOutput('The tool arguments are not valid. Fix the argument box and run the tool again.', 'error');
          return;
        }
        const res = await fetchWithDeadline(API_BASE, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            action: 'call-tool',
            serverId: s.id,
            slug: s.slug,
            url: s.url,
            transport: s.transport,
            authType: s.authType,
            bearerToken: s.bearerToken,
            sessionId: s.sessionId,
            toolName: selectedTool.name,
            toolArgs: args
          })
        });
        const { data, html } = await readResponseBody(res);
        if (!res.ok || !data?.ok) throw failureError(classifyResponseFailure(res, html));
        setOutput(JSON.stringify(data.result, null, 2), 'ok');
      } catch (err) {
        setOutput(humanFailure(err), 'error');
      }
    }

    // --- Catalog: which entries are already in the server list ----------------
    // A saved server carries a slug when it came from the catalog; rows saved
    // before slugs were recorded are matched on the endpoint instead, with a
    // trailing slash ignored so a pasted URL still matches. renderCatalog()
    // reads `servers` fresh, so a rebuild after an add or a remove flips the
    // button without a page reload.
    function normalizeEndpoint(u) {
      return String(u || '').trim().replace(/\/+$/, '').toLowerCase();
    }

    function isCatalogItemAdded(item) {
      const slug = item && item.slug;
      const url = normalizeEndpoint(item && item.defaultUrl);
      return servers.some((s) => {
        if (slug && s.slug && s.slug === slug) return true;
        return Boolean(url) && normalizeEndpoint(s.url) === url;
      });
    }

    // render() runs on every server change, but only the membership of the
    // list can turn a catalog button from Add into Added (or back), so the
    // catalog is rebuilt only when that membership actually moves.
    let catalogAddedSig = null;
    function catalogAddedSignature() {
      return servers.map((s) => `${s.slug || ''}\u0000${normalizeEndpoint(s.url)}`).sort().join('\u0001');
    }

    function syncCatalogAddedState() {
      if (catalogAddedSignature() === catalogAddedSig) return;
      renderCatalog();
    }

    function setCatalogSearch(val) {
      catalogSearchQuery = String(val || '').trim().toLowerCase();
      catalogExpanded = false;
      catalogVisibleCount = GRID_PAGE_SIZE;
      renderCatalog();
    }

    function setCatalogCategory(cat) {
      selectedCatalogCategory = cat || 'All';
      catalogExpanded = false;
      catalogVisibleCount = GRID_PAGE_SIZE;
      renderCatalog();
      announceCatalogFilter();
    }

    // The category filter is a <select>: choosing an option swaps the grid but
    // says nothing to a screen reader, so the result is written into a polite
    // live region. The text is the same fact the visible count shows.
    function announceCatalogFilter() {
      const el = document.getElementById('catalogFilterStatus');
      if (!el) return;
      const scope = selectedCatalogCategory === 'All' ? 'all categories' : selectedCatalogCategory;
      const query = catalogSearchQuery ? ` matching \u201c${catalogSearchQuery}\u201d` : '';
      el.textContent = `${lastCatalogCount} connector${lastCatalogCount === 1 ? '' : 's'} in ${scope}${query}.`;
    }

    function catalogCountFor(cat) {
      return cat === 'All' ? CATALOG.length : CATALOG.filter((c) => c.category === cat).length;
    }

    // Twelve category chips wrapped to four rows at 360px. One <select> carries
    // the same options in a single row at every width, with the count in each
    // option so the list reads without being opened. The select is built once
    // and re-labelled only when the catalog itself changes, so a re-render never
    // drops the focus ring off the control the user is holding.
    function renderCategoryFilter(catsEl, categories) {
      let sel = catsEl.querySelector('#catalogCategorySelect');
      if (!sel) {
        sel = document.createElement('select');
        sel.id = 'catalogCategorySelect';
        sel.name = 'catalogCategory';
        sel.className = 'filter-select';
        sel.addEventListener('change', () => setCatalogCategory(sel.value));
        catsEl.appendChild(sel);
      }
      if (!categories.includes(selectedCatalogCategory)) selectedCatalogCategory = 'All';
      const sig = categories.map((cat) => `${cat}:${catalogCountFor(cat)}`).join('\u0000');
      if (sel.dataset.sig !== sig) {
        sel.replaceChildren();
        for (const cat of categories) {
          const opt = document.createElement('option');
          opt.value = cat;
          opt.textContent = `${cat === 'All' ? 'All categories' : cat} (${catalogCountFor(cat)})`;
          sel.appendChild(opt);
        }
        sel.dataset.sig = sig;
      }
      sel.value = selectedCatalogCategory;
    }

    async function loadCatalog() {
      catalogLoading = true;
      catalogFailed = false;
      renderCatalog();
      try {
        const cRes = await fetch(`${API_PREFIX}/catalog`, { cache: 'no-store' });
        if (!cRes.ok) throw new Error(`HTTP ${cRes.status}`);
        const cData = await cRes.json();
        if (Array.isArray(cData.catalog) && cData.catalog.length > 0) CATALOG = cData.catalog;
      } catch {
        catalogFailed = true;
      } finally {
        catalogLoading = false;
        renderCatalog();
      }
    }

    function renderCatalog() {
      catalogAddedSig = catalogAddedSignature();
      const catsEl = document.getElementById('catalogCategories');
      const gridEl = document.getElementById('catalogGrid');
      const countEl = document.getElementById('catalogCount');
      const noticeEl = document.getElementById('catalogNotice');
      if (noticeEl) {
        const showNotice = catalogFailed && !catalogLoading;
        noticeEl.classList.toggle('hidden', !showNotice);
        noticeEl.classList.toggle('flex', showNotice);
        noticeEl.innerHTML = showNotice
          ? '<span>Showing the built-in catalog \u2014 we could not refresh it.</span><button type="button" data-action="retry-catalog" class="inline-flex min-h-11 shrink-0 items-center rounded-md border border-amber-300 bg-white px-2.5 text-xs font-medium text-amber-900 hover:bg-amber-100">Retry</button>'
          : '';
      }
      if (catalogLoading) {
        // Only the select goes: the fieldset's <label> is static markup and must
        // survive a reload, otherwise the control loses its name.
        catsEl.querySelector('#catalogCategorySelect')?.remove();
        countEl.textContent = '\u2026';
        gridEl.setAttribute('aria-busy', 'true');
        gridEl.innerHTML = skeletonCards(6);
        renderGridPagination('catalogPagination', { total: 0, visible: 0, expanded: false, showAllLabel: '', loadMoreLabel: '', onExpand: () => {}, onLoadMore: () => {}, onCollapse: () => {} });
        return;
      }
      gridEl.removeAttribute('aria-busy');
      const categories = ['All', ...Array.from(new Set(CATALOG.map((c) => c.category)))];
      renderCategoryFilter(catsEl, categories);

      const filtered = CATALOG.filter((item) => {
        const matchCat = selectedCatalogCategory === 'All' || item.category === selectedCatalogCategory;
        const matchQ = !catalogSearchQuery ||
          item.name.toLowerCase().includes(catalogSearchQuery) ||
          item.category.toLowerCase().includes(catalogSearchQuery) ||
          item.description.toLowerCase().includes(catalogSearchQuery) ||
          item.defaultUrl.toLowerCase().includes(catalogSearchQuery);
        return matchCat && matchQ;
      });

      countEl.textContent = String(filtered.length);
      lastCatalogCount = filtered.length;
      const grid = gridEl;
      grid.replaceChildren();
      if (!filtered.length) {
        const hasFilter = Boolean(catalogSearchQuery) || selectedCatalogCategory !== 'All';
        const filterLabel = catalogSearchQuery || selectedCatalogCategory;
        grid.innerHTML = `<div class="col-span-full rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-center">
          <p class="t-subtitle text-zinc-700">${hasFilter ? 'No connectors match this filter' : 'No connectors available yet'}</p>
          <p class="mt-1 t-body-sm text-zinc-500">${hasFilter ? `Nothing matches \u201c${escapeHtml(filterLabel)}\u201d. Try another search or category.` : 'The catalog is empty right now. You can still add a server by URL.'}</p>
          ${hasFilter ? '<button type="button" data-action="clear-catalog-filter" class="btn-secondary mt-3">Clear filter</button>' : ''}
        </div>`;
        renderGridPagination('catalogPagination', { total: 0, visible: 0, expanded: false, showAllLabel: '', loadMoreLabel: '', onExpand: () => {}, onLoadMore: () => {}, onCollapse: () => {} });
        return;
      }
      const limit = catalogExpanded ? Math.min(catalogVisibleCount, filtered.length) : Math.min(GRID_PAGE_SIZE, filtered.length);
      const slice = filtered.slice(0, limit);
      const buildCatalogCard = (item, i) => {
        const added = isCatalogItemAdded(item);
        const card = document.createElement('article');
        card.className = `flex min-w-0 flex-col justify-between gap-2.5 rounded-xl border border-zinc-200 bg-white p-3 shadow-xs transition hover:border-zinc-300 sm:gap-3 sm:p-4 ${i >= GRID_PAGE_SIZE ? ' deferred-card' : ''}`;
        card.innerHTML = `
          <div class="min-w-0">
            <div class="flex items-start gap-1.5">
              <span class="server-logo server-logo--icon catalog-logo" aria-hidden="true" data-icon-tile></span>
              <div class="min-w-0 flex-1">
                <div class="flex items-start justify-between gap-1.5">
                  <h3 class="line-clamp-2 t-subtitle text-zinc-900">${escapeHtml(item.name)}</h3>
                  <span class="flex shrink-0 flex-wrap items-center justify-end gap-1">
                    <span class="hidden rounded bg-zinc-100 px-2 py-0.5 text-[12px] text-zinc-600 sm:inline-block">${escapeHtml(item.category)}</span>
                    <span class="badge" title="Authentication required">${escapeHtml(authLabel(item))}</span>
                  </span>
                </div>
                <p class="mt-1.5 line-clamp-3 t-body-sm text-zinc-600 sm:line-clamp-2">${escapeHtml(item.description)}</p>
              </div>
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-2">
            <code class="min-w-0 flex-1 basis-full select-all break-words text-[12px] text-zinc-500 sm:basis-auto" title="${escapeHtml(item.defaultUrl)}">${escapeHtml(item.defaultUrl)}</code>
            ${added
              ? `<button type="button" class="btn-secondary ml-auto shrink-0" disabled aria-disabled="true" aria-label="${escapeHtml(item.name)} is already added">Added</button>`
              : `<button type="button" data-use-template="${escapeHtml(item.slug)}" class="btn-primary ml-auto shrink-0" aria-label="Add ${escapeHtml(item.name)}">Add</button>`}
          </div>
        `;
        // Catalog cards sit below the first screen, so none of their icons is
        // worth a request before the card is scrolled near.
        hydrateIcon(card, { slug: item.slug, url: item.defaultUrl, iconUrl: item.iconUrl }, false);
        return card;
      };
      appendCardsChunked(grid, slice, buildCatalogCard);
      renderGridPagination('catalogPagination', {
        total: filtered.length,
        visible: slice.length,
        expanded: catalogExpanded,
        showAllLabel: `Show all (${filtered.length})`,
        loadMoreLabel: `Load more connectors (${filtered.length - slice.length} remaining)`,
        onExpand: () => {
          catalogExpanded = true;
          // "Show all (N)" promises all N: reveal the whole filtered list, so
          // every connector (Handoff MCP included) is on screen at once.
          catalogVisibleCount = filtered.length;
          renderCatalog();
        },
        onLoadMore: () => {
          catalogVisibleCount = Math.min(catalogVisibleCount + GRID_PAGE_SIZE, filtered.length);
          renderCatalog();
        },
        onCollapse: () => {
          catalogExpanded = false;
          catalogVisibleCount = GRID_PAGE_SIZE;
          renderCatalog();
        }
      });
    }

    function openModal(server) {
      pendingTemplateSlug = null;
      editingServerId = server ? server.id : null;
      document.getElementById('serverModalTitle').textContent = server ? 'Edit MCP Server' : 'Add MCP Server';
      document.getElementById('serverModalError').classList.add('hidden');
      document.getElementById('fName').value = server ? server.name : '';
      document.getElementById('fUrl').value = server ? server.url : '';
      document.getElementById('fTransport').value = server ? server.transport : 'streamable-http';
      document.getElementById('fAuthType').value = server ? server.authType : 'none';
      document.getElementById('fBearer').value = server ? (server.bearerToken || '') : '';
      document.getElementById('fClientId').value = server ? (server.clientId || '') : '';
      document.getElementById('fClientSecret').value = server ? (server.clientSecret || '') : '';
      toggleBearerInput();
      openDialog(document.getElementById('serverModal'));
    }

    function openModalWithTemplate(slug) {
      const tpl = CATALOG.find((x) => x.slug === slug);
      if (!tpl) return openModal();
      editingServerId = null;
      // Remembered so the server that comes out of this dialog keeps the
      // catalog slug it was added from, which is what the catalog matches on.
      pendingTemplateSlug = slug;
      document.getElementById('serverModalTitle').textContent = 'Add MCP Server';
      document.getElementById('serverModalError').classList.add('hidden');
      document.getElementById('fName').value = tpl.name;
      document.getElementById('fUrl').value = tpl.defaultUrl;
      document.getElementById('fTransport').value = tpl.transport;
      document.getElementById('fAuthType').value = tpl.authType;
      document.getElementById('fBearer').value = '';
      document.getElementById('fClientId').value = '';
      document.getElementById('fClientSecret').value = '';
      toggleBearerInput();
      openDialog(document.getElementById('serverModal'));
    }

    function closeModal() {
      document.getElementById('serverModal').close();
    }

    function toggleBearerInput() {
      const v = document.getElementById('fAuthType').value;
      // The client-id/secret pair serves both modes, so the wrapper shows for
      // bearer and oauth alike; only the token field is bearer-only.
      document.getElementById('fBearerWrap').classList.toggle('hidden', v === 'none');
      document.getElementById('fBearerField').classList.toggle('hidden', v !== 'bearer');
      document.getElementById('fOAuthNote').classList.toggle('hidden', v !== 'oauth');
    }

    async function saveServer() {
      const errBox = document.getElementById('serverModalError');
      errBox.classList.add('hidden');
      const name = document.getElementById('fName').value.trim() || 'MCP Server';
      const url = document.getElementById('fUrl').value.trim();
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('Protocol');
      } catch {
        errBox.textContent = 'Please enter a valid http:// or https:// MCP endpoint URL.';
        errBox.classList.remove('hidden');
        return;
      }
      const nextSrv = {
        id: editingServerId || `srv-${Date.now()}`,
        name,
        url,
        transport: document.getElementById('fTransport').value,
        authType: document.getElementById('fAuthType').value,
        bearerToken: document.getElementById('fBearer').value.trim(),
        clientId: document.getElementById('fClientId').value.trim(),
        clientSecret: document.getElementById('fClientSecret').value.trim(),
        status: 'disconnected',
        // Editing is a fresh start: the previous failure's sentence no longer
        // describes the URL and token that were just saved.
        lastError: '',
        tools: [],
        resources: [],
        prompts: []
      };
      if (!editingServerId && pendingTemplateSlug) nextSrv.slug = pendingTemplateSlug;
      pendingTemplateSlug = null;
      if (editingServerId) {
        servers = servers.map((s) => (s.id === editingServerId ? { ...s, ...nextSrv } : s));
      } else {
        servers.unshift(nextSrv);
        selectedServerId = nextSrv.id;
      }
      saveState();
      if (currentUser && dbConfigured) {
        try {
          await fetch(`${API_PREFIX}/servers`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify(nextSrv)
          });
        } catch {}
      }
      closeModal();
      await connectServer(nextSrv.id);
    }

    function setSkillAttachmentMode(mode, precheckedIds = [], toolsMap = {}) {
      skillAttachmentMode = mode;
      const indBtn = document.getElementById('skModeIndependent');
      const attBtn = document.getElementById('skModeAttached');
      indBtn.setAttribute('aria-pressed', mode === 'independent' ? 'true' : 'false');
      attBtn.setAttribute('aria-pressed', mode === 'attached' ? 'true' : 'false');
      indBtn.className = `rounded-lg border px-3 py-2 text-left text-xs ${mode === 'independent' ? 'border-indigo-600 bg-indigo-50 text-indigo-800' : 'border-zinc-200 bg-white text-zinc-700'}`;
      attBtn.className = `rounded-lg border px-3 py-2 text-left text-xs ${mode === 'attached' ? 'border-indigo-600 bg-indigo-50 text-indigo-800' : 'border-zinc-200 bg-white text-zinc-700'}`;
      const list = document.getElementById('skAttachList');
      list.classList.toggle('hidden', mode !== 'attached');
      list.replaceChildren();
      if (!servers.length) {
        list.innerHTML = '<p class="text-xs text-zinc-500">Add an MCP server first, or save as an Independent Skill.</p>';
        return;
      }
      for (const srv of servers) {
        const checked = precheckedIds.includes(srv.id);
        const wrap = document.createElement('div');
        wrap.className = 'space-y-1.5 rounded-md border border-zinc-200 bg-white p-2.5';
        wrap.innerHTML = `
          <label class="flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-900">
            <input type="checkbox" data-skill-srv="${escapeHtml(srv.id)}" ${checked ? 'checked' : ''} class="rounded border-zinc-300 text-indigo-600" />
            <span>${escapeHtml(srv.name)}</span>
          </label>
          <input type="text" data-skill-tools="${escapeHtml(srv.id)}" aria-label="Optional tool names for ${escapeHtml(srv.name)}" value="${escapeHtml(toolsMap[srv.id] || '')}" placeholder="Optional tool names (comma-separated, blank = whole MCP)" class="${checked ? '' : 'hidden '}w-full rounded border border-zinc-200 px-2 py-1 text-[12px] text-zinc-800" />
        `;
        list.appendChild(wrap);
      }
    }

    function openSkillModal(existing) {
      editingSkillId = existing ? existing.id : null;
      document.getElementById('skillModalTitle').textContent = existing ? 'Edit Agent Skill' : 'Add Agent Skill';
      document.getElementById('skSubmitBtn').textContent = existing ? 'Save Skill' : 'Add Skill';
      document.getElementById('skillFormError').classList.add('hidden');
      document.getElementById('skName').value = existing ? existing.name : '';
      document.getElementById('skDesc').value = existing ? (existing.description || '') : '';
      document.getElementById('skInstructions').value = existing ? (existing.instructions || '') : '';
      document.getElementById('skTier').value = existing ? (existing.tier || 'low') : 'low';
      const atts = existing?.attachedMcps || [];
      const mode = atts.length ? 'attached' : 'independent';
      const ids = atts.map((a) => a.serverId).filter(Boolean);
      const tMap = {};
      for (const a of atts) {
        if (a.serverId && a.toolNames?.length) tMap[a.serverId] = a.toolNames.join(', ');
      }
      setSkillAttachmentMode(mode, ids, tMap);
      openDialog(document.getElementById('skillModal'));
    }

    function closeSkillModal() {
      document.getElementById('skillModal').close();
    }

    async function saveSkill(e) {
      e.preventDefault();
      const errEl = document.getElementById('skillFormError');
      errEl.classList.add('hidden');
      const name = document.getElementById('skName').value.trim();
      const description = document.getElementById('skDesc').value.trim();
      const instructions = document.getElementById('skInstructions').value.trim();
      const tier = document.getElementById('skTier').value;
      if (!name || !instructions) {
        errEl.textContent = 'Please enter a skill name and instructions.';
        errEl.classList.remove('hidden');
        return;
      }
      const attachedMcps = [];
      if (skillAttachmentMode === 'attached') {
        for (const cb of document.querySelectorAll('[data-skill-srv]:checked')) {
          const sid = cb.getAttribute('data-skill-srv');
          const srv = servers.find((s) => s.id === sid);
          if (!srv) continue;
          const rawTools = document.querySelector(`[data-skill-tools="${CSS.escape(sid)}"]`)?.value || '';
          attachedMcps.push({
            serverId: srv.id,
            serverName: srv.name,
            url: srv.url,
            toolNames: rawTools.split(',').map((t) => t.trim()).filter(Boolean)
          });
        }
        if (!attachedMcps.length) {
          errEl.textContent = 'Pick at least one MCP to attach to, or choose Independent Skill.';
          errEl.classList.remove('hidden');
          return;
        }
      }
      const payload = { id: editingSkillId || undefined, name, description, instructions, tier, attachedMcps };
      if (currentUser && dbConfigured) {
        try {
          const res = await fetch(`${API_PREFIX}/skills`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify(payload)
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.skill) {
            const idx = skills.findIndex((s) => s.id === data.skill.id);
            if (idx >= 0) skills[idx] = data.skill;
            else skills.unshift(data.skill);
            saveLocalSkills();
            closeSkillModal();
            render();
            return;
          }
        } catch {}
      }
      const now = Date.now();
      const localSkill = {
        ...payload,
        id: editingSkillId || `skill-${now}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: now,
        updatedAt: now
      };
      const idx = skills.findIndex((s) => s.id === localSkill.id);
      if (idx >= 0) skills[idx] = localSkill;
      else skills.unshift(localSkill);
      saveLocalSkills();
      closeSkillModal();
      render();
    }

    async function deleteSkillById(id) {
      skills = skills.filter((s) => s.id !== id);
      saveLocalSkills();
      render();
      if (currentUser && dbConfigured) {
        fetch(`${API_PREFIX}/skills?id=${encodeURIComponent(id)}`, {
          method: 'DELETE',
          credentials: 'same-origin'
        }).catch(() => {});
      }
    }

    function toggleJsonPanel() {
      const el = document.getElementById('jsonPanel');
      el.classList.toggle('hidden');
      document.getElementById('exportJsonBox').textContent = buildExportJson();
    }

    // The label lives in a child so an icon-only control keeps its glyph, and
    // it sits in a live region so the result is announced, not just coloured.
    async function copyWithFeedback(btn, text) {
      const label = btn.querySelector('[data-copy-label]') || btn;
      const idle = label.textContent;
      try {
        await navigator.clipboard.writeText(text);
        label.textContent = 'Copied';
        btn.setAttribute('data-copied', '1');
      } catch {
        label.textContent = 'Copy failed \u2014 select and copy';
        btn.removeAttribute('data-copied');
      }
      setTimeout(() => { label.textContent = idle; btn.removeAttribute('data-copied'); }, 1800);
    }

    // The page has exactly one <h1>. The landing hero is its <h2> and the hub
    // header brand is a plain span, so the top-level heading is this sr-only
    // page title, moved into whichever <main> is on screen: one h1 element in
    // the document, always inside the visible main landmark and always exposed
    // to assistive tech (axe's region and page-has-heading-one both need that).
    function placePageTitle() {
      const title = document.getElementById('pageTitle');
      const hubMain = document.getElementById('hub-main-content');
      const landingMain = document.getElementById('main-content');
      const hubVisible = !document.getElementById('hubApp')?.classList.contains('hidden');
      const target = hubVisible ? hubMain : landingMain;
      if (title && target && title.parentElement !== target) target.prepend(title);
    }

    function gatewayEndpoint() {
      return (document.getElementById('gatewayUrl')?.textContent || `${window.location.origin}/yantra/mcp`).trim();
    }

    async function copyGatewayUrl(btn) {
      await copyWithFeedback(btn, gatewayEndpoint());
    }

    async function copyExportJson(btn) {
      try {
        await navigator.clipboard.writeText(document.getElementById('exportJsonBox').textContent);
        btn.textContent = 'Copied!';
      } catch {
        btn.textContent = 'Copy failed';
      }
      setTimeout(() => { btn.textContent = 'Copy JSON'; }, 1500);
    }

    function importMcpJson() {
      const errEl = document.getElementById('importJsonError');
      errEl.classList.add('hidden');
      try {
        const parsed = JSON.parse(document.getElementById('importJsonBox').value);
        if (!parsed.mcpServers || typeof parsed.mcpServers !== 'object') {
          errEl.textContent = "Expected JSON with a top-level 'mcpServers' object.";
          errEl.classList.remove('hidden');
          return;
        }
        let added = 0;
        for (const [k, v] of Object.entries(parsed.mcpServers)) {
          if (v && typeof v.url === 'string') {
            try {
              const u = new URL(v.url);
              if (u.protocol !== 'http:' && u.protocol !== 'https:') continue;
            } catch {
              continue;
            }
            servers.push({
              id: `srv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: k,
              url: v.url,
              transport: v.url.includes('/sse') ? 'sse' : 'streamable-http',
              authType: 'none',
              bearerToken: '',
              status: 'disconnected',
              tools: [],
              resources: [],
              prompts: []
            });
            added += 1;
          }
        }
        if (!added) {
          errEl.textContent = "No entries with a valid http:// or https:// 'url' were found.";
          errEl.classList.remove('hidden');
          return;
        }
        saveState();
        render();
        toggleJsonPanel();
      } catch (e) {
        errEl.textContent = `Invalid JSON: ${e.message}`;
        errEl.classList.remove('hidden');
      }
    }

    async function logoutGoogle() {
      await fetch(`${API_PREFIX}/oauth/logout`, { method: 'POST', credentials: 'same-origin' });
      window.location.reload();
    }

    async function syncCloudData() {
      if (!currentUser || !dbConfigured) return false;
      let loadedServers = false;
      try {
        let localById = new Map();
        try {
          const rawLocal = localStorage.getItem(getStorageKey());
          const parsedLocal = rawLocal ? JSON.parse(rawLocal) : [];
          if (Array.isArray(parsedLocal)) {
            localById = new Map(parsedLocal.map((item) => [item.id, item]));
          }
        } catch {}
        const res = await fetch(`${API_PREFIX}/servers`, { credentials: 'same-origin' });
        const data = await res.json();
        if (res.ok && data.ok && Array.isArray(data.servers) && data.servers.length > 0) {
          servers = migrateLegacyServers(data.servers).map((srv) => {
            const localMatch = localById.get(srv.id);
            if (srv.status !== 'connected' && (!srv.tools || srv.tools.length === 0) && localMatch?.status === 'connected') {
              return {
                ...srv,
                status: localMatch.status,
                sessionId: localMatch.sessionId,
                serverInfo: localMatch.serverInfo,
                tools: localMatch.tools || [],
                resources: localMatch.resources || [],
                prompts: localMatch.prompts || []
              };
            }
            return srv;
          });
          if (!selectedServerId) selectedServerId = servers[0].id;
          saveState();
          loadedServers = true;
        }
      } catch {}
      try {
        const sRes = await fetch(`${API_PREFIX}/skills`, { credentials: 'same-origin' });
        const sData = await sRes.json();
        if (sRes.ok && sData.ok && Array.isArray(sData.skills)) {
          skills = sData.skills;
          saveLocalSkills();
        }
      } catch {}
      return loadedServers;
    }

    async function initGoogleAuth() {
      try {
        const res = await fetch(`${API_PREFIX}/oauth/me`, { credentials: 'same-origin' });
        const data = await res.json();
        dbConfigured = Boolean(data.dbConfigured);
        const authArea = document.getElementById('authArea');
        if (data.authenticated && data.user) {
          currentUser = data.user;
          const avatarHtml = data.user.picture
            ? `<img src="${escapeHtml(data.user.picture)}" alt="" class="h-6 w-6 rounded-full border border-zinc-300" referrerpolicy="no-referrer" />`
            : `<span class="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">${escapeHtml((data.user.name || 'G')[0].toUpperCase())}</span>`;
          authArea.innerHTML = `
            <div class="inline-flex min-h-11 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-1.5 text-xs text-zinc-800 sm:px-3">
              ${avatarHtml}
              <span class="hidden max-w-[150px] truncate xl:inline" title="${escapeHtml(data.user.email)}">${escapeHtml(data.user.email || data.user.name)}</span>
              <button type="button" data-action="logout-google" class="ml-1 hidden text-zinc-600 underline hover:text-zinc-900 xl:inline">Sign out</button>
            </div>
          `;
          // Signed-in users on a phone reach Sign out through the overflow menu.
          const moreSignIn = document.getElementById('moreSignIn');
          if (moreSignIn) moreSignIn.classList.add('hidden');
          const moreSignOut = document.getElementById('moreSignOut');
          if (moreSignOut) { moreSignOut.classList.remove('hidden'); moreSignOut.classList.add('inline-flex'); }
        }
      } catch {}
    }

    // --- Dialog plumbing -----------------------------------------------------
    // <dialog>.showModal() returns focus to whatever was focused before it opened
    // only while that node is still in the document. These lists are re-rendered
    // on every change, so the opener is remembered explicitly and focus falls
    // back to the hub's main landmark when the trigger has been replaced.
    const dialogOpeners = new WeakMap();
    let lastInteracted = null;

    function openDialog(dialog, opener) {
      if (!dialog) return;
      const trigger = opener || lastInteracted || document.activeElement;
      if (trigger && trigger !== document.body && !dialog.contains(trigger) && typeof trigger.focus === 'function') {
        dialogOpeners.set(dialog, trigger);
      }
      if (!dialog.open) dialog.showModal();
    }

    function restoreDialogFocus(dialog) {
      const opener = dialogOpeners.get(dialog);
      dialogOpeners.delete(dialog);
      // The browser already restores focus to the opener on close; if the caller
      // has meanwhile focused the next item (after a delete, say), leave it be.
      const active = document.activeElement;
      if (active && active !== document.body && !dialog.contains(active)) return;
      const fallback = document.getElementById('hub-main-content');
      const target = opener && opener.isConnected ? opener : fallback;
      if (target && typeof target.focus === 'function' && target !== document.body) target.focus();
    }

    function focusAfterRemoval(selector) {
      const next = document.querySelector(selector);
      const target = next || document.getElementById('hub-main-content');
      if (target && typeof target.focus === 'function') target.focus();
    }

    // Destructive actions ask first. Cancel holds initial focus, so a stray
    // Enter or Escape can never delete anything; the backdrop is one of three
    // dismiss paths (Cancel, ✕, Escape), never the only one.
    let pendingConfirm = null;

    function confirmAction({ title, body, confirmLabel = 'Remove', onConfirm }) {
      const dlg = document.getElementById('confirmDialog');
      if (!dlg) {
        if (window.confirm(`${title}\n\n${body}`)) onConfirm();
        return;
      }
      document.getElementById('confirmTitle').textContent = title;
      document.getElementById('confirmBody').textContent = body;
      document.getElementById('confirmAcceptBtn').textContent = confirmLabel;
      pendingConfirm = onConfirm;
      openDialog(dlg);
      document.getElementById('confirmCancelBtn').focus();
    }

    function wireDialogLightDismiss(dialog) {
      if ('closedBy' in HTMLDialogElement.prototype) return;
      let pressedOutside = false;
      const isOutside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      dialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e); });
      dialog.addEventListener('pointerup', (e) => { if (pressedOutside && isOutside(e)) dialog.close(); });
    }

    wireDialogLightDismiss(document.getElementById('serverModal'));
    wireDialogLightDismiss(document.getElementById('skillModal'));
    wireDialogLightDismiss(document.getElementById('skillPreviewModal'));
    wireDialogLightDismiss(document.getElementById('tokensModal'));
    wireDialogLightDismiss(document.getElementById('confirmDialog'));
    wireDialogLightDismiss(document.getElementById('clientSetupModal'));

    for (const dlg of document.querySelectorAll('dialog')) {
      dlg.addEventListener('close', () => restoreDialogFocus(dlg));
    }
    document.getElementById('confirmDialog').addEventListener('close', () => {
      pendingConfirm = null;
    });

    // The header overflow menu is a <details>; Escape closes it like a menu.
    const hubMoreMenu = document.getElementById('hubMoreMenu');
    if (hubMoreMenu) {
      hubMoreMenu.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || !hubMoreMenu.open) return;
        e.preventDefault();
        hubMoreMenu.removeAttribute('open');
        hubMoreMenu.querySelector('summary')?.focus();
      });
      // The theme rows are a radio group, so arrow keys move between them and
      // carry the selection with them (menuitemradio contract).
      const themeGroup = hubMoreMenu.querySelector('.theme-group');
      if (themeGroup) {
        themeGroup.addEventListener('keydown', (e) => {
          const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1
            : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
          if (!step) return;
          const items = [...themeGroup.querySelectorAll('[data-theme-value]')];
          const at = items.indexOf(document.activeElement);
          if (at < 0) return;
          e.preventDefault();
          const next = items[(at + step + items.length) % items.length];
          next.focus();
          applyTheme(next.getAttribute('data-theme-value'));
        });
      }
      syncThemeMenu(getStoredTheme());
    }

    const SKILLS_SH_TOPICS = ['react', 'nextjs', 'typescript', 'tailwind', 'supabase', 'mcp'];
    let skillsShResults = [];
    let skillsShQuery = 'react';
    let skillsShExpanded = false;
    let skillsShVisibleCount = GRID_PAGE_SIZE;
    let skillsShHasMoreRemote = true;
    let skillsShLoadingMore = false;
    let previewedSkillsSh = null;

    function renderSkillsShTopics() {
      const wrap = document.getElementById('skillsShTopics');
      wrap.replaceChildren();
      for (const topic of SKILLS_SH_TOPICS) {
        const active = skillsShQuery.trim().toLowerCase() === topic;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        btn.setAttribute('data-skillssh-topic', topic);
        btn.className = 'chip';
        btn.textContent = topic;
        wrap.appendChild(btn);
      }
    }

    function loadMoreSkillsShPage() {
      if (skillsShLoadingMore) return;
      if (skillsShVisibleCount < skillsShResults.length) {
        skillsShVisibleCount = Math.min(skillsShVisibleCount + GRID_PAGE_SIZE, skillsShResults.length);
        renderSkillsShGrid();
        return;
      }
      if (skillsShHasMoreRemote) {
        const nextLimit = Math.min(skillsShResults.length + GRID_PAGE_SIZE, SKILLS_SH_MAX_LIMIT);
        skillsShVisibleCount = nextLimit;
        searchSkillsShDir(skillsShQuery, nextLimit, true);
      }
    }

    function renderSkillsShGrid() {
      const grid = document.getElementById('skillsShGrid');
      grid.replaceChildren();
      const pagEl = document.getElementById('skillsShPagination');
      if (skillsShLoading) {
        grid.setAttribute('aria-busy', 'true');
        grid.innerHTML = skeletonCards(6);
        pagEl.replaceChildren();
        return;
      }
      grid.removeAttribute('aria-busy');
      if (skillsShFailed) {
        grid.innerHTML = `<div class="col-span-full rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
          <p class="t-subtitle text-rose-800">Could not reach skills.sh</p>
          <p class="mt-1 t-body-sm text-rose-700">The directory did not respond, so this is not an empty result. Your search is still in the box.</p>
          <button type="button" data-action="retry-skillssh" class="btn-primary mt-3">Retry</button>
        </div>`;
        pagEl.replaceChildren();
        return;
      }
      const limit = skillsShExpanded ? Math.min(skillsShVisibleCount, skillsShResults.length) : Math.min(GRID_PAGE_SIZE, skillsShResults.length);
      const slice = skillsShResults.slice(0, limit);
      if (!slice.length) {
        grid.innerHTML = '<div class="col-span-full rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center t-body-sm text-zinc-600">No matching skills found on skills.sh. Try a shorter query.</div>';
        renderGridPagination('skillsShPagination', { total: 0, visible: 0, expanded: false, showAllLabel: '', loadMoreLabel: '', onExpand: () => {}, onLoadMore: () => {}, onCollapse: () => {} });
        return;
      }
      const buildSkillShCard = (item, i) => {
        const card = document.createElement('article');
        card.className = `flex min-w-0 flex-col justify-between rounded-xl border border-zinc-200 bg-white p-3 shadow-xs sm:p-4 ${i >= GRID_PAGE_SIZE ? ' deferred-card' : ''}`;
        card.innerHTML = `
          <div class="min-w-0">
            <div class="flex items-start justify-between gap-1.5">
              <h3 class="line-clamp-2 t-subtitle text-zinc-900">${escapeHtml(item.name)}</h3>
              <span class="hidden shrink-0 rounded bg-emerald-50 px-1.5 py-0.5 text-[12px] font-medium text-emerald-700 sm:inline-block">${Number(item.installs || 0).toLocaleString()} installs</span>
            </div>
            <p class="mt-1 break-words font-mono text-[12px] text-zinc-500">${breakableUrl(item.source)}</p>
            <code class="mt-2 hidden truncate rounded bg-zinc-50 px-2 py-1 font-mono text-[12px] text-zinc-600 sm:block">${escapeHtml(item.cliCommand)}</code>
          </div>
          <div class="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-zinc-100 pt-2.5 sm:mt-4 sm:pt-3">
            <div class="flex items-center gap-1">
              <button type="button" data-skillssh-preview="${escapeHtml(item.id)}" class="btn-secondary">Preview</button>
              <button type="button" data-skillssh-cli="${escapeHtml(item.id)}" class="btn-secondary hidden sm:inline-flex">CLI</button>
            </div>
            <button type="button" data-skillssh-add="${escapeHtml(item.id)}" class="btn-primary">Add</button>
          </div>
        `;
        return card;
      };
      appendCardsChunked(grid, slice, buildSkillShCard);
      renderGridPagination('skillsShPagination', {
        total: skillsShResults.length,
        visible: slice.length,
        expanded: skillsShExpanded,
        hasMoreRemote: skillsShHasMoreRemote,
        loadingMore: skillsShLoadingMore,
        showAllLabel: 'Show all skills',
        loadMoreLabel: 'Load more skills',
        onExpand: () => {
          skillsShExpanded = true;
          // "Show all skills" means every skill the directory will give us: the
          // results already loaded, plus the rest of the capped page in one
          // request. SKILLS_SH_MAX_LIMIT is the cap, so nothing is left behind.
          skillsShVisibleCount = SKILLS_SH_MAX_LIMIT;
          if (skillsShResults.length < SKILLS_SH_MAX_LIMIT && skillsShHasMoreRemote) {
            searchSkillsShDir(skillsShQuery, SKILLS_SH_MAX_LIMIT, true);
          } else {
            renderSkillsShGrid();
          }
        },
        onLoadMore: loadMoreSkillsShPage,
        onCollapse: () => {
          skillsShExpanded = false;
          skillsShVisibleCount = GRID_PAGE_SIZE;
          renderSkillsShGrid();
        }
      });
    }

    async function searchSkillsShDir(nextQuery, nextLimit = GRID_PAGE_SIZE, append = false) {
      skillsShQuery = String(nextQuery || 'react').trim() || 'react';
      if (!append) {
        skillsShExpanded = false;
        skillsShVisibleCount = GRID_PAGE_SIZE;
      }
      document.getElementById('skillsShSearchInput').value = skillsShQuery;
      renderSkillsShTopics();
      const errEl = document.getElementById('skillsShError');
      errEl.classList.add('hidden');
      const btn = document.getElementById('skillsShSearchBtn');
      if (append) {
        skillsShLoadingMore = true;
        renderSkillsShGrid();
      } else {
        skillsShLoading = true;
        skillsShFailed = false;
        renderSkillsShGrid();
        btn.textContent = 'Searching...';
        btn.disabled = true;
      }
      try {
        const res = await fetch(`${API_PREFIX}/skills/directory?q=${encodeURIComponent(skillsShQuery)}&limit=${nextLimit}`, { cache: 'no-store' });
        const { data, html } = await readResponseBody(res);
        if (!res.ok || !data?.ok) throw failureError(classifyResponseFailure(res, html));
        skillsShResults = Array.isArray(data.skills) ? data.skills : [];
        skillsShHasMoreRemote = skillsShResults.length >= nextLimit && nextLimit < SKILLS_SH_MAX_LIMIT;
        skillsShLoadingMore = false;
        skillsShLoading = false;
        skillsShFailed = false;
        errEl.classList.add('hidden');
        renderSkillsShGrid();
      } catch {
        skillsShLoadingMore = false;
        skillsShLoading = false;
        if (append) {
          // Keep the results already on screen; surface the failure inline.
          skillsShFailed = false;
          errEl.innerHTML = `Could not load more skills. <button type="button" data-action="retry-skillssh" class="underline">Retry</button>`;
          errEl.classList.remove('hidden');
        } else {
          skillsShFailed = true;
          errEl.classList.add('hidden');
        }
        renderSkillsShGrid();
      } finally {
        btn.textContent = 'Search';
        btn.disabled = false;
      }
    }

    async function loadSkillsShFull(entry) {
      const res = await fetch(`${API_PREFIX}/skills/directory`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: entry.source, skillId: entry.skillId })
      });
      const { data, html } = await readResponseBody(res);
      if (!res.ok || !data?.ok || !data.skill) throw failureError(classifyResponseFailure(res, html));
      return data.skill;
    }

    // The shared error line under the skills.sh grid: one sentence for the
    // failure class, plus a Retry that repeats the exact request that failed,
    // so a preview or an add that fails is not a dead end.
    function showSkillsShError(err, retryAction, entry) {
      const errEl = document.getElementById('skillsShError');
      const message = humanFailure(err, { withNextStep: false });
      errEl.innerHTML = `<span>${escapeHtml(message)}</span> <button type="button" data-action="${retryAction}" data-preview-id="${escapeHtml(entry.id)}" class="underline">Retry</button>`;
      errEl.classList.remove('hidden');
    }

    function previewSkillsShEntry(entry, triggerBtn) {
      const errEl = document.getElementById('skillsShError');
      errEl.classList.add('hidden');
      if (triggerBtn) { triggerBtn.disabled = true; triggerBtn.textContent = 'Loading...'; }
      loadSkillsShFull(entry).then((loaded) => {
        previewedSkillsSh = loaded;
        document.getElementById('skillPreviewTitle').textContent = loaded.name;
        document.getElementById('skillPreviewSource').textContent = loaded.source;
        document.getElementById('skillPreviewRawLink').href = loaded.rawUrl;
        const descEl = document.getElementById('skillPreviewDesc');
        if (loaded.description) {
          descEl.textContent = loaded.description;
          descEl.classList.remove('hidden');
        } else {
          descEl.classList.add('hidden');
        }
        document.getElementById('skillPreviewBody').textContent = loaded.markdown;
        openDialog(document.getElementById('skillPreviewModal'), triggerBtn);
      }).catch((err) => {
        showSkillsShError(err, 'retry-skillssh-preview', entry);
      }).finally(() => {
        if (triggerBtn) { triggerBtn.disabled = false; triggerBtn.textContent = 'Preview'; }
      });
    }

    function addSkillsShEntry(entry, triggerBtn) {
      const errEl = document.getElementById('skillsShError');
      errEl.classList.add('hidden');
      if (triggerBtn) { triggerBtn.disabled = true; triggerBtn.textContent = 'Adding...'; }
      loadSkillsShFull(entry)
        .then((loaded) => saveLoadedSkillsShToYantra(loaded))
        .catch((err) => showSkillsShError(err, 'retry-skillssh-add', entry))
        .finally(() => {
          if (triggerBtn) { triggerBtn.disabled = false; triggerBtn.textContent = 'Add to Yantra'; }
        });
    }

    async function saveLoadedSkillsShToYantra(loaded) {
      const payload = {
        name: loaded.name,
        description: loaded.description || `Imported from skills.sh (${loaded.source}/${loaded.skillId})`,
        instructions: loaded.instructions,
        tier: 'low',
        attachedMcps: []
      };
      if (currentUser && dbConfigured) {
        try {
          const res = await fetch(`${API_PREFIX}/skills`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify(payload)
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.skill) {
            skills.unshift(data.skill);
            saveLocalSkills();
            render();
            showBanner(`Added "${data.skill.name}" from skills.sh to Yantra Skills.`);
            return;
          }
        } catch {}
      }
      const now = Date.now();
      const localSkill = {
        ...payload,
        id: `skill-${now}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: now,
        updatedAt: now
      };
      skills.unshift(localSkill);
      saveLocalSkills();
      render();
      showBanner(`Added "${localSkill.name}" from skills.sh to Yantra Skills.`);
    }

    document.getElementById('skillsShForm').addEventListener('submit', (e) => {
      e.preventDefault();
      searchSkillsShDir(document.getElementById('skillsShSearchInput').value);
    });
    document.getElementById('skillPreviewSaveBtn').addEventListener('click', async () => {
      if (!previewedSkillsSh) return;
      await saveLoadedSkillsShToYantra(previewedSkillsSh);
      document.getElementById('skillPreviewModal').close();
    });

    document.getElementById('catalogSearchInput').addEventListener('input', (e) => setCatalogSearch(e.target.value));
    document.getElementById('toolSearchInput').addEventListener('input', (e) => {
      toolSearchQuery = String(e.target.value || '').trim().toLowerCase();
      renderInspector();
    });
    document.getElementById('fAuthType').addEventListener('change', toggleBearerInput);
    document.getElementById('serverFilterInput').addEventListener('input', (e) => {
      serverFilterQuery = String(e.target.value || '');
      render();
    });
    document.getElementById('skModeIndependent').addEventListener('click', () => setSkillAttachmentMode('independent'));
    document.getElementById('skModeAttached').addEventListener('click', () => setSkillAttachmentMode('attached'));
    document.getElementById('skAttachList').addEventListener('change', (e) => {
      const cb = e.target.closest('[data-skill-srv]');
      if (!cb) return;
      const sid = cb.getAttribute('data-skill-srv');
      const input = document.querySelector(`[data-skill-tools="${CSS.escape(sid)}"]`);
      if (input) input.classList.toggle('hidden', !cb.checked);
    });
    document.getElementById('skillForm').addEventListener('submit', saveSkill);

    let selectedFeedbackCategory = 'suggestion';
    const FB_PLACEHOLDERS = {
      suggestion: 'Share an improvement, missing MCP integration, or workflow idea...',
      error: 'Describe what happened, which MCP or action failed, and any error shown...',
      other: 'Ask a question or tell us anything else on your mind...'
    };
    function setFeedbackCategory(cat) {
      selectedFeedbackCategory = FB_PLACEHOLDERS[cat] ? cat : 'suggestion';
      document.querySelectorAll('[data-fb-category]').forEach((btn) => {
        const active = btn.getAttribute('data-fb-category') === selectedFeedbackCategory;
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        btn.className = active
          ? 'rounded-lg border border-indigo-600 bg-indigo-50 px-3 py-2 text-left text-xs text-indigo-900 ring-1 ring-indigo-600/20'
          : 'rounded-lg border border-zinc-200 bg-white px-3 py-2 text-left text-xs text-zinc-700 hover:bg-zinc-50';
      });
      const msgEl = document.getElementById('fbMessage');
      if (msgEl) msgEl.placeholder = FB_PLACEHOLDERS[selectedFeedbackCategory];
    }
    function updateFeedbackEmailDisplay() {
      const infoEl = document.getElementById('fbEmailInfo');
      if (!infoEl) return;
      if (currentUser?.email) {
        infoEl.textContent = `Reply email (automatic): ${currentUser.email}`;
      } else {
        infoEl.textContent = 'Sign in with Google if you want your reply email attached automatically.';
      }
    }
    function resetFeedbackForm() {
      const formEl = document.getElementById('feedbackForm');
      const successEl = document.getElementById('fbSuccessView');
      const errEl = document.getElementById('fbError');
      const msgEl = document.getElementById('fbMessage');
      if (errEl) {
        errEl.textContent = '';
        errEl.classList.add('hidden');
      }
      if (msgEl) msgEl.value = '';
      updateFeedbackEmailDisplay();
      setFeedbackCategory('suggestion');
      successEl?.classList.add('hidden');
      formEl?.classList.remove('hidden');
    }
    function openFeedbackModal() {
      resetFeedbackForm();
      openDialog(document.getElementById('feedbackModal'));
      document.getElementById('fbMessage')?.focus();
    }
    function closeFeedbackModal() {
      document.getElementById('feedbackModal')?.close();
    }

    let accessTokensCache = [];
    let createdRawTokenValue = '';
    let createdRawTokenCmd = '';
    function getTokenMcpEndpoint() {
      return window.location.hostname.includes('vidhak.com')
        ? 'https://vidhak.com/yantra/mcp'
        : `${window.location.origin}/yantra/mcp`;
    }
    function setTokensError(msg) {
      const box = document.getElementById('tokensError');
      const txt = document.getElementById('tokensErrorText');
      const link = document.getElementById('tokensSignInLink');
      if (!box || !txt) return;
      if (!msg) {
        box.classList.add('hidden');
        txt.textContent = '';
        link?.classList.add('hidden');
        return;
      }
      txt.textContent = msg;
      box.classList.remove('hidden');
      if (!currentUser && link) {
        link.classList.remove('hidden');
      } else {
        link?.classList.add('hidden');
      }
    }
    function renderAccessTokens() {
      const listEl = document.getElementById('tokensList');
      const countEl = document.getElementById('tokensActiveCount');
      if (!listEl) return;
      const activeCount = accessTokensCache.filter((t) => !t.revokedAt).length;
      if (countEl) countEl.textContent = String(activeCount);
      listEl.replaceChildren();
      if (accessTokensCache.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'rounded-lg border border-zinc-200 bg-zinc-50/50 p-6 text-center text-xs text-zinc-500';
        empty.textContent = 'No personal access tokens yet. Generate one above to connect agy.';
        listEl.appendChild(empty);
        return;
      }
      for (const tok of accessTokensCache) {
        const row = document.createElement('div');
        row.className = 'flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-xs';

        const info = document.createElement('div');
        info.className = 'min-w-0 space-y-1';

        const top = document.createElement('div');
        top.className = 'flex flex-wrap items-center gap-2';
        const nameSpan = document.createElement('span');
        nameSpan.className = 'font-semibold text-zinc-900';
        nameSpan.textContent = tok.name || 'Agent Token';
        const prefixCode = document.createElement('code');
        prefixCode.className = 'rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[12px] text-zinc-600';
        prefixCode.textContent = `${tok.tokenPrefix || 'yantra_pat_'}...`;
        const statusBadge = document.createElement('span');
        statusBadge.className = tok.revokedAt
          ? 'rounded-full bg-rose-50 px-2 py-0.5 text-[12px] font-medium text-rose-700'
          : 'rounded-full bg-emerald-50 px-2 py-0.5 text-[12px] font-medium text-emerald-700';
        statusBadge.textContent = tok.revokedAt ? 'Revoked' : 'Active';
        top.append(nameSpan, prefixCode, statusBadge);

        const meta = document.createElement('p');
        meta.className = 'text-[12px] text-zinc-500';
        const createdStr = tok.createdAt ? new Date(tok.createdAt).toLocaleString() : 'Unknown';
        const lastUsedStr = tok.lastUsedAt ? new Date(tok.lastUsedAt).toLocaleString() : 'Never used';
        meta.textContent = `Created ${createdStr} · Last used: ${lastUsedStr}${tok.revokedAt ? ` · Revoked ${new Date(tok.revokedAt).toLocaleString()}` : ''}`;

        info.append(top, meta);
        row.appendChild(info);

        if (!tok.revokedAt) {
          const revokeBtn = document.createElement('button');
          revokeBtn.type = 'button';
          revokeBtn.setAttribute('data-revoke-token', tok.id);
          revokeBtn.setAttribute('aria-label', `Revoke access token ${tok.name || tok.tokenPrefix}`);
          revokeBtn.className = 'rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 hover:text-rose-700';
          revokeBtn.textContent = 'Revoke';
          row.appendChild(revokeBtn);
        }
        listEl.appendChild(row);
      }
    }
    async function loadAccessTokens() {
      setTokensError('');
      try {
        const res = await fetch(`${API_PREFIX}/tokens`, { credentials: 'same-origin', cache: 'no-store' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `Failed to load access tokens (HTTP ${res.status}).`);
        }
        accessTokensCache = Array.isArray(data.tokens) ? data.tokens : [];
        renderAccessTokens();
      } catch (err) {
        setTokensError(err.message || 'Failed to load access tokens');
        renderAccessTokens();
      }
    }
    async function revokeAccessToken(id, btn) {
      setTokensError('');
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Revoking...';
      }
      try {
        const res = await fetch(`${API_PREFIX}/tokens?id=${encodeURIComponent(id)}`, {
          method: 'DELETE',
          credentials: 'same-origin'
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Failed to revoke access token');
        }
        if (data.revoked) {
          const revokedAt = typeof data.revokedAt === 'number' ? data.revokedAt : Date.now();
          accessTokensCache = accessTokensCache.map((t) => (t.id === id ? { ...t, revokedAt } : t));
          renderAccessTokens();
        } else {
          await loadAccessTokens();
        }
      } catch (err) {
        setTokensError(err.message || 'Failed to revoke access token');
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Revoke';
        }
      }
    }
    function openTokensModal() {
      createdRawTokenValue = '';
      createdRawTokenCmd = '';
      document.getElementById('createdTokenBox')?.classList.add('hidden');
      const tplEl = document.getElementById('tokTemplateCmd');
      if (tplEl) {
        tplEl.textContent = `agy mcp add --header "Authorization: Bearer YOUR_TOKEN" yantra ${getTokenMcpEndpoint()}`;
      }
      openDialog(document.getElementById('tokensModal'));
      loadAccessTokens();
    }
    function closeTokensModal() {
      document.getElementById('tokensModal')?.close();
    }
    document.getElementById('createTokenForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      setTokensError('');
      const inputEl = document.getElementById('tokNameInput');
      const btn = document.getElementById('tokCreateBtn');
      const name = String(inputEl?.value || '').trim() || 'Agent Token';
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Generating...';
      }
      try {
        const res = await fetch(`${API_PREFIX}/tokens`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Failed to generate access token');
        }
        createdRawTokenValue = data.token || '';
        createdRawTokenCmd = data.command || `agy mcp add --header "Authorization: Bearer ${createdRawTokenValue}" yantra ${getTokenMcpEndpoint()}`;
        const valEl = document.getElementById('createdTokenValue');
        const cmdEl = document.getElementById('createdTokenCmd');
        if (valEl) valEl.textContent = createdRawTokenValue;
        if (cmdEl) cmdEl.textContent = createdRawTokenCmd;
        if (createdRawTokenValue) {
          document.getElementById('createdTokenBox')?.classList.remove('hidden');
        }
        if (inputEl) inputEl.value = '';
        if (data.tokenInfo) {
          accessTokensCache = [data.tokenInfo, ...accessTokensCache];
          renderAccessTokens();
        } else {
          await loadAccessTokens();
        }
      } catch (err) {
        setTokensError(err.message || 'Failed to generate access token');
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Generate Token';
        }
      }
    });
    document.getElementById('feedbackForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('fbError');
      const msgEl = document.getElementById('fbMessage');
      const submitBtn = document.getElementById('fbSubmitBtn');
      const message = String(msgEl?.value || '').trim();
      if (message.length < 2) {
        if (errEl) {
          errEl.textContent = 'Please enter a brief message before submitting.';
          errEl.classList.remove('hidden');
        }
        return;
      }
      if (errEl) {
        errEl.textContent = '';
        errEl.classList.add('hidden');
      }
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending...';
      }
      try {
        const res = await fetch(`${API_PREFIX}/feedback`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category: selectedFeedbackCategory,
            message,
            pageUrl: window.location.pathname
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          if (errEl) {
            errEl.textContent = data.error || 'Unable to send feedback right now. Please try again shortly.';
            errEl.classList.remove('hidden');
          }
          return;
        }
        document.getElementById('feedbackForm')?.classList.add('hidden');
        document.getElementById('fbSuccessView')?.classList.remove('hidden');
      } catch {
        if (errEl) {
          errEl.textContent = 'Network error while sending feedback. Please try again.';
          errEl.classList.remove('hidden');
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Send Feedback';
        }
      }
    });

    // --- Client setup ---------------------------------------------------------
    // One dialog, five clients, one copyable snippet each. The snippet is built
    // from the same endpoint the page renders, so it cannot drift from it.
    const CLIENT_SETUPS = [
      {
        id: 'claude-code',
        snippet: (url) => `claude mcp add --transport http yantra ${url}`
      },
      {
        id: 'cursor',
        snippet: (url) => JSON.stringify({ mcpServers: { yantra: { url } } }, null, 2)
      },
      {
        id: 'vscode',
        snippet: (url) => JSON.stringify({ servers: { yantra: { type: 'http', url } } }, null, 2)
      },
      {
        id: 'zed',
        snippet: (url) => JSON.stringify({
          context_servers: {
            yantra: { source: 'custom', command: 'npx', args: ['-y', 'mcp-remote', url] }
          }
        }, null, 2)
      },
      {
        id: 'codex',
        snippet: (url) => `[mcp_servers.yantra]\nurl = "${url}"`
      }
    ];
    let activeClientTab = 'claude-code';

    function renderClientSetup() {
      const url = gatewayEndpoint();
      setText('clientSetupEndpoint', url);
      for (const client of CLIENT_SETUPS) {
        const pre = document.getElementById(`clientSnippet-${client.id}`);
        if (pre) pre.textContent = client.snippet(url);
      }
      for (const tab of document.querySelectorAll('[data-client-tab]')) {
        const on = tab.getAttribute('data-client-tab') === activeClientTab;
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
        tab.setAttribute('tabindex', on ? '0' : '-1');
        tab.className = `client-tab${on ? ' is-active' : ''}`;
        const panel = document.getElementById(`clientPanel-${tab.getAttribute('data-client-tab')}`);
        if (panel) panel.classList.toggle('hidden', !on);
      }
    }

    function openClientSetup() {
      renderClientSetup();
      openDialog(document.getElementById('clientSetupModal'));
      document.getElementById('clientTab-claude-code')?.focus();
    }

    function closeClientSetup() {
      document.getElementById('clientSetupModal')?.close();
    }

    // APG tab pattern: one tab stop per tablist, arrow keys move between tabs.
    function wireTablist(list, activate) {
      if (!list) return;
      list.addEventListener('keydown', (e) => {
        if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
        const tabs = Array.from(list.querySelectorAll('[role="tab"]'));
        const idx = tabs.indexOf(document.activeElement);
        if (idx === -1) return;
        e.preventDefault();
        let next = idx;
        if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
        if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
        if (e.key === 'Home') next = 0;
        if (e.key === 'End') next = tabs.length - 1;
        tabs[next].focus();
        // A tablist that scrolls sideways (the discovery strip below ~340px) has to
        // reveal the tab it just focused: Chrome leaves a partly clipped tab where
        // it is, so the focused label stayed cut off. A tablist with nothing to
        // scroll is left alone.
        if (list.scrollWidth > list.clientWidth) {
          const box = list.getBoundingClientRect();
          const tabBox = tabs[next].getBoundingClientRect();
          if (tabBox.left < box.left) list.scrollLeft -= box.left - tabBox.left;
          else if (tabBox.right > box.right) list.scrollLeft += tabBox.right - box.right;
        }
        activate(tabs[next]);
      });
    }

    // Escape leaves a flipped card the way it leaves a dialog, and puts focus
    // back on the ⋯ that opened it. A dialog on top keeps its own Escape; this
    // only fires when the card owns focus (or focus is loose on the page).
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !flippedServerId) return;
      if (document.querySelector('dialog[open]')) return;
      const card = serverCardEl(flippedServerId);
      if (!card) {
        flippedServerId = null;
        return;
      }
      const active = document.activeElement;
      if (active && active !== document.body && !card.contains(active)) return;
      e.preventDefault();
      closeCardFlip(flippedServerId);
    });

    document.addEventListener('click', (e) => {
      const interacted = e.target.closest('button, a, [role="tab"], summary');
      if (interacted && !interacted.closest('dialog')) lastInteracted = interacted;

      const discoveryTabBtn = e.target.closest('[data-discovery-tab]');
      if (discoveryTabBtn) {
        activateDiscoveryTab(discoveryTabBtn.getAttribute('data-discovery-tab'));
        return;
      }

      const flipBtn = e.target.closest('[data-flip-server]');
      if (flipBtn) {
        const flipId = flipBtn.getAttribute('data-flip-server');
        if (flippedServerId === flipId) closeCardFlip(flipId);
        else openCardFlip(flipId);
        return;
      }

      const flipBackBtn = e.target.closest('[data-flip-back]');
      if (flipBackBtn) { closeCardFlip(flipBackBtn.getAttribute('data-flip-back')); return; }

      const selectSrv = e.target.closest('[data-select-server]');
      if (selectSrv) { selectServer(selectSrv.getAttribute('data-select-server')); return; }

      const editSrv = e.target.closest('[data-edit-server]');
      if (editSrv) {
        const srv = servers.find((x) => x.id === editSrv.getAttribute('data-edit-server'));
        if (srv) openModal(srv);
        return;
      }

      const delSrv = e.target.closest('[data-delete-server]');
      if (delSrv) { requestDeleteServer(delSrv.getAttribute('data-delete-server')); return; }

      const toggleBtn = e.target.closest('[data-toggle-server]');
      if (toggleBtn) { toggleConnection(toggleBtn.getAttribute('data-toggle-server')); return; }

      const editSkillBtn = e.target.closest('[data-edit-skill]');
      if (editSkillBtn) {
        const sk = skills.find((x) => x.id === editSkillBtn.getAttribute('data-edit-skill'));
        if (sk) openSkillModal(sk);
        return;
      }

      const delSkillBtn = e.target.closest('[data-delete-skill]');
      if (delSkillBtn) { requestDeleteSkill(delSkillBtn.getAttribute('data-delete-skill')); return; }

      const filterBtn = e.target.closest('[data-server-filter]');
      if (filterBtn) {
        serverStatusFilter = filterBtn.getAttribute('data-server-filter');
        render();
        return;
      }

      const statTileBtn = e.target.closest('[data-stat-action]');
      if (statTileBtn) {
        runStatTileAction(statTileBtn.getAttribute('data-stat-action'));
        return;
      }

      const clientTabBtn = e.target.closest('[data-client-tab]');
      if (clientTabBtn) {
        activeClientTab = clientTabBtn.getAttribute('data-client-tab');
        renderClientSetup();
        return;
      }

      const tabBtn = e.target.closest('[data-insp-tab]');
      if (tabBtn) {
        activeInspectorTab = tabBtn.getAttribute('data-insp-tab');
        document.querySelectorAll('[data-insp-tab]').forEach((b) => b.setAttribute('tabindex', b === tabBtn ? '0' : '-1'));
        renderInspector();
        return;
      }

      const quickBtn = e.target.closest('[data-quick-template]');
      if (quickBtn) {
        const slug = quickBtn.getAttribute('data-quick-template');
        const tpl = CATALOG.find((x) => x.slug === slug);
        if (tpl && tpl.authType === 'none' && !tpl.defaultUrl.includes('your-')) {
          const quickSrv = {
            id: `srv-${Date.now()}`,
            name: tpl.name,
            url: tpl.defaultUrl,
            slug: tpl.slug,
            transport: tpl.transport,
            authType: 'none',
            bearerToken: '',
            status: 'disconnected',
            tools: [],
            resources: [],
            prompts: []
          };
          servers.unshift(quickSrv);
          selectedServerId = quickSrv.id;
          saveState();
          connectServer(quickSrv.id);
        } else {
          openModalWithTemplate(slug);
        }
        return;
      }

      const tplBtn = e.target.closest('[data-use-template]');
      if (tplBtn) {
        const slug = tplBtn.getAttribute('data-use-template');
        const tpl = CATALOG.find((x) => x.slug === slug);
        const oauthRoute = tpl ? oauthServiceFor({ slug: tpl.slug, url: tpl.defaultUrl }) : null;
        // A Google/GitHub-backed catalog entry has no token to paste: add it
        // and start the real consent flow in one click instead of opening the
        // bearer-token dialog. The return handler connects it by slug.
        if (tpl && oauthRoute) {
          const oauthSrv = {
            id: `srv-${Date.now()}`,
            name: tpl.name,
            url: tpl.defaultUrl,
            slug: tpl.slug,
            transport: tpl.transport,
            authType: tpl.authType === 'none' ? 'bearer' : tpl.authType,
            bearerToken: '',
            status: 'disconnected',
            tools: [],
            resources: [],
            prompts: []
          };
          servers.unshift(oauthSrv);
          selectedServerId = oauthSrv.id;
          saveState();
          if (currentUser && dbConfigured) {
            fetch(`${API_PREFIX}/servers`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'same-origin',
              body: JSON.stringify(oauthSrv)
            }).catch(() => {});
          }
          startOAuthLogin(oauthRoute);
          return;
        }
        openModalWithTemplate(slug);
        return;
      }

      const topicBtn = e.target.closest('[data-skillssh-topic]');
      if (topicBtn) { searchSkillsShDir(topicBtn.getAttribute('data-skillssh-topic')); return; }

      const cliBtn = e.target.closest('[data-skillssh-cli]');
      if (cliBtn) {
        const entry = skillsShResults.find((x) => x.id === cliBtn.getAttribute('data-skillssh-cli'));
        if (entry) {
          navigator.clipboard.writeText(entry.cliCommand).then(() => {
            cliBtn.textContent = 'Copied!';
            setTimeout(() => { cliBtn.textContent = 'CLI'; }, 1500);
          }).catch(() => {});
        }
        return;
      }

      const prevBtn = e.target.closest('[data-skillssh-preview]');
      if (prevBtn) {
        const entry = skillsShResults.find((x) => x.id === prevBtn.getAttribute('data-skillssh-preview'));
        if (entry) previewSkillsShEntry(entry, prevBtn);
        return;
      }

      const addShBtn = e.target.closest('[data-skillssh-add]');
      if (addShBtn) {
        const entry = skillsShResults.find((x) => x.id === addShBtn.getAttribute('data-skillssh-add'));
        if (entry) addSkillsShEntry(entry, addShBtn);
        return;
      }

      const promoTabBtn = e.target.closest('[data-promo-tab]');
      if (promoTabBtn) {
        const tabId = promoTabBtn.getAttribute('data-promo-tab');
        document.querySelectorAll('[data-promo-tab]').forEach((b) => {
          const active = b.getAttribute('data-promo-tab') === tabId;
          b.setAttribute('aria-selected', active ? 'true' : 'false');
          b.setAttribute('tabindex', active ? '0' : '-1');
          // The selected tab is a filled pill and a heavier weight, so the
          // state reads without relying on hue in either theme.
          b.className = active
            ? 'inline-flex min-h-11 items-center rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white shadow-xs transition'
            : 'inline-flex min-h-11 items-center rounded-lg px-3 text-xs font-medium text-zinc-600 transition hover:bg-zinc-200/70 hover:text-zinc-900';
        });
        document.querySelectorAll('[data-promo-panel]').forEach((p) => {
          p.classList.toggle('hidden', p.getAttribute('data-promo-panel') !== tabId);
        });
        return;
      }

      const fbCatBtn = e.target.closest('[data-fb-category]');
      if (fbCatBtn) {
        setFeedbackCategory(fbCatBtn.getAttribute('data-fb-category'));
        return;
      }

      const revokeTokBtn = e.target.closest('[data-revoke-token]');
      if (revokeTokBtn) {
        revokeAccessToken(revokeTokBtn.getAttribute('data-revoke-token'), revokeTokBtn);
        return;
      }

      const actionBtn = e.target.closest('[data-action]');
      if (!actionBtn) return;
      document.querySelectorAll('details[open]').forEach((d) => d.removeAttribute('open'));
      const action = actionBtn.getAttribute('data-action');
      if (action === 'set-theme') {
        // Details menus were just closed above, so picking a theme also closes
        // the ⋯ panel, like every other entry in it.
        applyTheme(actionBtn.getAttribute('data-theme-value'));
        return;
      }
      if (action === 'clear-server-filter') {
        serverFilterQuery = '';
        serverStatusFilter = 'all';
        const filterInput = document.getElementById('serverFilterInput');
        if (filterInput) filterInput.value = '';
        render();
        return;
      }
      if (action === 'clear-tool-filter') {
        toolSearchQuery = '';
        const toolInput = document.getElementById('toolSearchInput');
        if (toolInput) toolInput.value = '';
        renderInspector();
        return;
      }
      if (action === 'insp-connect') {
        if (selectedServerId) connectServer(selectedServerId);
        return;
      }
      if (action === 'open-client-setup') { openClientSetup(); return; }
      if (action === 'close-client-setup') { closeClientSetup(); return; }
      if (action === 'copy-client-endpoint') { copyWithFeedback(actionBtn, gatewayEndpoint()); return; }
      if (action === 'copy-client-snippet') {
        const clientId = actionBtn.getAttribute('data-client');
        const snippet = document.getElementById(`clientSnippet-${clientId}`)?.textContent || '';
        copyWithFeedback(actionBtn, snippet);
        return;
      }
      if (action === 'toggle-include-secrets') {
        const on = actionBtn.getAttribute('aria-checked') === 'true';
        actionBtn.setAttribute('aria-checked', on ? 'false' : 'true');
        document.getElementById('exportJsonBox').textContent = buildExportJson();
        return;
      }
      if (action === 'retry-catalog') {
        loadCatalog();
        return;
      }
      if (action === 'retry-skillssh') {
        searchSkillsShDir(skillsShQuery, GRID_PAGE_SIZE);
        return;
      }
      if (action === 'retry-skillssh-preview') {
        const entry = skillsShResults.find((x) => x.id === actionBtn.getAttribute('data-preview-id'));
        if (entry) previewSkillsShEntry(entry, document.querySelector(`[data-skillssh-preview="${entry.id}"]`));
        return;
      }
      if (action === 'retry-skillssh-add') {
        const entry = skillsShResults.find((x) => x.id === actionBtn.getAttribute('data-preview-id'));
        if (entry) addSkillsShEntry(entry, document.querySelector(`[data-skillssh-add="${entry.id}"]`));
        return;
      }
      if (action === 'clear-catalog-filter') {
        document.getElementById('catalogSearchInput').value = '';
        setCatalogSearch('');
        setCatalogCategory('All');
        return;
      }
      if (action === 'enter-hub') {
        try { sessionStorage.setItem('yantra_entered_hub', '1'); } catch {}
        setHubRoute(true);
        if (window.location.hash !== '#mcp-hub') {
          history.replaceState(null, '', `${window.location.pathname}${window.location.search}#mcp-hub`);
        }
        return;
      }
      if (action === 'show-landing') {
        try { sessionStorage.removeItem('yantra_entered_hub'); } catch {}
        setHubRoute(false);
        if (window.location.hash === '#mcp-hub') {
          history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (action === 'promo-copy-url') {
        const urlText = `${window.location.origin}/yantra/mcp`;
        navigator.clipboard?.writeText(urlText).catch(() => {});
        actionBtn.textContent = 'Copied!';
        setTimeout(() => { actionBtn.textContent = 'Copy'; }, 1600);
        return;
      }
      if (action === 'promo-copy-snippet') {
        const snippetText = document.getElementById('promoSnippetCode')?.textContent || '';
        navigator.clipboard?.writeText(snippetText).catch(() => {});
        actionBtn.textContent = 'Copied!';
        setTimeout(() => { actionBtn.textContent = 'Copy JSON'; }, 1600);
        return;
      }
      if (action === 'open-modal') openModal();
      else if (action === 'close-modal') closeModal();
      else if (action === 'open-skill-modal') openSkillModal();
      else if (action === 'close-skill-modal') closeSkillModal();
      else if (action === 'open-feedback-modal') openFeedbackModal();
      else if (action === 'close-feedback-modal') closeFeedbackModal();
      else if (action === 'feedback-reset') resetFeedbackForm();
      else if (action === 'open-tokens-modal') openTokensModal();
      else if (action === 'close-tokens-modal') closeTokensModal();
      else if (action === 'refresh-tokens') loadAccessTokens();
      else if (action === 'copy-token-template') {
        const txt = document.getElementById('tokTemplateCmd')?.textContent || '';
        navigator.clipboard?.writeText(txt).catch(() => {});
        actionBtn.textContent = 'Copied!';
        setTimeout(() => { actionBtn.textContent = 'Copy'; }, 1600);
      } else if (action === 'copy-created-token') {
        navigator.clipboard?.writeText(createdRawTokenValue).catch(() => {});
        actionBtn.textContent = 'Copied!';
        setTimeout(() => { actionBtn.textContent = 'Copy Token'; }, 1600);
      } else if (action === 'copy-created-command') {
        navigator.clipboard?.writeText(createdRawTokenCmd).catch(() => {});
        actionBtn.textContent = 'Copied!';
        setTimeout(() => { actionBtn.textContent = 'Copy Command'; }, 1600);
      }
      else if (action === 'close-preview-modal') document.getElementById('skillPreviewModal').close();
      else if (action === 'toggle-json') toggleJsonPanel();
      else if (action === 'copy-gateway-url') copyGatewayUrl(actionBtn);
      else if (action === 'copy-export-json') copyExportJson(actionBtn);
      else if (action === 'import-mcp-json') importMcpJson();
      else if (action === 'execute-tool') executeSelectedTool();
      else if (action === 'toggle-tool-output') {
        const outEl = document.getElementById('runToolOutput');
        const toggle = document.getElementById('runToolOutputToggle');
        const expanded = outEl.classList.toggle('output-expanded');
        toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        toggle.textContent = expanded ? 'Collapse' : 'Expand';
      }
      else if (action === 'accept-confirm') {
        const run = pendingConfirm;
        pendingConfirm = null;
        document.getElementById('confirmDialog').close();
        if (run) run();
      }
      else if (action === 'cancel-confirm') {
        pendingConfirm = null;
        document.getElementById('confirmDialog').close();
      }
      else if (action === 'save-server') saveServer();
      else if (action === 'logout-google') logoutGoogle();
      else if (action === 'dismiss-banner') hideBanner();
      else if (action === 'connect-all') connectAllServers();
      else if (action === 'disconnect-all') disconnectAllServers();
    });

    (async () => {
      const params = new URLSearchParams(window.location.search);
      // Every OAuth return names the service in the query string. Drive the
      // success/error panel and the follow-up connect from this one table, so
      // a new service can't be added to the worker without showing up here.
      const OAUTH_RETURN_SERVICES = [
        { connect: 'gh_connected', error: 'gh_error', label: 'GitHub', slug: 'github-mcp', login: 'github' },
        { connect: 'blogger_connected', error: 'blogger_error', label: 'Google Blogger', slug: 'blogger-mcp', login: 'blogger' },
        { connect: 'gforms_connected', error: 'gforms_error', label: 'Google Forms', slug: 'google-forms-mcp', login: 'gforms' },
        { connect: 'gdocs_connected', error: 'gdocs_error', label: 'Google Docs', slug: 'google-docs-mcp', login: 'gdocs' },
        { connect: 'gappsscript_connected', error: 'gappsscript_error', label: 'Google Apps Script', slug: 'google-apps-script-mcp', login: 'gappsscript' },
        { connect: 'gsheets_connected', error: 'gsheets_error', label: 'Google Sheets', slug: 'google-sheets-mcp', login: 'gsheets' },
        { connect: 'gslides_connected', error: 'gslides_error', label: 'Google Slides', slug: 'google-slides-mcp', login: 'gslides' },
        { connect: 'gmail_connected', error: 'gmail_error', label: 'Gmail', slug: 'gmail-mcp', login: 'gmail' }
      ];
      const oauthHit = OAUTH_RETURN_SERVICES.find((svc) => params.get(svc.connect));
      const oauthErrorHit = OAUTH_RETURN_SERVICES.find((svc) => params.get(svc.error));
      const oauthErr = params.get('auth_error');
      const mcpOAuthConnected = params.get('mcp_oauth_connected');
      const mcpOAuthErr = params.get('mcp_oauth_error');

      if (oauthHit) {
        const account = params.get(oauthHit.connect);
        showOAuthPanel({
          tone: 'success',
          title: `${oauthHit.label} connected`,
          text: `${account} is now linked to Vidhak Yantra. ${oauthHit.label} tools are ready in your unified endpoint.`
        });
      } else if (oauthErrorHit) {
        showOAuthPanel({
          tone: 'error',
          title: `${oauthErrorHit.label} authorization failed`,
          text: `Google returned "${params.get(oauthErrorHit.error)}". Nothing was saved. Try again and grant all requested permissions.`,
          actionLabel: 'Try again',
          onAction: () => { window.location.href = oauthLoginUrl(oauthErrorHit.login); }
        });
      } else if (oauthErr) {
        showOAuthPanel({
          tone: 'error',
          title: 'Google authorization failed',
          text: `Google returned "${oauthErr}". Try again and grant all requested permissions.`,
          actionLabel: 'Try again',
          onAction: () => { window.location.href = oauthLoginUrl('google'); }
        });
      } else if (mcpOAuthConnected) {
        showBanner(`${mcpOAuthConnected} connected with OAuth.`);
      } else if (mcpOAuthErr) {
        showBanner(`OAuth connection failed: ${mcpOAuthErr}`, 'error');
      }
      loadLocalSkills();
      const promoGw = `${window.location.origin}/yantra/mcp`;
      const promoGwEl = document.getElementById('promoGatewayUrl');
      if (promoGwEl) promoGwEl.textContent = promoGw;
      const promoSnippetEl = document.getElementById('promoSnippetCode');
      if (promoSnippetEl) {
        promoSnippetEl.textContent = JSON.stringify({ mcpServers: { yantra: { url: promoGw } } }, null, 2);
      }
      await initGoogleAuth();
      const hasOAuthReturn = Boolean(oauthHit || oauthErrorHit || oauthErr || mcpOAuthConnected || mcpOAuthErr);
      let enteredHub = false;
      try { enteredHub = sessionStorage.getItem('yantra_entered_hub') === '1'; } catch {}
      const hasHubHash = window.location.hash === '#mcp-hub';
      if (currentUser || hasOAuthReturn || enteredHub || hasHubHash) setHubRoute(true);
      window.addEventListener('hashchange', () => {
        if (window.location.hash === '#mcp-hub') {
          try { sessionStorage.setItem('yantra_entered_hub', '1'); } catch {}
          setHubRoute(true);
        }
      });
      const loadedFromCloud = await syncCloudData();
      if (!loadedFromCloud) loadState();
      if (mcpOAuthConnected) {
        const oauthSrv = servers.find((x) => x.name === mcpOAuthConnected);
        if (oauthSrv) selectedServerId = oauthSrv.id;
      }
      if (oauthHit) {
        const oauthServer = servers.find((s) =>
          s.slug === oauthHit.slug ||
          (oauthHit.slug === 'github-mcp' && (s.id?.startsWith('srv-github-') || s.url?.includes('github')))
        );
        if (oauthServer) {
          selectedServerId = oauthServer.id;
          if (oauthServer.status !== 'connected' || !(oauthServer.tools?.length)) {
            // Returning from consent: the worker already holds the token, so
            // connect through the normal path and never bounce back to login.
            await connectServer(oauthServer.id, { skipOAuthRedirect: true });
          }
        }
      }
      serversLoading = false;
      render();
      // The catalog and the skills.sh directory are both below the first
      // screen and both have their own loading state, so neither may hold up
      // the first render of the server list. The catalog fetch starts now; the
      // directory search waits for an idle slot because it also builds cards.
      loadCatalog();
      whenIdle(() => searchSkillsShDir('react'));
      wireTablist(document.querySelector('[aria-label="Product preview tabs"]'), (t) => t.click());
      wireTablist(document.querySelector('[aria-label="Discovery sources"]'), (t) => t.click());
      wireEnvPanel();
      renderEnvList();
      activateDiscoveryTab(discoveryTab);
      wireTablist(document.querySelector('[aria-label="Server capabilities"]'), (t) => t.click());
      wireTablist(document.querySelector('[aria-label="AI client tabs"]'), (t) => t.click());
    })();

