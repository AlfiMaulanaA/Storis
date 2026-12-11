import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type Database from "better-sqlite3";
import { isHiddenSystemEntry, resolveSafePath } from "@/lib/fs-guard";
import { assertQuotaAvailable } from "@/lib/quota";

export interface FileEntry {
  name: string;
  path: string;
  isDir: boolean;
  size: number;
  updatedAt: number;
  mimeType: string | null;
}

export interface TrashEntry {
  id: string;
  originalPath: string;
  name: string;
  isDir: boolean;
  size: number;
  deletedAt: number;
}

export class ConflictError extends Error {
  readonly status = 409;
  constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}

export class NotFoundError extends Error {
  readonly status = 404;
  constructor(message: string) {
    super(message);
    this.name = "NotFoundError";
  }
}

const MIME_MAP: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".ts": "text/plain; charset=utf-8",
  ".tsx": "text/plain; charset=utf-8",
  ".js": "text/plain; charset=utf-8",
  ".jsx": "text/plain; charset=utf-8",
  ".py": "text/plain; charset=utf-8",
  ".yml": "text/plain; charset=utf-8",
  ".yaml": "text/plain; charset=utf-8",
  ".log": "text/plain; charset=utf-8",
  ".sh": "text/plain; charset=utf-8",
  ".css": "text/plain; charset=utf-8",
  ".html": "text/plain; charset=utf-8",
  ".xml": "text/plain; charset=utf-8",
  ".sql": "text/plain; charset=utf-8",
  ".toml": "text/plain; charset=utf-8",
  ".zip": "application/zip",
};

export function guessMimeType(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  return MIME_MAP[ext] || "application/octet-stream";
}

function toRelPosix(dataDir: string, absPath: string): string {
  return path.relative(dataDir, absPath).split(path.sep).join("/");
}

async function computeSizeRecursive(targetPath: string): Promise<number> {
  const stat = await fs.promises.lstat(targetPath);
  if (stat.isSymbolicLink()) return 0;
  if (!stat.isDirectory()) return stat.size;
  const items = await fs.promises.readdir(targetPath, { withFileTypes: true });
  let total = 0;
  for (const item of items) {
    if (item.isSymbolicLink()) continue;
    total += await computeSizeRecursive(path.join(targetPath, item.name));
  }
  return total;
}

export async function listDirectory(
  dataDir: string,
  relPath: string
): Promise<FileEntry[]> {
  const absDir = resolveSafePath(dataDir, relPath);
  if (!fs.existsSync(absDir)) {
    throw new NotFoundError("Folder tidak ditemukan");
  }

  const dirents = await fs.promises.readdir(absDir, { withFileTypes: true });
  const results: FileEntry[] = [];

  for (const d of dirents) {
    if (isHiddenSystemEntry(d.name) || d.isSymbolicLink()) continue;
    const full = path.join(absDir, d.name);
    let stat: fs.Stats;
    try {
      stat = await fs.promises.lstat(full);
    } catch {
      continue;
    }
    if (stat.isSymbolicLink()) continue;
    const isDir = stat.isDirectory();
    results.push({
      name: d.name,
      path: toRelPosix(dataDir, full),
      isDir,
      size: isDir ? 0 : stat.size,
      updatedAt: stat.mtimeMs,
      mimeType: isDir ? null : guessMimeType(d.name),
    });
  }

  results.sort((a, b) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return results;
}

function pathExistsOrSymlink(p: string): boolean {
  try {
    fs.lstatSync(p);
    return true;
  } catch {
    return false;
  }
}

export async function duplicateEntry(
  dataDir: string,
  relPath: string,
  maxPercent = 100
): Promise<FileEntry> {
  const absSrc = resolveSafePath(dataDir, relPath);
  if (!fs.existsSync(absSrc) || absSrc === path.resolve(dataDir)) {
    throw new NotFoundError("Item tidak ditemukan");
  }

  const stat = await fs.promises.lstat(absSrc);
  if (stat.isSymbolicLink()) {
    throw new Error("Tidak dapat menduplikasi symlink");
  }

  const sizeBytes = await computeSizeRecursive(absSrc);
  await assertQuotaAvailable(dataDir, sizeBytes, maxPercent);

  const parentDir = path.dirname(absSrc);
  const origName = path.basename(absSrc);
  const ext = stat.isDirectory() ? "" : path.extname(origName);
  const stem = ext ? origName.slice(0, -ext.length) : origName;

  let candidateName = `${stem} - Copy${ext}`;
  let counter = 2;
  while (pathExistsOrSymlink(path.join(parentDir, candidateName))) {
    candidateName = `${stem} - Copy (${counter})${ext}`;
    counter++;
    if (counter > 1000) {
      throw new ConflictError("Terlalu banyak salinan untuk item ini");
    }
  }

  const absDst = path.join(parentDir, candidateName);
  await fs.promises.cp(absSrc, absDst, {
    recursive: true,
    dereference: false,
    force: false,
    errorOnExist: true,
    filter: (src) => {
      if (isHiddenSystemEntry(path.basename(src))) return false;
      try {
        return !fs.lstatSync(src).isSymbolicLink();
      } catch {
        return false;
      }
    },
  });

  const dstStat = await fs.promises.stat(absDst);
  const isDir = dstStat.isDirectory();
  return {
    name: candidateName,
    path: toRelPosix(dataDir, absDst),
    isDir,
    size: isDir ? 0 : dstStat.size,
    updatedAt: dstStat.mtimeMs,
    mimeType: isDir ? null : guessMimeType(candidateName),
  };
}

export async function saveTextFile(
  dataDir: string,
  relPath: string,
  content: string,
  maxPercent = 100,
  createOnly = false
): Promise<FileEntry> {
  const absTarget = resolveSafePath(dataDir, relPath);
  if (absTarget === path.resolve(dataDir)) {
    throw new Error("Path file tidak valid");
  }
  let prevSize = 0;
  let exists = false;
  try {
    const lst = await fs.promises.lstat(absTarget);
    exists = true;
    if (lst.isDirectory()) {
      throw new ConflictError("Target adalah folder, bukan file");
    }
    if (lst.isSymbolicLink()) {
      throw new Error("Tidak dapat menulis ke symlink");
    }
    prevSize = lst.size;
  } catch (e) {
    if ((e as NodeJS.ErrnoException)?.code !== "ENOENT") {
      throw e;
    }
  }
  if (createOnly && exists) {
    throw new ConflictError("File dengan nama tersebut sudah ada");
  }
  const buf = Buffer.from(content, "utf8");
  const delta = Math.max(0, buf.length - prevSize);
  await assertQuotaAvailable(dataDir, delta, maxPercent);

  await fs.promises.mkdir(path.dirname(absTarget), { recursive: true });
  await fs.promises.writeFile(absTarget, buf);
  const stat = await fs.promises.stat(absTarget);
  const name = path.basename(absTarget);
  return {
    name,
    path: toRelPosix(dataDir, absTarget),
    isDir: false,
    size: stat.size,
    updatedAt: stat.mtimeMs,
    mimeType: guessMimeType(name),
  };
}

export interface DuplicateGroup {
  hash: string;
  size: number;
  entries: FileEntry[];
}

function hashFileStream(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });
}

export async function findDuplicateFiles(
  dataDir: string
): Promise<DuplicateGroup[]> {
  const bySize = new Map<number, Array<{ abs: string; entry: FileEntry }>>();

  async function walk(dir: string) {
    const items = await fs.promises.readdir(dir, { withFileTypes: true });
    for (const item of items) {
      if (isHiddenSystemEntry(item.name) || item.isSymbolicLink()) continue;
      const full = path.join(dir, item.name);
      let stat: fs.Stats;
      try {
        stat = await fs.promises.lstat(full);
      } catch {
        continue;
      }
      if (stat.isSymbolicLink()) continue;
      if (stat.isDirectory()) {
        await walk(full);
        continue;
      }
      if (stat.size <= 0) continue;
      const entry: FileEntry = {
        name: item.name,
        path: toRelPosix(dataDir, full),
        isDir: false,
        size: stat.size,
        updatedAt: stat.mtimeMs,
        mimeType: guessMimeType(item.name),
      };
      const list = bySize.get(stat.size) || [];
      list.push({ abs: full, entry });
      bySize.set(stat.size, list);
    }
  }

  await walk(dataDir);

  const groups: DuplicateGroup[] = [];
  for (const [size, candidates] of bySize.entries()) {
    if (candidates.length < 2) continue;
    const byHash = new Map<string, FileEntry[]>();
    for (const c of candidates) {
      const h = await hashFileStream(c.abs);
      const list = byHash.get(h) || [];
      list.push(c.entry);
      byHash.set(h, list);
    }
    for (const [hash, entries] of byHash.entries()) {
      if (entries.length >= 2) {
        groups.push({ hash, size, entries });
      }
    }
  }

  return groups.sort((a, b) => b.size - a.size);
}

export async function getStorageBreakdown(dataDir: string): Promise<{
  categories: Record<string, number>;
  trashBytes: number;
}> {
  const categories: Record<string, number> = {
    image: 0,
    video: 0,
    audio: 0,
    document: 0,
    archive: 0,
    other: 0,
  };

  async function walk(dir: string) {
    const items = await fs.promises.readdir(dir, { withFileTypes: true });
    for (const item of items) {
      if (isHiddenSystemEntry(item.name) || item.isSymbolicLink()) continue;
      const full = path.join(dir, item.name);
      let stat: fs.Stats;
      try {
        stat = await fs.promises.lstat(full);
      } catch {
        continue;
      }
      if (stat.isSymbolicLink()) continue;
      if (stat.isDirectory()) {
        await walk(full);
        continue;
      }
      const mime = guessMimeType(item.name);
      if (mime.startsWith("image/")) categories.image += stat.size;
      else if (mime.startsWith("video/")) categories.video += stat.size;
      else if (mime.startsWith("audio/")) categories.audio += stat.size;
      else if (mime === "application/zip") categories.archive += stat.size;
      else if (
        mime === "application/pdf" ||
        mime.startsWith("text/") ||
        mime.includes("json")
      )
        categories.document += stat.size;
      else categories.other += stat.size;
    }
  }

  await walk(dataDir);

  const trashDir = path.join(dataDir, ".storis-trash");
  const trashBytes = fs.existsSync(trashDir)
    ? await computeSizeRecursive(trashDir)
    : 0;

  return { categories, trashBytes };
}

export async function createFolder(
  dataDir: string,
  relParent: string,
  name: string
): Promise<FileEntry> {
  const trimmed = name.trim();
  if (!trimmed || trimmed.includes("/") || trimmed.includes("\\") || trimmed === "." || trimmed === "..") {
    throw new Error("Nama folder tidak valid");
  }
  const relPath = relParent ? `${relParent.replace(/\/+$/, "")}/${trimmed}` : trimmed;
  const absTarget = resolveSafePath(dataDir, relPath);

  if (fs.existsSync(absTarget)) {
    throw new ConflictError("Folder atau file dengan nama tersebut sudah ada");
  }

  await fs.promises.mkdir(absTarget, { recursive: false });
  const stat = await fs.promises.stat(absTarget);
  return {
    name: trimmed,
    path: toRelPosix(dataDir, absTarget),
    isDir: true,
    size: 0,
    updatedAt: stat.mtimeMs,
    mimeType: null,
  };
}

export async function renameOrMoveEntry(
  dataDir: string,
  sourceRel: string,
  targetRel: string
): Promise<FileEntry> {
  const absSrc = resolveSafePath(dataDir, sourceRel);
  const absDst = resolveSafePath(dataDir, targetRel);
  const rootAbs = path.resolve(dataDir);

  if (absSrc === rootAbs || absDst === rootAbs) {
    throw new Error("Tidak dapat memindahkan direktori root");
  }
  if (absDst.startsWith(absSrc + path.sep)) {
    throw new Error("Tidak dapat memindahkan folder ke dalam dirinya sendiri");
  }
  if (!fs.existsSync(absSrc)) {
    throw new NotFoundError("File atau folder asal tidak ditemukan");
  }
  if (fs.existsSync(absDst)) {
    throw new ConflictError("Tujuan dengan nama tersebut sudah ada");
  }

  await fs.promises.mkdir(path.dirname(absDst), { recursive: true });
  await fs.promises.rename(absSrc, absDst);
  const stat = await fs.promises.stat(absDst);
  const isDir = stat.isDirectory();
  const name = path.basename(absDst);

  return {
    name,
    path: toRelPosix(dataDir, absDst),
    isDir,
    size: isDir ? 0 : stat.size,
    updatedAt: stat.mtimeMs,
    mimeType: isDir ? null : guessMimeType(name),
  };
}

export type FileTypeFilter =
  | "all"
  | "folder"
  | "image"
  | "video"
  | "audio"
  | "document"
  | "archive";

export type DateRangeFilter =
  | "all"
  | "today"
  | "7d"
  | "30d"
  | "year"
  | "custom";

export type SortOption =
  | "name_asc"
  | "name_desc"
  | "newest"
  | "oldest"
  | "largest"
  | "smallest";

export interface SearchFilterOptions {
  query?: string;
  type?: FileTypeFilter;
  dateRange?: DateRangeFilter;
  dateFrom?: number;
  dateTo?: number;
  sort?: SortOption;
  limit?: number;
}

function matchesTypeFilter(entry: FileEntry, type: FileTypeFilter): boolean {
  if (type === "all") return true;
  if (type === "folder") return entry.isDir;
  if (entry.isDir) return false;
  const mime = entry.mimeType || "";
  if (type === "image") return mime.startsWith("image/");
  if (type === "video") return mime.startsWith("video/");
  if (type === "audio") return mime.startsWith("audio/");
  if (type === "archive") return mime === "application/zip";
  if (type === "document") {
    return (
      mime === "application/pdf" ||
      mime.startsWith("text/") ||
      mime.includes("json")
    );
  }
  return true;
}

function matchesDateFilter(
  updatedAt: number,
  dateRange: DateRangeFilter,
  dateFrom?: number,
  dateTo?: number
): boolean {
  if (dateRange === "all") return true;
  const now = new Date();
  if (dateRange === "today") {
    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime();
    return updatedAt >= startOfDay;
  }
  if (dateRange === "7d") {
    return updatedAt >= Date.now() - 7 * 24 * 60 * 60 * 1000;
  }
  if (dateRange === "30d") {
    return updatedAt >= Date.now() - 30 * 24 * 60 * 60 * 1000;
  }
  if (dateRange === "year") {
    const startOfYear = new Date(now.getFullYear(), 0, 1).getTime();
    return updatedAt >= startOfYear;
  }
  if (dateRange === "custom") {
    if (dateFrom !== undefined && Number.isFinite(dateFrom) && updatedAt < dateFrom) {
      return false;
    }
    if (dateTo !== undefined && Number.isFinite(dateTo) && updatedAt > dateTo) {
      return false;
    }
    return true;
  }
  return true;
}

export function sortFileEntries(
  entries: FileEntry[],
  sort: SortOption = "name_asc"
): FileEntry[] {
  return [...entries].sort((a, b) => {
    if (sort === "newest") return b.updatedAt - a.updatedAt;
    if (sort === "oldest") return a.updatedAt - b.updatedAt;
    if (sort === "largest") return b.size - a.size;
    if (sort === "smallest") return a.size - b.size;
    if (sort === "name_desc") {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return b.name.localeCompare(a.name);
    }
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

export async function searchEntriesFiltered(
  dataDir: string,
  opts: SearchFilterOptions = {}
): Promise<FileEntry[]> {
  const q = (opts.query || "").trim().toLowerCase();
  const type = opts.type || "all";
  const dateRange = opts.dateRange || "all";
  const sort = opts.sort || "name_asc";
  const limit = opts.limit ?? 300;

  const matches: FileEntry[] = [];
  async function walk(dir: string) {
    const items = await fs.promises.readdir(dir, { withFileTypes: true });
    for (const item of items) {
      if (isHiddenSystemEntry(item.name) || item.isSymbolicLink()) continue;
      const full = path.join(dir, item.name);
      let stat: fs.Stats;
      try {
        stat = await fs.promises.lstat(full);
      } catch {
        continue;
      }
      if (stat.isSymbolicLink()) continue;
      const isDir = stat.isDirectory();
      const entry: FileEntry = {
        name: item.name,
        path: toRelPosix(dataDir, full),
        isDir,
        size: isDir ? 0 : stat.size,
        updatedAt: stat.mtimeMs,
        mimeType: isDir ? null : guessMimeType(item.name),
      };

      const nameOk = !q || item.name.toLowerCase().includes(q);
      if (
        nameOk &&
        matchesTypeFilter(entry, type) &&
        matchesDateFilter(entry.updatedAt, dateRange, opts.dateFrom, opts.dateTo)
      ) {
        matches.push(entry);
      }
      if (isDir) {
        await walk(full);
      }
    }
  }

  await walk(dataDir);
  return sortFileEntries(matches, sort).slice(0, limit);
}

export async function searchEntries(
  dataDir: string,
  query: string
): Promise<FileEntry[]> {
  if (!query.trim()) return [];
  return searchEntriesFiltered(dataDir, { query, limit: 200 });
}

export function listStarredPaths(db: Database.Database): string[] {
  const rows = db
    .prepare(`SELECT path FROM starred_items ORDER BY starred_at DESC`)
    .all() as Array<{ path: string }>;
  return rows.map((r) => r.path);
}

export function toggleStarred(db: Database.Database, relPath: string): boolean {
  const existing = db
    .prepare(`SELECT path FROM starred_items WHERE path = ?`)
    .get(relPath) as { path: string } | undefined;
  if (existing) {
    db.prepare(`DELETE FROM starred_items WHERE path = ?`).run(relPath);
    return false;
  }
  db.prepare(
    `INSERT INTO starred_items (path, starred_at) VALUES (?, ?)`
  ).run(relPath, Date.now());
  return true;
}

export async function listStarredEntries(
  dataDir: string,
  db: Database.Database
): Promise<FileEntry[]> {
  const paths = listStarredPaths(db);
  const results: FileEntry[] = [];
  for (const rel of paths) {
    try {
      const abs = resolveSafePath(dataDir, rel);
      const stat = await fs.promises.lstat(abs);
      if (stat.isSymbolicLink()) continue;
      const isDir = stat.isDirectory();
      const name = path.basename(abs);
      results.push({
        name,
        path: toRelPosix(dataDir, abs),
        isDir,
        size: isDir ? 0 : stat.size,
        updatedAt: stat.mtimeMs,
        mimeType: isDir ? null : guessMimeType(name),
      });
    } catch {
      // Skip missing or invalid paths
    }
  }
  return results;
}

export async function moveToTrash(
  dataDir: string,
  db: Database.Database,
  relPath: string
): Promise<TrashEntry> {
  const absSrc = resolveSafePath(dataDir, relPath);
  if (!fs.existsSync(absSrc) || absSrc === path.resolve(dataDir)) {
    throw new NotFoundError("Item tidak ditemukan");
  }

  const stat = await fs.promises.stat(absSrc);
  const isDir = stat.isDirectory();
  const size = await computeSizeRecursive(absSrc);
  const id = crypto.randomUUID();
  const trashDir = path.join(dataDir, ".storis-trash");
  await fs.promises.mkdir(trashDir, { recursive: true });
  const absTrash = path.join(trashDir, id);

  await fs.promises.rename(absSrc, absTrash);

  const entry: TrashEntry = {
    id,
    originalPath: toRelPosix(dataDir, absSrc),
    name: path.basename(absSrc),
    isDir,
    size,
    deletedAt: Date.now(),
  };

  db.prepare(
    `INSERT INTO trash_items (id, original_path, name, is_dir, size, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    entry.id,
    entry.originalPath,
    entry.name,
    entry.isDir ? 1 : 0,
    entry.size,
    entry.deletedAt
  );

  return entry;
}

export function listTrash(db: Database.Database): TrashEntry[] {
  const rows = db
    .prepare(
      `SELECT id, original_path, name, is_dir, size, deleted_at
       FROM trash_items ORDER BY deleted_at DESC`
    )
    .all() as Array<{
    id: string;
    original_path: string;
    name: string;
    is_dir: number;
    size: number;
    deleted_at: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    originalPath: r.original_path,
    name: r.name,
    isDir: r.is_dir === 1,
    size: r.size,
    deletedAt: r.deleted_at,
  }));
}

export async function restoreFromTrash(
  dataDir: string,
  db: Database.Database,
  trashId: string
): Promise<FileEntry> {
  const row = db
    .prepare(
      `SELECT id, original_path, name, is_dir, size, deleted_at
       FROM trash_items WHERE id = ?`
    )
    .get(trashId) as
    | {
        id: string;
        original_path: string;
        name: string;
        is_dir: number;
        size: number;
        deleted_at: number;
      }
    | undefined;

  if (!row) {
    throw new NotFoundError("Item di Trash tidak ditemukan");
  }

  const absTrash = path.join(dataDir, ".storis-trash", trashId);
  if (!fs.existsSync(absTrash)) {
    db.prepare(`DELETE FROM trash_items WHERE id = ?`).run(trashId);
    throw new NotFoundError("File fisik di Trash sudah tidak ada");
  }

  const absRestore = resolveSafePath(dataDir, row.original_path);
  if (fs.existsSync(absRestore)) {
    throw new ConflictError(
      `Tidak bisa memulihkan karena '${row.original_path}' sudah ada`
    );
  }

  await fs.promises.mkdir(path.dirname(absRestore), { recursive: true });
  await fs.promises.rename(absTrash, absRestore);
  db.prepare(`DELETE FROM trash_items WHERE id = ?`).run(trashId);

  const stat = await fs.promises.stat(absRestore);
  const isDir = stat.isDirectory();
  return {
    name: row.name,
    path: row.original_path,
    isDir,
    size: isDir ? 0 : stat.size,
    updatedAt: stat.mtimeMs,
    mimeType: isDir ? null : guessMimeType(row.name),
  };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function deleteTrashPermanently(
  dataDir: string,
  db: Database.Database,
  trashId?: string
): Promise<void> {
  const trashDir = path.resolve(dataDir, ".storis-trash");
  if (trashId !== undefined) {
    if (!UUID_RE.test(trashId)) {
      throw new Error("ID item Trash tidak valid");
    }
    const existing = db
      .prepare(`SELECT id FROM trash_items WHERE id = ?`)
      .get(trashId) as { id: string } | undefined;
    if (!existing) {
      throw new NotFoundError("Item di Trash tidak ditemukan");
    }
    const absTrash = path.resolve(trashDir, trashId);
    if (!absTrash.startsWith(trashDir + path.sep)) {
      throw new Error("Path Trash tidak valid");
    }
    await fs.promises.rm(absTrash, { recursive: true, force: true });
    db.prepare(`DELETE FROM trash_items WHERE id = ?`).run(trashId);
    return;
  }

  const all = listTrash(db);
  for (const item of all) {
    if (!UUID_RE.test(item.id)) continue;
    const absTrash = path.resolve(trashDir, item.id);
    if (absTrash.startsWith(trashDir + path.sep)) {
      await fs.promises.rm(absTrash, { recursive: true, force: true });
    }
  }
  db.prepare(`DELETE FROM trash_items`).run();
}
