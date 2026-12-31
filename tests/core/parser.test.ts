import path from "path";
import { EnvParser } from "../../src/core/parser";
import { InvalidSchemaError } from "../../src/errors";

const parser = new EnvParser();
const fixturesDir = path.join(__dirname, "../fixtures");

describe("EnvParser.parseEnvFile", () => {
  test("test_parse_basic_env", () => {
    const result = parser.parseEnvFile(path.join(fixturesDir, "sample.env"));
    expect(result.DATABASE_URL).toBe("postgresql://user:pass@localhost:5432/mydb");
    expect(result.PORT).toBe("3000");
  });

  test("test_parse_quoted_values", () => {
    const tmpFile = path.join(fixturesDir, "tmp_quoted.env");
    const fs = require("fs");
    fs.writeFileSync(tmpFile, 'KEY="value with spaces"\nKEY2=\'single quoted\'\n');
    const result = parser.parseEnvFile(tmpFile);
    expect(result.KEY).toBe("value with spaces");
    expect(result.KEY2).toBe("single quoted");
    fs.unlinkSync(tmpFile);
  });

  test("test_parse_comments", () => {
    const result = parser.parseEnvFile(path.join(fixturesDir, "sample.env"));
    // Comments lines starting with # should not appear as keys
    const keys = Object.keys(result);
    expect(keys.every((k) => !k.startsWith("#"))).toBe(true);
  });

  test("test_parse_empty_lines", () => {
    const fs = require("fs");
    const tmpFile = path.join(fixturesDir, "tmp_empty.env");
    fs.writeFileSync(tmpFile, "\nKEY=value\n\n\nOTHER=123\n");
    const result = parser.parseEnvFile(tmpFile);
    expect(result.KEY).toBe("value");
    expect(result.OTHER).toBe("123");
    fs.unlinkSync(tmpFile);
  });

  test("test_parse_value_with_equals", () => {
    const fs = require("fs");
    const tmpFile = path.join(fixturesDir, "tmp_equals.env");
    fs.writeFileSync(tmpFile, "KEY=value=with=equals\n");
    const result = parser.parseEnvFile(tmpFile);
    expect(result.KEY).toBe("value=with=equals");
    fs.unlinkSync(tmpFile);
  });

  test("test_parse_inline_comments_and_export", () => {
    const fs = require("fs");
    const tmpFile = path.join(fixturesDir, "tmp_inline.env");
    fs.writeFileSync(
      tmpFile,
      'PORT=3000 # dev server\nCOLOR=#FF5733\nQUOTED="a # b" # note\nEMPTY= # todo\nexport TOKEN=abc\n'
    );
    const result = parser.parseEnvFile(tmpFile);
    fs.unlinkSync(tmpFile);
    expect(result).toEqual({
      PORT: "3000",
      COLOR: "#FF5733",
      QUOTED: "a # b",
      EMPTY: "",
      TOKEN: "abc",
    });
  });
});

describe("EnvParser.parseSchemaFile", () => {
  test("test_parse_schema_required", () => {
    const schema = parser.parseSchemaFile(path.join(fixturesDir, "sample.env.schema"));
    expect(schema.DATABASE_URL).toBeDefined();
    expect(schema.DATABASE_URL.required).toBe(true);
    expect(schema.DATABASE_URL.type).toBe("url");
  });

  test("test_parse_schema_optional", () => {
    const schema = parser.parseSchemaFile(path.join(fixturesDir, "sample.env.schema"));
    expect(schema.PORT.required).toBe(false);
    expect(schema.PORT.type).toBe("number");
    expect(schema.PORT.default).toBe("3000");
  });

  test("test_parse_schema_with_format", () => {
    const schema = parser.parseSchemaFile(path.join(fixturesDir, "sample.env.schema"));
    expect(schema.DATABASE_URL.format).toBe("postgresql-url");
  });

  test("test_parse_schema_with_enum", () => {
    const schema = parser.parseSchemaFile(path.join(fixturesDir, "sample.env.schema"));
    expect(schema.NODE_ENV.enum).toEqual(["development", "staging", "production"]);
  });

  test("test_parse_schema_invalid_line", () => {
    const fs = require("fs");
    const tmpFile = path.join(fixturesDir, "tmp_invalid.env.schema");
    fs.writeFileSync(tmpFile, "ONLY_ONE_PART\n");
    expect(() => parser.parseSchemaFile(tmpFile)).toThrow(InvalidSchemaError);
    fs.unlinkSync(tmpFile);
  });
});
