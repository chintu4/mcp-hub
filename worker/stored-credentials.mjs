/**
 * The decision of what a stored `user_mcp_connections` row means, kept pure so
 * it can be unit tested without TiDB or a Worker env.
 *
 * The bug this exists to prevent: a server that needs no credentials was
 * reported as having unreadable credentials. `upsertUserSavedMcp` encrypts an
 * (empty) credential object for every row, including `auth_type: 'none'`, so
 * after a YANTRA_AES_KEY rotation that blob stops decrypting and the dashboard
 * told the user to "Reconnect this server" on a Bluesky MCP that never had a
 * credential to reconnect. The question the reader must ask is not "does this
 * blob decrypt?" but "does this server need anything decrypted at all?".
 */

export const CREDENTIALS_UNREADABLE_ERROR =
  "Stored credentials could not be decrypted (the encryption key changed). Reconnect this server.";

/** @typedef {Record<string, any>} StoredCredentials */

/** Auth types that genuinely carry a secret in `encrypted_secret`. */
const CREDENTIAL_AUTH_TYPES = new Set(["bearer", "oauth", "custom-headers"]);

const KNOWN_AUTH_TYPES = new Set(["none", ...CREDENTIAL_AUTH_TYPES]);

/**
 * Anything empty or unrecognised means "no credentials needed".
 * @param {string|null|undefined} authType
 * @returns {string}
 */
export function normalizeAuthType(authType) {
  const value = String(authType ?? "")
    .trim()
    .toLowerCase();
  return KNOWN_AUTH_TYPES.has(value) ? value : "none";
}

/**
 * @param {string|null|undefined} authType
 * @returns {boolean}
 */
export function authTypeRequiresCredentials(authType) {
  return CREDENTIAL_AUTH_TYPES.has(normalizeAuthType(authType));
}

/**
 * @typedef {object} ResolvedCredentials
 * @property {string} authType normalised auth type
 * @property {boolean} credentialsRequired whether a secret is expected at all
 * @property {StoredCredentials} credentials never null; `{}` when nothing applies
 * @property {boolean} credentialsUnreadable true only for a real rotated-key failure
 * @property {"disconnected"|"error"} status
 * @property {string|undefined} lastError
 */

/**
 * @param {{ auth_type?: string|null }|null|undefined} row stored row (or a partial one)
 * @param {StoredCredentials|null|undefined} decrypted result of decryptSecretJson():
 *   an object, or null when the blob exists but could not be read (usually a
 *   rotated key)
 * @returns {ResolvedCredentials}
 */
export function resolveStoredCredentials(row, decrypted) {
  const authType = normalizeAuthType(row?.auth_type);
  const credentialsRequired = authTypeRequiresCredentials(authType);
  /** @type {StoredCredentials} */
  const credentials =
    decrypted && typeof decrypted === "object" && !Array.isArray(decrypted) ? decrypted : {};

  if (!credentialsRequired) {
    // No-auth server: whatever sits in encrypted_secret/iv is a stale blob and
    // is ignored rather than decrypted. No error, nothing to reconnect.
    return {
      authType,
      credentialsRequired: false,
      credentials,
      credentialsUnreadable: false,
      status: "disconnected",
      lastError: undefined,
    };
  }

  if (decrypted === null) {
    // A real key-rotation failure on a server that does need a secret. Keep the
    // message: the stored token is genuinely unusable until it is re-entered.
    return {
      authType,
      credentialsRequired: true,
      credentials: {},
      credentialsUnreadable: true,
      status: "error",
      lastError: CREDENTIALS_UNREADABLE_ERROR,
    };
  }

  return {
    authType,
    credentialsRequired: true,
    credentials,
    credentialsUnreadable: false,
    status: "disconnected",
    lastError: undefined,
  };
}

/**
 * Guard for a response built from an already-resolved row (the `/api/servers`
 * mapping path): a row that needs no credentials can never carry the
 * unreadable flag or the key-rotation message, whichever producer set it.
 *
 * @param {{ authType?: string|null, credentialsUnreadable?: boolean, lastError?: string }} row
 * @returns {{ credentialsUnreadable: boolean, lastError: string|undefined }}
 */
export function sanitizeCredentialError(row) {
  if (authTypeRequiresCredentials(row?.authType)) {
    return {
      credentialsUnreadable: row?.credentialsUnreadable === true,
      lastError: row?.lastError,
    };
  }
  const lastError = row?.lastError;
  return {
    credentialsUnreadable: false,
    lastError: lastError === CREDENTIALS_UNREADABLE_ERROR ? undefined : lastError,
  };
}
