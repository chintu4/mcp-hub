using Workerd = import "/workerd/workerd.capnp";

const config :Workerd.Config = (
  services = [
    (name = "yantra-proxy", worker = .yantraWorker),
  ],
  sockets = [
    ( name = "http",
      address = "*:8080",
      http = (),
      service = "yantra-proxy"
    ),
  ]
);

const yantraWorker :Workerd.Worker = (
  modules = [
    (name = "index.js", esModule = embed "index.js"),
    (name = "stored-credentials.mjs", esModule = embed "stored-credentials.mjs"),
    (name = "env-files.mjs", esModule = embed "env-files.mjs"),
  ],
  compatibilityDate = "2026-12-09",
  bindings = [
    (name = "PAGES_ORIGIN", fromEnvironment = "PAGES_ORIGIN"),
    (name = "PUBLIC_ORIGIN", fromEnvironment = "PUBLIC_ORIGIN"),
    (name = "YANTRA_BASE_ORIGIN", fromEnvironment = "YANTRA_BASE_ORIGIN"),
    (name = "TIDB_HOST", fromEnvironment = "TIDB_HOST"),
    (name = "TIDB_USER", fromEnvironment = "TIDB_USER"),
    (name = "TIDB_DATABASE", fromEnvironment = "TIDB_DATABASE"),
    (name = "TIDB_PASSWORD", fromEnvironment = "TIDB_PASSWORD"),
    (name = "GOOGLE_CLIENT_ID", fromEnvironment = "GOOGLE_CLIENT_ID"),
    (name = "GOOGLE_CLIENT_SECRET", fromEnvironment = "GOOGLE_CLIENT_SECRET"),
    (name = "GOOGLE_CALENDAR_MCP_CLIENT_ID", fromEnvironment = "GOOGLE_CALENDAR_MCP_CLIENT_ID"),
    (name = "GOOGLE_CALENDAR_MCP_CLIENT_SECRET", fromEnvironment = "GOOGLE_CALENDAR_MCP_CLIENT_SECRET"),
    (name = "GITHUB_OAUTH_CLIENT_ID", fromEnvironment = "GITHUB_OAUTH_CLIENT_ID"),
    (name = "GITHUB_OAUTH_CLIENT_SECRET", fromEnvironment = "GITHUB_OAUTH_CLIENT_SECRET"),
    (name = "GITHUB_TOKEN", fromEnvironment = "GITHUB_TOKEN"),
    (name = "MCP_HUB_ACCESS_KEY", fromEnvironment = "MCP_HUB_ACCESS_KEY"),
    (name = "MCP_HUB_PUBLIC", fromEnvironment = "MCP_HUB_PUBLIC"),
    (name = "YANTRA_SIGNING_KEY", fromEnvironment = "YANTRA_SIGNING_KEY"),
    (name = "YANTRA_AES_KEY", fromEnvironment = "YANTRA_AES_KEY"),
    (name = "SKILLS_SH_TOKEN", fromEnvironment = "SKILLS_SH_TOKEN"),
    (name = "TELEGRAM_BOT_TOKEN", fromEnvironment = "TELEGRAM_BOT_TOKEN"),
    (name = "UNSPLASH_ACCESS_KEY", fromEnvironment = "UNSPLASH_ACCESS_KEY"),
    (name = "FEEDBACK_FORM_URL", fromEnvironment = "FEEDBACK_FORM_URL"),
  ]
);
