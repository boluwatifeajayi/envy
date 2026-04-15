import fs from "fs";
import path from "path";
import { EnvFileNotFoundError } from "../errors";

export function readFile(filePath: string): string {
  if (!fs.existsSync(filePath)) {
    throw new EnvFileNotFoundError(filePath);
  }
  return fs.readFileSync(filePath, "utf-8");
}

export function writeFile(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(filePath, content, "utf-8");
}

export function fileExists(filePath: string): boolean {
  return fs.existsSync(filePath);
}

export function findProjectRoot(): string {
  let current = process.cwd();
  // eslint-disable-next-line no-constant-condition
  while (true) {
    if (fs.existsSync(path.join(current, "package.json"))) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      // Reached filesystem root without finding package.json
      return process.cwd();
    }
    current = parent;
  }
}

export function resolveFromRoot(filename: string): string {
  return path.resolve(findProjectRoot(), filename);
}
