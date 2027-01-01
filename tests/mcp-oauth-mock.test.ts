import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { MCP_CATALOG } from "../src/lib/catalog.ts";
import {
  buildMcpOAuthAuthorizationUrl,
  discoverMcpOAuth,
  exchangeMcpOAuthCode,
  generatePkcePair,
  refreshMcpOAuthToken,
  registerOAuthClient,
  verifyMcpOAuthState,
} from "../src/lib/mcp-oauth.ts";
import {
  GOOGLE_CALENDAR_MCP_DEFAULT_SCOPE,
  getDefaultMcpOAuthScope,
} from "../src/lib/oauth-scopes.ts";
import {
  buildWorkerMcpOAuthAuthorizationUrl,
  preserveWorkerOAuthRefreshToken,
  registerWorkerOAuthClient,
  resolveWorkerMcpOAuthClientConfig,
} from "../worker/index.js";

const tempResultsRoot = process.env.LOCALAPPDATA
  ? join(process.env.LOCALAPPDATA, "Temp")
  : tmpdir();

interface OAuthObservations {
  registration?: Record<string, unknown>;
  authorization?: URLSearchParams;
  authorizationCode?: {
    code: string;
    clientId: string;
    redirectUri: string;
    codeChallenge: string;
  };
  tokenRequests: URLSearchParams[];
}

async function readRequestBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}

function respondJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

function startMockOAuthProvider(
  observations: OAuthObservations,
  options: { registrationEndpoint?: boolean; authorizationServerScopes?: string[] } = {},
) {
  let origin = "";
  const server = createServer((request, response) => {
    void (async () => {
      const url = new URL(request.url || "/", origin);

      if (request.method === "POST" && url.pathname === "/mcp/v1self") {
        response.writeHead(401, {
          "WWW-Authenticate": `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp/v1self", scope="calendar.read calendar.write"`,
        });
        response.end();
        return;
      }

      if (
        request.method === "GET" &&
        url.pathname === "/.well-known/oauth-protected-resource/mcp/v1self"
      ) {
        respondJson(response, 200, {
          resource: `${origin}/mcp/v1self`,
          authorization_servers: [origin],
          scopes_supported: ["calendar.read", "calendar.write"],
        });
        return;
      }

      if (request.method === "GET" && url.pathname === "/.well-known/oauth-authorization-server") {
        const metadata: Record<string, unknown> = {
          issuer: origin,
          authorization_endpoint: `${origin}/authorize`,
          token_endpoint: `${origin}/token`,
          token_endpoint_auth_methods_supported: ["none"],
        };
        if (options.registrationEndpoint !== false) {
          metadata.registration_endpoint = `${origin}/register`;
        }
        if (options.authorizationServerScopes) {
          metadata.scopes_supported = options.authorizationServerScopes;
        }
        respondJson(response, 200, metadata);
        return;
      }

      if (request.method === "POST" && url.pathname === "/register") {
        observations.registration = JSON.parse(await readRequestBody(request)) as Record<
          string,
          unknown
        >;
        respondJson(response, 201, {
          client_id: "mock-oauth-client",
          token_endpoint_auth_method: "none",
        });
        return;
      }

      if (request.method === "GET" && url.pathname === "/authorize") {
        observations.authorization = url.searchParams;
        const code = "mock-authorization-code";
        const redirectUri = url.searchParams.get("redirect_uri") || "";
        const callback = new URL(redirectUri);
        callback.searchParams.set("code", code);
        callback.searchParams.set("state", url.searchParams.get("state") || "");
        observations.authorizationCode = {
          code,
          clientId: url.searchParams.get("client_id") || "",
          redirectUri,
          codeChallenge: url.searchParams.get("code_challenge") || "",
        };
        response.writeHead(302, { Location: callback.toString() });
        response.end();
        return;
      }

      if (request.method === "POST" && url.pathname === "/token") {
        const form = new URLSearchParams(await readRequestBody(request));
        observations.tokenRequests.push(form);
        if (form.get("grant_type") === "authorization_code") {
          const code = observations.authorizationCode;
          const verifier = form.get("code_verifier") || "";
          const challenge = createHash("sha256").update(verifier).digest("base64url");
          const valid =
            code &&
            form.get("code") === code.code &&
            form.get("client_id") === code.clientId &&
            form.get("redirect_uri") === code.redirectUri &&
            challenge === code.codeChallenge;
          if (!valid) {
            respondJson(response, 400, {
              error: "invalid_grant",
              error_description: "Mock provider rejected the code, redirect, or PKCE verifier.",
            });
            return;
          }
          respondJson(response, 200, {
            access_token: "mock-access-token",
            refresh_token: "mock-refresh-token",
            expires_in: 3600,
            token_type: "Bearer",
          });
          return;
        }

        if (
          form.get("grant_type") === "refresh_token" &&
          form.get("refresh_token") === "mock-refresh-token" &&
          form.get("client_id") === "mock-oauth-client"
        ) {
          respondJson(response, 200, {
            access_token: "mock-refreshed-access-token",
            expires_in: 3600,
            token_type: "Bearer",
          });
          return;
        }

        respondJson(response, 400, { error: "invalid_grant" });
        return;
      }

      respondJson(response, 404, { error: "not_found" });
    })().catch((error: unknown) => {
      if (!response.headersSent) response.writeHead(500);
      response.end(error instanceof Error ? error.message : String(error));
    });
  });

  return new Promise<{ server: typeof server; origin: string }>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      server.removeListener("error", reject);
      const address = server.address();
      if (!address || typeof address === "string") {
        reject(new Error("Mock OAuth server did not get a TCP address."));
        return;
      }
      origin = `http://127.0.0.1:${address.port}`;
      resolve({ server, origin });
    });
  });
}

test("local mock OAuth provider completes MCP discovery, PKCE exchange, state check, and refresh", {
  timeout: 15_000,
}, async () => {
  const report: {
    test: string;
    status: "running" | "passed" | "failed";
    startedAt: string;
    finishedAt?: string;
    provider: string;
    steps: string[];
    error?: string;
  } = {
    test: "local mock OAuth provider completes MCP discovery, PKCE exchange, state check, and refresh",
    status: "running",
    startedAt: new Date().toISOString(),
    provider: "local mock OAuth server",
    steps: [],
  };
  const previousAllowPrivateUrls = process.env.ALLOW_PRIVATE_MCP_URLS;
  process.env.ALLOW_PRIVATE_MCP_URLS = "1";
  const observations: OAuthObservations = { tokenRequests: [] };
  const mockServers: Array<Awaited<ReturnType<typeof startMockOAuthProvider>>["server"]> = [];

  try {
    const mock = await startMockOAuthProvider(observations);
    mockServers.push(mock.server);
    const mcpUrl = `${mock.origin}/mcp/v1self`;
    const callbackUrl = `${mock.origin}/api/oauth/mcp/callback`;

    const discovery = await discoverMcpOAuth(mcpUrl);
    assert.equal(discovery.authorizationEndpoint, `${mock.origin}/authorize`);
    assert.equal(discovery.tokenEndpoint, `${mock.origin}/token`);
    assert.equal(discovery.registrationEndpoint, `${mock.origin}/register`);
    assert.equal(discovery.resource, mcpUrl);
    assert.equal(discovery.scope, "calendar.read calendar.write");
    report.steps.push("MCP resource and OAuth server metadata discovered");

    const credentials = await registerOAuthClient({
      discovery,
      callbackUrl,
      clientMetadataUrl: `${mock.origin}/api/oauth/mcp/client-metadata`,
    });
    assert.equal(credentials.clientId, "mock-oauth-client");
    assert.equal(credentials.tokenAuthMethod, "none");
    assert.deepEqual(observations.registration?.redirect_uris, [callbackUrl]);
    report.steps.push("mock OAuth client registered with the callback URI");

    const pkce = generatePkcePair();
    const state = "mock-csrf-state";
    const authorizeUrl = buildMcpOAuthAuthorizationUrl({
      authorizationEndpoint: discovery.authorizationEndpoint,
      clientId: credentials.clientId,
      redirectUri: callbackUrl,
      state,
      codeChallenge: pkce.codeChallenge,
      scope: discovery.scope,
      resource: discovery.resource,
    });
    const authorization = new URL(authorizeUrl);
    assert.equal(authorization.searchParams.get("response_type"), "code");
    assert.equal(authorization.searchParams.get("client_id"), credentials.clientId);
    assert.equal(authorization.searchParams.get("redirect_uri"), callbackUrl);
    assert.equal(authorization.searchParams.get("state"), state);
    assert.equal(authorization.searchParams.get("code_challenge"), pkce.codeChallenge);
    assert.equal(authorization.searchParams.get("code_challenge_method"), "S256");
    assert.equal(authorization.searchParams.get("scope"), discovery.scope);
    assert.equal(authorization.searchParams.get("resource"), discovery.resource);

    const googleAuthorization = new URL(
      buildMcpOAuthAuthorizationUrl({
        authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
        clientId: credentials.clientId,
        redirectUri: callbackUrl,
        state,
        codeChallenge: pkce.codeChallenge,
        scope: discovery.scope,
        resource: discovery.resource,
        prompt: "consent",
      }),
    );
    assert.equal(googleAuthorization.searchParams.get("access_type"), "offline");
    assert.equal(googleAuthorization.searchParams.get("prompt"), "consent");
    assert.equal(
      new URL(
        buildWorkerMcpOAuthAuthorizationUrl({
          authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
          clientId: credentials.clientId,
          redirectUri: callbackUrl,
          state,
          codeChallenge: pkce.codeChallenge,
          promptConsent: true,
        }),
      ).searchParams.get("prompt"),
      "consent",
    );
    assert.equal(
      getDefaultMcpOAuthScope("https://calendarmcp.googleapis.com/mcp/v1self"),
      GOOGLE_CALENDAR_MCP_DEFAULT_SCOPE,
    );
    assert.equal(getDefaultMcpOAuthScope("https://example.com/mcp"), undefined);
    assert.equal(
      MCP_CATALOG.find((item) => item.slug === "google-calendar-mcp")?.defaultOAuthScope,
      GOOGLE_CALENDAR_MCP_DEFAULT_SCOPE,
    );

    const authorizeResponse = await fetch(authorizeUrl, { redirect: "manual" });
    assert.equal(authorizeResponse.status, 302);
    const callbackLocation = authorizeResponse.headers.get("location");
    assert.ok(callbackLocation, "mock provider should redirect back with a code and state");
    const callback = new URL(callbackLocation);
    assert.equal(callback.origin + callback.pathname, callbackUrl);
    assert.equal(callback.searchParams.get("state"), state);
    assert.ok(callback.searchParams.get("code"));
    assert.equal(verifyMcpOAuthState(state, callback.searchParams.get("state") || ""), true);
    assert.equal(verifyMcpOAuthState(state, `${state}-tampered`), false);
    assert.equal(verifyMcpOAuthState(state, ""), false);
    report.steps.push(
      "authorization redirect preserved PKCE and matched state; tampered state rejected",
    );

    const tokens = await exchangeMcpOAuthCode({
      tokenEndpoint: discovery.tokenEndpoint,
      clientId: credentials.clientId,
      tokenAuthMethod: credentials.tokenAuthMethod,
      code: callback.searchParams.get("code") || "",
      redirectUri: callbackUrl,
      codeVerifier: pkce.codeVerifier,
      resource: discovery.resource,
    });
    assert.equal(tokens.accessToken, "mock-access-token");
    assert.equal(tokens.refreshToken, "mock-refresh-token");
    assert.ok(tokens.tokenExpiresAt && tokens.tokenExpiresAt > Date.now());
    report.steps.push(
      "authorization code exchanged after mock provider verified the PKCE verifier",
    );

    const refreshed = await refreshMcpOAuthToken({
      tokenEndpoint: discovery.tokenEndpoint,
      clientId: credentials.clientId,
      tokenAuthMethod: credentials.tokenAuthMethod,
      refreshToken: tokens.refreshToken || "",
      resource: discovery.resource,
    });
    assert.equal(refreshed.accessToken, "mock-refreshed-access-token");
    assert.equal(observations.tokenRequests.length, 2);
    assert.equal(observations.tokenRequests[1].get("grant_type"), "refresh_token");
    report.steps.push("refresh token grant returned a new access token");

    const staticObservations: OAuthObservations = { tokenRequests: [] };
    const staticMock = await startMockOAuthProvider(staticObservations, {
      registrationEndpoint: false,
      authorizationServerScopes: ["calendar.read", "offline_access"],
    });
    mockServers.push(staticMock.server);
    const staticMcpUrl = `${staticMock.origin}/mcp/v1self`;
    const staticDiscovery = await discoverMcpOAuth(staticMcpUrl);
    assert.equal(staticDiscovery.scope, "calendar.read calendar.write offline_access");
    await assert.rejects(
      () =>
        registerOAuthClient({
          discovery: staticDiscovery,
          callbackUrl: `${staticMock.origin}/api/oauth/mcp/callback`,
          clientMetadataUrl: `${staticMock.origin}/api/oauth/mcp/client-metadata`,
        }),
      /Remote MCP OAuth server does not support Dynamic Client Registration or Client ID Metadata Documents/,
    );
    const manualCredentials = await registerOAuthClient({
      discovery: staticDiscovery,
      callbackUrl: `${staticMock.origin}/api/oauth/mcp/callback`,
      clientMetadataUrl: `${staticMock.origin}/api/oauth/mcp/client-metadata`,
      clientId: "registered-google-client",
      clientSecret: "mock-client-secret",
    });
    assert.equal(manualCredentials.clientId, "registered-google-client");
    assert.equal(manualCredentials.tokenAuthMethod, "client_secret_post");
    await assert.rejects(
      () =>
        registerWorkerOAuthClient({
          discovery: staticDiscovery,
          callbackUrl: `${staticMock.origin}/api/oauth/mcp/callback`,
          clientMetadataUrl: `${staticMock.origin}/api/oauth/mcp/client-metadata`,
        }),
      /Remote MCP OAuth server does not support Dynamic Client Registration or Client ID Metadata Documents/,
    );
    const workerManualCredentials = await registerWorkerOAuthClient({
      discovery: staticDiscovery,
      callbackUrl: `${staticMock.origin}/api/oauth/mcp/callback`,
      clientMetadataUrl: `${staticMock.origin}/api/oauth/mcp/client-metadata`,
      clientId: "registered-google-client",
      clientSecret: "mock-client-secret",
    });
    assert.equal(workerManualCredentials.clientId, "registered-google-client");
    assert.equal(workerManualCredentials.tokenAuthMethod, "client_secret_post");

    const calendarOAuthUrl = "https://calendarmcp.googleapis.com/mcp/v1self";
    const calendarClientConfig = resolveWorkerMcpOAuthClientConfig({
      env: {
        GOOGLE_CALENDAR_MCP_CLIENT_ID: "calendar-agent-client",
        GOOGLE_CALENDAR_MCP_CLIENT_SECRET: "calendar-agent-secret",
      },
      targetUrl: calendarOAuthUrl,
    });
    assert.deepEqual(
      calendarClientConfig,
      {
        clientId: "calendar-agent-client",
        clientSecret: "calendar-agent-secret",
        tokenAuthMethod: "client_secret_post",
      },
    );
    const calendarCredentials = await registerWorkerOAuthClient({
      discovery: staticDiscovery,
      callbackUrl: `${staticMock.origin}/api/oauth/mcp/callback`,
      clientMetadataUrl: `${staticMock.origin}/api/oauth/mcp/client-metadata`,
      ...calendarClientConfig,
    });
    assert.equal(calendarCredentials.clientId, "calendar-agent-client");
    assert.equal(calendarCredentials.clientSecret, "calendar-agent-secret");
    assert.equal(calendarCredentials.tokenAuthMethod, "client_secret_post");
    assert.deepEqual(
      resolveWorkerMcpOAuthClientConfig({
        env: { GOOGLE_CLIENT_ID: "legacy-google-client", GOOGLE_CLIENT_SECRET: "legacy-secret" },
        targetUrl: calendarOAuthUrl,
      }),
      {
        clientId: "legacy-google-client",
        clientSecret: "legacy-secret",
        tokenAuthMethod: "client_secret_post",
      },
    );
    assert.deepEqual(
      resolveWorkerMcpOAuthClientConfig({
        env: { GOOGLE_CLIENT_ID: "legacy-google-client", GOOGLE_CLIENT_SECRET: "legacy-secret" },
        targetUrl: "https://example.com/mcp",
      }),
      { clientId: "", clientSecret: "", tokenAuthMethod: "" },
    );
    assert.deepEqual(
      resolveWorkerMcpOAuthClientConfig({
        env: { GOOGLE_CLIENT_ID: "legacy-google-client", GOOGLE_CLIENT_SECRET: "legacy-secret" },
        targetUrl: "https://calendarmcp.googleapis.com.attacker.example/mcp/v1self",
      }),
      { clientId: "", clientSecret: "", tokenAuthMethod: "" },
    );
    assert.deepEqual(
      resolveWorkerMcpOAuthClientConfig({
        env: { GOOGLE_CLIENT_ID: "legacy-google-client", GOOGLE_CLIENT_SECRET: "legacy-secret" },
        targetUrl: calendarOAuthUrl,
        clientId: "saved-client",
        clientSecret: "saved-secret",
        tokenAuthMethod: "client_secret_post",
      }),
      {
        clientId: "saved-client",
        clientSecret: "saved-secret",
        tokenAuthMethod: "client_secret_post",
      },
    );
    const explicitScopeDiscovery = await discoverMcpOAuth(staticMcpUrl, {
      scope: "calendar.events.readonly",
    });
    assert.equal(explicitScopeDiscovery.scope, "calendar.events.readonly");
    report.steps.push(
      "Google-style no-DCR discovery requires static credentials, honors overrides, and includes advertised offline_access",
    );
    report.steps.push(
      "Calendar MCP selects configured Google client credentials by exact hostname and preserves saved client overrides",
    );

    assert.equal(
      preserveWorkerOAuthRefreshToken(undefined, "previous-refresh-token"),
      "previous-refresh-token",
    );
    assert.equal(
      preserveWorkerOAuthRefreshToken("rotated-refresh-token", "previous-refresh-token"),
      "rotated-refresh-token",
    );
    report.steps.push("missing refresh token response preserves the existing stored refresh token");

    report.status = "passed";
  } catch (error) {
    report.status = "failed";
    report.error = error instanceof Error ? error.message : String(error);
    throw error;
  } finally {
    report.finishedAt = new Date().toISOString();
    if (previousAllowPrivateUrls === undefined) {
      delete process.env.ALLOW_PRIVATE_MCP_URLS;
    } else {
      process.env.ALLOW_PRIVATE_MCP_URLS = previousAllowPrivateUrls;
    }
    for (const mockServer of mockServers) {
      const closed = new Promise<void>((resolve) => mockServer.close(() => resolve()));
      mockServer.closeAllConnections();
      await closed;
    }

    const tempResultDirectory = await mkdtemp(join(tempResultsRoot, "mcp-hub-oauth-mock-test-"));
    try {
      await writeFile(
        join(tempResultDirectory, "result.json"),
        JSON.stringify(report, null, 2),
        "utf8",
      );
    } finally {
      await rm(tempResultDirectory, { recursive: true, force: true });
    }
  }
});
