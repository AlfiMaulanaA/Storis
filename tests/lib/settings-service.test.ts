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
});
