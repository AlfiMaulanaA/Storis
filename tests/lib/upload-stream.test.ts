import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getDb } from "@/lib/db";
import { QuotaExceededError } from "@/lib/quota";
import { ConflictError } from "@/lib/file-service";
import {
  initUpload,
  appendChunk,
  finalizeUpload,
} from "@/lib/upload-service";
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
      frsize: 1024,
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

  it("reassembles chunks atomically into target path and rejects conflicts unless overwrite", async () => {
    const db = getDb(metaDir);
    const { uploadId } = await initUpload(dataDir, db, {
      targetDir: "",
      fileName: "video.mp4",
      totalSize: 10,
    });
    await appendChunk(dataDir, db, uploadId, 0, Buffer.from("hello"));
    await appendChunk(dataDir, db, uploadId, 1, Buffer.from("world"));
    const result = await finalizeUpload(dataDir, db, uploadId);
    expect(fs.readFileSync(path.join(dataDir, result.path), "utf8")).toBe(
      "helloworld"
    );

    await expect(
      initUpload(dataDir, db, {
        targetDir: "",
        fileName: "video.mp4",
        totalSize: 5,
      })
    ).rejects.toThrow(ConflictError);
  });

  it("rejects upload initialization when exceeding 80% storage cap", async () => {
    const db = getDb(metaDir);
    await expect(
      initUpload(dataDir, db, {
        targetDir: "",
        fileName: "huge.bin",
        totalSize: 1024 * 100000,
      })
    ).rejects.toThrow(QuotaExceededError);
  });

  it("handles chunk retries idempotently, rejects NaN totalSize, and validates abortUpload", async () => {
    const db = getDb(metaDir);
    await expect(
      initUpload(dataDir, db, {
        targetDir: "",
        fileName: "bad.bin",
        totalSize: Number.NaN,
      })
    ).rejects.toThrow();

    const { uploadId } = await initUpload(dataDir, db, {
      targetDir: "",
      fileName: "retry.txt",
      totalSize: 10,
    });
    await appendChunk(dataDir, db, uploadId, 0, Buffer.from("hello"));
    // Retry chunk 0 -> must not duplicate bytes
    await appendChunk(dataDir, db, uploadId, 0, Buffer.from("hello"));
    await appendChunk(dataDir, db, uploadId, 1, Buffer.from("world"));
    const res = await finalizeUpload(dataDir, db, uploadId);
    expect(fs.readFileSync(path.join(dataDir, res.path), "utf8")).toBe("helloworld");

    // Unknown or non-UUID abortUpload must not delete arbitrary .storis-tmp files
    const foreignTmp = path.join(dataDir, ".storis-tmp", "import-keep.zip");
    fs.writeFileSync(foreignTmp, "zip");
    await expect(
      (await import("@/lib/upload-service")).abortUpload(
        dataDir,
        db,
        "import-keep.zip"
      )
    ).rejects.toThrow();
    expect(fs.existsSync(foreignTmp)).toBe(true);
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

    // Clamped end >= fileSize returns 206
    const resClamped = await serveFileResponse(samplePath, "bytes=5-999");
    expect(resClamped.status).toBe(206);
    expect(await resClamped.text()).toBe("56789");

    // 0-byte file with Range header returns 416
    const emptyPath = path.join(dataDir, "empty.txt");
    fs.writeFileSync(emptyPath, "");
    const resEmpty = await serveFileResponse(emptyPath, "bytes=0-1");
    expect(resEmpty.status).toBe(416);

    // SVG inline response includes sandbox CSP
    const svgPath = path.join(dataDir, "icon.svg");
    fs.writeFileSync(svgPath, "<svg></svg>");
    const resSvg = await serveFileResponse(svgPath, null);
    expect(resSvg.headers.get("Content-Security-Policy")).toContain("sandbox");
  });

  it("cleans up expired upload sessions in .storis-tmp", async () => {
    const db = getDb(metaDir);
    const { cleanupExpiredUploads } = await import("@/lib/upload-service");
    const { uploadId } = await initUpload(dataDir, db, {
      targetDir: "",
      fileName: "stale.bin",
      totalSize: 100,
    });
    // Backdate session created_at by 48 hours
    db.prepare(`UPDATE upload_sessions SET created_at = ? WHERE id = ?`).run(
      Date.now() - 48 * 60 * 60 * 1000,
      uploadId
    );

    const cleaned = await cleanupExpiredUploads(dataDir, db, 24 * 60 * 60 * 1000);
    expect(cleaned).toBe(1);
    expect(fs.existsSync(path.join(dataDir, ".storis-tmp", uploadId))).toBe(false);
  });
});
