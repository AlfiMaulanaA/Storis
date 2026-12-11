import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type Database from "better-sqlite3";
import { resolveSafePath } from "@/lib/fs-guard";
import { assertQuotaAvailable } from "@/lib/quota";
import { getQuotaPercent } from "@/lib/settings-service";
import { ConflictError, NotFoundError } from "@/lib/file-service";
import { snapshotFileVersion } from "@/lib/version-service";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  if (!Number.isFinite(params.totalSize) || params.totalSize < 0) {
    throw new Error("Ukuran file tidak valid");
  }

  await assertQuotaAvailable(dataDir, params.totalSize, getQuotaPercent(db));

  const relPath = params.targetDir
    ? `${params.targetDir.replace(/\/+$/, "")}/${fileName}`
    : fileName;
  const absTarget = resolveSafePath(dataDir, relPath);

  if (!params.overwrite && fs.existsSync(absTarget)) {
    throw new ConflictError(`File '${fileName}' sudah ada`);
  }

  await cleanupExpiredUploads(dataDir, db).catch(() => 0);

  const uploadId = crypto.randomUUID();
  const chunkDir = path.join(dataDir, ".storis-tmp", uploadId);
  await fs.promises.mkdir(chunkDir, { recursive: true });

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
  chunkIndex: number,
  data: Buffer
): Promise<{ receivedBytes: number }> {
  if (!UUID_RE.test(uploadId)) {
    throw new Error("ID sesi upload tidak valid");
  }
  if (!Number.isInteger(chunkIndex) || chunkIndex < 0) {
    throw new Error("Indeks chunk tidak valid");
  }

  const row = db
    .prepare(`SELECT id FROM upload_sessions WHERE id = ?`)
    .get(uploadId) as { id: string } | undefined;

  if (!row) {
    throw new NotFoundError("Sesi upload tidak ditemukan");
  }

  const chunkDir = path.join(dataDir, ".storis-tmp", uploadId);
  const chunkPath = path.join(chunkDir, String(chunkIndex).padStart(8, "0"));
  const existingChunkSize = fs.existsSync(chunkPath)
    ? (await fs.promises.stat(chunkPath)).size
    : 0;
  const deltaBytes = Math.max(0, data.length - existingChunkSize);
  await assertQuotaAvailable(dataDir, deltaBytes, getQuotaPercent(db));

  await fs.promises.writeFile(chunkPath, data);

  const files = await fs.promises.readdir(chunkDir);
  let receivedBytes = 0;
  for (const f of files) {
    if (f === "assembled") continue;
    const st = await fs.promises.stat(path.join(chunkDir, f));
    receivedBytes += st.size;
  }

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
  if (!UUID_RE.test(uploadId)) {
    throw new Error("ID sesi upload tidak valid");
  }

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

  const chunkDir = path.join(dataDir, ".storis-tmp", uploadId);
  if (!fs.existsSync(chunkDir)) {
    throw new NotFoundError("File sementara upload tidak ditemukan");
  }

  const relPath = row.target_dir
    ? `${row.target_dir.replace(/\/+$/, "")}/${row.file_name}`
    : row.file_name;
  const absTarget = resolveSafePath(dataDir, relPath);

  if (!row.overwrite && fs.existsSync(absTarget)) {
    throw new ConflictError(`File '${row.file_name}' sudah ada`);
  }

  const chunkNames = (await fs.promises.readdir(chunkDir))
    .filter((f) => /^\d+$/.test(f))
    .sort();

  const assembledPath = path.join(chunkDir, "assembled");
  const out = fs.createWriteStream(assembledPath);
  let totalAssembled = 0;

  try {
    for (const name of chunkNames) {
      const buf = await fs.promises.readFile(path.join(chunkDir, name));
      totalAssembled += buf.length;
      await new Promise<void>((resolve, reject) => {
        out.write(buf, (err) => (err ? reject(err) : resolve()));
      });
    }
    await new Promise<void>((resolve, reject) => {
      out.end((err?: Error | null) => (err ? reject(err) : resolve()));
    });

    if (totalAssembled !== row.total_size) {
      throw new Error(
        `Ukuran upload tidak lengkap (${totalAssembled} / ${row.total_size} bytes)`
      );
    }

    if (row.overwrite && fs.existsSync(absTarget)) {
      await snapshotFileVersion(
        path.dirname(db.name),
        db,
        relPath,
        absTarget,
        "upload"
      );
    }

    await fs.promises.mkdir(path.dirname(absTarget), { recursive: true });
    await fs.promises.rename(assembledPath, absTarget);
    await fs.promises.rm(chunkDir, { recursive: true, force: true });
    db.prepare(`DELETE FROM upload_sessions WHERE id = ?`).run(uploadId);

    const stat = await fs.promises.stat(absTarget);
    return { path: relPath, size: stat.size };
  } catch (err) {
    out.destroy();
    await fs.promises.rm(assembledPath, { force: true }).catch(() => {});
    throw err;
  }
}

export async function abortUpload(
  dataDir: string,
  db: Database.Database,
  uploadId: string
): Promise<void> {
  if (!UUID_RE.test(uploadId)) {
    throw new Error("ID sesi upload tidak valid");
  }
  const row = db
    .prepare(`SELECT id FROM upload_sessions WHERE id = ?`)
    .get(uploadId) as { id: string } | undefined;
  if (!row) {
    throw new NotFoundError("Sesi upload tidak ditemukan");
  }

  const chunkDir = path.join(dataDir, ".storis-tmp", uploadId);
  await fs.promises.rm(chunkDir, { recursive: true, force: true });
  db.prepare(`DELETE FROM upload_sessions WHERE id = ?`).run(uploadId);
}

export async function cleanupExpiredUploads(
  dataDir: string,
  db: Database.Database,
  maxAgeMs = 24 * 60 * 60 * 1000
): Promise<number> {
  const cutoff = Date.now() - maxAgeMs;
  const rows = db
    .prepare(`SELECT id FROM upload_sessions WHERE created_at < ?`)
    .all(cutoff) as Array<{ id: string }>;

  let cleaned = 0;
  for (const row of rows) {
    if (!UUID_RE.test(row.id)) continue;
    const chunkDir = path.join(dataDir, ".storis-tmp", row.id);
    await fs.promises.rm(chunkDir, { recursive: true, force: true });
    db.prepare(`DELETE FROM upload_sessions WHERE id = ?`).run(row.id);
    cleaned++;
  }
  return cleaned;
}
