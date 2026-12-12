import dns from "node:dns/promises";
import net from "node:net";

export class UnsafeUrlError extends Error {
  status: number;

  constructor(message: string, status = 403) {
    super(message);
    this.name = "UnsafeUrlError";
    this.status = status;
  }
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number.parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 192 && b === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().split("%")[0];
  if (ip === "::" || ip === "::1") return true;

  if (ip.startsWith("::ffff:")) {
    const tail = ip.slice(7);
    if (net.isIP(tail) === 4) {
      return isPrivateIpv4(tail);
    }
    const hexParts = tail.split(":");
    if (hexParts.length === 2) {
      const hi = Number.parseInt(hexParts[0], 16);
      const lo = Number.parseInt(hexParts[1], 16);
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isPrivateIpv4(ipv4);
      }
    }
    return true;
  }

  const firstGroup = ip.split(":")[0] || "";
  const firstVal = Number.parseInt(firstGroup, 16);
  if (!Number.isNaN(firstVal)) {
    // Unique local (fc00::/7), link-local (fe80::/10), multicast (ff00::/8)
    if ((firstVal & 0xfe00) === 0xfc00) return true;
    if ((firstVal & 0xffc0) === 0xfe80) return true;
    if ((firstVal & 0xff00) === 0xff00) return true;
  }

  return false;
}

function isPrivateIp(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) return isPrivateIpv4(ip);
  if (family === 6) return isPrivateIpv6(ip);
  return true;
}

export async function assertSafeRemoteUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(String(rawUrl || "").trim());
  } catch {
    throw new UnsafeUrlError("Invalid MCP endpoint URL.", 400);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new UnsafeUrlError("Only http:// and https:// MCP endpoints are supported.", 400);
  }

  if (parsed.username || parsed.password) {
    throw new UnsafeUrlError("MCP endpoint URL must not include embedded credentials.", 400);
  }

  if (process.env.ALLOW_PRIVATE_MCP_URLS === "1") {
    return parsed;
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new UnsafeUrlError("Target host is not permitted.", 403);
  }

  if (net.isIP(host) !== 0) {
    if (isPrivateIp(host)) {
      throw new UnsafeUrlError("Target IP address is not permitted.", 403);
    }
    return parsed;
  }

  try {
    const records = await dns.lookup(host, { all: true, verbatim: true });
    if (!records || records.length === 0) {
      throw new UnsafeUrlError("Could not resolve MCP host.", 400);
    }
    for (const rec of records) {
      if (isPrivateIp(rec.address)) {
        throw new UnsafeUrlError("Resolved target IP address is not permitted.", 403);
      }
    }
  } catch (err) {
    if (err instanceof UnsafeUrlError) throw err;
    throw new UnsafeUrlError("Failed to resolve MCP host.", 400);
  }

  return parsed;
}
