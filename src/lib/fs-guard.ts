import fs from "node:fs";
import path from "node:path";

const HIDDEN_SYSTEM_DIRS = new Set([".storis-tmp", ".storis-trash"]);

export class PathGuardError extends Error {
  readonly status = 403;
  constructor(message: string) {
    super(message);
    this.name = "PathGuardError";
  }
}

export function isHiddenSystemEntry(name: string): boolean {
  return HIDDEN_SYSTEM_DIRS.has(name);
}

/**
 * Resolves a user-supplied relative path inside dataDir, blocking traversal,
 * hidden system directories, and symlinks pointing outside dataDir.
 */
export function resolveSafePath(dataDir: string, relativePath: string): string {
  const rootReal = fs.existsSync(dataDir)
    ? fs.realpathSync(dataDir)
    : path.resolve(dataDir);

  const normalizedRel = (relativePath || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "");

  if (normalizedRel.includes("\0")) {
    throw new PathGuardError("Invalid null byte in path");
  }

  const segments = normalizedRel.split("/").filter((s) => s.length > 0 && s !== ".");
  for (const seg of segments) {
    if (seg === ".." || HIDDEN_SYSTEM_DIRS.has(seg)) {
      throw new PathGuardError(`Access denied for path segment: ${seg}`);
    }
  }

  const target = path.resolve(rootReal, ...segments);
  if (target !== rootReal && !target.startsWith(rootReal + path.sep)) {
    throw new PathGuardError("Path escapes storage root");
  }

  // Walk existing ancestors to ensure no symlink resolves outside rootReal
  let probe = rootReal;
  for (const seg of segments) {
    probe = path.join(probe, seg);
    if (fs.existsSync(probe)) {
      const realProbe = fs.realpathSync(probe);
      if (realProbe !== rootReal && !realProbe.startsWith(rootReal + path.sep)) {
        throw new PathGuardError("Symlink escapes storage root");
      }
    } else {
      break;
    }
  }

  return path.resolve(path.resolve(dataDir), ...segments);
}
