import { readFile } from "../utils/file";
import { parseEnvLine } from "../utils/format";
import { ParseError, InvalidSchemaError } from "../errors";
import { ParsedEnv, EnvSchema, SchemaField, FieldType, FieldFormat } from "../types";

export class EnvParser {
  parseEnvFile(filePath: string): ParsedEnv {
    const content = readFile(filePath);
    const result: ParsedEnv = {};

    for (const line of content.split("\n")) {
      const parsed = parseEnvLine(line);
      if (parsed) {
        result[parsed.key] = parsed.value;
      }
    }

    return result;
  }

  parseSchemaFile(filePath: string): EnvSchema {
    const content = readFile(filePath);
    const schema: EnvSchema = {};
    const lines = content.split("\n");

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || line.startsWith("#")) continue;

      const lineNumber = i + 1;

      // Split by whitespace (key, required/optional, type, ...modifiers)
      const parts = line.split(/\s+/);
      if (parts.length < 3) {
        throw new InvalidSchemaError(lineNumber, parts[0] ?? "", "Expected at least KEY, REQUIRED, TYPE");
      }

      const [key, requiredStr, typeStr, ...modifierParts] = parts;

      if (!key) {
        throw new InvalidSchemaError(lineNumber, "", "Missing key");
      }

      if (requiredStr !== "required" && requiredStr !== "optional") {
        throw new InvalidSchemaError(lineNumber, key, `Expected "required" or "optional", got "${requiredStr}"`);
      }

      const validTypes: FieldType[] = ["string", "number", "boolean", "url", "email"];
      if (!validTypes.includes(typeStr as FieldType)) {
        throw new InvalidSchemaError(lineNumber, key, `Unknown type "${typeStr}"`);
      }

      const field: SchemaField = {
        type: typeStr as FieldType,
        required: requiredStr === "required",
      };

      // Parse modifiers
      // Re-join to handle description: which may contain spaces
      const modifiersLine = modifierParts.join(" ");

      // Extract description first (it consumes to end of line)
      const descMatch = modifiersLine.match(/description:(.+?)(?=\s+(?:format|default|prefix|suffix|min-length|max-length|min:|max:|enum|example):|$)/);
      const descMatchFull = modifiersLine.match(/description:(.+)$/);
      if (descMatchFull) {
        // description is last modifier — grab everything after description:
        const beforeDesc = modifiersLine.slice(0, modifiersLine.indexOf("description:")).trim();
        field.description = modifiersLine.slice(modifiersLine.indexOf("description:") + "description:".length).trim();
        // Now parse only beforeDesc for other modifiers
        this._parseModifiers(field, beforeDesc, lineNumber, key);
      } else {
        this._parseModifiers(field, modifiersLine, lineNumber, key);
      }

      // Suppress unused variable warning
      void descMatch;

      schema[key] = field;
    }

    return schema;
  }

  private _parseModifiers(field: SchemaField, modifiersLine: string, lineNumber: number, key: string): void {
    if (!modifiersLine.trim()) return;

    const tokens = modifiersLine.trim().split(/\s+/);

    for (const token of tokens) {
      if (!token) continue;

      if (token.startsWith("format:")) {
        const fmt = token.slice("format:".length);
        const validFormats: FieldFormat[] = [
          "postgresql-url", "redis-url", "mongodb-url",
          "jwt-secret", "hex-color", "semver", "iso-date", "port",
        ];
        if (!validFormats.includes(fmt as FieldFormat)) {
          throw new InvalidSchemaError(lineNumber, key, `Unknown format "${fmt}"`);
        }
        field.format = fmt as FieldFormat;
      } else if (token.startsWith("default:")) {
        field.default = token.slice("default:".length);
      } else if (token.startsWith("prefix:")) {
        field.prefix = token.slice("prefix:".length);
      } else if (token.startsWith("suffix:")) {
        field.suffix = token.slice("suffix:".length);
      } else if (token.startsWith("min-length:")) {
        const n = parseInt(token.slice("min-length:".length), 10);
        if (isNaN(n)) throw new InvalidSchemaError(lineNumber, key, `Invalid min-length value`);
        field.minLength = n;
      } else if (token.startsWith("max-length:")) {
        const n = parseInt(token.slice("max-length:".length), 10);
        if (isNaN(n)) throw new InvalidSchemaError(lineNumber, key, `Invalid max-length value`);
        field.maxLength = n;
      } else if (token.startsWith("min:")) {
        const n = parseFloat(token.slice("min:".length));
        if (isNaN(n)) throw new InvalidSchemaError(lineNumber, key, `Invalid min value`);
        field.min = n;
      } else if (token.startsWith("max:")) {
        const n = parseFloat(token.slice("max:".length));
        if (isNaN(n)) throw new InvalidSchemaError(lineNumber, key, `Invalid max value`);
        field.max = n;
      } else if (token.startsWith("enum:")) {
        field.enum = token.slice("enum:".length).split(",");
      } else if (token.startsWith("example:")) {
        field.example = token.slice("example:".length);
      }
      // unknown modifiers are silently ignored to allow future extensions
    }
  }

  parseTeamFile(filePath: string): ParsedEnv {
    const content = readFile(filePath);
    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch (e) {
      throw new ParseError(`Failed to parse team JSON file at ${filePath}: ${(e as Error).message}`);
    }

    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new ParseError(`Team file must be a JSON object of string key-values`);
    }

    const result: ParsedEnv = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v !== "string") {
        throw new ParseError(`Team file values must all be strings. Key "${k}" has value of type ${typeof v}`);
      }
      result[k] = v;
    }

    return result;
  }
}
