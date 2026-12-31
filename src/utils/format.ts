import { FieldType } from "../types";

export function formatKey(key: string): string {
  return key.padEnd(30);
}

export function formatValue(value: string, key: string): string {
  const sensitivePattern = /SECRET|KEY|PASSWORD|TOKEN/i;
  if (sensitivePattern.test(key)) {
    if (value.length <= 4) return "****";
    return value.slice(0, 4) + "****";
  }
  return value;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function parseEnvLine(line: string): { key: string; value: string } | null {
  const trimmed = line.trim();

  // Skip empty lines and comments
  if (!trimmed || trimmed.startsWith("#")) return null;

  const eqIndex = trimmed.indexOf("=");
  if (eqIndex === -1) return null;

  const key = trimmed
    .slice(0, eqIndex)
    .replace(/^export\s+/, "")
    .trim();
  if (!key) return null;

  let value = trimmed.slice(eqIndex + 1);

  // Handle double-quoted values
  if (value.startsWith('"')) {
    const endQuote = value.lastIndexOf('"');
    if (endQuote > 0) {
      value = value.slice(1, endQuote);
    } else {
      value = value.slice(1);
    }
  }
  // Handle single-quoted values
  else if (value.startsWith("'")) {
    const endQuote = value.lastIndexOf("'");
    if (endQuote > 0) {
      value = value.slice(1, endQuote);
    } else {
      value = value.slice(1);
    }
  }
  // Unquoted: drop a trailing comment. A # with no space before it is part of the value.
  else {
    value = value.replace(/\s+#.*$/, "").trim();
  }

  return { key, value };
}

// Kept for backwards-compat — the _type param isn't used for masking;
// masking is key-based (see formatValue above). Exported for tests.
export function formatValueByType(_value: string, _type: FieldType): string {
  return _value;
}
