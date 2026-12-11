# Storis NAS Phase 2 (Productivity, Media, Server Health, & WebDAV/Share) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menambahkan seluruh paket fitur lanjutan Storis (Group 1–4): Upload Folder & Duplicate, In-Browser Text Editor & Trash Auto-Purge, Lightbox Next/Prev & SHA-256 Duplicate Finder, Server Health / Storage Breakdown / Activity Log, serta Temporary Local Share Links & WebDAV Endpoint.

**Architecture:** Tetap mempertahankan arsitektur monolith Next.js App Router (Node.js runtime) + SQLite (`STORIS_META_DIR/storis.db`) + direct filesystem (`STORIS_DATA_DIR`). Seluruh operasi tulis baru (duplikat, edit teks, WebDAV `PUT`/`MKCOL`) wajib melewati `resolveSafePath` dan `assertQuotaAvailable(dataDir, bytes, getQuotaPercent(db))`. Fitur akses eksternal lokal (Share Link & WebDAV) dilindungi token/PIN atau HTTP Basic Auth pemilik tanpa membuka akses tanpa izin.

**Tech Stack:** Next.js 15 (App Router, TypeScript), Tailwind CSS, `better-sqlite3`, Node.js `node:crypto` & `node:os`, `vitest`.

**Spec:** `docs/superpowers/specs/2026-12-11-storis-nas-design.md`

## Global Constraints

- **Single-Owner & Local Network:** Tetap menggunakan akun pemilik tunggal (`STORIS_PASSWORD` / `password_hash` di SQLite); Share Link hanya berlaku sementara dengan token acak (+ opsional PIN) dan WebDAV memakai HTTP Basic Auth pemilik.
- **Configurable Quota Cap (1–100%):** Semua penulisan baru (duplicate, save text, WebDAV `PUT`) wajib memanggil `assertQuotaAvailable` dengan `getQuotaPercent(db)`.
- **Path Guard:** Seluruh path dari UI, Share Link, dan WebDAV wajib melewati `resolveSafePath` (blokir `..`, `.storis-tmp`, `.storis-trash`, dan symlink keluar root).
- **UI Light Mode & Anti-Slop:** Kanvas `#FFFFFF` di atas chrome `#F7F9FC`, aksen tunggal `#0B57D0` / `#C2E7FF`, tanpa data dummy/statistik palsu, komponen modal `z-[100]`, dan mendukung `EN / ID` di `src/lib/i18n.ts`.

## Review Focus

- **WebDAV Auth & Path Traversal:** Request WebDAV tanpa `Authorization: Basic` valid harus mengembalikan `401` dengan `WWW-Authenticate: Basic realm="Storis"`, dan path WebDAV seperti `/api/webdav/../.storis-trash` harus ditolak (`403`).
- **Share Link Expiry & PIN Brute/Bypass:** Token kedaluwarsa harus mengembalikan `410 Gone`, dan link ber-PIN harus menolak request tanpa PIN valid (`401`/`403`) sebelum men-stream file.
- **Duplicate Finder Memory & Symlinks:** Hashing SHA-256 wajib menggunakan stream (`fs.createReadStream`) hanya untuk file yang ukurannya sama, serta melewati symlink dan direktori sistem tersembunyi.
- **In-Browser Text Save Quota & Traversal:** Menyimpan file teks yang lebih besar dari sisa kuota harus ditolak (`507`), dan path target tetap divalidasi `resolveSafePath`.
- **Self-Duplicate Collision:** `duplicateEntry` pada folder ke dalam dirinya sendiri atau nama duplikat berulang (`file - Copy.txt`, `file - Copy (2).txt`) tidak boleh menimpa file yang sudah ada atau masuk loop tak terbatas.

---

## File Structure

- `src/lib/db.ts` — Tambah tabel `activity_logs` dan `share_links`.
- `src/lib/file-service.ts` — Tambah `duplicateEntry`, `saveTextFile`, `findDuplicateFiles`, `getStorageBreakdown`.
- `src/lib/settings-service.ts` — Tambah `getTrashRetentionDays`, `setTrashRetentionDays`, `purgeExpiredTrash`.
- `src/lib/server-status.ts` — `getServerHealth()`, `logActivity()`, `listActivityLogs()`.
- `src/lib/share-service.ts` — `createShareLink`, `getShareLinkInfo`, `verifyShareLinkPin`, `listShareLinks`, `revokeShareLink`.
- `src/lib/webdav-service.ts` — Handler WebDAV (`PROPFIND`, `GET`, `HEAD`, `PUT`, `MKCOL`, `DELETE`, `MOVE`) dengan Basic Auth.
- `src/app/api/files/duplicate/route.ts`, `src/app/api/files/duplicates/route.ts`, `src/app/api/files/content/route.ts` (`PUT`), `src/app/api/server/status/route.ts`, `src/app/api/share/route.ts`, `src/app/api/share/[token]/route.ts`, `src/app/api/webdav/[[...path]]/route.ts`, `src/app/share/[token]/page.tsx`.
- `src/components/PreviewModal.tsx`, `src/components/SettingsModal.tsx`, `src/components/ServerStatusModal.tsx`, `src/components/ShareDialog.tsx`, `src/components/DuplicatesModal.tsx`, `src/components/Sidebar.tsx`, `src/components/FileWorkspace.tsx`, `src/app/page.tsx`, `src/lib/i18n.ts`.

---

### Task 1: Folder Upload (`webkitdirectory`) & Duplicate File/Folder

**Files:**
- Modify: `src/lib/file-service.ts`, `src/components/Sidebar.tsx`, `src/components/FileWorkspace.tsx`, `src/app/page.tsx`, `src/lib/i18n.ts`
- Create: `src/app/api/files/duplicate/route.ts`
- Test: `tests/lib/file-service.test.ts`

**Interfaces:**
- Consumes: `resolveSafePath` (`fs-guard.ts`), `assertQuotaAvailable` (`quota.ts`), `getQuotaPercent` (`settings-service.ts`)
- Produces: `duplicateEntry(dataDir: string, relPath: string, maxPercent?: number): Promise<FileEntry>`

- [ ] **Step 1: Write the failing test**

Tambahkan test di `tests/lib/file-service.test.ts`:

```ts
it("duplicates files and folders with unique copy names and respects quota", async () => {
  await createFolder(dataDir, "", "Work");
  fs.writeFileSync(path.join(dataDir, "Work/spec.txt"), "abc");

  const { duplicateEntry } = await import("@/lib/file-service");
  const copy1 = await duplicateEntry(dataDir, "Work/spec.txt");
  expect(copy1.name).toBe("spec - Copy.txt");
  expect(fs.readFileSync(path.join(dataDir, copy1.path), "utf8")).toBe("abc");

  const copy2 = await duplicateEntry(dataDir, "Work/spec.txt");
  expect(copy2.name).toBe("spec - Copy (2).txt");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/file-service.test.ts`
Expected: FAIL (`duplicateEntry is not a function`)

- [ ] **Step 3: Implement `duplicateEntry`, `/api/files/duplicate`, and UI (`Upload folder` + `Duplicate` menu)**

`duplicateEntry` menghitung ukuran sumber (`computeSizeRecursive`), memanggil `assertQuotaAvailable`, mencari nama unik (`<stem> - Copy<ext>` / `<stem> - Copy (N)<ext>`), lalu menyalin via `fs.promises.cp`. Di UI, tambah `<input webkitdirectory>` pada `+ New -> Upload folder` yang membuat subfolder lewat `/api/files` dan mengupload tiap file via chunked upload, serta menu `Duplicate` di `⋮`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/file-service.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/ tests/
git commit -m "feat: add folder upload (webkitdirectory) and file/folder duplicate"
```

---

### Task 2: In-Browser Text Editor, New Text File, & Trash Auto-Purge

**Files:**
- Modify: `src/lib/file-service.ts`, `src/lib/settings-service.ts`, `src/app/api/files/content/route.ts`, `src/app/api/settings/route.ts`, `src/app/api/trash/route.ts`
- Modify: `src/components/PreviewModal.tsx`, `src/components/SettingsModal.tsx`, `src/components/Sidebar.tsx`, `src/app/page.tsx`, `src/lib/i18n.ts`
- Test: `tests/lib/settings-service.test.ts`

**Interfaces:**
- Produces:
  - `saveTextFile(dataDir: string, relPath: string, content: string, maxPercent?: number): Promise<FileEntry>`
  - `getTrashRetentionDays(db: Database.Database): number` (`0` | `7` | `14` | `30` | `90`)
  - `setTrashRetentionDays(db: Database.Database, days: number): number`
  - `purgeExpiredTrash(dataDir: string, db: Database.Database, retentionDays: number): Promise<number>`

- [ ] **Step 1: Write the failing test**

Tambahkan test di `tests/lib/settings-service.test.ts`:

```ts
it("purges expired trash items when retentionDays > 0", async () => {
  const db = getDb(metaDir);
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "storis-purge-"));
  try {
    fs.mkdirSync(path.join(dataDir, ".storis-trash"), { recursive: true });
    fs.writeFileSync(path.join(dataDir, "old.txt"), "old");
    const { moveToTrash } = await import("@/lib/file-service");
    const item = await moveToTrash(dataDir, db, "old.txt");
    db.prepare(`UPDATE trash_items SET deleted_at = ? WHERE id = ?`).run(
      Date.now() - 10 * 24 * 60 * 60 * 1000,
      item.id
    );
    const { purgeExpiredTrash } = await import("@/lib/settings-service");
    const purged = await purgeExpiredTrash(dataDir, db, 7);
    expect(purged).toBe(1);
    expect(fs.existsSync(path.join(dataDir, ".storis-trash", item.id))).toBe(false);
  } finally {
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/settings-service.test.ts`
Expected: FAIL (`purgeExpiredTrash is not a function`)

- [ ] **Step 3: Implement `saveTextFile`, Trash retention settings, `PUT /api/files/content`, & Editor UI**

Tambahkan `PUT /api/files/content` (validasi path & kuota delta), mode Edit/Save di `PreviewModal` untuk file teks/kode, opsi `+ New -> New text file`, dan dropdown retensi Trash di `SettingsModal`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/settings-service.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/ tests/
git commit -m "feat: add in-browser text editor, new text file, and Trash auto-purge retention"
```

---

### Task 3: Lightbox Next/Prev Navigation & SHA-256 Duplicate Finder

**Files:**
- Modify: `src/lib/file-service.ts`, `src/components/PreviewModal.tsx`, `src/components/Sidebar.tsx`, `src/app/page.tsx`, `src/lib/i18n.ts`
- Create: `src/app/api/files/duplicates/route.ts`, `src/components/DuplicatesModal.tsx`
- Test: `tests/lib/file-service.test.ts`

**Interfaces:**
- Produces: `findDuplicateFiles(dataDir: string): Promise<Array<{ hash: string; size: number; entries: FileEntry[] }>>`

- [ ] **Step 1: Write the failing test**

Tambahkan test di `tests/lib/file-service.test.ts`:

```ts
it("finds identical duplicate files by size and SHA-256 stream hash", async () => {
  fs.writeFileSync(path.join(dataDir, "a.txt"), "same-content");
  await createFolder(dataDir, "", "Sub");
  fs.writeFileSync(path.join(dataDir, "Sub/b.txt"), "same-content");
  fs.writeFileSync(path.join(dataDir, "unique.txt"), "different-content");

  const { findDuplicateFiles } = await import("@/lib/file-service");
  const groups = await findDuplicateFiles(dataDir);
  expect(groups).toHaveLength(1);
  expect(groups[0].entries.map((e) => e.path).sort()).toEqual(["Sub/b.txt", "a.txt"]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/file-service.test.ts`
Expected: FAIL (`findDuplicateFiles is not a function`)

- [ ] **Step 3: Implement `findDuplicateFiles`, `/api/files/duplicates`, `DuplicatesModal`, & PreviewModal Next/Prev**

`findDuplicateFiles` mengelompokkan file non-kosong berdasarkan ukuran, lalu menghitung SHA-256 via stream hanya untuk ukuran yang punya >= 2 kandidat. `PreviewModal` mendukung `onPrev` / `onNext` + tombol panah keyboard `ArrowLeft` / `ArrowRight`. `DuplicatesModal` dapat dibuka dari Sidebar untuk melihat & menghapus duplikat ke Trash.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/file-service.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/ tests/
git commit -m "feat: add PreviewModal Next/Prev navigation and SHA-256 duplicate finder"
```

---

### Task 4: Server Health, Storage Breakdown, & Activity Audit Log

**Files:**
- Modify: `src/lib/db.ts`, `src/lib/file-service.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/files/route.ts`, `src/app/api/trash/route.ts`, `src/app/api/settings/route.ts`, `src/components/Sidebar.tsx`, `src/app/page.tsx`, `src/lib/i18n.ts`
- Create: `src/lib/server-status.ts`, `src/app/api/server/status/route.ts`, `src/components/ServerStatusModal.tsx`
- Test: `tests/lib/server-status.test.ts`

**Interfaces:**
- Produces:
  - `getStorageBreakdown(dataDir: string): Promise<{ categories: Record<string, number>; trashBytes: number }>`
  - `getServerHealth(): { hostname: string; platform: string; uptimeSeconds: number; loadAvg: number[]; totalMemBytes: number; freeMemBytes: number }`
  - `logActivity(db: Database.Database, action: string, target: string, detail?: string): void`
  - `listActivityLogs(db: Database.Database, limit?: number): ActivityLogEntry[]`

- [ ] **Step 1: Write the failing test**

```ts
// tests/lib/server-status.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getDb } from "@/lib/db";
import { getServerHealth, logActivity, listActivityLogs } from "@/lib/server-status";

describe("server health and activity log", () => {
  let metaDir: string;
  beforeEach(() => {
    metaDir = fs.mkdtempSync(path.join(os.tmpdir(), "storis-status-"));
  });
  afterEach(() => {
    fs.rmSync(metaDir, { recursive: true, force: true });
  });

  it("returns host metrics and records/reads activity logs", () => {
    const health = getServerHealth();
    expect(health.totalMemBytes).toBeGreaterThan(0);

    const db = getDb(metaDir);
    logActivity(db, "upload", "video.mp4", "10 MB");
    const logs = listActivityLogs(db, 10);
    expect(logs).toHaveLength(1);
    expect(logs[0].action).toBe("upload");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/server-status.test.ts`
Expected: FAIL (module not found)

- [ ] **Step 3: Implement `server-status.ts`, `getStorageBreakdown`, `/api/server/status`, and `ServerStatusModal`**

Catat event nyata (login, create folder, move/rename, trash, restore, settings update) ke `activity_logs`, tampilkan metrik host (`os.loadavg`, `os.totalmem`, `os.freemem`, `os.uptime`), breakdown kategori file, dan tabel log terbaru di `ServerStatusModal`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/server-status.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/ tests/
git commit -m "feat: add Server Health monitor, storage breakdown, and SQLite activity log"
```

---

### Task 5: Temporary Local Share Links & WebDAV Endpoint

**Files:**
- Modify: `src/lib/db.ts`, `src/middleware.ts`, `src/components/FileWorkspace.tsx`, `src/components/SettingsModal.tsx`, `src/app/page.tsx`, `src/lib/i18n.ts`
- Create: `src/lib/share-service.ts`, `src/lib/webdav-service.ts`, `src/app/api/share/route.ts`, `src/app/api/share/[token]/route.ts`, `src/app/share/[token]/page.tsx`, `src/app/api/webdav/[[...path]]/route.ts`, `src/components/ShareDialog.tsx`
- Test: `tests/lib/share-webdav.test.ts`

**Interfaces:**
- Produces:
  - `createShareLink(db: Database.Database, relPath: string, ttlSeconds: number, pin?: string): ShareLinkRecord`
  - `validateShareAccess(db: Database.Database, token: string, pin?: string): { status: 200; path: string } | { status: 401 | 404 | 410; error: string }`
  - `handleWebDavRequest(request: Request, relPath: string, dataDir: string, db: Database.Database, envPassword: string): Promise<Response>`

- [ ] **Step 1: Write the failing test**

```ts
// tests/lib/share-webdav.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getDb } from "@/lib/db";
import { createShareLink, validateShareAccess } from "@/lib/share-service";
import { handleWebDavRequest } from "@/lib/webdav-service";

describe("temporary share links and WebDAV", () => {
  let root: string;
  let dataDir: string;
  let metaDir: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "storis-t5p2-"));
    dataDir = path.join(root, "data");
    metaDir = path.join(root, "meta");
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(path.join(dataDir, "doc.txt"), "shared");
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("enforces PIN and expiration on share links", () => {
    const db = getDb(metaDir);
    const link = createShareLink(db, "doc.txt", 3600, "1234");
    expect(validateShareAccess(db, link.id, undefined).status).toBe(401);
    expect(validateShareAccess(db, link.id, "9999").status).toBe(401);
    expect(validateShareAccess(db, link.id, "1234")).toEqual({
      status: 200,
      path: "doc.txt",
    });

    const expired = createShareLink(db, "doc.txt", -10);
    expect(validateShareAccess(db, expired.id).status).toBe(410);
  });

  it("requires Basic auth on WebDAV and blocks hidden system paths", async () => {
    const db = getDb(metaDir);
    const unauth = await handleWebDavRequest(
      new Request("http://localhost/api/webdav/", { method: "PROPFIND" }),
      "",
      dataDir,
      db,
      "pass"
    );
    expect(unauth.status).toBe(401);

    const authHeader = "Basic " + Buffer.from("owner:pass").toString("base64");
    const propfind = await handleWebDavRequest(
      new Request("http://localhost/api/webdav/", {
        method: "PROPFIND",
        headers: { Authorization: authHeader, Depth: "1" },
      }),
      "",
      dataDir,
      db,
      "pass"
    );
    expect(propfind.status).toBe(207);
    expect(await propfind.text()).toContain("doc.txt");

    const forbidden = await handleWebDavRequest(
      new Request("http://localhost/api/webdav/.storis-trash", {
        method: "GET",
        headers: { Authorization: authHeader },
      }),
      ".storis-trash",
      dataDir,
      db,
      "pass"
    );
    expect(forbidden.status).toBe(403);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/share-webdav.test.ts`
Expected: FAIL (modules not found)

- [ ] **Step 3: Implement `share-service.ts`, `webdav-service.ts`, routes, `ShareDialog`, and `/share/[token]` page**

Tambahkan pengecualian `/share/` dan `/api/share/` serta `/api/webdav` di `src/middleware.ts` (karena WebDAV memakai Basic Auth sendiri dan `/share/[token]` memakai token + PIN). Tambahkan opsi `Share link` di menu `⋮` dan tampilkan alamat WebDAV (`/api/webdav`) di `SettingsModal`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/share-webdav.test.ts`
Expected: PASS

- [ ] **Step 5: Commit & Final Verification**

Run: `npx tsc --noEmit --incremental false && npx vitest run && docker compose up -d --build`
Expected: 0 TypeScript errors, all tests PASS, and container rebuilt cleanly.
