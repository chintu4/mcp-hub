-- TiDB Cloud Serverless schema for Yantra MCP Hub (per-user AES-256-GCM encrypted MCP credentials)
CREATE DATABASE IF NOT EXISTS `yantra_hub`;

CREATE TABLE IF NOT EXISTS `yantra_hub`.`user_mcp_connections` (
  `id` VARCHAR(128) PRIMARY KEY,
  `user_sub` VARCHAR(128) NOT NULL,
  `user_email` VARCHAR(255) NOT NULL DEFAULT '',
  `mcp_slug` VARCHAR(128) NOT NULL,
  `display_name` VARCHAR(255) NOT NULL,
  `server_url` TEXT NOT NULL,
  `transport` VARCHAR(32) NOT NULL DEFAULT 'streamable-http',
  `auth_type` VARCHAR(32) NOT NULL DEFAULT 'none',
  `encrypted_secret` TEXT NOT NULL,
  `iv` VARCHAR(64) NOT NULL,
  `created_at` BIGINT NOT NULL,
  `updated_at` BIGINT NOT NULL,
  INDEX `idx_user_mcp_sub` (`user_sub`)
);

CREATE TABLE IF NOT EXISTS `yantra_hub`.`user_agent_skills` (
  `id` VARCHAR(128) PRIMARY KEY,
  `user_sub` VARCHAR(128) NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `description` TEXT,
  `instructions` MEDIUMTEXT NOT NULL,
  `tier` VARCHAR(16) NOT NULL DEFAULT 'low',
  `attached_mcps_json` MEDIUMTEXT,
  `created_at` BIGINT NOT NULL,
  `updated_at` BIGINT NOT NULL,
  INDEX `idx_user_skills_sub` (`user_sub`)
);

CREATE TABLE IF NOT EXISTS `yantra_hub`.`user_access_tokens` (
  `id` VARCHAR(128) PRIMARY KEY,
  `user_sub` VARCHAR(128) NOT NULL,
  `user_email` VARCHAR(255) NOT NULL DEFAULT '',
  `name` VARCHAR(255) NOT NULL DEFAULT '',
  `token_hash` VARCHAR(128) NOT NULL,
  `token_prefix` VARCHAR(32) NOT NULL DEFAULT '',
  `created_at` BIGINT NOT NULL,
  `last_used_at` BIGINT NULL,
  `revoked_at` BIGINT NULL,
  INDEX `idx_user_tokens_sub` (`user_sub`),
  INDEX `idx_user_tokens_hash` (`token_hash`)
);

CREATE TABLE IF NOT EXISTS `yantra_hub`.`user_mcp_tools` (
  `id` VARCHAR(128) PRIMARY KEY,
  `user_sub` VARCHAR(128) NOT NULL,
  `server_id` VARCHAR(128) NOT NULL,
  `server_name` VARCHAR(255) NOT NULL DEFAULT '',
  `tool_name` VARCHAR(255) NOT NULL,
  `description` TEXT,
  `input_schema_json` MEDIUMTEXT,
  `updated_at` BIGINT NOT NULL,
  INDEX `idx_user_tools_sub` (`user_sub`),
  INDEX `idx_user_tools_server` (`user_sub`, `server_id`)
);

-- Per-user project env files (.env, .env.local, .env.prod). Content is
-- AES-256-GCM sealed (same key path as encrypted_secret); byte_size is the
-- plaintext size, stored so a list call never has to decrypt anything.
CREATE TABLE IF NOT EXISTS `yantra_hub`.`user_env_files` (
  `id` VARCHAR(128) PRIMARY KEY,
  `user_sub` VARCHAR(128) NOT NULL,
  `project` VARCHAR(128) NOT NULL,
  `filename` VARCHAR(128) NOT NULL,
  `encrypted_content` TEXT NOT NULL,
  `iv` VARCHAR(64) NOT NULL,
  `byte_size` INT NOT NULL DEFAULT 0,
  `created_at` BIGINT NOT NULL,
  `updated_at` BIGINT NOT NULL,
  INDEX `idx_user_env_sub` (`user_sub`)
);

-- Persisted OAuth 2.1 dynamic client registrations (RFC 7591).
-- client_id is an opaque random token (32 bytes, base64url), independent of signing secrets.
CREATE TABLE IF NOT EXISTS `yantra_hub`.`oauth_clients` (
  `client_id` VARCHAR(128) PRIMARY KEY,
  `client_name` VARCHAR(255) NOT NULL DEFAULT 'MCP Client',
  `redirect_uris` TEXT NOT NULL,
  `token_endpoint_auth_method` VARCHAR(64) NOT NULL DEFAULT 'none',
  `created_at` BIGINT NOT NULL,
  `last_used_at` BIGINT NULL
);
