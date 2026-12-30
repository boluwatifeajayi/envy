import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { validateEnv } from "../../src";

describe("validateEnv", () => {
  const originalCwd = process.cwd();
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "envy-validate-"));
    fs.writeFileSync(path.join(dir, ".env.schema"), "ENVY_TEST_PORT required number\n");
    process.chdir(dir);
  });

  afterEach(() => {
    process.chdir(originalCwd);
    delete process.env.ENVY_TEST_PORT;
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test("test_passes_without_env_file_when_host_sets_variables", () => {
    process.env.ENVY_TEST_PORT = "8080";
    expect(validateEnv({ throwOnError: true }).valid).toBe(true);
  });

  test("test_missing_variable_without_env_file_fails_validation", () => {
    expect(() => validateEnv({ throwOnError: true })).toThrow(/ENVY_TEST_PORT/);
  });

  test("test_process_env_wins_over_env_file", () => {
    fs.writeFileSync(path.join(dir, ".env"), "ENVY_TEST_PORT=3000\n");
    process.env.ENVY_TEST_PORT = "not-a-number";
    expect(validateEnv().valid).toBe(false);
  });

  test("test_explicit_env_path_reads_only_that_file", () => {
    process.env.ENVY_TEST_PORT = "8080";
    expect(() => validateEnv({ envPath: path.join(dir, "absent.env") })).toThrow();
  });
});
