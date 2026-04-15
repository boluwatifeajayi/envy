import path from "path";
import { EnvParser } from "../core/parser";
import { EnvScanner } from "../core/scanner";
import { AuditResult } from "../types";
import { logger } from "../utils/logger";
import { fileExists } from "../utils/file";

interface AuditOptions {
  directory?: string;
  schemaPath?: string;
}

export function runAudit(options: AuditOptions = {}): AuditResult {
  const cwd = process.cwd();
  const directory = options.directory ?? cwd;
  const schemaPath = options.schemaPath ?? path.join(cwd, ".env.schema");

  logger.header("Auditing codebase for undeclared process.env usage");
  logger.blank();

  // Parse schema for declared keys
  let schemaKeys: string[] = [];
  if (fileExists(schemaPath)) {
    const parser = new EnvParser();
    const schema = parser.parseSchemaFile(schemaPath);
    schemaKeys = Object.keys(schema);
  } else {
    logger.warning(`.env.schema not found — all variables will be marked undeclared`);
  }

  const scanner = new EnvScanner();
  logger.plain(`  Scanning ${directory}...`);
  const result = scanner.scan(directory, schemaKeys);

  logger.plain(`  Scanned ${result.scanned} files`);
  logger.blank();

  if (result.undeclared.length > 0) {
    logger.plain("  Undeclared variables:");
    for (const v of result.undeclared) {
      logger.error(v.key);
      logger.plain(`     Found in: ${v.file} line ${v.line}`);
      logger.plain(`     Context:  ${v.context}`);
    }
    logger.blank();
  }

  if (result.declared.length > 0) {
    // Count how many files each declared var appears in
    logger.plain("  Declared variables (found in code):");
    for (const key of result.declared) {
      logger.success(`${key.padEnd(28)} declared in schema`);
    }
    logger.blank();
  }

  logger.divider();
  if (result.clean) {
    logger.success(
      "Codebase is clean. All process.env usage is declared in schema."
    );
  } else {
    logger.error(
      `${result.undeclared.length} undeclared variable${result.undeclared.length === 1 ? "" : "s"} found.`
    );
  }
  logger.blank();

  return result;
}
