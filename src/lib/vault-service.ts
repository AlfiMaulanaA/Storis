import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type Database from "better-sqlite3";
import { NotFoundError, guessMimeType } from "@/lib/file-service";

export const VAULT_COOKIE_NAME = "storis_vault_session";
const VAULT_TTL_MS = 30 * 60 * 1000; // 30 minutes unlocked session

export interface VaultItem {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  createdAt: number;
}

// Ephemeral in-memory vault sessions (keyed by random token, never stored in cookies)
const vaultSessions = new Map<string, { passphrase: string; expiresAt: number }>();

function getVaultDir(metaDir: string): string {
  const dir = path.join(metaDir, "vault");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function hashPassphrase(passphrase: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(passphrase, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function checkPassphrase(passphrase: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, hex] = parts;
  const derived = crypto.scryptSync(passphrase, salt, 64);
  const expected = Buffer.from(hex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function isVaultConfigured(db: Database.Database): boolean {
  const row = db
    .prepare(`SELECT value FROM settings WHERE key = 'vault_pin_hash'`)
    .get() as { value: string } | undefined;
  return Boolean(row?.value);
}

export function setupVault(db: Database.Database, passphrase: string): void {
  if (!passphrase || passphrase.length < 4) {
    throw new Error("Vault PIN/passphrase must be at least 4 characters");
  }
  const hash = hashPassphrase(passphrase);
  db.prepare(
    `INSERT INTO settings (key, value) VALUES ('vault_pin_hash', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(hash);
}

export function verifyVaultPassphrase(
  db: Database.Database,
  passphrase: string
): boolean {
  const row = db
    .prepare(`SELECT value FROM settings WHERE key = 'vault_pin_hash'`)
    .get() as { value: string } | undefined;
  if (!row?.value) return false;
  return checkPassphrase(passphrase, row.value);
}

export function createVaultSession(passphrase: string): string {
  const token = crypto.randomBytes(32).toString("hex");
  vaultSessions.set(token, {
    passphrase,
    expiresAt: Date.now() + VAULT_TTL_MS,
  });
  return token;
}

export function getVaultSessionPassphrase(token: string | undefined): string | null {
  if (!token) return null;
  const entry = vaultSessions.get(token);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    vaultSessions.delete(token);
    return null;
  }
  // Sliding expiration
  entry.expiresAt = Date.now() + VAULT_TTL_MS;
  return entry.passphrase;
}

export function clearVaultSession(token: string | undefined): void {
  if (token) vaultSessions.delete(token);
}

export function encryptBufferAes256Gcm(data: Buffer, passphrase: string): Buffer {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(passphrase, salt, 32);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([salt, iv, tag, encrypted]);
}

export function decryptBufferAes256Gcm(payload: Buffer, passphrase: string): Buffer {
  if (payload.length < 44) {
    throw new Error("Invalid encrypted vault payload");
  }
  const salt = payload.subarray(0, 16);
  const iv = payload.subarray(16, 28);
  const tag = payload.subarray(28, 44);
  const ciphertext = payload.subarray(44);
  const key = crypto.scryptSync(passphrase, salt, 32);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function listVaultItems(db: Database.Database): VaultItem[] {
  const rows = db
    .prepare(
      `SELECT id, name, size, mime_type, created_at FROM vault_items ORDER BY created_at DESC`
    )
    .all() as Array<{
    id: string;
    name: string;
    size: number;
    mime_type: string;
    created_at: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    size: r.size,
    mimeType: r.mime_type,
    createdAt: r.created_at,
  }));
}

export async function addVaultItem(
  metaDir: string,
  db: Database.Database,
  passphrase: string,
  name: string,
  data: Buffer
): Promise<VaultItem> {
  const safeName = path.basename(name || "untitled").replace(/[\0/\\]/g, "_");
  const id = crypto.randomUUID();
  const encrypted = encryptBufferAes256Gcm(data, passphrase);
  await fs.promises.writeFile(
    path.join(getVaultDir(metaDir), `${id}.enc`),
    encrypted
  );
  const mimeType = guessMimeType(safeName);
  const createdAt = Date.now();
  db.prepare(
    `INSERT INTO vault_items (id, name, size, mime_type, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, safeName, data.length, mimeType, createdAt);

  return { id, name: safeName, size: data.length, mimeType, createdAt };
}

export async function readVaultItem(
  metaDir: string,
  db: Database.Database,
  passphrase: string,
  id: string
): Promise<{ item: VaultItem; buffer: Buffer }> {
  const row = db
    .prepare(
      `SELECT id, name, size, mime_type, created_at FROM vault_items WHERE id = ?`
    )
    .get(id) as
    | {
        id: string;
        name: string;
        size: number;
        mime_type: string;
        created_at: number;
      }
    | undefined;
  if (!row) {
    throw new NotFoundError("Vault item not found");
  }
  const encPath = path.join(getVaultDir(metaDir), `${id}.enc`);
  if (!fs.existsSync(encPath)) {
    throw new NotFoundError("Encrypted vault file missing");
  }
  const encrypted = await fs.promises.readFile(encPath);
  const buffer = decryptBufferAes256Gcm(encrypted, passphrase);
  return {
    item: {
      id: row.id,
      name: row.name,
      size: row.size,
      mimeType: row.mime_type,
      createdAt: row.created_at,
    },
    buffer,
  };
}

export async function deleteVaultItem(
  metaDir: string,
  db: Database.Database,
  id: string
): Promise<void> {
  await fs.promises
    .rm(path.join(getVaultDir(metaDir), `${id}.enc`), { force: true })
    .catch(() => {});
  db.prepare(`DELETE FROM vault_items WHERE id = ?`).run(id);
}
