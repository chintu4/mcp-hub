/**
 * Pure scope and expiry rules for Yantra personal access tokens.
 *
 * Kept free of Worker/TiDB imports so the rules can be unit tested without a
 * database. The worker is the only production caller.
 *
 * Model
 * -----
 * A token has zero or more rows in `user_access_token_scopes`, one per server
 * it is allowed to touch, each with two independent bits:
 *
 *   see  — the server's tools appear in `tools/list` and in discovery results
 *   call — `tools/call` may reach that server (call implies see)
 *
 * Zero rows means "no restriction": every legacy token, and any token created
 * without picking servers, keeps the full access it had before this change.
 * That is the migration-safety rule: absence of scope rows is full access, not
 * no access.
 */

/**
 * Built-in connector tool prefixes and the server keys they belong to. A scope
 * row may name any of these aliases; the canonical key is the first entry.
 */
const BUILTIN_TOOL_SERVERS = {
  github_: ["github-mcp", "github", "github-remote-mcp"],
  telegram_: ["telegram-bot", "telegram", "telegram-bridge"],
  blogger_: ["blogger-mcp"],
  gforms_: ["google-forms-mcp", "gforms-mcp"],
  gdocs_: ["google-docs-mcp"],
  gappsscript_: ["google-apps-script-mcp"],
  gsheets_: ["google-sheets-mcp"],
  gslides_: ["google-slides-mcp"],
  unsplash_: ["unsplash-mcp"],
  wikimedia_: ["wikimedia-commons-mcp"],
};

/** Canonical server keys for the built-in connector families. */
export const BUILTIN_SERVER_KEYS = Object.freeze(
  Object.values(BUILTIN_TOOL_SERVERS).map((aliases) => aliases[0]),
);

function normalizeKey(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

function truthy(value) {
  return value === true || value === 1 || value === "1" || value === "true";
}

/**
 * The server aliases a built-in tool belongs to, or null when the tool is not
 * server-scoped (gateway `hub_*` tools and unknown names).
 * @param {string} toolName
 * @returns {string[]|null}
 */
export function serverAliasesForTool(toolName) {
  const name = String(toolName ?? "");
  for (const [prefix, aliases] of Object.entries(BUILTIN_TOOL_SERVERS)) {
    if (name.startsWith(prefix)) return aliases;
  }
  return null;
}

/**
 * Turn `user_access_token_scopes` rows into a lookup map.
 * No rows => null, which means full access (legacy behaviour).
 * @param {Array<Record<string, any>>|null|undefined} rows
 * @returns {Map<string, {see: boolean, call: boolean}>|null}
 */
export function normalizeScopeRows(rows) {
  const list = Array.isArray(rows) ? rows : [];
  /** @type {Map<string, {see: boolean, call: boolean}>} */
  const map = new Map();
  for (const row of list) {
    const key = normalizeKey(row?.server_key ?? row?.serverKey ?? row?.serverId);
    if (!key) continue;
    const call = truthy(row?.can_call ?? row?.canCall ?? row?.call);
    const see = truthy(row?.can_see ?? row?.canSee ?? row?.see) || call;
    if (!see && !call) continue;
    const prev = map.get(key);
    map.set(key, {
      see: Boolean(prev?.see) || see,
      call: Boolean(prev?.call) || call,
    });
  }
  return map.size === 0 ? null : map;
}

/**
 * @param {Map<string, {see: boolean, call: boolean}>|null|undefined} scopes
 * @returns {boolean}
 */
export function isFullAccess(scopes) {
  return scopes === null || scopes === undefined;
}

function aliasesOf(server) {
  if (Array.isArray(server)) return server.map(normalizeKey).filter(Boolean);
  if (server && typeof server === "object") {
    return [server.id, server.slug, server.serverId, server.serverKey]
      .map(normalizeKey)
      .filter(Boolean);
  }
  const key = normalizeKey(server);
  return key ? [key] : [];
}

/**
 * Effective access for a server. `server` may be a key/slug, an alias array,
 * or a saved-server object ({ id, slug }).
 * @param {Map<string, {see: boolean, call: boolean}>|null|undefined} scopes
 * @param {string|string[]|Record<string, any>} server
 * @returns {{see: boolean, call: boolean, fullAccess: boolean}}
 */
export function resolveServerAccess(scopes, server) {
  if (isFullAccess(scopes)) return { see: true, call: true, fullAccess: true };
  let see = false;
  let call = false;
  for (const alias of aliasesOf(server)) {
    const grant = scopes.get(alias);
    if (!grant) continue;
    see = see || grant.see;
    call = call || grant.call;
  }
  return { see, call, fullAccess: false };
}

export function canSeeServer(scopes, server) {
  return resolveServerAccess(scopes, server).see;
}

export function canCallServer(scopes, server) {
  return resolveServerAccess(scopes, server).call;
}

/**
 * Filter an MCP `tools/list` payload for a scoped token. Server-scoped tools
 * whose server is not visible are dropped; gateway `hub_*` tools are not
 * server-scoped and stay (their per-server arguments are checked at call time).
 * @template {{name: string}} T
 * @param {T[]} tools
 * @param {Map<string, {see: boolean, call: boolean}>|null|undefined} scopes
 * @returns {T[]}
 */
export function filterToolsByScope(tools, scopes) {
  const list = Array.isArray(tools) ? tools : [];
  if (isFullAccess(scopes)) return list.slice();
  return list.filter((tool) => {
    const aliases = serverAliasesForTool(tool?.name);
    if (!aliases) return true;
    return canSeeServer(scopes, aliases);
  });
}

/**
 * Decide whether a built-in tool may be called. Returns null when allowed, or
 * a human-readable reason when refused. Gateway `hub_*` tools return null here
 * and are checked against their target server in the worker.
 * @param {Map<string, {see: boolean, call: boolean}>|null|undefined} scopes
 * @param {string} toolName
 * @returns {string|null}
 */
export function authorizeToolCall(scopes, toolName) {
  if (isFullAccess(scopes)) return null;
  const aliases = serverAliasesForTool(toolName);
  if (!aliases) return null;
  if (canCallServer(scopes, aliases)) return null;
  return canSeeServer(scopes, aliases)
    ? `Token is scoped to see ${aliases[0]} but not call its tools (${toolName}).`
    : `Token is not scoped for server ${aliases[0]} (${toolName}).`;
}

/**
 * Validate scope entries from the token-creation API against the keys the user
 * may grant (their saved server ids/slugs plus the built-in connector keys).
 * @param {Array<Record<string, any>>|null|undefined} rawScopes
 * @param {string[]} allowedKeys
 * @returns {{scopes: Array<{serverKey: string, canSee: boolean, canCall: boolean}>, rejected: string[]}}
 */
export function normalizeRequestedScopes(rawScopes, allowedKeys) {
  const allowed = new Set((Array.isArray(allowedKeys) ? allowedKeys : []).map(normalizeKey));
  /** @type {Array<{serverKey: string, canSee: boolean, canCall: boolean}>} */
  const out = [];
  const rejected = [];
  for (const raw of Array.isArray(rawScopes) ? rawScopes : []) {
    const key = normalizeKey(raw?.serverKey ?? raw?.serverId ?? raw?.slug ?? raw?.key);
    if (!key) continue;
    if (!allowed.has(key)) {
      rejected.push(key);
      continue;
    }
    const level = String(raw?.level ?? "")
      .trim()
      .toLowerCase();
    const canCall = truthy(raw?.call ?? raw?.canCall) || level === "call";
    const canSee = truthy(raw?.see ?? raw?.canSee) || level === "see" || canCall;
    if (!canSee && !canCall) continue;
    const existing = out.find((s) => s.serverKey === key);
    if (existing) {
      existing.canSee = existing.canSee || canSee;
      existing.canCall = existing.canCall || canCall;
    } else {
      out.push({ serverKey: key, canSee, canCall });
    }
  }
  return { scopes: out, rejected };
}

/**
 * Scope rows are stored under the server's slug, not its generated id, so one
 * row covers both the saved server (matched by slug) and its built-in tool
 * family (github-mcp -> github_*). Translate whatever the caller sent (id or
 * slug) into that canonical key before validation.
 * @param {Array<Record<string, any>>|null|undefined} rawScopes
 * @param {Array<{id?: string, slug?: string}>|null|undefined} savedServers
 * @returns {Array<Record<string, any>>}
 */
export function canonicalizeScopeKeys(rawScopes, savedServers) {
  const aliasToSlug = new Map();
  for (const srv of Array.isArray(savedServers) ? savedServers : []) {
    const slug = normalizeKey(srv?.slug);
    if (!slug) continue;
    const id = normalizeKey(srv?.id);
    if (id) aliasToSlug.set(id, slug);
    aliasToSlug.set(slug, slug);
  }
  return (Array.isArray(rawScopes) ? rawScopes : []).map((raw) => {
    const key = normalizeKey(raw?.serverKey ?? raw?.serverId ?? raw?.slug ?? raw?.key);
    return { ...raw, serverKey: aliasToSlug.get(key) || key };
  });
}

/**
 * `NULL` / missing / 0 means "never expires", matching the nullable column so
 * existing tokens keep working unchanged.
 * @param {number|string|null|undefined} expiresAt epoch milliseconds
 * @param {number} [now]
 * @returns {boolean}
 */
export function isTokenExpired(expiresAt, now = Date.now()) {
  if (expiresAt === null || expiresAt === undefined || expiresAt === "") return false;
  const value = Number(expiresAt);
  if (!Number.isFinite(value) || value <= 0) return false;
  return value <= now;
}

/**
 * The single usability rule: revoked or expired both mean unusable.
 * @param {{revokedAt?: number|string|null, expiresAt?: number|string|null}} token
 * @param {number} [now]
 * @returns {boolean}
 */
export function isTokenUsable(token, now = Date.now()) {
  const revokedAt = token?.revokedAt;
  if (revokedAt !== null && revokedAt !== undefined && revokedAt !== "") {
    return false;
  }
  return !isTokenExpired(token?.expiresAt, now);
}

const DAY_MS = 86400000;
const MAX_EXPIRY_DAYS = 3650;

/**
 * Resolve the optional expiry input from the token-creation API into an epoch
 * millisecond value, or null for "never". Throws on a past or absurd date.
 * @param {{expiresAt?: number|string|null, expiresInDays?: number|string|null}|null|undefined} input
 * @param {number} [now]
 * @returns {number|null}
 */
export function computeExpiresAt(input, now = Date.now()) {
  const rawAt = input?.expiresAt;
  const rawDays = input?.expiresInDays;
  let candidate = null;
  if (rawAt !== undefined && rawAt !== null && rawAt !== "") {
    const value = Number(rawAt);
    if (!Number.isFinite(value)) throw new Error("Token expiry is not a valid timestamp.");
    candidate = value;
  } else if (rawDays !== undefined && rawDays !== null && rawDays !== "") {
    const days = Number(rawDays);
    if (!Number.isFinite(days) || days < 0)
      throw new Error("Token expiry is not a valid number of days.");
    if (days > 0) candidate = now + Math.round(days * DAY_MS);
  }
  if (candidate === null) return null;
  if (candidate <= now) throw new Error("Token expiry must be in the future.");
  if (candidate - now > MAX_EXPIRY_DAYS * DAY_MS) {
    throw new Error(`Token expiry cannot be more than ${MAX_EXPIRY_DAYS} days away.`);
  }
  return candidate;
}
