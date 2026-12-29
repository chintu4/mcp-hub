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
  `expires_at` BIGINT NULL,
  INDEX `idx_user_tokens_sub` (`user_sub`),
  INDEX `idx_user_tokens_hash` (`token_hash`)
);

CREATE TABLE IF NOT EXISTS `yantra_hub`.`user_access_token_scopes` (
  `token_id` VARCHAR(128) NOT NULL,
  `user_sub` VARCHAR(128) NOT NULL DEFAULT '',
  `server_key` VARCHAR(255) NOT NULL,
  `can_see` TINYINT(1) NOT NULL DEFAULT 0,
  `can_call` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` BIGINT NOT NULL,
  PRIMARY KEY (`token_id`, `server_key`),
  INDEX `idx_token_scopes_token` (`token_id`)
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
