import crypto from "crypto";
import { NextRequest } from "next/server";

const OAUTH_SECRET =
  process.env.OAUTH_SECRET || "mcp-hub-vercel-oauth-2-1-stateless-secret";

export function getOrigin(req: NextRequest): string {
  const proto = req.headers.get("x-forwarded-proto") || "https";
  const host =
    req.headers.get("x-forwarded-host") ||
    req.headers.get("host") ||
    req.nextUrl.host;
  return `${proto}://${host}`;
}

export function signPayload<T extends object>(payload: T): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", OAUTH_SECRET)
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifyPayload<T extends { exp?: number }>(
  token: string
): T | null {
  try {
    const [data, sig] = token.split(".");
    if (!data || !sig) return null;
    const expectedSig = crypto
      .createHmac("sha256", OAUTH_SECRET)
      .update(data)
      .digest("base64url");
    if (
      sig.length !== expectedSig.length ||
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))
    ) {
      return null;
    }
    const parsed = JSON.parse(
      Buffer.from(data, "base64url").toString("utf8")
    ) as T;
    if (parsed.exp && Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function verifyPkceS256(
  codeVerifier: string,
  codeChallenge: string
): boolean {
  const digest = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  return digest === codeChallenge;
}
