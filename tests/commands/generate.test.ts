import path from "path";
import os from "os";
import { EnvGenerator } from "../../src/core/generator";
import { EnvSchema } from "../../src/types";

// Mock writeFile so we don't write to disk during tests
const mockWriteFile = jest.fn();
jest.mock("../../src/utils/file", () => ({
  ...jest.requireActual("../../src/utils/file"),
  writeFile: (...args: unknown[]) => mockWriteFile(...args),
}));

// Silence logger
jest.mock("../../src/utils/logger", () => ({
  logger: {
    header: jest.fn(),
    success: jest.fn(),
    error: jest.fn(),
    warning: jest.fn(),
    info: jest.fn(),
    blank: jest.fn(),
    divider: jest.fn(),
    plain: jest.fn(),
    table: jest.fn(),
  },
}));

const schema: EnvSchema = {
  DATABASE_URL: { type: "url", required: true },
  PORT: { type: "number", required: false, default: "3000" },
  FEATURE_FLAG: { type: "boolean", required: false },
  AWS_REGION: { type: "string", required: true, enum: ["us-east-1", "eu-west-2"] },
  JWT_SECRET: { type: "string", required: false },
  NODE_ENV: { type: "string", required: true },
};

describe("runGenerate (via EnvGenerator)", () => {
  const generator = new EnvGenerator();
  const outputPath = path.join(os.tmpdir(), "env.ts");

  let result: ReturnType<typeof generator.generate>;

  beforeAll(() => {
    result = generator.generate(schema, outputPath);
  });

  test("test_generates_file_at_output_path", () => {
    expect(mockWriteFile).toHaveBeenCalledWith(outputPath, expect.any(String));
  });

  test("test_correct_field_count_returned", () => {
    expect(result.fields).toBe(Object.keys(schema).length);
  });

  test("test_generated_content_contains_all_keys", () => {
    for (const key of Object.keys(schema)) {
      expect(result.content).toContain(key);
    }
  });
});
