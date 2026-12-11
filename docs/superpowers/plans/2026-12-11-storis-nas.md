# Storis NAS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membangun **Storis**, aplikasi web NAS pribadi bergaya Google Drive (Light Mode, Anti-Slop) untuk satu pemilik di jaringan lokal, dengan kuota disk otomatis maksimal 80%, chunked upload, preview/streaming media, Trash/Restore, serta import/export ZIP yang siap dikembangkan di laptop dan di-deploy ke server lewat Docker.

**Architecture:** Monolith TypeScript menggunakan Next.js (App Router, Node.js runtime, standalone output) dan Tailwind CSS. File pengguna disimpan langsung mengikuti struktur folder di `STORIS_DATA_DIR`, sementara konfigurasi auth, indeks pencarian, sesi upload, dan metadata Trash disimpan di SQLite (`STORIS_META_DIR/storis.db`). Seluruh I/O file besar (chunked upload, HTTP 206 Range streaming, dan streaming ZIP) menggunakan Node.js streams agar memori tetap ringan.

**Tech Stack:** Next.js 15/16 (App Router, TypeScript), Tailwind CSS, `better-sqlite3`, `archiver`, `yauzl`, `vitest`, Docker & Docker Compose.

**Spec:** `docs/superpowers/specs/2026-12-11-storis-nas-design.md`

## Global Constraints

- **Single-Owner & Local Network:** Hanya 1 akun pemilik (`STORIS_PASSWORD` / hash), tanpa registrasi user baru, tanpa akses/ekspos publik.
- **80% Disk Cap:** Kapasitas maksimal dihitung dari partisi `STORIS_DATA_DIR` menggunakan `fs.statfs` (`Math.floor(totalBytes * 0.80)`). Operasi tulis yang membuat penggunaan disk melampaui 80% ditolak (`507 Insufficient Storage`).
- **Direct Filesystem Storage:** File disimpan sesuai struktur folder asli di `STORIS_DATA_DIR`; hanya `.storis-tmp` dan `.storis-trash` yang disembunyikan.
- **Node.js Runtime:** Semua API file/streaming berjalan di Node.js runtime (`export const runtime = "nodejs"`), bukan Edge.
- **UI Light Mode & Anti-Slop:** Basis putih/abu-abu terang (`#FFFFFF` / `#F8FAFC`), 1 aksen biru (`#1A73E8`), warna status (hijau/amber/merah) hanya untuk bar kuota 80%, `tabular-nums`, tanpa gradient/glow/glassmorphism/emoji/data dummy, hit target `>= 44px`, dan drawer HP mendukung tombol `Escape`.
- **Docker Portability:** Mendukung `npm run dev` di laptop dengan `.env.local` dan deployment via `Dockerfile` standalone + `docker-compose.yml`.

## Review Focus

- **Path Traversal & Hidden Dir Access:** Input path `../`, symlink keluar `STORIS_DATA_DIR`, atau akses langsung ke `.storis-tmp` / `.storis-trash` lewat API file normal harus ditolak (`400`/`403`) — diuji di Task 2 & Task 4.
- **80% Quota Boundary & Concurrent Write:** Upload/ekstraksi ZIP yang menyentuh atau melewati `80%` kapasitas partisi harus ditolak sebelum/saat penulisan dengan `507` — diuji di Task 2, Task 5, & Task 6.
- **Malformed HTTP Range Header:** Header `Range` di luar ukuran file atau tidak valid pada streaming video/audio harus mengembalikan `416 Range Not Satisfiable` tanpa crash — diuji di Task 5.
- **Zip Slip & Corrupt Archive:** Entri ZIP dengan path `../../etc/passwd` atau arsip ZIP rusak saat import harus dibatalkan bersih tanpa menulis ke luar folder tujuan — diuji di Task 6.
- **Conflict & Trash Restore Collision:** Restore dari Trash atau upload/create folder ke nama yang sudah ada harus mengembalikan `409 Conflict` yang jelas tanpa menimpa file diam-diam — diuji di Task 4 & Task 5.

---

## File Structure

- `package.json`, `next.config.ts`, `tsconfig.json`, `vitest.config.ts`, `.env.example` — Konfigurasi project, standalone output, dan test runner.
- `src/lib/config.ts` — Pembacaan dan validasi environment variable (`STORIS_DATA_DIR`, `STORIS_META_DIR`, `STORIS_PASSWORD`, `STORIS_SESSION_SECRET`).
- `src/lib/db.ts` — Koneksi SQLite (`better-sqlite3`) dan inisialisasi skema (`trash_items`, `upload_sessions`, `file_index`).
- `src/lib/fs-guard.ts` — Validasi path aman di dalam `STORIS_DATA_DIR` dan filter direktori sistem tersembunyi.
- `src/lib/quota.ts` — Perhitungan kuota 80% berbasis `fs.statfs` dan pengecekan batas sebelum/saat operasi tulis.
- `src/lib/auth.ts` — Verifikasi password pemilik dan penandatanganan/verifikasi session cookie HMAC-SHA256.
- `src/middleware.ts` — Proteksi route halaman dan API (kecuali `/login` dan `/api/auth/login`).
- `src/lib/file-service.ts` — CRUD file/folder, pencarian, soft-delete ke `.storis-trash`, restore, dan hapus permanen.
- `src/lib/upload-service.ts` — Manajemen sesi chunked upload di `.storis-tmp` dan atomic rename ke folder tujuan.
- `src/lib/stream-service.ts` — Streaming file dan HTTP `206 Partial Content` Range serving.
- `src/lib/zip-service.ts` — Streaming ZIP export (`archiver`) dan safe ZIP extract (`yauzl` + Zip Slip & quota guard).
- `src/app/api/**` — Route handlers Next.js untuk auth, quota, files, search, trash, uploads, content, dan zip.
- `src/app/login/page.tsx`, `src/app/page.tsx`, `src/components/**` — Antarmuka Google Drive-style Light Mode (Anti-Slop).
- `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `README.md` — Packaging Docker dan panduan dev laptop -> server NAS.

---

### Task 1: Project Scaffolding, Config, & SQLite Database

**Files:**
- Create: `package.json`, `next.config.ts`, `tsconfig.json`, `vitest.config.ts`, `.env.example`, `.gitignore`
- Create: `src/lib/config.ts`, `src/lib/db.ts`
- Test: `tests/lib/config-db.test.ts`

**Interfaces:**
- Produces:
  - `getConfig(): StorisConfig` (`{ dataDir: string; metaDir: string; password: string; sessionSecret: string }`)
  - `getDb(metaDir?: string): Database.Database` (inisialisasi tabel `trash_items`, `upload_sessions`, `file_index`)

- [ ] **Step 1: Inisialisasi Git & scaffolding Next.js + dependencies**

Inisialisasi repository git dan buat project Next.js TypeScript + Tailwind CSS, lalu pasang `better-sqlite3`, `archiver`, `yauzl`, serta devDependencies (`vitest`, `@types/better-sqlite3`, `@types/archiver`, `@types/yauzl`). Pastikan `next.config.ts` mengatur `output: "standalone"`.

- [ ] **Step 2: Write the failing test**

```ts
// tests/lib/config-db.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";

describe("config and sqlite db", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "storis-t1-"));
    process.env.STORIS_DATA_DIR = path.join(tmpDir, "data");
    process.env.STORIS_META_DIR = path.join(tmpDir, "meta");
    process.env.STORIS_PASSWORD = "test-password";
    process.env.STORIS_SESSION_SECRET = "test-secret-32-chars-minimum-value";
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("loads resolved paths and ensures directories exist", () => {
    const cfg = getConfig();
    expect(fs.existsSync(cfg.dataDir)).toBe(true);
    expect(fs.existsSync(cfg.metaDir)).toBe(true);
  });

  it("initializes required sqlite tables", () => {
    const db = getDb(process.env.STORIS_META_DIR);
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all()
      .map((r: { name: string }) => r.name);
    expect(tables).toEqual(
      expect.arrayContaining(["trash_items", "upload_sessions", "file_index"])
    );
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run tests/lib/config-db.test.ts`
Expected: FAIL with module not found (`@/lib/config` / `@/lib/db`)

- [ ] **Step 4: Implement `getConfig` in `src/lib/config.ts` and `getDb` in `src/lib/db.ts`**

`getConfig()` membaca env var, melempar error jelas jika `STORIS_PASSWORD` atau `STORIS_SESSION_SECRET` kosong, membuat `dataDir`, `metaDir`, `.storis-tmp`, dan `.storis-trash` bila belum ada. `getDb()` membuka `storis.db` dengan WAL mode dan membuat tabel `trash_items`, `upload_sessions`, `file_index`.

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/lib/config-db.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add .
git commit -m "chore: scaffold Next.js project with config and SQLite schema"
```

---

### Task 2: Path Guard & 80% Disk Quota Engine

**Files:**
- Create: `src/lib/fs-guard.ts`, `src/lib/quota.ts`
- Test: `tests/lib/fs-guard-quota.test.ts`

**Interfaces:**
- Consumes: `getConfig()` dari `src/lib/config.ts`
- Produces:
  - `resolveSafePath(dataDir: string, relativePath: string): string` (throws `PathGuardError` on traversal/hidden dir)
  - `isHiddenSystemEntry(name: string): boolean`
  - `getStorageQuota(dataDir: string): Promise<{ totalBytes: number; usedBytes: number; freeBytes: number; maxAllowedBytes: number; remainingQuotaBytes: number; usagePercentOfTotal: number }>`
  - `assertQuotaAvailable(dataDir: string, incomingBytes: number): Promise<void>` (throws `QuotaExceededError` if `incomingBytes > remainingQuotaBytes`)

- [ ] **Step 1: Write the failing test**

```ts
// tests/lib/fs-guard-quota.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { resolveSafePath, PathGuardError } from "@/lib/fs-guard";
import { getStorageQuota, assertQuotaAvailable, QuotaExceededError } from "@/lib/quota";

describe("fs-guard and 80% quota engine", () => {
  let dataDir: string;

  beforeEach(() => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "storis-t2-"));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(dataDir, { recursive: true, force: true });
  });

  it("blocks path traversal and hidden system directories", () => {
    expect(() => resolveSafePath(dataDir, "../secret")).toThrow(PathGuardError);
    expect(() => resolveSafePath(dataDir, ".storis-tmp/abc")).toThrow(PathGuardError);
    expect(() => resolveSafePath(dataDir, ".storis-trash/xyz")).toThrow(PathGuardError);
    expect(resolveSafePath(dataDir, "photos/2026")).toBe(path.join(dataDir, "photos/2026"));
  });

  it("calculates 80% cap and rejects writes exceeding remaining quota", async () => {
    vi.spyOn(fs.promises, "statfs").mockResolvedValue({
      bsize: 1024,
      blocks: 1000, // 1,024,000 bytes total -> 80% = 819,200
      bfree: 300,   // used = 700 * 1024 = 716,800 -> remaining = 102,400
      bavail: 300,
      files: 0,
      ffree: 0,
      type: 0,
    });

    const quota = await getStorageQuota(dataDir);
    expect(quota.maxAllowedBytes).toBe(819200);
    expect(quota.remainingQuotaBytes).toBe(102400);

    await expect(assertQuotaAvailable(dataDir, 102400)).resolves.toBeUndefined();
    await expect(assertQuotaAvailable(dataDir, 102401)).rejects.toThrow(QuotaExceededError);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/fs-guard-quota.test.ts`
Expected: FAIL with module not found

- [ ] **Step 3: Implement `src/lib/fs-guard.ts` and `src/lib/quota.ts`**

`resolveSafePath` menormalisasi path relatif, menolak segmen `..`, `.storis-tmp`, `.storis-trash`, serta memverifikasi `realpath` (untuk komponen yang sudah ada) agar tidak keluar lewat symlink. `getStorageQuota` memanggil `fs.promises.statfs(dataDir)` dan menghitung batas tepat 80%.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/fs-guard-quota.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/fs-guard.ts src/lib/quota.ts tests/lib/fs-guard-quota.test.ts
git commit -m "feat: add path traversal guard and 80% disk quota engine"
```

---

### Task 3: Single-Owner Auth & Session Middleware

**Files:**
- Create: `src/lib/auth.ts`, `src/middleware.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/auth/logout/route.ts`, `src/app/login/page.tsx`
- Test: `tests/lib/auth.test.ts`

**Interfaces:**
- Consumes: `getConfig()` dari `src/lib/config.ts`
- Produces:
  - `verifyPassword(input: string, expected: string): boolean` (constant-time `crypto.timingSafeEqual`)
  - `createSessionToken(secret: string, ttlSeconds?: number): string`
  - `verifySessionToken(token: string, secret: string): boolean`
  - `SESSION_COOKIE_NAME = "storis_session"`

- [ ] **Step 1: Write the failing test**

```ts
// tests/lib/auth.test.ts
import { describe, it, expect } from "vitest";
import { verifyPassword, createSessionToken, verifySessionToken } from "@/lib/auth";

describe("single-owner auth", () => {
  const secret = "super-secret-key-for-storis-session";

  it("verifies password using constant-time comparison", () => {
    expect(verifyPassword("my-pass", "my-pass")).toBe(true);
    expect(verifyPassword("wrong", "my-pass")).toBe(false);
  });

  it("creates and validates signed session tokens and rejects tampered/expired tokens", () => {
    const token = createSessionToken(secret, 3600);
    expect(verifySessionToken(token, secret)).toBe(true);
    expect(verifySessionToken(token + "x", secret)).toBe(false);

    const expired = createSessionToken(secret, -10);
    expect(verifySessionToken(expired, secret)).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/auth.test.ts`
Expected: FAIL with module not found

- [ ] **Step 3: Implement `src/lib/auth.ts`, `src/middleware.ts`, auth API routes, and `/login` page**

`src/middleware.ts` mengizinkan `/login` dan `/api/auth/login`, mengembalikan `401` untuk `/api/*` tanpa cookie valid, dan redirect ke `/login` untuk halaman UI. Halaman `/login` memakai Light Mode bersih (Anti-Slop: form password tunggal tanpa ilustrasi/dekorasi).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/auth.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/auth.ts src/middleware.ts src/app/api/auth src/app/login tests/lib/auth.test.ts
git commit -m "feat: add single-owner authentication, session middleware, and login page"
```

---

### Task 4: File & Folder CRUD, Search, & Trash (Soft Delete / Restore)

**Files:**
- Create: `src/lib/file-service.ts`, `src/app/api/files/route.ts`, `src/app/api/files/search/route.ts`, `src/app/api/trash/route.ts`, `src/app/api/quota/route.ts`
- Test: `tests/lib/file-service.test.ts`

**Interfaces:**
- Consumes: `resolveSafePath`, `isHiddenSystemEntry` (`fs-guard.ts`), `getDb` (`db.ts`), `getStorageQuota` (`quota.ts`)
- Produces:
  - `listDirectory(dataDir: string, relPath: string): Promise<FileEntry[]>`
  - `createFolder(dataDir: string, relPath: string, name: string): Promise<FileEntry>`
  - `renameOrMoveEntry(dataDir: string, sourceRel: string, targetRel: string): Promise<FileEntry>`
  - `searchEntries(dataDir: string, query: string): Promise<FileEntry[]>`
  - `moveToTrash(dataDir: string, db: Database.Database, relPath: string): Promise<TrashEntry>`
  - `listTrash(db: Database.Database): TrashEntry[]`
  - `restoreFromTrash(dataDir: string, db: Database.Database, trashId: string): Promise<FileEntry>`
  - `deleteTrashPermanently(dataDir: string, db: Database.Database, trashId?: string): Promise<void>`

- [ ] **Step 1: Write the failing test**

```ts
// tests/lib/file-service.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getDb } from "@/lib/db";
import {
  listDirectory,
  createFolder,
  moveToTrash,
  restoreFromTrash,
  deleteTrashPermanently,
  ConflictError,
} from "@/lib/file-service";

describe("file service and trash lifecycle", () => {
  let root: string;
  let dataDir: string;
  let metaDir: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "storis-t4-"));
    dataDir = path.join(root, "data");
    metaDir = path.join(root, "meta");
    fs.mkdirSync(path.join(dataDir, ".storis-trash"), { recursive: true });
    fs.mkdirSync(path.join(dataDir, ".storis-tmp"), { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("creates folders, hides system dirs, moves to trash, and restores without overwriting conflicts", async () => {
    const db = getDb(metaDir);
    await createFolder(dataDir, "", "Dokumen");
    fs.writeFileSync(path.join(dataDir, "Dokumen/note.txt"), "hello");

    const entries = await listDirectory(dataDir, "");
    expect(entries.map((e) => e.name)).toEqual(["Dokumen"]);

    const trashed = await moveToTrash(dataDir, db, "Dokumen/note.txt");
    expect(fs.existsSync(path.join(dataDir, "Dokumen/note.txt"))).toBe(false);

    // Create collision before restore -> must throw ConflictError
    fs.writeFileSync(path.join(dataDir, "Dokumen/note.txt"), "new-content");
    await expect(restoreFromTrash(dataDir, db, trashed.id)).rejects.toThrow(ConflictError);

    // Remove collision -> restore succeeds
    fs.unlinkSync(path.join(dataDir, "Dokumen/note.txt"));
    await restoreFromTrash(dataDir, db, trashed.id);
    expect(fs.readFileSync(path.join(dataDir, "Dokumen/note.txt"), "utf8")).toBe("hello");

    const trashed2 = await moveToTrash(dataDir, db, "Dokumen/note.txt");
    await deleteTrashPermanently(dataDir, db, trashed2.id);
    expect(fs.existsSync(path.join(dataDir, ".storis-trash", trashed2.id))).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/file-service.test.ts`
Expected: FAIL with module not found

- [ ] **Step 3: Implement `src/lib/file-service.ts` and API routes**

Implementasikan seluruh operasi CRUD, pencarian rekursif di `STORIS_DATA_DIR` (melewati `.storis-tmp` dan `.storis-trash`), soft-delete ke `.storis-trash/<trashId>`, restore dengan cek `ConflictError` (`409`), dan route handlers di `/api/files`, `/api/files/search`, `/api/trash`, serta `/api/quota`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/file-service.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/file-service.ts src/app/api/files src/app/api/trash src/app/api/quota tests/lib/file-service.test.ts
git commit -m "feat: add file/folder CRUD, search, and Trash/Restore lifecycle"
```

---

### Task 5: Chunked Upload Engine & HTTP 206 Media Streaming

**Files:**
- Create: `src/lib/upload-service.ts`, `src/lib/stream-service.ts`, `src/app/api/uploads/route.ts`, `src/app/api/uploads/[uploadId]/route.ts`, `src/app/api/files/content/route.ts`
- Test: `tests/lib/upload-stream.test.ts`

**Interfaces:**
- Consumes: `resolveSafePath` (`fs-guard.ts`), `assertQuotaAvailable`, `QuotaExceededError` (`quota.ts`), `getDb` (`db.ts`)
- Produces:
  - `initUpload(dataDir: string, db: Database.Database, params: { targetDir: string; fileName: string; totalSize: number; overwrite?: boolean }): Promise<{ uploadId: string }>`
  - `appendChunk(dataDir: string, db: Database.Database, uploadId: string, chunkIndex: number, data: Buffer): Promise<{ receivedBytes: number }>`
  - `finalizeUpload(dataDir: string, db: Database.Database, uploadId: string): Promise<{ path: string; size: number }>`
  - `parseRangeHeader(rangeHeader: string | null, fileSize: number): { start: number; end: number } | "invalid" | null`
  - `serveFileResponse(filePath: string, rangeHeader: string | null, download?: boolean): Promise<Response>`

- [ ] **Step 1: Write the failing test**

```ts
// tests/lib/upload-stream.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getDb } from "@/lib/db";
import { initUpload, appendChunk, finalizeUpload } from "@/lib/upload-service";
import { parseRangeHeader, serveFileResponse } from "@/lib/stream-service";

describe("chunked upload and HTTP 206 streaming", () => {
  let root: string;
  let dataDir: string;
  let metaDir: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "storis-t5-"));
    dataDir = path.join(root, "data");
    metaDir = path.join(root, "meta");
    fs.mkdirSync(path.join(dataDir, ".storis-tmp"), { recursive: true });
    vi.spyOn(fs.promises, "statfs").mockResolvedValue({
      bsize: 1024,
      blocks: 100000,
      bfree: 90000,
      bavail: 90000,
      files: 0,
      ffree: 0,
      type: 0,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("reassembles chunks atomically into target path", async () => {
    const db = getDb(metaDir);
    const { uploadId } = await initUpload(dataDir, db, {
      targetDir: "",
      fileName: "video.mp4",
      totalSize: 10,
    });
    await appendChunk(dataDir, db, uploadId, 0, Buffer.from("hello"));
    await appendChunk(dataDir, db, uploadId, 1, Buffer.from("world"));
    const result = await finalizeUpload(dataDir, db, uploadId);
    expect(fs.readFileSync(path.join(dataDir, result.path), "utf8")).toBe("helloworld");
  });

  it("parses valid ranges and returns 416 for invalid ranges", async () => {
    expect(parseRangeHeader("bytes=0-4", 10)).toEqual({ start: 0, end: 4 });
    expect(parseRangeHeader("bytes=99-120", 10)).toBe("invalid");

    const samplePath = path.join(dataDir, "sample.mp4");
    fs.writeFileSync(samplePath, "0123456789");

    const res206 = await serveFileResponse(samplePath, "bytes=2-5");
    expect(res206.status).toBe(206);
    expect(await res206.text()).toBe("2345");

    const res416 = await serveFileResponse(samplePath, "bytes=50-60");
    expect(res416.status).toBe(416);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/upload-stream.test.ts`
Expected: FAIL with module not found

- [ ] **Step 3: Implement `src/lib/upload-service.ts`, `src/lib/stream-service.ts`, and API routes**

`initUpload` memeriksa `assertQuotaAvailable(dataDir, totalSize)` dan konflik nama (kecuali `overwrite: true`). `appendChunk` menulis ke `.storis-tmp/<uploadId>`. `finalizeUpload` melakukan atomic `rename`. `serveFileResponse` mengembalikan `206 Partial Content` dengan `Accept-Ranges: bytes` dan `X-Content-Type-Options: nosniff`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/upload-stream.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/upload-service.ts src/lib/stream-service.ts src/app/api/uploads src/app/api/files/content tests/lib/upload-stream.test.ts
git commit -m "feat: add chunked upload engine and HTTP 206 media streaming"
```

---

### Task 6: Streaming ZIP Export & Safe ZIP Import/Extract

**Files:**
- Create: `src/lib/zip-service.ts`, `src/app/api/zip/export/route.ts`, `src/app/api/zip/import/route.ts`
- Test: `tests/lib/zip-service.test.ts`

**Interfaces:**
- Consumes: `resolveSafePath`, `isHiddenSystemEntry` (`fs-guard.ts`), `assertQuotaAvailable` (`quota.ts`)
- Produces:
  - `createZipStreamResponse(dataDir: string, relPaths: string[], archiveName?: string): Promise<Response>`
  - `extractZipSafe(dataDir: string, zipFilePath: string, targetRelDir: string): Promise<{ extractedCount: number }>` (throws `ZipSlipError` atau `QuotaExceededError`)

- [ ] **Step 1: Write the failing test**

```ts
// tests/lib/zip-service.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import archiver from "archiver";
import { createZipStreamResponse, extractZipSafe, ZipSlipError } from "@/lib/zip-service";

describe("streaming zip export and safe extract", () => {
  let root: string;
  let dataDir: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "storis-t6-"));
    dataDir = path.join(root, "data");
    fs.mkdirSync(path.join(dataDir, "docs"), { recursive: true });
    fs.writeFileSync(path.join(dataDir, "docs/a.txt"), "alpha");
    vi.spyOn(fs.promises, "statfs").mockResolvedValue({
      bsize: 1024,
      blocks: 100000,
      bfree: 90000,
      bavail: 90000,
      files: 0,
      ffree: 0,
      type: 0,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("streams zip export and extracts safely into target directory", async () => {
    const res = await createZipStreamResponse(dataDir, ["docs"], "export.zip");
    expect(res.status).toBe(200);
    const zipBuf = Buffer.from(await res.arrayBuffer());
    const zipPath = path.join(root, "export.zip");
    fs.writeFileSync(zipPath, zipBuf);

    const out = await extractZipSafe(dataDir, zipPath, "restored");
    expect(out.extractedCount).toBeGreaterThanOrEqual(1);
    expect(fs.readFileSync(path.join(dataDir, "restored/docs/a.txt"), "utf8")).toBe("alpha");
  });

  it("rejects zip slip traversal entries", async () => {
    const evilZip = path.join(root, "evil.zip");
    await new Promise<void>((resolve, reject) => {
      const output = fs.createWriteStream(evilZip);
      const archive = archiver("zip");
      output.on("close", resolve);
      archive.on("error", reject);
      archive.pipe(output);
      archive.append("pwned", { name: "../../evil.txt" });
      archive.finalize();
    });

    await expect(extractZipSafe(dataDir, evilZip, "docs")).rejects.toThrow(ZipSlipError);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/zip-service.test.ts`
Expected: FAIL with module not found

- [ ] **Step 3: Implement `src/lib/zip-service.ts` and ZIP API routes**

`createZipStreamResponse` mengalirkan output `archiver("zip")` melalui `PassThrough` -> `Readable.toWeb()` langsung ke `Response`. `extractZipSafe` membaca entri dengan `yauzl`, memverifikasi total uncompressed size terhadap `assertQuotaAvailable`, dan menolak entri yang keluar dari `targetDir` (`ZipSlipError`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/zip-service.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/zip-service.ts src/app/api/zip tests/lib/zip-service.test.ts
git commit -m "feat: add streaming ZIP export and Zip-Slip-safe ZIP import"
```

---

### Task 7: Google Drive-Style Light Mode UI (Anti-Slop)

**Files:**
- Create: `src/components/TopBar.tsx`, `src/components/Sidebar.tsx`, `src/components/StorageWidget.tsx`, `src/components/FileWorkspace.tsx`, `src/components/UploadProgress.tsx`, `src/components/PreviewModal.tsx`, `src/components/TrashView.tsx`
- Modify: `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`

**Interfaces:**
- Consumes: API endpoints (`/api/files`, `/api/files/search`, `/api/files/content`, `/api/trash`, `/api/quota`, `/api/uploads`, `/api/zip/export`, `/api/zip/import`, `/api/auth/logout`)

- [ ] **Step 1: Implement Light Mode theme tokens & layout shell (`layout.tsx`, `TopBar`, `Sidebar`, `StorageWidget`)**

Terapkan basis netral `#FFFFFF` / `#F8FAFC`, border `#E2E8F0`, teks `#0F172A`, **1 aksen biru** (`#1A73E8`), `tabular-nums`, dan bar kuota 80% dengan warna status nyata (`#10B981` / `#F59E0B` / `#F43F5E`). Pastikan drawer HP dapat dibuka/tutup lewat tombol dan `Escape`, dengan hit target `>= 44px`.

- [ ] **Step 2: Implement `FileWorkspace`, `TrashView`, `UploadProgress`, & `PreviewModal`**

Implementasikan toggle **Grid / List**, breadcrumb navigasi, menu `+ Baru` (Upload File, Upload/Extract ZIP, Buat Folder), multi-select (Download ZIP, Pindah, Hapus ke Trash), empty state jujur (tanpa dummy data), panel progress chunked upload mengambang, dan modal preview (foto asli `loading="lazy"`, video HTTP Range dengan fallback Download jika codec tidak didukung, PDF iframe, serta teks).

- [ ] **Step 3: Verify TypeScript & Next.js build**

Run: `npm run build`
Expected: Build succeeds cleanly with zero TypeScript errors.

- [ ] **Step 4: Commit**

```bash
git add src/app src/components
git commit -m "feat: implement simple Google Drive-style Light Mode UI (anti-slop)"
```

---

### Task 8: Dockerization, Documentation, & Full Verification

**Files:**
- Create: `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `README.md`

- [ ] **Step 1: Create multi-stage `Dockerfile`, `docker-compose.yml`, `.dockerignore`, and `README.md`**

`Dockerfile` menggunakan `node:24-slim` (atau multi-stage `deps` -> `builder` -> `runner` dengan `python3 make g++` hanya di `builder` untuk `better-sqlite3`), menjalankan `server.js` standalone. `docker-compose.yml` memetakan `./dev-storage:/data` dan `./dev-meta:/meta` serta env var dari `.env`. `README.md` mendokumentasikan cara dev di laptop (`npm run dev` / `docker compose up`) dan cara deploy ke server NAS.

- [ ] **Step 2: Run full test suite and production build**

Run: `npx vitest run && npm run build`
Expected: All tests PASS and `npm run build` succeeds.

- [ ] **Step 3: Verify Docker image builds cleanly**

Run: `docker compose build`
Expected: Image `storis` builds without errors.

- [ ] **Step 4: Commit**

```bash
git add Dockerfile docker-compose.yml .dockerignore README.md
git commit -m "chore: add Docker configuration and laptop-to-NAS deployment docs"
```
