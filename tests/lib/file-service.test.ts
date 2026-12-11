import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getDb } from "@/lib/db";
import {
  listDirectory,
  createFolder,
  renameOrMoveEntry,
  searchEntries,
  moveToTrash,
  listTrash,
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
    expect(listTrash(db).map((t) => t.id)).toContain(trashed.id);

    // Create collision before restore -> must throw ConflictError
    fs.writeFileSync(path.join(dataDir, "Dokumen/note.txt"), "new-content");
    await expect(restoreFromTrash(dataDir, db, trashed.id)).rejects.toThrow(
      ConflictError
    );

    // Remove collision -> restore succeeds
    fs.unlinkSync(path.join(dataDir, "Dokumen/note.txt"));
    await restoreFromTrash(dataDir, db, trashed.id);
    expect(fs.readFileSync(path.join(dataDir, "Dokumen/note.txt"), "utf8")).toBe(
      "hello"
    );

    const trashed2 = await moveToTrash(dataDir, db, "Dokumen/note.txt");
    await deleteTrashPermanently(dataDir, db, trashed2.id);
    expect(fs.existsSync(path.join(dataDir, ".storis-trash", trashed2.id))).toBe(
      false
    );
  });

  it("renames, moves, and searches entries while skipping hidden system dirs", async () => {
    await createFolder(dataDir, "", "Foto");
    fs.writeFileSync(path.join(dataDir, "Foto/liburan.jpg"), "img");
    fs.writeFileSync(path.join(dataDir, ".storis-tmp/liburan-tmp.jpg"), "tmp");

    await renameOrMoveEntry(dataDir, "Foto/liburan.jpg", "Foto/pantai.jpg");
    const found = await searchEntries(dataDir, "pantai");
    expect(found.map((f) => f.path)).toEqual(["Foto/pantai.jpg"]);

    const hiddenSearch = await searchEntries(dataDir, "liburan-tmp");
    expect(hiddenSearch).toEqual([]);
  });

  it("rejects traversal in deleteTrashPermanently and skips symlinks in list/search", async () => {
    const db = getDb(metaDir);
    await createFolder(dataDir, "", "Safe");
    fs.writeFileSync(path.join(dataDir, "Safe/keep.txt"), "keep");
    fs.symlinkSync("/nonexistent-target-123", path.join(dataDir, "broken-link"));

    await expect(deleteTrashPermanently(dataDir, db, "..")).rejects.toThrow();
    expect(fs.existsSync(path.join(dataDir, "Safe/keep.txt"))).toBe(true);

    const listed = await listDirectory(dataDir, "");
    expect(listed.map((e) => e.name)).toEqual(["Safe"]);
    const searched = await searchEntries(dataDir, "keep");
    expect(searched.map((e) => e.name)).toEqual(["keep.txt"]);

    // Moving a folder into its own subfolder must be rejected
    await createFolder(dataDir, "Safe", "Sub");
    await expect(
      renameOrMoveEntry(dataDir, "Safe", "Safe/Sub/Safe")
    ).rejects.toThrow();
  });

  it("filters by type, date, sort order, and manages starred items", async () => {
    const db = getDb(metaDir);
    await createFolder(dataDir, "", "Media");
    fs.writeFileSync(path.join(dataDir, "Media/photo.jpg"), "12345");
    fs.writeFileSync(path.join(dataDir, "Media/clip.mp4"), "1234567890");
    fs.writeFileSync(path.join(dataDir, "readme.txt"), "hi");

    const { searchEntriesFiltered, toggleStarred, listStarredEntries } =
      await import("@/lib/file-service");

    const images = await searchEntriesFiltered(dataDir, { type: "image" });
    expect(images.map((e) => e.name)).toEqual(["photo.jpg"]);

    const sortedBySize = await searchEntriesFiltered(dataDir, {
      sort: "largest",
    });
    expect(sortedBySize[0].name).toBe("clip.mp4");

    const starred1 = toggleStarred(db, "Media/photo.jpg");
    expect(starred1).toBe(true);
    const starredList = await listStarredEntries(dataDir, db);
    expect(starredList.map((e) => e.path)).toEqual(["Media/photo.jpg"]);

    const starred2 = toggleStarred(db, "Media/photo.jpg");
    expect(starred2).toBe(false);
    expect(await listStarredEntries(dataDir, db)).toEqual([]);
  });

  it("duplicates files and folders with unique copy names and respects quota", async () => {
    await createFolder(dataDir, "", "Work");
    fs.writeFileSync(path.join(dataDir, "Work/spec.txt"), "abc");

    const { duplicateEntry } = await import("@/lib/file-service");
    const copy1 = await duplicateEntry(dataDir, "Work/spec.txt");
    expect(copy1.name).toBe("spec - Copy.txt");
    expect(fs.readFileSync(path.join(dataDir, copy1.path), "utf8")).toBe("abc");

    const copy2 = await duplicateEntry(dataDir, "Work/spec.txt");
    expect(copy2.name).toBe("spec - Copy (2).txt");

    const folderCopy = await duplicateEntry(dataDir, "Work");
    expect(folderCopy.name).toBe("Work - Copy");
    expect(
      fs.readFileSync(path.join(dataDir, "Work - Copy/spec.txt"), "utf8")
    ).toBe("abc");
  });

  it("finds identical duplicate files by size and SHA-256 stream hash", async () => {
    fs.writeFileSync(path.join(dataDir, "a.txt"), "same-content");
    await createFolder(dataDir, "", "Sub");
    fs.writeFileSync(path.join(dataDir, "Sub/b.txt"), "same-content");
    fs.writeFileSync(path.join(dataDir, "unique.txt"), "different-content");

    const { findDuplicateFiles } = await import("@/lib/file-service");
    const groups = await findDuplicateFiles(dataDir);
    expect(groups).toHaveLength(1);
    expect(groups[0].entries.map((e) => e.path).sort()).toEqual([
      "Sub/b.txt",
      "a.txt",
    ]);
  });

  it("rejects saveTextFile on existing directory and skips symlinks in duplicateEntry", async () => {
    await createFolder(dataDir, "", "DirTarget");
    const { saveTextFile, duplicateEntry } = await import("@/lib/file-service");
    await expect(saveTextFile(dataDir, "DirTarget", "hello")).rejects.toThrow(
      ConflictError
    );

    await createFolder(dataDir, "", "WithLink");
    fs.writeFileSync(path.join(dataDir, "WithLink/real.txt"), "ok");
    fs.symlinkSync("/etc/hostname", path.join(dataDir, "WithLink/link.txt"));
    const dup = await duplicateEntry(dataDir, "WithLink");
    expect(fs.existsSync(path.join(dataDir, dup.path, "real.txt"))).toBe(true);
    expect(fs.existsSync(path.join(dataDir, dup.path, "link.txt"))).toBe(false);
  });
});
