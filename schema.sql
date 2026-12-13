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

CREATE TABLE IF NOT EXISTS `yantra_hub`.`user_feedback` (
  `id` VARCHAR(128) PRIMARY KEY,
  `user_sub` VARCHAR(128) NOT NULL DEFAULT '',
  `user_name` VARCHAR(128) NOT NULL DEFAULT '',
  `email` VARCHAR(255) NOT NULL DEFAULT '',
  `category` VARCHAR(32) NOT NULL,
  `message` MEDIUMTEXT NOT NULL,
  `page_url` VARCHAR(512) NOT NULL DEFAULT '',
  `google_form_status` VARCHAR(64) NOT NULL DEFAULT '',
  `created_at` BIGINT NOT NULL,
  INDEX `idx_user_feedback_created` (`created_at`)
);
