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

function assertRealPathSafe(rootReal: string, realTarget: string): void {
  if (realTarget !== rootReal && !realTarget.startsWith(rootReal + path.sep)) {
    throw new PathGuardError("Symlink escapes storage root");
  }
  const rel = path.relative(rootReal, realTarget);
  if (rel) {
    const relSegments = rel.split(path.sep);
    if (relSegments.some((s) => HIDDEN_SYSTEM_DIRS.has(s))) {
      throw new PathGuardError("Symlink targets hidden system directory");
    }
  }
}

/**
 * Resolves a user-supplied relative path inside dataDir, blocking traversal,
 * hidden system directories, and symlinks pointing outside dataDir or into hidden dirs.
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

  const segments = normalizedRel
    .split("/")
    .filter((s) => s.length > 0 && s !== ".");
  for (const seg of segments) {
    if (seg === ".." || HIDDEN_SYSTEM_DIRS.has(seg)) {
      throw new PathGuardError(`Access denied for path segment: ${seg}`);
    }
  }

  const target = path.resolve(rootReal, ...segments);
  if (target !== rootReal && !target.startsWith(rootReal + path.sep)) {
    throw new PathGuardError("Path escapes storage root");
  }

  // Walk segments with lstatSync so dangling or internal symlinks cannot bypass containment
  let probe = rootReal;
  for (const seg of segments) {
    probe = path.join(probe, seg);
    let lst: fs.Stats | null = null;
    try {
      lst = fs.lstatSync(probe);
    } catch {
      lst = null;
    }

    if (!lst) break;

    if (lst.isSymbolicLink()) {
      const linkTarget = fs.readlinkSync(probe);
      const resolvedLink = path.resolve(path.dirname(probe), linkTarget);
      assertRealPathSafe(rootReal, resolvedLink);
      if (fs.existsSync(probe)) {
        assertRealPathSafe(rootReal, fs.realpathSync(probe));
      } else {
        throw new PathGuardError("Dangling symlink is not allowed");
      }
    } else if (fs.existsSync(probe)) {
      assertRealPathSafe(rootReal, fs.realpathSync(probe));
    }
  }

  return path.resolve(path.resolve(dataDir), ...segments);
}
