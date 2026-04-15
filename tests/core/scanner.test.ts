import path from "path";
import { EnvScanner } from "../../src/core/scanner";

const scanner = new EnvScanner();
const fixturesDir = path.join(__dirname, "../fixtures");
const codebaseDir = path.join(fixturesDir, "sample-codebase");

const schemaKeys = [
  "DATABASE_URL",
  "JWT_SECRET",
  "NODE_ENV",
  "AWS_REGION",
  "PORT",
  "RESEND_API_KEY",
  "FEATURE_FLAG_BETA",
];

describe("EnvScanner", () => {
  let result: ReturnType<typeof scanner.scan>;

  beforeAll(() => {
    result = scanner.scan(codebaseDir, schemaKeys);
  });

  test("test_finds_all_process_env_usage", () => {
    // DATABASE_URL appears in index.js and database.ts
    // PORT in index.js, JWT_SECRET and NODE_ENV in config.ts, AWS_REGION in config.ts
    expect(result.declared).toContain("DATABASE_URL");
    expect(result.declared).toContain("PORT");
    expect(result.declared).toContain("JWT_SECRET");
    expect(result.declared).toContain("NODE_ENV");
    expect(result.declared).toContain("AWS_REGION");
  });

  test("test_finds_undeclared_vars", () => {
    const undeclaredKeys = result.undeclared.map((u) => u.key);
    expect(undeclaredKeys).toContain("STRIPE_SECRET_KEY");
    expect(undeclaredKeys).toContain("SOME_UNDECLARED_VAR");
    expect(undeclaredKeys).toContain("DB_POOL_SIZE");
  });

  test("test_records_correct_file_and_line", () => {
    const stripeEntry = result.undeclared.find((u) => u.key === "STRIPE_SECRET_KEY");
    expect(stripeEntry).toBeDefined();
    expect(stripeEntry?.file).toMatch(/index\.js/);
    expect(stripeEntry?.line).toBe(3);
  });

  test("test_skips_node_modules", () => {
    // node_modules should not be scanned — all scanned files should be from the fixture dir
    for (const entry of result.undeclared) {
      expect(entry.file).not.toMatch(/node_modules/);
    }
  });

  test("test_handles_bracket_notation", () => {
    // AWS_REGION is accessed via process.env["AWS_REGION"] in config.ts
    expect(result.declared).toContain("AWS_REGION");
  });

  test("test_handles_destructuring", () => {
    // JWT_SECRET and NODE_ENV are destructured from process.env in config.ts
    expect(result.declared).toContain("JWT_SECRET");
    expect(result.declared).toContain("NODE_ENV");
  });
});
