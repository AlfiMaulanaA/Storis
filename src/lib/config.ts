import fs from "node:fs";
import path from "node:path";

export interface StorisConfig {
  dataDir: string;
  metaDir: string;
  password: string;
  sessionSecret: string;
}

/**
 * Reads and validates Storis environment configuration and ensures
 * required storage and metadata directories exist.
 */
export function getConfig(): StorisConfig {
  const password = process.env.STORIS_PASSWORD?.trim();
  const sessionSecret = process.env.STORIS_SESSION_SECRET?.trim();

  if (!password) {
    throw new Error("STORIS_PASSWORD is required");
  }
  if (!sessionSecret) {
    throw new Error("STORIS_SESSION_SECRET is required");
  }

  const dataDir = path.resolve(process.env.STORIS_DATA_DIR || "./dev-storage");
  const metaDir = path.resolve(process.env.STORIS_META_DIR || "./dev-meta");

  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(path.join(dataDir, ".storis-tmp"), { recursive: true });
  fs.mkdirSync(path.join(dataDir, ".storis-trash"), { recursive: true });
  fs.mkdirSync(metaDir, { recursive: true });

  return { dataDir, metaDir, password, sessionSecret };
}
