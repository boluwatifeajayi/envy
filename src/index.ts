export { validateEnv, EnvValidator } from "./core/validator";
export { EnvParser } from "./core/parser";
export { EnvScanner } from "./core/scanner";
export { EnvGenerator } from "./core/generator";
export { EnvSyncer } from "./core/syncer";
export * from "./types";
export * from "./errors";

// eslint-disable-next-line @typescript-eslint/no-var-requires
export const version: string = (require("../package.json") as { version: string }).version;
