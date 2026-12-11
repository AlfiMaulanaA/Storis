import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type Database from "better-sqlite3";
import { NotFoundError, guessMimeType } from "@/lib/file-service";
import { resolveSafePath } from "@/lib/fs-guard";
import { assertQuotaAvailable } from "@/lib/quota";

export interface FileVersionEntry {
  id: string;
  filePath: string;
  size: number;
  sha256: string;
  source: string;
  createdAt: number;
}

const MAX_SNAPSHOT_BYTES = 50 * 1024 * 1024; // 50 MB per snapshot
const MAX_VERSIONS_PER_FILE = 10;

function getVersionsDir(metaDir: string): string {
  const dir = path.join(metaDir, "versions");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function sha256File(absPath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(absPath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });
}

/**
 * Captures a lightweight snapshot of an existing file before it is overwritten.
 */
export async function snapshotFileVersion(
  metaDir: string,
  db: Database.Database,
  relPath: string,
  absFilePath: string,
  source: "edit" | "upload" | "webdav" | "restore"
): Promise<FileVersionEntry | null> {
  let stat: fs.Stats;
  try {
    stat = await fs.promises.lstat(absFilePath);
  } catch {
    return null;
  }
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size > MAX_SNAPSHOT_BYTES) {
    return null;
  }

  const normalizedRel = relPath.replace(/\\/g, "/").replace(/^\/+/, "");
  const sha256 = await sha256File(absFilePath);

  // Skip duplicate snapshot if latest version has identical hash
  const latest = db
    .prepare(
      `SELECT sha256 FROM file_versions WHERE file_path = ? ORDER BY created_at DESC LIMIT 1`
    )
    .get(normalizedRel) as { sha256: string } | undefined;
  if (latest && latest.sha256 === sha256) {
    return null;
  }

  const id = crypto.randomUUID();
  const dest = path.join(getVersionsDir(metaDir), id);
  await fs.promises.copyFile(absFilePath, dest);
  const createdAt = Date.now();

  db.prepare(
    `INSERT INTO file_versions (id, file_path, size, sha256, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, normalizedRel, stat.size, sha256, source, createdAt);

  // Prune older snapshots beyond MAX_VERSIONS_PER_FILE
  const oldRows = db
    .prepare(
      `SELECT id FROM file_versions
       WHERE file_path = ?
       ORDER BY created_at DESC
       LIMIT -1 OFFSET ?`
    )
    .all(normalizedRel, MAX_VERSIONS_PER_FILE) as Array<{ id: string }>;

  for (const row of oldRows) {
    await fs.promises.rm(path.join(getVersionsDir(metaDir), row.id), { force: true }).catch(() => {});
    db.prepare(`DELETE FROM file_versions WHERE id = ?`).run(row.id);
  }

  return {
    id,
    filePath: normalizedRel,
    size: stat.size,
    sha256,
    source,
    createdAt,
  };
}

export function listFileVersions(
  db: Database.Database,
  relPath: string
): FileVersionEntry[] {
  const normalizedRel = relPath.replace(/\\/g, "/").replace(/^\/+/, "");
  const rows = db
    .prepare(
      `SELECT id, file_path, size, sha256, source, created_at
       FROM file_versions
       WHERE file_path = ?
       ORDER BY created_at DESC`
    )
    .all(normalizedRel) as Array<{
    id: string;
    file_path: string;
    size: number;
    sha256: string;
    source: string;
    created_at: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    filePath: r.file_path,
    size: r.size,
    sha256: r.sha256,
    source: r.source,
    createdAt: r.created_at,
  }));
}

export async function restoreFileVersion(
  dataDir: string,
  metaDir: string,
  db: Database.Database,
  versionId: string,
  maxPercent = 100
): Promise<{ path: string; size: number; mimeType: string }> {
  const row = db
    .prepare(
      `SELECT id, file_path, size FROM file_versions WHERE id = ?`
    )
    .get(versionId) as { id: string; file_path: string; size: number } | undefined;

  if (!row) {
    throw new NotFoundError("Version snapshot not found");
  }

  const snapshotPath = path.join(getVersionsDir(metaDir), row.id);
  if (!fs.existsSync(snapshotPath)) {
    throw new NotFoundError("Version snapshot file missing on disk");
  }

  const absTarget = resolveSafePath(dataDir, row.file_path);
  let prevSize = 0;
  if (fs.existsSync(absTarget)) {
    prevSize = (await fs.promises.stat(absTarget)).size;
    // Snapshot current state before rolling back so rollback is reversible
    await snapshotFileVersion(metaDir, db, row.file_path, absTarget, "restore");
  }

  const delta = Math.max(0, row.size - prevSize);
  await assertQuotaAvailable(dataDir, delta, maxPercent);

  await fs.promises.mkdir(path.dirname(absTarget), { recursive: true });
  await fs.promises.copyFile(snapshotPath, absTarget);
  const stat = await fs.promises.stat(absTarget);

  return {
    path: row.file_path,
    size: stat.size,
    mimeType: guessMimeType(path.basename(absTarget)),
  };
}

export async function deleteFileVersion(
  metaDir: string,
  db: Database.Database,
  versionId: string
): Promise<void> {
  await fs.promises
    .rm(path.join(getVersionsDir(metaDir), versionId), { force: true })
    .catch(() => {});
  db.prepare(`DELETE FROM file_versions WHERE id = ?`).run(versionId);
}
