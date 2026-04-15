import path from "path";

// Mock the file reading so we don't rely on process.cwd()
jest.mock("../../src/utils/file", () => ({
  ...jest.requireActual("../../src/utils/file"),
  fileExists: jest.fn().mockReturnValue(true),
}));

import { runCheck } from "../../src/commands/check";

const fixturesDir = path.join(__dirname, "../fixtures");

// Silence logger output during tests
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

describe("runCheck", () => {
  test("test_reports_missing_vars", () => {
    // Use sample.env (has all keys) vs a partial example
    const fs = require("fs");
    const tmpExample = path.join(fixturesDir, "tmp_check.env.example");
    // Add an extra key to the example that is NOT in sample.env
    fs.writeFileSync(
      tmpExample,
      "DATABASE_URL=x\nEXTRA_NOT_IN_ENV=x\nJWT_SECRET=y\nPORT=3000\nNODE_ENV=development\nRESEND_API_KEY=re_x\nAWS_REGION=us-east-1\nFEATURE_FLAG_BETA=false\n"
    );

    const result = runCheck({
      envPath: path.join(fixturesDir, "sample.env"),
      examplePath: tmpExample,
    });

    expect(result.missing).toContain("EXTRA_NOT_IN_ENV");
    fs.unlinkSync(tmpExample);
  });

  test("test_reports_extra_vars", () => {
    const fs = require("fs");
    const tmpEnv = path.join(fixturesDir, "tmp_extra.env");
    // Add an extra key to env that is NOT in the example
    fs.writeFileSync(tmpEnv, "DATABASE_URL=x\nMY_LOCAL_VAR=secret\n");

    const result = runCheck({
      envPath: tmpEnv,
      examplePath: path.join(fixturesDir, "sample.env.example"),
    });

    expect(result.extra).toContain("MY_LOCAL_VAR");
    fs.unlinkSync(tmpEnv);
  });

  test("test_clean_env_returns_empty_arrays", () => {
    // sample.env and sample.env.example have the same keys
    const result = runCheck({
      envPath: path.join(fixturesDir, "sample.env"),
      examplePath: path.join(fixturesDir, "sample.env.example"),
    });

    expect(result.missing).toHaveLength(0);
    expect(result.extra).toHaveLength(0);
  });

  test("test_returns_correct_summary_string", () => {
    const result = runCheck({
      envPath: path.join(fixturesDir, "sample.env"),
      examplePath: path.join(fixturesDir, "sample.env.example"),
    });

    expect(result.summary).toBe("All variables present.");
  });
});
