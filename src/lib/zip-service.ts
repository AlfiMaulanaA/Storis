import archiver from "archiver";
import fs from "node:fs";
import path from "node:path";
import { PassThrough, Readable } from "node:stream";
import yauzl from "yauzl";
import { isHiddenSystemEntry, resolveSafePath } from "@/lib/fs-guard";
import { assertQuotaAvailable } from "@/lib/quota";

export class ZipSlipError extends Error {
  readonly status = 400;
  constructor(entryName: string) {
    super(`Zip Slip terdeteksi pada entri: ${entryName}`);
    this.name = "ZipSlipError";
  }
}

export async function createZipStreamResponse(
  dataDir: string,
  relPaths: string[],
  archiveName = "storis-export.zip"
): Promise<Response> {
  if (!relPaths.length) {
    return new Response(JSON.stringify({ error: "Pilih minimal 1 file/folder" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const resolvedItems = relPaths.map((rel) => ({
    rel,
    abs: resolveSafePath(dataDir, rel),
  }));

  for (const item of resolvedItems) {
    if (!fs.existsSync(item.abs)) {
      return new Response(
        JSON.stringify({ error: `Item tidak ditemukan: ${item.rel}` }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  const pass = new PassThrough();
  const archive = archiver("zip", { zlib: { level: 6 } });

  archive.on("error", (err) => {
    pass.destroy(err);
  });

  archive.pipe(pass);

  for (const item of resolvedItems) {
    const stat = await fs.promises.stat(item.abs);
    const base = path.basename(item.abs);
    if (stat.isDirectory()) {
      archive.directory(item.abs, base, (entry) => {
        const parts = entry.name.split("/");
        return parts.some((p) => isHiddenSystemEntry(p)) ? false : entry;
      });
    } else {
      archive.file(item.abs, { name: base });
    }
  }

  void archive.finalize();

  const safeName = path.basename(archiveName).replace(/[^a-zA-Z0-9._-]/g, "_") || "storis-export.zip";

  return new Response(Readable.toWeb(pass) as ReadableStream, {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(safeName)}`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function validateZipEntryTarget(targetDir: string, entryName: string): string {
  const normalized = entryName.replace(/\\/g, "/");
  if (
    normalized.startsWith("/") ||
    normalized.includes("\0") ||
    normalized.split("/").some((seg) => seg === ".." || isHiddenSystemEntry(seg))
  ) {
    throw new ZipSlipError(entryName);
  }
  const dest = path.resolve(targetDir, normalized);
  if (dest !== targetDir && !dest.startsWith(targetDir + path.sep)) {
    throw new ZipSlipError(entryName);
  }
  return dest;
}

function openZip(zipFilePath: string): Promise<yauzl.ZipFile> {
  return new Promise((resolve, reject) => {
    yauzl.open(zipFilePath, { lazyEntries: true }, (err, zipFile) => {
      if (err || !zipFile) reject(err || new Error("Gagal membuka file ZIP"));
      else resolve(zipFile);
    });
  });
}

export async function extractZipSafe(
  dataDir: string,
  zipFilePath: string,
  targetRelDir: string
): Promise<{ extractedCount: number }> {
  const targetDir = resolveSafePath(dataDir, targetRelDir);
  await fs.promises.mkdir(targetDir, { recursive: true });

  // Pass 1: validate all entry paths (Zip Slip) and sum declared uncompressed sizes
  const scanZip = await openZip(zipFilePath);
  let totalUncompressed = 0;

  await new Promise<void>((resolve, reject) => {
    scanZip.on("entry", (entry: yauzl.Entry) => {
      try {
        validateZipEntryTarget(targetDir, entry.fileName);
        totalUncompressed += entry.uncompressedSize;
        scanZip.readEntry();
      } catch (e) {
        scanZip.close();
        reject(e);
      }
    });
    scanZip.on("end", () => resolve());
    scanZip.on("error", (err) => {
      if (
        err.message.includes("invalid relative path") ||
        err.message.includes("invalid absolute path")
      ) {
        reject(new ZipSlipError(err.message));
      } else {
        reject(err);
      }
    });
    scanZip.readEntry();
  });

  await assertQuotaAvailable(dataDir, totalUncompressed);

  // Pass 2: stream entries to disk
  const extractZip = await openZip(zipFilePath);
  let extractedCount = 0;

  await new Promise<void>((resolve, reject) => {
    extractZip.on("entry", (entry: yauzl.Entry) => {
      let destPath: string;
      try {
        destPath = validateZipEntryTarget(targetDir, entry.fileName);
      } catch (e) {
        extractZip.close();
        reject(e);
        return;
      }

      if (/\/$/.test(entry.fileName)) {
        fs.promises
          .mkdir(destPath, { recursive: true })
          .then(() => extractZip.readEntry())
          .catch(reject);
        return;
      }

      extractZip.openReadStream(entry, (err, readStream) => {
        if (err || !readStream) {
          reject(err || new Error("Gagal membaca entri ZIP"));
          return;
        }
        fs.promises
          .mkdir(path.dirname(destPath), { recursive: true })
          .then(() => {
            const writeStream = fs.createWriteStream(destPath);
            readStream.on("error", reject);
            writeStream.on("error", reject);
            writeStream.on("finish", () => {
              extractedCount++;
              extractZip.readEntry();
            });
            readStream.pipe(writeStream);
          })
          .catch(reject);
      });
    });
    extractZip.on("end", () => resolve());
    extractZip.on("error", (err) => reject(err));
    extractZip.readEntry();
  });

  return { extractedCount };
}
