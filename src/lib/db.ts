import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const dbCache = new Map<string, Database.Database>();

/**
 * Opens or returns a cached SQLite database connection in metaDir
 * with WAL mode and required Storis tables initialized.
 */
export function getDb(metaDir?: string): Database.Database {
  const resolvedMetaDir = path.resolve(
    metaDir || process.env.STORIS_META_DIR || "./dev-meta"
  );
  fs.mkdirSync(resolvedMetaDir, { recursive: true });
  const dbPath = path.join(resolvedMetaDir, "storis.db");

  const existing = dbCache.get(dbPath);
  if (existing && existing.open) {
    return existing;
  }

  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");

  db.exec(`
    CREATE TABLE IF NOT EXISTS trash_items (
      id TEXT PRIMARY KEY,
      original_path TEXT NOT NULL,
      name TEXT NOT NULL,
      is_dir INTEGER NOT NULL DEFAULT 0,
      size INTEGER NOT NULL DEFAULT 0,
      deleted_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS upload_sessions (
      id TEXT PRIMARY KEY,
      target_dir TEXT NOT NULL,
      file_name TEXT NOT NULL,
      total_size INTEGER NOT NULL,
      received_bytes INTEGER NOT NULL DEFAULT 0,
      overwrite INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS file_index (
      path TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      is_dir INTEGER NOT NULL DEFAULT 0,
      size INTEGER NOT NULL DEFAULT 0,
      mime_type TEXT,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS starred_items (
      path TEXT PRIMARY KEY,
      starred_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      target TEXT NOT NULL,
      detail TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS share_links (
      id TEXT PRIMARY KEY,
      path TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      pin_hash TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS file_versions (
      id TEXT PRIMARY KEY,
      file_path TEXT NOT NULL,
      size INTEGER NOT NULL,
      sha256 TEXT NOT NULL,
      source TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_file_versions_path ON file_versions (file_path, created_at DESC);

    CREATE TABLE IF NOT EXISTS file_tags (
      path TEXT NOT NULL,
      tag TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (path, tag)
    );

    CREATE TABLE IF NOT EXISTS smart_filters (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      query TEXT NOT NULL DEFAULT '',
      type_filter TEXT NOT NULL DEFAULT 'all',
      date_filter TEXT NOT NULL DEFAULT 'all',
      tag_filter TEXT NOT NULL DEFAULT '',
      sort_option TEXT NOT NULL DEFAULT 'name_asc',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS upload_requests (
      id TEXT PRIMARY KEY,
      target_dir TEXT NOT NULL,
      title TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      pin_hash TEXT,
      upload_count INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vault_items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      size INTEGER NOT NULL,
      mime_type TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);

  dbCache.set(dbPath, db);
  return db;
}
