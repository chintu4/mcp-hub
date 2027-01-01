export type McpTransport = "streamable-http" | "sse";

export type McpConnectionStatus = "disconnected" | "connecting" | "connected" | "error";

export type McpAuthType = "none" | "bearer" | "custom-headers" | "oauth";

export interface McpTool {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

export interface McpResource {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}

export interface McpPrompt {
  name: string;
  description?: string;
  arguments?: Array<{
    name: string;
    description?: string;
    required?: boolean;
  }>;
}

/** MCP spec `Icon` (SEP-973): an https URL or a data: URI. */
export interface McpIconRef {
  src?: string;
  mimeType?: string;
  sizes?: string[];
  theme?: "light" | "dark";
}

export interface McpServerInfo {
  name?: string;
  version?: string;
  protocolVersion?: string;
  capabilities?: Record<string, unknown>;
  /** Icons the server publishes in its initialize result. */
  icons?: McpIconRef[];
  websiteUrl?: string;
}

export interface McpServerConfig {
  id: string;
  slug?: string;
  name: string;
  description?: string;
  category?: string;
  url: string;
  transport: McpTransport;
  authType: McpAuthType;
  bearerToken?: string;
  refreshToken?: string;
  customHeaders?: Record<string, string>;
  cloudManaged?: boolean;
  hasCredentials?: boolean;
  tokenExpiresAt?: number | null;
  oauthClientId?: string;
  oauthClientSecret?: string;
  /** Server-side reference used to refresh a confidential client's token. */
  oauthCredentialId?: string;
  /** Stored credentials could not be decrypted (encryption key changed). */
  credentialsUnreadable?: boolean;
  /** First icon the server published at connect time, if any. */
  iconUrl?: string;
  oauthTokenAuthMethod?: string;
  oauthScope?: string;
  oauthAuthorizationEndpoint?: string;
  oauthTokenEndpoint?: string;
  oauthResource?: string;
  status: McpConnectionStatus;
  sessionId?: string;
  serverInfo?: McpServerInfo;
  tools: McpTool[];
  resources: McpResource[];
  prompts: McpPrompt[];
  lastConnectedAt?: string;
  lastError?: string;
}

export interface McpCatalogTemplate {
  slug: string;
  name: string;
  category: string;
  publisherType?: "official" | "community";
  description: string;
  defaultUrl: string;
  transport: McpTransport;
  authType: McpAuthType;
  authHint?: string;
  /** Official documentation, verified against the vendor's own docs. */
  docsUrl?: string;
  /** Auth methods the vendor documents; `authType` is the recommended default. */
  authModes?: McpAuthType[];
  /** One-line, docs-sourced note shown next to the auth badge. */
  authNote?: string;
  /** Recommended OAuth scope value shown prefilled for this MCP template. */
  defaultOAuthScope?: string;
  /** Recommended custom header names with blank values for credential entry. */
  defaultCustomHeaders?: Record<string, string>;
  /** What the vendor's docs say to do before/after connecting. */
  setupNote?: string;
  /** Bundled logo path, e.g. "/logos/github.svg". */
  iconUrl?: string;
}
