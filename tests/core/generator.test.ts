import path from "path";
import os from "os";
import fs from "fs";
import { EnvGenerator } from "../../src/core/generator";
import { EnvSchema } from "../../src/types";

const generator = new EnvGenerator();

function tmpOutput(): string {
  return path.join(os.tmpdir(), `envy-test-${Date.now()}.ts`);
}

const schema: EnvSchema = {
  DATABASE_URL: { type: "url", required: true, format: "postgresql-url" },
  PORT: { type: "number", required: false, default: "3000" },
  FEATURE_FLAG: { type: "boolean", required: false },
  AWS_REGION: {
    type: "string",
    required: true,
    enum: ["us-east-1", "eu-west-2"],
  },
  JWT_SECRET: { type: "string", required: false },
  APP_NAME: { type: "string", required: true, description: "Application name" },
};

describe("EnvGenerator", () => {
  test("test_generates_string_field", () => {
    const output = tmpOutput();
    const result = generator.generate({ DATABASE_URL: { type: "url", required: true } }, output);
    expect(result.content).toContain("as string");
    fs.unlinkSync(output);
  });

  test("test_generates_number_field", () => {
    const output = tmpOutput();
    const result = generator.generate(
      { PORT: { type: "number", required: false, default: "3000" } },
      output
    );
    expect(result.content).toContain('Number(process.env.PORT ?? "3000")');
    fs.unlinkSync(output);
  });

  test("test_generates_boolean_field", () => {
    const output = tmpOutput();
    const result = generator.generate(
      { FEATURE_FLAG: { type: "boolean", required: false } },
      output
    );
    expect(result.content).toContain('process.env.FEATURE_FLAG === "true"');
    fs.unlinkSync(output);
  });

  test("test_generates_enum_field", () => {
    const output = tmpOutput();
    const result = generator.generate(
      {
        AWS_REGION: {
          type: "string",
          required: true,
          enum: ["us-east-1", "eu-west-2"],
        },
      },
      output
    );
    expect(result.content).toContain('"us-east-1" | "eu-west-2"');
    fs.unlinkSync(output);
  });

  test("test_generates_optional_field", () => {
    const output = tmpOutput();
    const result = generator.generate(
      { JWT_SECRET: { type: "string", required: false } },
      output
    );
    expect(result.content).toContain("string | undefined");
    fs.unlinkSync(output);
  });

  test("test_output_contains_validateenv_call", () => {
    const output = tmpOutput();
    const result = generator.generate(schema, output);
    expect(result.content).toContain('import { validateEnv } from "smart-envy-manager"');
    expect(result.content).toContain("validateEnv({ throwOnError: true })");
    fs.unlinkSync(output);
  });

  test("test_output_is_valid_typescript", () => {
    const output = tmpOutput();
    const result = generator.generate(schema, output);
    expect(result.content).toContain("export const env = {");
    expect(result.content).toContain("} as const;");
    expect(result.content).toContain("export type Env = typeof env;");
    fs.unlinkSync(output);
  });
});
