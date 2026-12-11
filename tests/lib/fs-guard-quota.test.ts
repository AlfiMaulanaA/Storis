import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { resolveSafePath, PathGuardError } from "@/lib/fs-guard";
import {
  getStorageQuota,
  assertQuotaAvailable,
  QuotaExceededError,
} from "@/lib/quota";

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
    expect(() => resolveSafePath(dataDir, ".storis-tmp/abc")).toThrow(
      PathGuardError
    );
    expect(() => resolveSafePath(dataDir, ".storis-trash/xyz")).toThrow(
      PathGuardError
    );
    expect(resolveSafePath(dataDir, "photos/2026")).toBe(
      path.join(dataDir, "photos/2026")
    );
  });

  it("blocks symlinks pointing outside dataDir, into hidden dirs, or dangling outside", () => {
    const outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), "storis-out-"));
    try {
      fs.symlinkSync(outsideDir, path.join(dataDir, "escape"));
      expect(() => resolveSafePath(dataDir, "escape/file.txt")).toThrow(
        PathGuardError
      );

      fs.mkdirSync(path.join(dataDir, ".storis-trash"), { recursive: true });
      fs.symlinkSync(
        path.join(dataDir, ".storis-trash"),
        path.join(dataDir, "sneaky-trash")
      );
      expect(() => resolveSafePath(dataDir, "sneaky-trash/item")).toThrow(
        PathGuardError
      );

      fs.symlinkSync(
        path.join(outsideDir, "nonexistent.txt"),
        path.join(dataDir, "dangling")
      );
      expect(() => resolveSafePath(dataDir, "dangling")).toThrow(
        PathGuardError
      );
    } finally {
      fs.rmSync(outsideDir, { recursive: true, force: true });
    }
  });

  it("calculates 80% cap and rejects writes exceeding remaining quota or NaN", async () => {
    vi.spyOn(fs.promises, "statfs").mockResolvedValue({
      bsize: 1024,
      frsize: 1024,
      blocks: 1000, // 1,024,000 bytes total -> 80% = 819,200
      bfree: 300, // used = 700 * 1024 = 716,800 -> remaining = 102,400
      bavail: 300,
      files: 0,
      ffree: 0,
      type: 0,
    });

    const quota = await getStorageQuota(dataDir, 80);
    expect(quota.maxAllowedBytes).toBe(819200);
    expect(quota.remainingQuotaBytes).toBe(102400);

    await expect(assertQuotaAvailable(dataDir, 102400, 80)).resolves.toBeUndefined();
    await expect(assertQuotaAvailable(dataDir, 102401, 80)).rejects.toThrow(
      QuotaExceededError
    );
    await expect(assertQuotaAvailable(dataDir, Number.NaN, 80)).rejects.toThrow();
  });
});
