import { EnvValidator } from "../../src/core/validator";
import { EnvSchema, ParsedEnv } from "../../src/types";

const validator = new EnvValidator();

const baseSchema: EnvSchema = {
  DATABASE_URL: { type: "url", required: true, format: "postgresql-url" },
  JWT_SECRET: { type: "string", required: true, minLength: 32 },
  PORT: { type: "number", required: false, min: 1, max: 65535, default: "3000" },
  NODE_ENV: {
    type: "string",
    required: true,
    enum: ["development", "staging", "production"],
  },
  RESEND_API_KEY: { type: "string", required: true, prefix: "re_" },
  AWS_REGION: {
    type: "string",
    required: true,
    enum: ["us-east-1", "eu-west-2", "ap-south-1"],
  },
  FEATURE_FLAG_BETA: { type: "boolean", required: false, default: "false" },
};

const validEnv: ParsedEnv = {
  DATABASE_URL: "postgresql://user:pass@localhost:5432/mydb",
  JWT_SECRET: "supersecretkeythatisatleast32chars!!",
  PORT: "3000",
  NODE_ENV: "development",
  RESEND_API_KEY: "re_abc123defgh",
  AWS_REGION: "us-east-1",
  FEATURE_FLAG_BETA: "false",
};

describe("EnvValidator", () => {
  test("test_valid_env_passes", () => {
    const result = validator.validate(validEnv, baseSchema);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  test("test_missing_required_field", () => {
    const env = { ...validEnv };
    delete env.DATABASE_URL;
    const result = validator.validate(env, baseSchema);
    expect(result.valid).toBe(false);
    const err = result.errors.find((e) => e.key === "DATABASE_URL");
    expect(err).toBeDefined();
    expect(err?.code).toBe("MISSING_REQUIRED");
  });

  test("test_wrong_type_number", () => {
    const env = { ...validEnv, PORT: "abc" };
    const result = validator.validate(env, baseSchema);
    expect(result.valid).toBe(false);
    const err = result.errors.find((e) => e.key === "PORT");
    expect(err).toBeDefined();
    expect(err?.code).toBe("WRONG_TYPE");
  });

  test("test_wrong_type_boolean", () => {
    const env = { ...validEnv, FEATURE_FLAG_BETA: "yes" };
    const schema: EnvSchema = {
      ...baseSchema,
      FEATURE_FLAG_BETA: { type: "boolean", required: true },
    };
    const result = validator.validate(env, schema);
    expect(result.valid).toBe(false);
    const err = result.errors.find((e) => e.key === "FEATURE_FLAG_BETA");
    expect(err).toBeDefined();
    expect(err?.code).toBe("WRONG_TYPE");
  });

  test("test_invalid_url", () => {
    const env = { ...validEnv, DATABASE_URL: "not-a-url" };
    const result = validator.validate(env, baseSchema);
    expect(result.valid).toBe(false);
    const err = result.errors.find((e) => e.key === "DATABASE_URL");
    expect(err).toBeDefined();
    expect(err?.code).toBe("INVALID_URL");
  });

  test("test_format_postgresql", () => {
    const env = { ...validEnv, DATABASE_URL: "mysql://user:pass@localhost/db" };
    const result = validator.validate(env, baseSchema);
    expect(result.valid).toBe(false);
    const err = result.errors.find((e) => e.key === "DATABASE_URL");
    expect(err).toBeDefined();
    expect(err?.code).toBe("WRONG_FORMAT");
  });

  test("test_format_jwt_secret", () => {
    const schema: EnvSchema = {
      JWT_SECRET: { type: "string", required: true, format: "jwt-secret" },
    };
    const env: ParsedEnv = { JWT_SECRET: "tooshort" };
    const result = validator.validate(env, schema);
    expect(result.valid).toBe(false);
    const err = result.errors.find((e) => e.key === "JWT_SECRET");
    expect(err).toBeDefined();
    expect(err?.code).toBe("WRONG_FORMAT");
  });

  test("test_prefix_check", () => {
    const env = { ...validEnv, RESEND_API_KEY: "no_prefix_key_here" };
    const result = validator.validate(env, baseSchema);
    expect(result.valid).toBe(false);
    const err = result.errors.find((e) => e.key === "RESEND_API_KEY");
    expect(err).toBeDefined();
    expect(err?.code).toBe("WRONG_PREFIX");
  });

  test("test_enum_check", () => {
    const env = { ...validEnv, NODE_ENV: "local" };
    const result = validator.validate(env, baseSchema);
    expect(result.valid).toBe(false);
    const err = result.errors.find((e) => e.key === "NODE_ENV");
    expect(err).toBeDefined();
    expect(err?.code).toBe("NOT_IN_ENUM");
  });

  test("test_optional_missing_with_default", () => {
    const env = { ...validEnv };
    delete env.PORT;
    const result = validator.validate(env, baseSchema);
    // PORT is optional with default — should not be an error, but a warning
    const err = result.errors.find((e) => e.key === "PORT");
    expect(err).toBeUndefined();
    const warn = result.warnings.find((w) => w.key === "PORT");
    expect(warn).toBeDefined();
  });

  test("test_optional_missing_no_default", () => {
    const schema: EnvSchema = {
      MY_OPT: { type: "string", required: false },
    };
    const env: ParsedEnv = {};
    const result = validator.validate(env, schema);
    expect(result.valid).toBe(true);
    const err = result.errors.find((e) => e.key === "MY_OPT");
    expect(err).toBeUndefined();
  });

  test("test_summary_counts_each_failing_field_once", () => {
    const env = { ...validEnv };
    delete env.DATABASE_URL;
    const result = validator.validate(env, baseSchema);
    expect(result.summary.missing).toBe(1);
    expect(result.summary.valid).toBe(result.summary.total - 1);
  });

  test("test_summary_counts_correct", () => {
    const env = { ...validEnv };
    delete env.DATABASE_URL;
    delete env.PORT;
    const result = validator.validate(env, baseSchema);
    expect(result.summary.total).toBe(Object.keys(baseSchema).length);
    expect(result.summary.errors).toBe(result.errors.length);
    expect(result.summary.warnings).toBe(result.warnings.length);
  });
});
