import fs from "fs";
import path from "path";
import { AuditResult, UndeclaredVar } from "../types";

const SKIP_DIRS = new Set(["node_modules", "dist", ".git", "build", "coverage"]);
const VALID_EXTENSIONS = new Set([".js", ".ts", ".jsx", ".tsx", ".mjs", ".cjs"]);

export class EnvScanner {
  scan(directory: string, schemaKeys: string[]): AuditResult {
    const schemaSet = new Set(schemaKeys);
    const files: string[] = [];
    this._walk(directory, files);

    const foundMap = new Map<string, UndeclaredVar[]>();

    for (const file of files) {
      const content = fs.readFileSync(file, "utf-8");
      const lines = content.split("\n");

      for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
        const line = lines[lineIdx];
        const lineNumber = lineIdx + 1;

        // Match process.env.KEY
        const dotPattern = /process\.env\.([A-Z_][A-Z0-9_]*)/g;
        let match: RegExpExecArray | null;
        while ((match = dotPattern.exec(line)) !== null) {
          this._record(foundMap, match[1], file, directory, lineNumber, line.trim());
        }

        // Match process.env["KEY"] or process.env['KEY']
        const bracketPattern = /process\.env\[['"]([A-Z_][A-Z0-9_]*)['"]\]/g;
        while ((match = bracketPattern.exec(line)) !== null) {
          this._record(foundMap, match[1], file, directory, lineNumber, line.trim());
        }

        // Match destructuring: const { KEY1, KEY2 } = process.env
        // We look for the destructuring pattern and extract the keys
        const destructurePattern = /const\s*\{([^}]+)\}\s*=\s*process\.env/g;
        while ((match = destructurePattern.exec(line)) !== null) {
          const keysPart = match[1];
          const keys = keysPart.split(",").map((k) => {
            // Handle rename: { KEY: renamed } — take the part before the colon
            const colonIdx = k.indexOf(":");
            if (colonIdx !== -1) {
              return k.slice(0, colonIdx).trim();
            }
            return k.trim();
          });
          for (const key of keys) {
            if (/^[A-Z_][A-Z0-9_]*$/.test(key)) {
              this._record(foundMap, key, file, directory, lineNumber, line.trim());
            }
          }
        }
      }
    }

    const declared: string[] = [];
    const undeclared: UndeclaredVar[] = [];

    for (const [key, usages] of foundMap.entries()) {
      if (schemaSet.has(key)) {
        if (!declared.includes(key)) declared.push(key);
      } else {
        for (const usage of usages) {
          undeclared.push(usage);
        }
      }
    }

    return {
      scanned: files.length,
      declared,
      undeclared,
      clean: undeclared.length === 0,
    };
  }

  private _record(
    map: Map<string, UndeclaredVar[]>,
    key: string,
    file: string,
    directory: string,
    line: number,
    context: string
  ): void {
    const relFile = path.relative(directory, file);
    const existing = map.get(key) ?? [];

    // Deduplicate by key+file+line
    const isDupe = existing.some((e) => e.file === relFile && e.line === line);
    if (!isDupe) {
      existing.push({ key, file: relFile, line, context });
    }
    map.set(key, existing);
  }

  private _walk(directory: string, results: string[]): void {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(directory, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (SKIP_DIRS.has(entry.name)) continue;

      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        this._walk(fullPath, results);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name);
        if (VALID_EXTENSIONS.has(ext)) {
          results.push(fullPath);
        }
      }
    }
  }
}
