import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type Database from "better-sqlite3";
import { verifyPassword } from "@/lib/auth";

const DEFAULT_QUOTA_PERCENT = 100;

export function getQuotaPercent(db: Database.Database): number {
  const row = db
    .prepare(`SELECT value FROM settings WHERE key = 'quota_percent'`)
    .get() as { value: string } | undefined;
  if (!row) return DEFAULT_QUOTA_PERCENT;
  const parsed = Number(row.value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
    return DEFAULT_QUOTA_PERCENT;
  }
  return parsed;
}

export function setQuotaPercent(db: Database.Database, percent: number): number {
  if (!Number.isInteger(percent) || percent < 1 || percent > 100) {
    throw new Error("Quota percentage must be an integer between 1 and 100");
  }
  db.prepare(
    `INSERT INTO settings (key, value) VALUES ('quota_percent', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(String(percent));
  return percent;
}

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

function verifyScryptHash(input: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const derived = crypto.scryptSync(input, salt, 64);
  const expected = Buffer.from(hexHash, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function verifyOwnerPassword(
  db: Database.Database,
  input: string,
  envPassword: string
): boolean {
  const row = db
    .prepare(`SELECT value FROM settings WHERE key = 'password_hash'`)
    .get() as { value: string } | undefined;
  if (row?.value) {
    return verifyScryptHash(input, row.value);
  }
  return verifyPassword(input, envPassword);
}

export function updateOwnerPassword(
  db: Database.Database,
  currentPassword: string,
  newPassword: string,
  envPassword: string
): void {
  if (!verifyOwnerPassword(db, currentPassword, envPassword)) {
    throw new Error("Current password is incorrect");
  }
  if (!newPassword || newPassword.length < 4) {
    throw new Error("New password must be at least 4 characters");
  }
  const hashed = hashPasswordScrypt(newPassword);
  db.prepare(
    `INSERT INTO settings (key, value) VALUES ('password_hash', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(hashed);
}

const ALLOWED_RETENTION_DAYS = new Set([0, 7, 14, 30, 90]);

export function getTrashRetentionDays(db: Database.Database): number {
  const row = db
    .prepare(`SELECT value FROM settings WHERE key = 'trash_retention_days'`)
    .get() as { value: string } | undefined;
  if (!row) return 0;
  const parsed = Number(row.value);
  return ALLOWED_RETENTION_DAYS.has(parsed) ? parsed : 0;
}

export function setTrashRetentionDays(
  db: Database.Database,
  days: number
): number {
  if (!ALLOWED_RETENTION_DAYS.has(days)) {
    throw new Error("Trash retention must be 0, 7, 14, 30, or 90 days");
  }
  db.prepare(
    `INSERT INTO settings (key, value) VALUES ('trash_retention_days', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(String(days));
  return days;
}

export async function purgeExpiredTrash(
  dataDir: string,
  db: Database.Database,
  retentionDays: number
): Promise<number> {
  if (retentionDays <= 0) return 0;
  const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  const rows = db
    .prepare(`SELECT id FROM trash_items WHERE deleted_at < ?`)
    .all(cutoff) as Array<{ id: string }>;

  const trashDir = path.resolve(dataDir, ".storis-trash");
  const uuidRe =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  let purged = 0;

  for (const row of rows) {
    if (!uuidRe.test(row.id)) continue;
    const absTrash = path.resolve(trashDir, row.id);
    if (absTrash.startsWith(trashDir + path.sep)) {
      await fs.promises.rm(absTrash, { recursive: true, force: true });
      db.prepare(`DELETE FROM trash_items WHERE id = ?`).run(row.id);
      purged++;
    }
  }
  return purged;
}
