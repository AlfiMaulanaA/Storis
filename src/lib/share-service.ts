import crypto from "node:crypto";
import type Database from "better-sqlite3";

export interface ShareLinkRecord {
  id: string;
  path: string;
  expiresAt: number;
  hasPin: boolean;
  createdAt: number;
}

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(8).toString("hex");
  const digest = crypto.scryptSync(pin, salt, 32).toString("hex");
  return `${salt}:${digest}`;
}

function verifyPin(pin: string, stored: string): boolean {
  const [salt, hex] = stored.split(":");
  if (!salt || !hex) return false;
  const derived = crypto.scryptSync(pin, salt, 32);
  const expected = Buffer.from(hex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function createShareLink(
  db: Database.Database,
  relPath: string,
  ttlSeconds: number,
  pin?: string
): ShareLinkRecord {
  const id = crypto.randomBytes(12).toString("base64url");
  const now = Date.now();
  const expiresAt = now + ttlSeconds * 1000;
  const cleanPin = pin?.trim() || "";
  const pinHash = cleanPin ? hashPin(cleanPin) : null;

  db.prepare(
    `INSERT INTO share_links (id, path, expires_at, pin_hash, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, relPath, expiresAt, pinHash, now);

  return {
    id,
    path: relPath,
    expiresAt,
    hasPin: Boolean(pinHash),
    createdAt: now,
  };
}

export function getShareMetadata(
  db: Database.Database,
  token: string
): ShareLinkRecord | null {
  const row = db
    .prepare(
      `SELECT id, path, expires_at, pin_hash, created_at FROM share_links WHERE id = ?`
    )
    .get(token) as
    | {
        id: string;
        path: string;
        expires_at: number;
        pin_hash: string | null;
        created_at: number;
      }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    path: row.path,
    expiresAt: row.expires_at,
    hasPin: Boolean(row.pin_hash),
    createdAt: row.created_at,
  };
}

export function validateShareAccess(
  db: Database.Database,
  token: string,
  pin?: string
):
  | { status: 200; path: string }
  | { status: 401 | 404 | 410; error: string } {
  const row = db
    .prepare(
      `SELECT id, path, expires_at, pin_hash FROM share_links WHERE id = ?`
    )
    .get(token) as
    | {
        id: string;
        path: string;
        expires_at: number;
        pin_hash: string | null;
      }
    | undefined;

  if (!row) {
    return { status: 404, error: "Share link not found" };
  }
  if (Date.now() > row.expires_at) {
    return { status: 410, error: "Share link has expired" };
  }
  if (row.pin_hash) {
    if (!pin || !verifyPin(pin, row.pin_hash)) {
      return { status: 401, error: "Invalid or missing PIN" };
    }
  }
  return { status: 200, path: row.path };
}

export function listShareLinks(db: Database.Database): ShareLinkRecord[] {
  const rows = db
    .prepare(
      `SELECT id, path, expires_at, pin_hash, created_at FROM share_links ORDER BY created_at DESC`
    )
    .all() as Array<{
    id: string;
    path: string;
    expires_at: number;
    pin_hash: string | null;
    created_at: number;
  }>;
  return rows.map((r) => ({
    id: r.id,
    path: r.path,
    expiresAt: r.expires_at,
    hasPin: Boolean(r.pin_hash),
    createdAt: r.created_at,
  }));
}

export function revokeShareLink(db: Database.Database, id: string): void {
  db.prepare(`DELETE FROM share_links WHERE id = ?`).run(id);
}
