/**
 * Credential redaction for text that leaves the worker: error responses, MCP
 * error messages and log lines. Pure, so it is unit tested without a Worker.
 *
 * The leak this exists to prevent: an upstream MCP server rejects a request
 * and echoes the request (including the Authorization header) in its response
 * body, or a fetch error carries a URL with an API key in the query string.
 * The hub used to forward that body verbatim to the caller and to logs.
 */

export const REDACTED = "[REDACTED]";

/**
 * Collect the secret values a request carries, so they can be removed
 * literally in addition to the pattern-based rules below.
 * @param {{bearerToken?: string, customHeaders?: Record<string, any>, token?: string}|null|undefined} opts
 * @returns {string[]}
 */
export function collectCredentialSecrets(opts) {
  const secrets = [];
  const push = (value) => {
    const trimmed = String(value ?? "").trim();
    if (!trimmed) return;
    secrets.push(trimmed);
    const withoutScheme = trimmed.replace(/^(Bearer|Basic|token)\s+/i, "").trim();
    if (withoutScheme && withoutScheme !== trimmed) secrets.push(withoutScheme);
  };
  push(opts?.bearerToken);
  push(opts?.token);
  if (opts?.customHeaders && typeof opts.customHeaders === "object") {
    for (const [key, value] of Object.entries(opts.customHeaders)) {
      if (/authorization|api[-_]?key|token|secret|cookie|password/i.test(String(key))) {
        push(value);
      }
    }
  }
  return secrets.filter((value, index) => value.length >= 6 && secrets.indexOf(value) === index);
}

/**
 * Remove credential-looking values from arbitrary text.
 * @param {unknown} text
 * @param {string[]} [secrets] exact values known to be secret for this request
 * @returns {string}
 */
export function redactCredentialText(text, secrets = []) {
  let out = String(text ?? "");
  if (!out) return out;

  for (const secret of Array.isArray(secrets) ? secrets : [secrets]) {
    const value = String(secret ?? "").trim();
    if (value.length >= 6) out = out.split(value).join(REDACTED);
  }

  // Authorization schemes: "Bearer x", "Basic x", GitHub's "token x".
  out = out.replace(
    /\b(Bearer|Basic|token)\s+[A-Za-z0-9._~+/=-]{6,}/gi,
    (_match, scheme) => `${scheme} ${REDACTED}`,
  );
  // The hub's own token format, wherever it appears.
  out = out.replace(/\byantra_pat_[A-Za-z0-9_-]+/g, `yantra_pat_${REDACTED}`);
  // Common provider token prefixes.
  out = out.replace(/\b(gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{16,})\b/g, REDACTED);
  out = out.replace(/\bsk-[A-Za-z0-9_-]{12,}\b/g, REDACTED);
  // Header-like pairs: "Authorization: ...", "x-api-key=...", "access_token": "...".
  out = out.replace(
    /\b((?:proxy-)?authorization|x-api-key|x-consumer-api-key|api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|password)\b(\s*[:=]\s*)(["']?)([^\s"',;}\]]+)/gi,
    (_match, name, sep, quote) => `${name}${sep}${quote}${REDACTED}`,
  );
  // Secrets carried in query strings.
  out = out.replace(
    /([?&](?:api[_-]?key|apikey|key|token|access[_-]?token|secret)=)[^&\s"']+/gi,
    `$1${REDACTED}`,
  );
  // user:password@host in URLs.
  out = out.replace(/(\bhttps?:\/\/[^\s:/@]+:)[^\s@/]+@/gi, `$1${REDACTED}@`);
  return out;
}

/**
 * One line for a log sink: an Error (message only, never the stack with its
 * captured locals) or any value, with credentials removed.
 * @param {unknown} err
 * @param {string[]} [secrets]
 * @returns {string}
 */
export function formatCredentialSafeError(err, secrets = []) {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  return redactCredentialText(raw, secrets);
}

/**
 * The body-derived part of an upstream HTTP error message: HTML pages collapse
 * to their title, everything else is truncated, and both are redacted before
 * the caller or a log ever sees them.
 * @param {{statusLine: string, contentType?: string, rawText?: string, secrets?: string[]}} input
 * @returns {string}
 */
export function formatUpstreamErrorDetail({ statusLine, contentType, rawText, secrets = [] }) {
  const line = String(statusLine ?? "").trim();
  const trimmed = String(rawText ?? "").trim();
  if (!trimmed) return line;
  const ct = String(contentType ?? "").toLowerCase();
  const isHtml =
    ct.includes("text/html") || /^<!doctype\s+html\b/i.test(trimmed) || /^<html\b/i.test(trimmed);
  if (isHtml) {
    const titleMatch = trimmed.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch?.[1]?.replace(/\s+/g, " ").trim();
    return `${line}: ${
      title ? `${redactCredentialText(title, secrets)} — ` : ""
    }endpoint returned HTML instead of MCP JSON-RPC (verify the MCP URL)`;
  }
  return `${line}: ${redactCredentialText(trimmed.slice(0, 300), secrets)}`;
}
