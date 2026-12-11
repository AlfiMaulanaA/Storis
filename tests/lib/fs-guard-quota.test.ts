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

  it("blocks symlinks pointing outside dataDir", () => {
    const outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), "storis-out-"));
    try {
      fs.symlinkSync(outsideDir, path.join(dataDir, "escape"));
      expect(() => resolveSafePath(dataDir, "escape/file.txt")).toThrow(
        PathGuardError
      );
    } finally {
      fs.rmSync(outsideDir, { recursive: true, force: true });
    }
  });

  it("calculates 80% cap and rejects writes exceeding remaining quota", async () => {
    vi.spyOn(fs.promises, "statfs").mockResolvedValue({
      bsize: 1024,
      blocks: 1000, // 1,024,000 bytes total -> 80% = 819,200
      bfree: 300, // used = 700 * 1024 = 716,800 -> remaining = 102,400
      bavail: 300,
      files: 0,
      ffree: 0,
      type: 0,
    });

    const quota = await getStorageQuota(dataDir);
    expect(quota.maxAllowedBytes).toBe(819200);
    expect(quota.remainingQuotaBytes).toBe(102400);

    await expect(assertQuotaAvailable(dataDir, 102400)).resolves.toBeUndefined();
    await expect(assertQuotaAvailable(dataDir, 102401)).rejects.toThrow(
      QuotaExceededError
    );
  });
});
