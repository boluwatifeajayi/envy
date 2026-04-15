import path from "path";
import { EnvParser } from "../core/parser";
import { CheckResult } from "../types";
import { logger } from "../utils/logger";
import { fileExists } from "../utils/file";

interface CheckOptions {
  envPath?: string;
  examplePath?: string;
  schemaPath?: string;
}

export function runCheck(options: CheckOptions = {}): CheckResult {
  const cwd = process.cwd();
  const envPath = options.envPath ?? path.join(cwd, ".env");
  const examplePath = options.examplePath ?? path.join(cwd, ".env.example");

  logger.header("Checking .env against .env.example");

  const parser = new EnvParser();

  // Parse .env (may not exist — treat as empty)
  let envVars: Record<string, string> = {};
  if (fileExists(envPath)) {
    envVars = parser.parseEnvFile(envPath);
  } else {
    logger.warning(`.env not found at ${envPath} — treating as empty`);
  }

  // Parse .env.example (may not exist — treat as empty)
  let exampleVars: Record<string, string> = {};
  if (fileExists(examplePath)) {
    exampleVars = parser.parseEnvFile(examplePath);
  } else {
    logger.warning(`.env.example not found at ${examplePath} — treating as empty`);
  }

  const exampleKeys = Object.keys(exampleVars);
  const envKeys = Object.keys(envVars);

  const missing: string[] = exampleKeys.filter((k) => !(k in envVars));
  const extra: string[] = envKeys.filter((k) => !(k in exampleVars));
  const present: string[] = exampleKeys.filter((k) => k in envVars);

  logger.blank();

  if (missing.length > 0) {
    logger.plain("  Missing variables:");
    for (const key of missing) {
      logger.error(`${key.padEnd(28)} missing — required`);
    }
    logger.blank();
  }

  if (extra.length > 0) {
    logger.plain("  Extra variables (not in .env.example):");
    for (const key of extra) {
      logger.warning(`${key.padEnd(28)} not in .env.example`);
    }
    logger.blank();
  }

  if (present.length > 0) {
    logger.plain("  Present variables:");
    for (const key of present) {
      logger.success(`${key.padEnd(28)} present`);
    }
    logger.blank();
  }

  const issues = missing.length + extra.length;
  const summary =
    issues === 0 ? "All variables present." : `${issues} issue${issues === 1 ? "" : "s"} found.`;

  logger.divider();
  if (issues === 0) {
    logger.success(summary);
  } else {
    logger.error(summary);
  }
  logger.blank();

  return { missing, extra, present, summary };
}
