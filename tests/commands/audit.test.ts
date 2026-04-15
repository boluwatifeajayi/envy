import path from "path";
import { EnvScanner } from "../../src/core/scanner";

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

describe("runAudit (via EnvScanner)", () => {
  const scanner = new EnvScanner();

  test("test_detects_undeclared_vars", () => {
    const result = scanner.scan(codebaseDir, schemaKeys);
    const undeclaredKeys = result.undeclared.map((u) => u.key);
    expect(undeclaredKeys).toContain("STRIPE_SECRET_KEY");
  });

  test("test_clean_result_when_all_declared", () => {
    // If we pass in ALL keys including the undeclared ones, result should be clean
    const allKeys = [
      ...schemaKeys,
      "STRIPE_SECRET_KEY",
      "SOME_UNDECLARED_VAR",
      "DB_POOL_SIZE",
    ];
    const result = scanner.scan(codebaseDir, allKeys);
    expect(result.clean).toBe(true);
    expect(result.undeclared).toHaveLength(0);
  });

  test("test_records_file_and_line_for_each", () => {
    const result = scanner.scan(codebaseDir, schemaKeys);
    for (const entry of result.undeclared) {
      expect(entry.file).toBeTruthy();
      expect(entry.line).toBeGreaterThan(0);
      expect(entry.context).toBeTruthy();
    }
  });
});
