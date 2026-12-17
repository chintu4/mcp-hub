import crypto from "node:crypto";
import type { NextRequest } from "next/server";

let devEphemeralSecret: string | null = null;

function getOAuthSecret(): string {
  const configured = process.env.OAUTH_SECRET?.trim();
  if (configured) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("OAUTH_SECRET environment variable must be configured in production");
  }
  if (!devEphemeralSecret) {
    devEphemeralSecret = crypto.randomBytes(32).toString("hex");
  }
  return devEphemeralSecret;
}

const VALID_HOST_RE = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/;

export function getOrigin(req: NextRequest): string {
  const configuredOrigin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.APP_ORIGIN?.trim();
  if (configuredOrigin) {
    try {
      return new URL(configuredOrigin).origin;
    } catch {
      // Fall through to request-derived origin when the env value is malformed.
    }
  }

  const trustProxy = process.env.VERCEL === "1" || process.env.TRUST_PROXY === "1";
  if (trustProxy) {
    const rawProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    const rawHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const proto = rawProto === "http" || rawProto === "https" ? rawProto : "https";
    if (rawHost && VALID_HOST_RE.test(rawHost)) {
      return `${proto}://${rawHost}`;
    }
  }

  return req.nextUrl.origin;
}

export function validateRedirectUri(rawUri: string): URL {
  const parsed = new URL(rawUri);
  if (parsed.username || parsed.password) {
    throw new Error("redirect_uri must not contain credentials");
  }
  const host = parsed.hostname.toLowerCase();
  const isLoopback = host === "localhost" || host === "127.0.0.1" || host === "[::1]";
  if (parsed.protocol === "https:") {
    return parsed;
  }
  if (parsed.protocol === "http:" && isLoopback) {
    return parsed;
  }
  throw new Error("redirect_uri must use https:// (or http:// for localhost loopback)");
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function signPayload<T extends object>(payload: T): string {
  const secret = getOAuthSecret();
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifyPayload<T extends object>(token: string): T | null {
  try {
    const secret = getOAuthSecret();
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [data, sig] = parts;
    if (!data || !sig) return null;
    const expectedSig = crypto.createHmac("sha256", secret).update(data).digest("base64url");
    if (!timingSafeEqualStr(sig, expectedSig)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as T & {
      exp?: number;
    };
    if (parsed.exp && Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function getSealKey(): Buffer {
  // Domain-separated from the HMAC signing key so one secret can safely serve
  // both signing and AEAD encryption.
  return crypto.createHash("sha256").update(`mcp-hub-seal-v1:${getOAuthSecret()}`).digest();
}

/**
 * Encrypts a JSON payload with AES-256-GCM. OAuth state (including client
 * secrets) travels through the browser only as ciphertext, so no server-side
 * store is needed across serverless instances and the secret stays unreadable
 * to the browser. `exp` is checked by `openSealedPayload`.
 */
export function sealPayload<T extends object>(payload: T): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getSealKey(), iv);
  cipher.setAAD(Buffer.from("mcp-hub-sealed-v1", "utf8"));
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `sealed1.${iv.toString("base64url")}.${ciphertext.toString("base64url")}.${tag.toString("base64url")}`;
}

export function openSealedPayload<T extends object>(token: string): T | null {
  try {
    const parts = String(token || "").split(".");
    if (parts.length !== 4 || parts[0] !== "sealed1") return null;
    const [, ivRaw, cipherRaw, tagRaw] = parts;
    if (!ivRaw || !cipherRaw || !tagRaw) return null;
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      getSealKey(),
      Buffer.from(ivRaw, "base64url"),
    );
    decipher.setAAD(Buffer.from("mcp-hub-sealed-v1", "utf8"));
    decipher.setAuthTag(Buffer.from(tagRaw, "base64url"));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(cipherRaw, "base64url")),
      decipher.final(),
    ]);
    const parsed = JSON.parse(plaintext.toString("utf8")) as T & { exp?: number };
    if (parsed.exp !== undefined && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function verifyPkceS256(codeVerifier: string, codeChallenge: string): boolean {
  const digest = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
  return timingSafeEqualStr(digest, codeChallenge);
}

interface RegisteredClient {
  type: "client_registration";
  clientName: string;
  redirectUris: string[];
  tokenEndpointAuthMethod: string;
  iat: number;
  exp?: number;
}

/**
 * RFC 7591 dynamic client registration without server state: the registration
 * (including its exact redirect_uris) is carried inside the client_id as an
 * HMAC-signed payload, so /api/oauth/authorize can enforce RFC 6749 §3.1.2.3
 * (redirect_uri MUST match a registered value) on a stateless deployment.
 */
export function issueClientId(reg: Omit<RegisteredClient, "type" | "iat">): string {
  return signPayload<RegisteredClient>({
    type: "client_registration",
    ...reg,
    iat: Date.now(),
    // 30-day registration lifetime; clients re-register when it lapses.
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
  });
}

export function verifyClientId(clientId: string): RegisteredClient | null {
  const parsed = verifyPayload<RegisteredClient>(clientId);
  if (parsed?.type !== "client_registration") return null;
  if (!Array.isArray(parsed.redirectUris) || parsed.redirectUris.length === 0) {
    return null;
  }
  return parsed;
}
