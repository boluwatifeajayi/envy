import {
  ParsedEnv,
  EnvSchema,
  ValidationResult,
  ValidationError,
  ValidationWarning,
  SUPPORTED_FORMATS,
} from "../types";
import { EnvParser } from "./parser";
import { EnvyError, SchemaNotFoundError } from "../errors";
import { resolveFromRoot, fileExists } from "../utils/file";

export class EnvValidator {
  validate(env: ParsedEnv, schema: EnvSchema): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    let missing = 0;
    let usingDefaults = 0;

    for (const [key, field] of Object.entries(schema)) {
      const rawValue = env[key];

      // --- Missing check ---
      if (rawValue === undefined || rawValue === "") {
        if (field.required) {
          if (field.default !== undefined) {
            warnings.push({ key, message: `Using default value "${field.default}"` });
            usingDefaults++;
            // Use default for further validation
            this._validateValue(key, field.default, field, errors, warnings);
          } else {
            errors.push({
              key,
              message: `Required variable "${key}" is missing`,
              code: "MISSING_REQUIRED",
            });
            missing++;
          }
        } else {
          // Optional and missing
          if (field.default !== undefined) {
            warnings.push({ key, message: `Using default value "${field.default}"` });
            usingDefaults++;
          }
          // No error for optional missing
        }
        continue;
      }

      // Value is present — validate it
      this._validateValue(key, rawValue, field, errors, warnings);
    }

    const total = Object.keys(schema).length;
    const errCount = errors.length;

    return {
      valid: errCount === 0,
      errors,
      warnings,
      summary: {
        total,
        valid: total - new Set(errors.map((e) => e.key)).size,
        errors: errCount,
        warnings: warnings.length,
        missing,
        usingDefaults,
      },
    };
  }

  private _validateValue(
    key: string,
    value: string,
    field: import("../types").SchemaField,
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): void {
    // Type validation
    if (field.type === "number") {
      if (isNaN(Number(value))) {
        errors.push({
          key,
          message: `"${key}" must be a number, got "${value}"`,
          expected: "number",
          received: value,
          code: "WRONG_TYPE",
        });
        return;
      }
    } else if (field.type === "boolean") {
      if (value !== "true" && value !== "false") {
        errors.push({
          key,
          message: `"${key}" must be "true" or "false", got "${value}"`,
          expected: "true | false",
          received: value,
          code: "WRONG_TYPE",
        });
        return;
      }
    } else if (field.type === "url") {
      try {
        new URL(value);
      } catch {
        errors.push({
          key,
          message: `"${key}" is not a valid URL`,
          expected: "valid URL",
          received: value,
          code: "INVALID_URL",
        });
        return;
      }
    } else if (field.type === "email") {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(value)) {
        errors.push({
          key,
          message: `"${key}" is not a valid email address`,
          expected: "valid email",
          received: value,
          code: "INVALID_EMAIL",
        });
        return;
      }
    }

    // Format validation
    if (field.format) {
      const fmt = SUPPORTED_FORMATS[field.format];
      if (field.format === "jwt-secret") {
        if (value.length < 32) {
          errors.push({
            key,
            message: `"${key}" must be at least 32 characters (jwt-secret)`,
            expected: ">=32 characters",
            received: `${value.length} characters`,
            code: "WRONG_FORMAT",
          });
        }
      } else if (field.format === "port") {
        const n = Number(value);
        if (isNaN(n) || n < 1 || n > 65535) {
          errors.push({
            key,
            message: `"${key}" must be a port number between 1 and 65535`,
            expected: "1-65535",
            received: value,
            code: "WRONG_FORMAT",
          });
        }
      } else if (field.format === "iso-date") {
        const d = new Date(value);
        if (isNaN(d.getTime())) {
          errors.push({
            key,
            message: `"${key}" is not a valid ISO date`,
            expected: "ISO 8601 date",
            received: value,
            code: "WRONG_FORMAT",
          });
        }
      } else if (!fmt.regex.test(value)) {
        errors.push({
          key,
          message: `"${key}" does not match format "${field.format}": ${fmt.description}`,
          expected: fmt.description,
          received: value,
          code: "WRONG_FORMAT",
        });
      }
    }

    // Prefix check
    if (field.prefix && !value.startsWith(field.prefix)) {
      errors.push({
        key,
        message: `"${key}" must start with "${field.prefix}"`,
        expected: `starts with ${field.prefix}`,
        received: value,
        code: "WRONG_PREFIX",
      });
    }

    // Suffix check
    if (field.suffix && !value.endsWith(field.suffix)) {
      errors.push({
        key,
        message: `"${key}" must end with "${field.suffix}"`,
        expected: `ends with ${field.suffix}`,
        received: value,
        code: "WRONG_SUFFIX",
      });
    }

    // minLength check
    if (field.minLength !== undefined && value.length < field.minLength) {
      errors.push({
        key,
        message: `"${key}" is too short (min ${field.minLength} chars, got ${value.length})`,
        expected: `>=${field.minLength} characters`,
        received: `${value.length} characters`,
        code: "TOO_SHORT",
      });
    }

    // maxLength check
    if (field.maxLength !== undefined && value.length > field.maxLength) {
      errors.push({
        key,
        message: `"${key}" is too long (max ${field.maxLength} chars, got ${value.length})`,
        expected: `<=${field.maxLength} characters`,
        received: `${value.length} characters`,
        code: "TOO_LONG",
      });
    }

    // min/max (numbers only)
    if (field.type === "number") {
      const num = Number(value);
      if (field.min !== undefined && num < field.min) {
        errors.push({
          key,
          message: `"${key}" is below minimum (min ${field.min}, got ${num})`,
          expected: `>=${field.min}`,
          received: String(num),
          code: "OUT_OF_RANGE",
        });
      }
      if (field.max !== undefined && num > field.max) {
        errors.push({
          key,
          message: `"${key}" exceeds maximum (max ${field.max}, got ${num})`,
          expected: `<=${field.max}`,
          received: String(num),
          code: "OUT_OF_RANGE",
        });
      }
    }

    // Enum check
    if (field.enum && !field.enum.includes(value)) {
      errors.push({
        key,
        message: `"${key}" must be one of: ${field.enum.join(", ")}`,
        expected: field.enum.join(" | "),
        received: value,
        code: "NOT_IN_ENUM",
      });
    }

    // Suppress unused warning
    void warnings;
  }

  // Deployed apps usually get their variables from the host and have no .env file,
  // so the file is optional and process.env wins, as with dotenv.
  private _readRuntimeEnv(parser: EnvParser, envPath: string): ParsedEnv {
    const env: ParsedEnv = fileExists(envPath) ? parser.parseEnvFile(envPath) : {};
    for (const [key, value] of Object.entries(process.env)) {
      if (value !== undefined) env[key] = value;
    }
    return env;
  }

  validateEnv(options?: {
    envPath?: string;
    schemaPath?: string;
    throwOnError?: boolean;
  }): ValidationResult {
    const schemaPath = options?.schemaPath ?? resolveFromRoot(".env.schema");

    if (!fileExists(schemaPath)) {
      throw new SchemaNotFoundError(schemaPath);
    }

    const parser = new EnvParser();
    const env = options?.envPath
      ? parser.parseEnvFile(options.envPath)
      : this._readRuntimeEnv(parser, resolveFromRoot(".env"));
    const schema = parser.parseSchemaFile(schemaPath);
    const result = this.validate(env, schema);

    if (options?.throwOnError && !result.valid) {
      const messages = result.errors.map((e) => `  - ${e.key}: ${e.message}`).join("\n");
      throw new EnvyError(`Environment validation failed:\n${messages}`, "VALIDATION_FAILED");
    }

    return result;
  }
}

// Convenience function for programmatic use
export function validateEnv(options?: {
  envPath?: string;
  schemaPath?: string;
  throwOnError?: boolean;
}): ValidationResult {
  return new EnvValidator().validateEnv(options);
}
