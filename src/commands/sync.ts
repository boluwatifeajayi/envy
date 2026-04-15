import path from "path";
import { EnvParser } from "../core/parser";
import { EnvSyncer } from "../core/syncer";
import { EnvSchema, SyncResult } from "../types";
import { logger } from "../utils/logger";
import { fileExists } from "../utils/file";

interface SyncOptions {
  teamFile?: string;
  envPath?: string;
  schemaPath?: string;
}

export function runSync(options: SyncOptions = {}): SyncResult {
  const cwd = process.cwd();
  const teamFile = options.teamFile ?? path.join(cwd, ".env.team.json");
  const envPath = options.envPath ?? path.join(cwd, ".env");
  const schemaPath = options.schemaPath ?? path.join(cwd, ".env.schema");

  logger.header("Syncing team config to .env");
  logger.blank();

  if (!fileExists(teamFile)) {
    logger.error(`Team file not found: ${teamFile}`);
    logger.info("Run envy init to create .env.team.json");
    return { added: [], skipped: [], total: 0 };
  }

  let schema: EnvSchema = {};
  if (fileExists(schemaPath)) {
    const parser = new EnvParser();
    schema = parser.parseSchemaFile(schemaPath);
  }

  const syncer = new EnvSyncer();
  const result = syncer.sync(teamFile, envPath, schema);

  if (result.added.length > 0) {
    logger.plain("  Added:");
    for (const key of result.added) {
      logger.success(`${key.padEnd(28)} added from team config`);
    }
    logger.blank();
  }

  if (result.skipped.length > 0) {
    logger.plain("  Skipped:");
    for (const key of result.skipped) {
      logger.info(`${key.padEnd(28)} already present`);
    }
    logger.blank();
  }

  logger.divider();
  logger.info(
    `${result.added.length} variable${result.added.length === 1 ? "" : "s"} added. ${result.skipped.length} skipped.`
  );
  logger.blank();

  return result;
}
