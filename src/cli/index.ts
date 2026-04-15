#!/usr/bin/env node
import { Command } from "commander";
import path from "path";
import { runInit } from "../commands/init";
import { runCheck } from "../commands/check";
import { runAudit } from "../commands/audit";
import { runSync } from "../commands/sync";
import { runGenerate } from "../commands/generate";
import { EnvParser } from "../core/parser";
import { EnvValidator } from "../core/validator";
import { logger } from "../utils/logger";
import { fileExists } from "../utils/file";

// eslint-disable-next-line @typescript-eslint/no-var-requires
const pkg = require("../../package.json") as { version: string };

const program = new Command();

program
  .name("envy")
  .version(pkg.version)
  .description("Smart .env manager for Node.js")
  .option("--no-color", "Disable colour output");

program
  .command("init")
  .description("Initialise envy in your project")
  .action(async () => {
    await runInit();
  });

program
  .command("check")
  .description("Check .env against .env.example")
  .option("--env <path>", "Path to .env", ".env")
  .option("--example <path>", "Path to .env.example", ".env.example")
  .option("--schema <path>", "Path to .env.schema", ".env.schema")
  .action((options: { env: string; example: string; schema: string }) => {
    const result = runCheck({
      envPath: path.resolve(options.env),
      examplePath: path.resolve(options.example),
      schemaPath: path.resolve(options.schema),
    });
    if (result.missing.length > 0) {
      process.exitCode = 1;
    }
  });

program
  .command("audit")
  .description("Scan codebase for undeclared process.env usage")
  .option("--dir <path>", "Directory to scan", ".")
  .option("--schema <path>", "Path to .env.schema", ".env.schema")
  .action((options: { dir: string; schema: string }) => {
    const result = runAudit({
      directory: path.resolve(options.dir),
      schemaPath: path.resolve(options.schema),
    });
    if (!result.clean) {
      process.exitCode = 1;
    }
  });

program
  .command("sync")
  .description("Sync shared vars from team config file")
  .option("--team <path>", "Path to team JSON file", ".env.team.json")
  .option("--env <path>", "Path to .env", ".env")
  .option("--schema <path>", "Path to .env.schema", ".env.schema")
  .action((options: { team: string; env: string; schema: string }) => {
    runSync({
      teamFile: path.resolve(options.team),
      envPath: path.resolve(options.env),
      schemaPath: path.resolve(options.schema),
    });
  });

program
  .command("generate")
  .description("Generate typed env.ts from schema")
  .option("--schema <path>", "Path to .env.schema", ".env.schema")
  .option("--output <path>", "Output path", "src/env.ts")
  .action((options: { schema: string; output: string }) => {
    runGenerate({
      schemaPath: path.resolve(options.schema),
      outputPath: path.resolve(options.output),
    });
  });

program
  .command("validate")
  .description("Validate .env against .env.schema")
  .option("--env <path>", "Path to .env", ".env")
  .option("--schema <path>", "Path to .env.schema", ".env.schema")
  .option("--strict", "Exit with code 1 on warnings")
  .action((options: { env: string; schema: string; strict: boolean }) => {
    const cwd = process.cwd();
    const envPath = path.resolve(options.env);
    const schemaPath = path.resolve(options.schema);

    logger.header("Validating .env against .env.schema");
    logger.blank();

    if (!fileExists(schemaPath)) {
      logger.error(`Schema not found: ${schemaPath}`);
      logger.info("Run envy init to create .env.schema");
      process.exit(1);
    }

    if (!fileExists(envPath)) {
      logger.error(`.env not found: ${envPath}`);
      process.exit(1);
    }

    const parser = new EnvParser();
    const env = parser.parseEnvFile(envPath);
    const schema = parser.parseSchemaFile(schemaPath);

    const validator = new EnvValidator();
    const result = validator.validate(env, schema);

    // Print errors
    if (result.errors.length > 0) {
      logger.plain("  Errors:");
      for (const err of result.errors) {
        logger.error(`${err.key.padEnd(28)} ${err.message}`);
      }
      logger.blank();
    }

    // Print warnings
    if (result.warnings.length > 0) {
      logger.plain("  Warnings:");
      for (const warn of result.warnings) {
        logger.warning(`${warn.key.padEnd(28)} ${warn.message}`);
      }
      logger.blank();
    }

    if (result.errors.length === 0 && result.warnings.length === 0) {
      logger.success("All variables valid!");
      logger.blank();
    }

    // Summary table
    const s = result.summary;
    logger.table(
      ["Metric", "Count"],
      [
        ["Total fields", String(s.total)],
        ["Valid", String(s.valid)],
        ["Errors", String(s.errors)],
        ["Warnings", String(s.warnings)],
        ["Missing", String(s.missing)],
        ["Using defaults", String(s.usingDefaults)],
      ]
    );
    logger.blank();

    void cwd;

    if (!result.valid) {
      process.exit(1);
    }
    if (options.strict && result.warnings.length > 0) {
      process.exit(1);
    }
  });

program.parse(process.argv);
