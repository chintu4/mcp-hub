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
