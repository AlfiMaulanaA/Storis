import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getDb } from "@/lib/db";
import {
  getQuotaPercent,
  setQuotaPercent,
  verifyOwnerPassword,
  updateOwnerPassword,
} from "@/lib/settings-service";

describe("settings service", () => {
  let metaDir: string;

  beforeEach(() => {
    metaDir = fs.mkdtempSync(path.join(os.tmpdir(), "storis-settings-"));
  });

  afterEach(() => {
    fs.rmSync(metaDir, { recursive: true, force: true });
  });

  it("defaults quotaPercent to 100 and validates 1..100 updates", () => {
    const db = getDb(metaDir);
    expect(getQuotaPercent(db)).toBe(100);
    expect(setQuotaPercent(db, 80)).toBe(80);
    expect(getQuotaPercent(db)).toBe(80);
    expect(() => setQuotaPercent(db, 0)).toThrow();
    expect(() => setQuotaPercent(db, 101)).toThrow();
  });

  it("falls back to env password and allows updating password in sqlite", () => {
    const db = getDb(metaDir);
    expect(verifyOwnerPassword(db, "env-pass", "env-pass")).toBe(true);
    expect(verifyOwnerPassword(db, "wrong", "env-pass")).toBe(false);

    expect(() =>
      updateOwnerPassword(db, "wrong", "new-pass-123", "env-pass")
    ).toThrow();

    updateOwnerPassword(db, "env-pass", "new-pass-123", "env-pass");
    expect(verifyOwnerPassword(db, "env-pass", "env-pass")).toBe(false);
    expect(verifyOwnerPassword(db, "new-pass-123", "env-pass")).toBe(true);
  });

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
      const {
        getTrashRetentionDays,
        setTrashRetentionDays,
        purgeExpiredTrash,
      } = await import("@/lib/settings-service");
      expect(getTrashRetentionDays(db)).toBe(0);
      expect(setTrashRetentionDays(db, 7)).toBe(7);
      const purged = await purgeExpiredTrash(dataDir, db, 7);
      expect(purged).toBe(1);
      expect(fs.existsSync(path.join(dataDir, ".storis-trash", item.id))).toBe(
        false
      );
    } finally {
      fs.rmSync(dataDir, { recursive: true, force: true });
    }
  });
});
