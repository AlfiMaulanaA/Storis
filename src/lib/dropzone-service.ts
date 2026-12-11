import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type Database from "better-sqlite3";
import { NotFoundError } from "@/lib/file-service";
import { resolveSafePath } from "@/lib/fs-guard";
import { assertQuotaAvailable } from "@/lib/quota";

export interface UploadRequestRecord {
  id: string;
  targetDir: string;
  title: string;
  expiresAt: number;
  hasPin: boolean;
  uploadCount: number;
  createdAt: number;
}

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(pin, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPinHash(pin: string, stored: string): boolean {
  const [salt, hex] = stored.split(":");
  if (!salt || !hex) return false;
  const derived = crypto.scryptSync(pin, salt, 32);
  const expected = Buffer.from(hex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function createUploadRequest(
  db: Database.Database,
  opts: {
    targetDir: string;
    title: string;
    ttlSeconds?: number;
    pin?: string;
  }
): UploadRequestRecord {
  const id = crypto.randomBytes(16).toString("hex");
  const now = Date.now();
  const ttl = Math.max(300, Math.min(opts.ttlSeconds || 86400 * 7, 86400 * 30));
  const expiresAt = now + ttl * 1000;
  const targetDir = (opts.targetDir || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
  const title = (opts.title || "File Dropzone").trim().slice(0, 120);
  const pinHash = opts.pin?.trim() ? hashPin(opts.pin.trim()) : null;

  db.prepare(
    `INSERT INTO upload_requests (id, target_dir, title, expires_at, pin_hash, upload_count, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)`
  ).run(id, targetDir, title, expiresAt, pinHash, now);

  return {
    id,
    targetDir,
    title,
    expiresAt,
    hasPin: Boolean(pinHash),
    uploadCount: 0,
    createdAt: now,
  };
}

export function listUploadRequests(db: Database.Database): UploadRequestRecord[] {
  const rows = db
    .prepare(
      `SELECT id, target_dir, title, expires_at, pin_hash, upload_count, created_at
       FROM upload_requests
       WHERE expires_at > ?
       ORDER BY created_at DESC`
    )
    .all(Date.now()) as Array<{
    id: string;
    target_dir: string;
    title: string;
    expires_at: number;
    pin_hash: string | null;
    upload_count: number;
    created_at: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    targetDir: r.target_dir,
    title: r.title,
    expiresAt: r.expires_at,
    hasPin: Boolean(r.pin_hash),
    uploadCount: r.upload_count,
    createdAt: r.created_at,
  }));
}

export function revokeUploadRequest(db: Database.Database, id: string): void {
  db.prepare(`DELETE FROM upload_requests WHERE id = ?`).run(id);
}

export function getUploadRequestMeta(
  db: Database.Database,
  id: string
): UploadRequestRecord {
  const row = db
    .prepare(
      `SELECT id, target_dir, title, expires_at, pin_hash, upload_count, created_at
       FROM upload_requests WHERE id = ?`
    )
    .get(id) as
    | {
        id: string;
        target_dir: string;
        title: string;
        expires_at: number;
        pin_hash: string | null;
        upload_count: number;
        created_at: number;
      }
    | undefined;

  if (!row || row.expires_at <= Date.now()) {
    throw new NotFoundError("Upload request link expired or not found");
  }

  return {
    id: row.id,
    targetDir: row.target_dir,
    title: row.title,
    expiresAt: row.expires_at,
    hasPin: Boolean(row.pin_hash),
    uploadCount: row.upload_count,
    createdAt: row.created_at,
  };
}

export function verifyUploadRequestPin(
  db: Database.Database,
  id: string,
  pin: string
): boolean {
  const row = db
    .prepare(`SELECT pin_hash, expires_at FROM upload_requests WHERE id = ?`)
    .get(id) as { pin_hash: string | null; expires_at: number } | undefined;
  if (!row || row.expires_at <= Date.now()) return false;
  if (!row.pin_hash) return true;
  return verifyPinHash(pin, row.pin_hash);
}

export async function saveDropzoneFile(
  dataDir: string,
  db: Database.Database,
  id: string,
  rawFileName: string,
  data: Buffer,
  maxPercent = 100
): Promise<{ savedName: string; size: number }> {
  const req = getUploadRequestMeta(db, id);
  const safeBase = path
    .basename(rawFileName || "upload.bin")
    .replace(/[\0/\\]/g, "_");

  const destDir = resolveSafePath(dataDir, req.targetDir);
  await fs.promises.mkdir(destDir, { recursive: true });
  await assertQuotaAvailable(dataDir, data.length, maxPercent);

  // Auto-rename on collision so external dropzone uploaders never overwrite existing files
  const ext = path.extname(safeBase);
  const stem = ext ? safeBase.slice(0, -ext.length) : safeBase;
  let candidateName = safeBase;
  let counter = 1;
  while (fs.existsSync(path.join(destDir, candidateName))) {
    candidateName = `${stem} (${counter++})${ext}`;
  }

  const absDest = resolveSafePath(
    dataDir,
    req.targetDir ? `${req.targetDir}/${candidateName}` : candidateName
  );
  await fs.promises.writeFile(absDest, data);
  db.prepare(
    `UPDATE upload_requests SET upload_count = upload_count + 1 WHERE id = ?`
  ).run(id);

  return { savedName: candidateName, size: data.length };
}
