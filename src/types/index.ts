export type FieldType = "string" | "number" | "boolean" | "url" | "email";

export type FieldFormat =
  | "postgresql-url"
  | "redis-url"
  | "mongodb-url"
  | "jwt-secret"
  | "hex-color"
  | "semver"
  | "iso-date"
  | "port";

export interface SchemaField {
  type: FieldType;
  required: boolean;
  default?: string;
  description?: string;
  format?: FieldFormat;
  prefix?: string;
  suffix?: string;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  enum?: string[];
  example?: string;
}

export interface EnvSchema {
  [key: string]: SchemaField;
}

export interface ParsedEnv {
  [key: string]: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  summary: {
    total: number;
    valid: number;
    errors: number;
    warnings: number;
    missing: number;
    usingDefaults: number;
  };
}

export interface ValidationError {
  key: string;
  message: string;
  expected?: string;
  received?: string;
  code: ErrorCode;
}

export interface ValidationWarning {
  key: string;
  message: string;
}

export type ErrorCode =
  | "MISSING_REQUIRED"
  | "WRONG_TYPE"
  | "WRONG_FORMAT"
  | "WRONG_PREFIX"
  | "WRONG_SUFFIX"
  | "TOO_SHORT"
  | "TOO_LONG"
  | "OUT_OF_RANGE"
  | "NOT_IN_ENUM"
  | "INVALID_URL"
  | "INVALID_EMAIL";

export interface CheckResult {
  missing: string[];
  extra: string[];
  present: string[];
  summary: string;
}

export interface AuditResult {
  scanned: number;
  declared: string[];
  undeclared: UndeclaredVar[];
  clean: boolean;
}

export interface UndeclaredVar {
  key: string;
  file: string;
  line: number;
  context: string;
}

export interface SyncResult {
  added: string[];
  skipped: string[];
  total: number;
}

export interface GenerateResult {
  outputPath: string;
  fields: number;
  content: string;
}

export const SUPPORTED_FORMATS: Record<FieldFormat, { regex: RegExp; description: string }> = {
  "postgresql-url": {
    regex: /^(postgresql|postgres):\/\/.+/,
    description: "PostgreSQL connection URL (postgresql:// or postgres://)",
  },
  "redis-url": {
    regex: /^rediss?:\/\/.+/,
    description: "Redis connection URL (redis:// or rediss://)",
  },
  "mongodb-url": {
    regex: /^mongodb(\+srv)?:\/\/.+/,
    description: "MongoDB connection URL (mongodb:// or mongodb+srv://)",
  },
  "jwt-secret": {
    regex: /^.{32,}$/,
    description: "JWT secret — minimum 32 characters",
  },
  "hex-color": {
    regex: /^#[0-9A-Fa-f]{6}$/,
    description: "Hex colour code (#RRGGBB)",
  },
  semver: {
    regex: /^\d+\.\d+\.\d+(-[0-9A-Za-z-.]+)?(\+[0-9A-Za-z-.]+)?$/,
    description: "Semantic version (e.g. 1.2.3)",
  },
  "iso-date": {
    regex: /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?$/,
    description: "ISO 8601 date string",
  },
  port: {
    regex: /^\d+$/,
    description: "Network port (1–65535)",
  },
};
