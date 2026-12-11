import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import archiver from "archiver";
import { QuotaExceededError } from "@/lib/quota";
import {
  createZipStreamResponse,
  extractZipSafe,
  ZipSlipError,
} from "@/lib/zip-service";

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

  it("streams zip export and extracts safely into target directory", async () => {
    const res = await createZipStreamResponse(dataDir, ["docs"], "export.zip");
    expect(res.status).toBe(200);
    const zipBuf = Buffer.from(await res.arrayBuffer());
    const zipPath = path.join(root, "export.zip");
    fs.writeFileSync(zipPath, zipBuf);

    const out = await extractZipSafe(dataDir, zipPath, "restored");
    expect(out.extractedCount).toBeGreaterThanOrEqual(1);
    expect(
      fs.readFileSync(path.join(dataDir, "restored/docs/a.txt"), "utf8")
    ).toBe("alpha");
  });

  it("rejects zip slip traversal entries", async () => {
    const evilZip = path.join(root, "evil.zip");
    await new Promise<void>((resolve, reject) => {
      const output = fs.createWriteStream(evilZip);
      const archive = archiver("zip");
      output.on("close", resolve);
      archive.on("error", reject);
      archive.pipe(output);
      archive.append("pwned", { name: "AA/BB/evil.txt" });
      archive.finalize();
    });
    // Patch filename in ZIP headers to "../../evil.txt" (same 14-byte length) to bypass archiver sanitization
    const buf = fs.readFileSync(evilZip);
    const patched = Buffer.from(
      buf.toString("latin1").replaceAll("AA/BB/evil.txt", "../../evil.txt"),
      "latin1"
    );
    fs.writeFileSync(evilZip, patched);

    await expect(extractZipSafe(dataDir, evilZip, "docs")).rejects.toThrow(
      ZipSlipError
    );
  });

  it("rejects zip extraction when uncompressed size exceeds 80% cap", async () => {
    vi.spyOn(fs.promises, "statfs").mockResolvedValue({
      bsize: 1024,
      frsize: 1024,
      blocks: 100, // total 102,400 -> 80% = 81,920
      bfree: 20,   // used 80*1024 = 81,920 -> remaining = 0
      bavail: 20,
      files: 0,
      ffree: 0,
      type: 0,
    });

    const bigZip = path.join(root, "big.zip");
    await new Promise<void>((resolve, reject) => {
      const output = fs.createWriteStream(bigZip);
      const archive = archiver("zip");
      output.on("close", resolve);
      archive.on("error", reject);
      archive.pipe(output);
      archive.append("some-data-exceeding-zero-remaining", { name: "ok.txt" });
      archive.finalize();
    });

    await expect(extractZipSafe(dataDir, bigZip, "docs", 80)).rejects.toThrow(
      QuotaExceededError
    );
  });

  it("rejects zip extraction on target file collision without overwriting", async () => {
    const res = await createZipStreamResponse(dataDir, ["docs"], "export.zip");
    const zipPath = path.join(root, "collision.zip");
    fs.writeFileSync(zipPath, Buffer.from(await res.arrayBuffer()));

    // docs/a.txt already exists -> extracting into "" must throw ConflictError
    const { ConflictError } = await import("@/lib/file-service");
    await expect(extractZipSafe(dataDir, zipPath, "")).rejects.toThrow(
      ConflictError
    );
    expect(fs.readFileSync(path.join(dataDir, "docs/a.txt"), "utf8")).toBe(
      "alpha"
    );
  });
});
