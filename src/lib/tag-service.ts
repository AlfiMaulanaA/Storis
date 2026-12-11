import crypto from "node:crypto";
import type Database from "better-sqlite3";

export interface TagSummary {
  tag: string;
  count: number;
}

export interface SmartFilter {
  id: string;
  name: string;
  query: string;
  typeFilter: string;
  dateFilter: string;
  tagFilter: string;
  sortOption: string;
  createdAt: number;
}

function normalizeTag(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^#+/, "")
    .replace(/\s+/g, "-")
    .slice(0, 32);
}

function normalizePath(p: string): string {
  return p.replace(/\\/g, "/").replace(/^\/+/, "").replace(/\/+$/, "");
}

export function listAllTags(db: Database.Database): TagSummary[] {
  return db
    .prepare(
      `SELECT tag, COUNT(*) as count FROM file_tags GROUP BY tag ORDER BY count DESC, tag ASC`
    )
    .all() as TagSummary[];
}

export function getTagsForPaths(
  db: Database.Database,
  paths: string[]
): Record<string, string[]> {
  if (paths.length === 0) return {};
  const result: Record<string, string[]> = {};
  const stmt = db.prepare(`SELECT path, tag FROM file_tags WHERE path = ? ORDER BY tag ASC`);
  for (const p of paths) {
    const norm = normalizePath(p);
    const rows = stmt.all(norm) as Array<{ path: string; tag: string }>;
    if (rows.length > 0) {
      result[norm] = rows.map((r) => r.tag);
    }
  }
  return result;
}

export function addTag(
  db: Database.Database,
  targetPath: string,
  rawTag: string
): string[] {
  const normPath = normalizePath(targetPath);
  const tag = normalizeTag(rawTag);
  if (!normPath || !tag) {
    throw new Error("Invalid path or tag");
  }
  db.prepare(
    `INSERT OR IGNORE INTO file_tags (path, tag, created_at) VALUES (?, ?, ?)`
  ).run(normPath, tag, Date.now());
  return (
    db
      .prepare(`SELECT tag FROM file_tags WHERE path = ? ORDER BY tag ASC`)
      .all(normPath) as Array<{ tag: string }>
  ).map((r) => r.tag);
}

export function removeTag(
  db: Database.Database,
  targetPath: string,
  rawTag: string
): string[] {
  const normPath = normalizePath(targetPath);
  const tag = normalizeTag(rawTag);
  db.prepare(`DELETE FROM file_tags WHERE path = ? AND tag = ?`).run(
    normPath,
    tag
  );
  return (
    db
      .prepare(`SELECT tag FROM file_tags WHERE path = ? ORDER BY tag ASC`)
      .all(normPath) as Array<{ tag: string }>
  ).map((r) => r.tag);
}

export function listPathsByTag(db: Database.Database, rawTag: string): string[] {
  const tag = normalizeTag(rawTag);
  if (!tag) return [];
  return (
    db
      .prepare(`SELECT path FROM file_tags WHERE tag = ? ORDER BY created_at DESC`)
      .all(tag) as Array<{ path: string }>
  ).map((r) => r.path);
}

export function listSmartFilters(db: Database.Database): SmartFilter[] {
  const rows = db
    .prepare(
      `SELECT id, name, query, type_filter, date_filter, tag_filter, sort_option, created_at
       FROM smart_filters
       ORDER BY created_at DESC`
    )
    .all() as Array<{
    id: string;
    name: string;
    query: string;
    type_filter: string;
    date_filter: string;
    tag_filter: string;
    sort_option: string;
    created_at: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    query: r.query,
    typeFilter: r.type_filter,
    dateFilter: r.date_filter,
    tagFilter: r.tag_filter,
    sortOption: r.sort_option,
    createdAt: r.created_at,
  }));
}

export function createSmartFilter(
  db: Database.Database,
  input: {
    name: string;
    query?: string;
    typeFilter?: string;
    dateFilter?: string;
    tagFilter?: string;
    sortOption?: string;
  }
): SmartFilter {
  const name = input.name.trim();
  if (!name) throw new Error("Smart filter name is required");
  const item: SmartFilter = {
    id: crypto.randomUUID(),
    name,
    query: input.query || "",
    typeFilter: input.typeFilter || "all",
    dateFilter: input.dateFilter || "all",
    tagFilter: input.tagFilter ? normalizeTag(input.tagFilter) : "",
    sortOption: input.sortOption || "name_asc",
    createdAt: Date.now(),
  };
  db.prepare(
    `INSERT INTO smart_filters (id, name, query, type_filter, date_filter, tag_filter, sort_option, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    item.id,
    item.name,
    item.query,
    item.typeFilter,
    item.dateFilter,
    item.tagFilter,
    item.sortOption,
    item.createdAt
  );
  return item;
}

export function deleteSmartFilter(db: Database.Database, id: string): void {
  db.prepare(`DELETE FROM smart_filters WHERE id = ?`).run(id);
}
