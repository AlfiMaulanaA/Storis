import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type Database from "better-sqlite3";
import { resolveSafePath } from "@/lib/fs-guard";
import { assertQuotaAvailable } from "@/lib/quota";
import { ConflictError, NotFoundError } from "@/lib/file-service";

export interface InitUploadParams {
  targetDir: string;
  fileName: string;
  totalSize: number;
  overwrite?: boolean;
}

export async function initUpload(
  dataDir: string,
  db: Database.Database,
  params: InitUploadParams
): Promise<{ uploadId: string }> {
  const fileName = path.basename(params.fileName.trim());
  if (!fileName || fileName === "." || fileName === "..") {
    throw new Error("Nama file tidak valid");
  }
  if (params.totalSize < 0) {
    throw new Error("Ukuran file tidak valid");
  }

  await assertQuotaAvailable(dataDir, params.totalSize);

  const relPath = params.targetDir
    ? `${params.targetDir.replace(/\/+$/, "")}/${fileName}`
    : fileName;
  const absTarget = resolveSafePath(dataDir, relPath);

  if (!params.overwrite && fs.existsSync(absTarget)) {
    throw new ConflictError(`File '${fileName}' sudah ada`);
  }

  const uploadId = crypto.randomUUID();
  const tmpDir = path.join(dataDir, ".storis-tmp");
  await fs.promises.mkdir(tmpDir, { recursive: true });
  await fs.promises.writeFile(path.join(tmpDir, uploadId), Buffer.alloc(0));

  db.prepare(
    `INSERT INTO upload_sessions (id, target_dir, file_name, total_size, received_bytes, overwrite, created_at)
     VALUES (?, ?, ?, ?, 0, ?, ?)`
  ).run(
    uploadId,
    params.targetDir || "",
    fileName,
    params.totalSize,
    params.overwrite ? 1 : 0,
    Date.now()
  );

  return { uploadId };
}

export async function appendChunk(
  dataDir: string,
  db: Database.Database,
  uploadId: string,
  _chunkIndex: number,
  data: Buffer
): Promise<{ receivedBytes: number }> {
  const row = db
    .prepare(`SELECT id, received_bytes FROM upload_sessions WHERE id = ?`)
    .get(uploadId) as { id: string; received_bytes: number } | undefined;

  if (!row) {
    throw new NotFoundError("Sesi upload tidak ditemukan");
  }

  await assertQuotaAvailable(dataDir, data.length);

  const tmpFile = path.join(dataDir, ".storis-tmp", path.basename(uploadId));
  await fs.promises.appendFile(tmpFile, data);

  const receivedBytes = row.received_bytes + data.length;
  db.prepare(`UPDATE upload_sessions SET received_bytes = ? WHERE id = ?`).run(
    receivedBytes,
    uploadId
  );

  return { receivedBytes };
}

export async function finalizeUpload(
  dataDir: string,
  db: Database.Database,
  uploadId: string
): Promise<{ path: string; size: number }> {
  const row = db
    .prepare(
      `SELECT id, target_dir, file_name, total_size, received_bytes, overwrite
       FROM upload_sessions WHERE id = ?`
    )
    .get(uploadId) as
    | {
        id: string;
        target_dir: string;
        file_name: string;
        total_size: number;
        received_bytes: number;
        overwrite: number;
      }
    | undefined;

  if (!row) {
    throw new NotFoundError("Sesi upload tidak ditemukan");
  }

  const tmpFile = path.join(dataDir, ".storis-tmp", path.basename(uploadId));
  if (!fs.existsSync(tmpFile)) {
    throw new NotFoundError("File sementara upload tidak ditemukan");
  }

  const relPath = row.target_dir
    ? `${row.target_dir.replace(/\/+$/, "")}/${row.file_name}`
    : row.file_name;
  const absTarget = resolveSafePath(dataDir, relPath);

  if (!row.overwrite && fs.existsSync(absTarget)) {
    throw new ConflictError(`File '${row.file_name}' sudah ada`);
  }

  await fs.promises.mkdir(path.dirname(absTarget), { recursive: true });
  await fs.promises.rename(tmpFile, absTarget);
  db.prepare(`DELETE FROM upload_sessions WHERE id = ?`).run(uploadId);

  const stat = await fs.promises.stat(absTarget);
  return { path: relPath, size: stat.size };
}

export async function abortUpload(
  dataDir: string,
  db: Database.Database,
  uploadId: string
): Promise<void> {
  const tmpFile = path.join(dataDir, ".storis-tmp", path.basename(uploadId));
  await fs.promises.rm(tmpFile, { force: true });
  db.prepare(`DELETE FROM upload_sessions WHERE id = ?`).run(uploadId);
}
