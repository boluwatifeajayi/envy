import path from "path";
import { EnvParser } from "../core/parser";
import { EnvGenerator } from "../core/generator";
import { GenerateResult } from "../types";
import { logger } from "../utils/logger";
import { fileExists } from "../utils/file";

interface GenerateOptions {
  schemaPath?: string;
  outputPath?: string;
}

export function runGenerate(options: GenerateOptions = {}): GenerateResult {
  const cwd = process.cwd();
  const schemaPath = options.schemaPath ?? path.join(cwd, ".env.schema");
  const outputPath = options.outputPath ?? path.join(cwd, "src", "env.ts");

  logger.header("Generating typed env.ts from schema");
  logger.blank();

  if (!fileExists(schemaPath)) {
    logger.error(`Schema file not found: ${schemaPath}`);
    logger.info("Run envy init to create .env.schema");
    process.exit(1);
  }

  const parser = new EnvParser();
  const schema = parser.parseSchemaFile(schemaPath);

  const generator = new EnvGenerator();
  const result = generator.generate(schema, outputPath);

  const relOutput = path.relative(cwd, outputPath);
  logger.success(`Generated ${relOutput} (${result.fields} fields)`);
  logger.info(`Import it with: import { env } from "./${relOutput.replace(/\.ts$/, "")}"`);
  logger.blank();

  // Show preview of first 5 lines
  const previewLines = result.content.split("\n").slice(0, 5);
  logger.plain("  Preview:");
  logger.divider();
  for (const line of previewLines) {
    logger.plain(`  ${line}`);
  }
  logger.divider();
  logger.blank();

  return result;
}
