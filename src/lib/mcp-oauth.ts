import crypto from "node:crypto";
import { assertSafeRemoteUrl } from "@/lib/url-safety";

export interface McpOAuthDiscovery {
  mcpUrl: string;
  resource?: string;
  issuer?: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  registrationEndpoint?: string;
  tokenAuthMethodsSupported?: string[];
  clientIdMetadataDocumentSupported?: boolean;
  scope?: string;
}

export interface McpOAuthClientCredentials {
  clientId: string;
  clientSecret?: string;
  tokenAuthMethod: string;
}

export interface McpOAuthTokenResult {
  accessToken: string;
  refreshToken?: string;
  tokenExpiresAt: number | null;
}

export interface McpOAuthPendingResult {
  serverId?: string;
  name: string;
  slug?: string;
  url: string;
  transport: "streamable-http" | "sse";
  accessToken: string;
  refreshToken?: string;
  tokenExpiresAt: number | null;
  oauthClientId: string;
  oauthClientSecret?: string;
  oauthTokenAuthMethod: string;
  oauthScope?: string;
  oauthAuthorizationEndpoint?: string;
  oauthTokenEndpoint: string;
  oauthResource?: string;
  exp: number;
}

const globalForOAuth = globalThis as typeof globalThis & {
  __yantraMcpOAuthResults?: Map<string, McpOAuthPendingResult>;
};

function getResultStore(): Map<string, McpOAuthPendingResult> {
  if (!globalForOAuth.__yantraMcpOAuthResults) {
    globalForOAuth.__yantraMcpOAuthResults = new Map<string, McpOAuthPendingResult>();
  }
  return globalForOAuth.__yantraMcpOAuthResults;
}

export function storeMcpOAuthResult(
  entry: Omit<McpOAuthPendingResult, "exp">,
  ttlMs = 5 * 60 * 1000,
): string {
  const store = getResultStore();
  const now = Date.now();
  for (const [key, val] of store.entries()) {
    if (val.exp <= now) store.delete(key);
  }
  const id = crypto.randomBytes(24).toString("base64url");
  store.set(id, { ...entry, exp: now + ttlMs });
  return id;
}

export function consumeMcpOAuthResult(id: string): McpOAuthPendingResult | null {
  const store = getResultStore();
  const entry = store.get(id);
  if (!entry) return null;
  store.delete(id);
  if (entry.exp <= Date.now()) return null;
  return entry;
}

export function sanitizeReturnTo(raw: string | null | undefined, fallback = "/"): string {
  const trimmed = String(raw || "").trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  return trimmed;
}

export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
  return { codeVerifier, codeChallenge };
}

function parseWwwAuthenticate(header: string | null): {
  resourceMetadata?: string;
  scope?: string;
} {
  if (!header) return {};
  const rmMatch = header.match(/resource_metadata="([^"]+)"/i);
  const scopeMatch = header.match(/scope="([^"]+)"/i);
  return {
    resourceMetadata: rmMatch?.[1]?.trim(),
    scope: scopeMatch?.[1]?.trim(),
  };
}

function buildWellKnownCandidates(target: URL, wellKnownName: string): string[] {
  const path = target.pathname.replace(/\/+$/, "");
  const out: string[] = [];
  if (path && path !== "/") {
    out.push(`${target.origin}/.well-known/${wellKnownName}${path}`);
  }
  out.push(`${target.origin}/.well-known/${wellKnownName}`);
  return out;
}

function buildAsMetadataCandidates(authServer: URL): string[] {
  const path = authServer.pathname.replace(/\/+$/, "");
  const out: string[] = [];
  if (path && path !== "/") {
    out.push(`${authServer.origin}/.well-known/oauth-authorization-server${path}`);
    out.push(`${authServer.origin}/.well-known/openid-configuration${path}`);
    out.push(`${authServer.origin}${path}/.well-known/openid-configuration`);
  }
  out.push(`${authServer.origin}/.well-known/oauth-authorization-server`);
  out.push(`${authServer.origin}/.well-known/openid-configuration`);
  return [...new Set(out)];
}

async function fetchSafeJson<T>(rawUrl: string): Promise<T | null> {
  try {
    const safeUrl = await assertSafeRemoteUrl(rawUrl);
    const res = await fetch(safeUrl.toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export interface McpOAuthOverrides {
  authorizationEndpoint?: string;
  tokenEndpoint?: string;
  resource?: string;
  scope?: string;
}

export async function discoverMcpOAuth(
  rawMcpUrl: string,
  overrides?: McpOAuthOverrides,
): Promise<McpOAuthDiscovery> {
  const safeMcpUrl = await assertSafeRemoteUrl(rawMcpUrl);
  const overrideAuth = overrides?.authorizationEndpoint?.trim();
  const overrideToken = overrides?.tokenEndpoint?.trim();
  const overrideResource = overrides?.resource?.trim();
  const overrideScope = overrides?.scope?.trim();

  if (overrideAuth && overrideToken) {
    const authorizationEndpoint = (await assertSafeRemoteUrl(overrideAuth)).toString();
    const tokenEndpoint = (await assertSafeRemoteUrl(overrideToken)).toString();
    return {
      mcpUrl: safeMcpUrl.toString(),
      resource: overrideResource || undefined,
      authorizationEndpoint,
      tokenEndpoint,
      scope: overrideScope || undefined,
    };
  }

  let wwwInfo: { resourceMetadata?: string; scope?: string } = {};
  try {
    const probeRes = await fetch(safeMcpUrl.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: "oauth-probe",
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "mcp-hub", version: "0.1.0" },
        },
      }),
      redirect: "manual",
      signal: AbortSignal.timeout(6000),
    });
    wwwInfo = parseWwwAuthenticate(probeRes.headers.get("www-authenticate"));
    await probeRes.body?.cancel().catch(() => {});
  } catch {
    // Proceed with RFC 9728 / RFC 8414 well-known discovery even if probe fails.
  }

  const prCandidates = [
    ...(wwwInfo.resourceMetadata ? [wwwInfo.resourceMetadata] : []),
    ...buildWellKnownCandidates(safeMcpUrl, "oauth-protected-resource"),
  ];

  let protectedResource: {
    resource?: string;
    authorization_servers?: string[];
    scopes_supported?: string[];
  } | null = null;

  for (const candidate of [...new Set(prCandidates)]) {
    const json = await fetchSafeJson<{
      resource?: string;
      authorization_servers?: string[];
      scopes_supported?: string[];
    }>(candidate);
    if (json && (Array.isArray(json.authorization_servers) || json.resource)) {
      protectedResource = json;
      break;
    }
  }

  const authServerRaw = protectedResource?.authorization_servers?.[0] || safeMcpUrl.origin;
  const safeAuthServer = await assertSafeRemoteUrl(authServerRaw);
  const asCandidates = buildAsMetadataCandidates(safeAuthServer);

  let asMeta: {
    issuer?: string;
    authorization_endpoint?: string;
    token_endpoint?: string;
    registration_endpoint?: string;
    scopes_supported?: string[];
    token_endpoint_auth_methods_supported?: string[];
    client_id_metadata_document_supported?: boolean;
  } | null = null;

  for (const candidate of asCandidates) {
    const json = await fetchSafeJson<{
      issuer?: string;
      authorization_endpoint?: string;
      token_endpoint?: string;
      registration_endpoint?: string;
      scopes_supported?: string[];
      token_endpoint_auth_methods_supported?: string[];
      client_id_metadata_document_supported?: boolean;
    }>(candidate);
    if (json?.authorization_endpoint && json?.token_endpoint) {
      asMeta = json;
      break;
    }
  }

  if (
    (!asMeta?.authorization_endpoint && !overrideAuth) ||
    (!asMeta?.token_endpoint && !overrideToken)
  ) {
    throw new Error(
      `Remote server (${safeMcpUrl.hostname}) did not advertise OAuth 2.1 metadata endpoints. You can specify Authorization and Token endpoints manually under Advanced OAuth settings.`,
    );
  }

  const authorizationEndpoint = (
    await assertSafeRemoteUrl(overrideAuth || asMeta?.authorization_endpoint || "")
  ).toString();
  const tokenEndpoint = (
    await assertSafeRemoteUrl(overrideToken || asMeta?.token_endpoint || "")
  ).toString();
  const registrationEndpoint = asMeta?.registration_endpoint
    ? (await assertSafeRemoteUrl(asMeta.registration_endpoint)).toString()
    : undefined;

  const baseScope = (
    overrideScope ||
    wwwInfo.scope ||
    (Array.isArray(protectedResource?.scopes_supported)
      ? protectedResource.scopes_supported.join(" ")
      : "")
  ).trim();
  const scopeParts = baseScope ? baseScope.split(/\s+/).filter(Boolean) : [];
  if (
    !overrideScope &&
    Array.isArray(asMeta?.scopes_supported) &&
    asMeta.scopes_supported.includes("offline_access") &&
    !scopeParts.includes("offline_access")
  ) {
    scopeParts.push("offline_access");
  }

  return {
    mcpUrl: safeMcpUrl.toString(),
    resource: overrideResource || protectedResource?.resource || safeMcpUrl.toString(),
    issuer: asMeta?.issuer,
    authorizationEndpoint,
    tokenEndpoint,
    registrationEndpoint,
    tokenAuthMethodsSupported: asMeta?.token_endpoint_auth_methods_supported,
    clientIdMetadataDocumentSupported: Boolean(asMeta?.client_id_metadata_document_supported),
    scope: scopeParts.length > 0 ? scopeParts.join(" ") : undefined,
  };
}

export async function registerOAuthClient(opts: {
  discovery: McpOAuthDiscovery;
  callbackUrl: string;
  clientMetadataUrl: string;
  clientId?: string;
  clientSecret?: string;
  tokenAuthMethod?: string;
}): Promise<McpOAuthClientCredentials> {
  const manualClientId = opts.clientId?.trim();
  if (manualClientId) {
    const manualSecret = opts.clientSecret?.trim() || undefined;
    const manualMethod =
      opts.tokenAuthMethod?.trim() || (manualSecret ? "client_secret_post" : "none");
    return {
      clientId: manualClientId,
      clientSecret: manualSecret,
      tokenAuthMethod: manualMethod,
    };
  }

  const { discovery, callbackUrl, clientMetadataUrl } = opts;
  const supported = discovery.tokenAuthMethodsSupported || [];
  const preferredAuthMethod =
    supported.length === 0 || supported.includes("none")
      ? "none"
      : supported.includes("client_secret_post")
        ? "client_secret_post"
        : supported[0];

  if (discovery.registrationEndpoint) {
    const safeReg = await assertSafeRemoteUrl(discovery.registrationEndpoint);
    const res = await fetch(safeReg.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        client_name: "Yantra MCP Hub",
        redirect_uris: [callbackUrl],
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: preferredAuthMethod,
      }),
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    const text = await res.text();
    let json: {
      client_id?: string;
      client_secret?: string;
      token_endpoint_auth_method?: string;
      error?: string;
      error_description?: string;
    } = {};
    try {
      json = JSON.parse(text);
    } catch {
      // fall through
    }
    if (!res.ok || !json.client_id) {
      throw new Error(
        `OAuth dynamic client registration failed (${res.status}): ${json.error_description || json.error || text.slice(0, 200)}`,
      );
    }
    return {
      clientId: json.client_id,
      clientSecret: json.client_secret,
      tokenAuthMethod: json.token_endpoint_auth_method || preferredAuthMethod,
    };
  }

  if (discovery.clientIdMetadataDocumentSupported) {
    return {
      clientId: clientMetadataUrl,
      tokenAuthMethod: "none",
    };
  }

  throw new Error(
    "Remote MCP OAuth server does not support Dynamic Client Registration or Client ID Metadata Documents. Enter a pre-registered Client ID under Advanced OAuth settings.",
  );
}

function formatOAuthTokenError(
  status: number,
  json: { error?: string; error_description?: string },
  rawText: string,
): string {
  const code = String(json.error || "").trim();
  const desc = String(json.error_description || "").trim();
  const hints: Record<string, string> = {
    bad_verification_code:
      "Authorization code expired or was already used (bad_verification_code). Click Connect with OAuth again to start a fresh sign-in.",
    redirect_uri_mismatch:
      "Callback URL mismatch (redirect_uri_mismatch). Ensure the registered OAuth App callback URL matches this hub's Callback URI exactly.",
    incorrect_client_credentials:
      "Invalid OAuth Client ID or Client Secret (incorrect_client_credentials).",
    unverified_user_email:
      "Verify your primary email address on your provider account before connecting (unverified_user_email).",
    application_suspended: "This OAuth application is currently suspended (application_suspended).",
    access_denied:
      "Authorization was canceled or blocked by an organization OAuth policy (access_denied).",
  };
  if (code && hints[code]) {
    return desc ? `${hints[code]} (${desc})` : hints[code];
  }
  return `OAuth token request failed (${status}): ${desc || code || rawText.slice(0, 200)}`;
}

async function performTokenRequest(opts: {
  tokenEndpoint: string;
  clientId: string;
  clientSecret?: string;
  tokenAuthMethod?: string;
  params: Record<string, string>;
}): Promise<McpOAuthTokenResult> {
  const safeTokenUrl = await assertSafeRemoteUrl(opts.tokenEndpoint);
  const form = new URLSearchParams(opts.params);
  const headers: Record<string, string> = {
    "Content-Type": "application/x-www-form-urlencoded",
    Accept: "application/json",
  };

  const method = opts.tokenAuthMethod || (opts.clientSecret ? "client_secret_post" : "none");
  if (method === "client_secret_basic" && opts.clientSecret) {
    const basic = Buffer.from(
      `${encodeURIComponent(opts.clientId)}:${encodeURIComponent(opts.clientSecret)}`,
      "utf8",
    ).toString("base64");
    headers.Authorization = `Basic ${basic}`;
  } else {
    form.set("client_id", opts.clientId);
    if (opts.clientSecret && method !== "none") {
      form.set("client_secret", opts.clientSecret);
    }
  }

  const res = await fetch(safeTokenUrl.toString(), {
    method: "POST",
    headers,
    body: form.toString(),
    redirect: "manual",
    signal: AbortSignal.timeout(12000),
  });
  const text = await res.text();
  let json: {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number | string;
    error?: string;
    error_description?: string;
  } = {};
  try {
    json = JSON.parse(text);
  } catch {
    // non-JSON error
  }

  if (!res.ok || json.error || !json.access_token) {
    throw new Error(formatOAuthTokenError(res.status, json, text));
  }

  const expiresInSec = Number(json.expires_in);
  const tokenExpiresAt =
    Number.isFinite(expiresInSec) && expiresInSec > 0 ? Date.now() + expiresInSec * 1000 : null;

  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token || undefined,
    tokenExpiresAt,
  };
}

function isCloudflareOAuthTokenEndpoint(tokenEndpoint: string): boolean {
  try {
    const host = new URL(tokenEndpoint).hostname.toLowerCase();
    return (
      host === "cloudflare.com" || host.endsWith(".cloudflare.com") || host.endsWith(".workers.dev")
    );
  } catch {
    return false;
  }
}

export async function exchangeMcpOAuthCode(opts: {
  tokenEndpoint: string;
  clientId: string;
  clientSecret?: string;
  tokenAuthMethod?: string;
  code: string;
  redirectUri: string;
  codeVerifier: string;
  resource?: string;
}): Promise<McpOAuthTokenResult> {
  const params: Record<string, string> = {
    grant_type: "authorization_code",
    code: opts.code,
    redirect_uri: opts.redirectUri,
    code_verifier: opts.codeVerifier,
  };
  if (opts.resource) {
    params.resource = opts.resource;
  }

  // Cloudflare workers-oauth-provider stores grants in KV; reading before global
  // propagation can negative-cache "Grant not found" at the edge for up to 60s.
  if (isCloudflareOAuthTokenEndpoint(opts.tokenEndpoint)) {
    await new Promise((r) => setTimeout(r, 1500));
  }

  const retryDelays = [1500, 2500];
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    try {
      return await performTokenRequest({
        tokenEndpoint: opts.tokenEndpoint,
        clientId: opts.clientId,
        clientSecret: opts.clientSecret,
        tokenAuthMethod: opts.tokenAuthMethod,
        params,
      });
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err || "");
      const isGrantNotFound = /\b400\b/i.test(msg) && /grant not found/i.test(msg);
      if (!isGrantNotFound || attempt === retryDelays.length) {
        if (isGrantNotFound) {
          throw new Error(
            `${msg} (Cloudflare OAuth KV propagation delay or expired code — click Connect with OAuth again, or switch to Bearer Token with a scoped Cloudflare API token.)`,
          );
        }
        throw err;
      }
      await new Promise((r) => setTimeout(r, retryDelays[attempt]));
    }
  }
  throw lastErr;
}

export async function refreshMcpOAuthToken(opts: {
  tokenEndpoint: string;
  clientId: string;
  clientSecret?: string;
  tokenAuthMethod?: string;
  refreshToken: string;
  resource?: string;
}): Promise<McpOAuthTokenResult> {
  const params: Record<string, string> = {
    grant_type: "refresh_token",
    refresh_token: opts.refreshToken,
  };
  if (opts.resource) {
    params.resource = opts.resource;
  }
  return performTokenRequest({
    tokenEndpoint: opts.tokenEndpoint,
    clientId: opts.clientId,
    clientSecret: opts.clientSecret,
    tokenAuthMethod: opts.tokenAuthMethod,
    params,
  });
}
