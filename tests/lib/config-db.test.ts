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
      .map((r: unknown) => (r as { name: string }).name);
    expect(tables).toEqual(
      expect.arrayContaining(["trash_items", "upload_sessions", "file_index"])
    );
  });
});
