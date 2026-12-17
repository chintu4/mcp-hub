import type { McpAuthType, McpTransport } from "@/types/mcp";

export type SkillTier = "weak" | "low" | "high" | "max";

export interface ServerFormState {
  id?: string;
  slug?: string;
  name: string;
  description: string;
  category: string;
  url: string;
  transport: McpTransport;
  authType: McpAuthType;
  authHint?: string;
  bearerToken: string;
  customHeadersJson: string;
  oauthClientId?: string;
  oauthClientSecret?: string;
  oauthTokenAuthMethod?: string;
  oauthScope?: string;
  oauthAuthorizationEndpoint?: string;
  oauthTokenEndpoint?: string;
  oauthResource?: string;
}

export interface AuthState {
  authenticated: boolean;
  dbConfigured: boolean;
  googleConfigured?: boolean;
  googleClientId?: string;
  workerGateway?: boolean;
  user?: { sub?: string; name?: string; email?: string; picture?: string } | null;
}

export interface OrgItem {
  id: string;
  name: string;
  slug: string;
  role: string;
}

export interface OrgMember {
  id: string;
  userSub: string;
  userEmail: string;
  role: string;
}

export interface OrgApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  role: string;
  revokedAt: number | null;
  createdAt: number;
}

export interface PersonalAccessTokenItem {
  id: string;
  name: string;
  tokenPrefix: string;
  createdAt: number;
  lastUsedAt: number | null;
  revokedAt: number | null;
}

export interface AuditLogItem {
  id: string;
  actorId?: string;
  toolName: string;
  serverKey: string;
  remoteTool: string;
  status: string;
  latencyMs: number;
  errorType: string;
  errorSummary: string;
  recoveryAction: string;
  createdAt: number;
}

export interface AuditSummary {
  totalCalls: number;
  successCount: number;
  errorCount: number;
  authErrorCount: number;
  avgLatencyMs: number;
}

export interface SkillAttachmentItem {
  serverId?: string;
  slug?: string;
  url?: string;
  serverName?: string;
  toolNames?: string[];
}

export interface AgentSkillItem {
  id: string;
  name: string;
  description: string;
  instructions: string;
  tier: SkillTier;
  attachedMcps: SkillAttachmentItem[];
  createdAt: number;
  updatedAt: number;
}
