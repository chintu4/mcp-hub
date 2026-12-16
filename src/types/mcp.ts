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

export interface McpServerInfo {
  name?: string;
  version?: string;
  protocolVersion?: string;
  capabilities?: Record<string, unknown>;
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
}
