import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getDb } from "@/lib/db";
import {
  getServerHealth,
  logActivity,
  listActivityLogs,
} from "@/lib/server-status";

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
