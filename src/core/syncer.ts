import { EnvSchema, ParsedEnv, SyncResult } from "../types";
import { EnvParser } from "./parser";
import { readFile, writeFile, fileExists } from "../utils/file";
import { logger } from "../utils/logger";

export class EnvSyncer {
  sync(teamFilePath: string, envFilePath: string, schema: EnvSchema): SyncResult {
    const parser = new EnvParser();
    const teamVars = parser.parseTeamFile(teamFilePath);

    // Read existing .env content
    let existingContent = "";
    let existingEnv: ParsedEnv = {};
    if (fileExists(envFilePath)) {
      existingContent = readFile(envFilePath);
      existingEnv = parser.parseEnvFile(envFilePath);
    }

    const added: string[] = [];
    const skipped: string[] = [];

    for (const [key] of Object.entries(teamVars)) {
      // Check if it's a sensitive key
      const schemaField = schema[key];
      if (schemaField) {
        const sensitivePattern = /SECRET|KEY|PASSWORD|TOKEN/i;
        if (sensitivePattern.test(key)) {
          logger.warning(`Skipping sensitive key ${key}`);
          skipped.push(key);
          continue;
        }
      }

      // Already present in .env
      if (key in existingEnv) {
        skipped.push(key);
        continue;
      }

      added.push(key);
      // We'll append the new vars below
    }

    if (added.length > 0) {
      const date = new Date().toISOString().split("T")[0];
      const newLines: string[] = [];
      newLines.push(`\n# Synced from team config — ${date}`);
      for (const key of added) {
        newLines.push(`${key}=${teamVars[key]}`);
      }
      const updatedContent = existingContent.trimEnd() + "\n" + newLines.join("\n") + "\n";
      writeFile(envFilePath, updatedContent);
    }

    return {
      added,
      skipped,
      total: Object.keys(teamVars).length,
    };
  }
}
