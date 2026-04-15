export class EnvyError extends Error {
  constructor(
    message: string,
    public code: string
  ) {
    super(message);
    this.name = "EnvyError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class SchemaNotFoundError extends EnvyError {
  constructor(path: string) {
    super(
      `.env.schema file not found at ${path}. Run envy init to create one.`,
      "SCHEMA_NOT_FOUND"
    );
    this.name = "SchemaNotFoundError";
  }
}

export class EnvFileNotFoundError extends EnvyError {
  constructor(path: string) {
    super(`.env file not found at ${path}.`, "ENV_NOT_FOUND");
    this.name = "EnvFileNotFoundError";
  }
}

export class InvalidSchemaError extends EnvyError {
  constructor(line: number, field: string, reason: string) {
    super(
      `Invalid schema at line ${line} (field: "${field}"): ${reason}`,
      "INVALID_SCHEMA"
    );
    this.name = "InvalidSchemaError";
  }
}

export class ParseError extends EnvyError {
  constructor(message: string) {
    super(message, "PARSE_ERROR");
    this.name = "ParseError";
  }
}
