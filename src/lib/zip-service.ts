import archiver from "archiver";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { PassThrough, Readable, Transform } from "node:stream";
import yauzl from "yauzl";
import { isHiddenSystemEntry, resolveSafePath } from "@/lib/fs-guard";
import { assertQuotaAvailable } from "@/lib/quota";
import { ConflictError } from "@/lib/file-service";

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
    return new Response(
      JSON.stringify({ error: "Pilih minimal 1 file/folder" }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }
    );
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

  const safeName =
    path.basename(archiveName).replace(/[^a-zA-Z0-9._-]/g, "_") ||
    "storis-export.zip";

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
  const normalized = entryName.replace(/\\/g, "/").replace(/\/+$/, "");
  if (
    !normalized ||
    normalized === "." ||
    normalized.startsWith("/") ||
    normalized.includes("\0") ||
    normalized
      .split("/")
      .some((seg) => seg === ".." || seg === "." || isHiddenSystemEntry(seg))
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
  targetRelDir: string,
  maxPercent = 100
): Promise<{ extractedCount: number }> {
  const targetDir = resolveSafePath(dataDir, targetRelDir);
  const stagingDir = path.join(
    dataDir,
    ".storis-tmp",
    `extract-${crypto.randomUUID()}`
  );

  // Pass 1: validate all entry paths, check collisions, and sum declared uncompressed sizes
  const scanZip = await openZip(zipFilePath);
  let totalUncompressed = 0;
  const fileDestinations: string[] = [];

  try {
    await new Promise<void>((resolve, reject) => {
      scanZip.on("entry", (entry: yauzl.Entry) => {
        try {
          const finalDest = validateZipEntryTarget(targetDir, entry.fileName);
          if (!/\/$/.test(entry.fileName)) {
            fileDestinations.push(finalDest);
            totalUncompressed += entry.uncompressedSize;
          }
          scanZip.readEntry();
        } catch (e) {
          reject(e);
        }
      });
      scanZip.on("end", () => resolve());
      scanZip.on("error", (err) => {
        if (
          err.message.includes("invalid relative path") ||
          err.message.includes("absolute path")
        ) {
          reject(new ZipSlipError(err.message));
        } else {
          reject(err);
        }
      });
      scanZip.readEntry();
    });
  } finally {
    scanZip.close();
  }

  for (const dest of fileDestinations) {
    if (fs.existsSync(dest)) {
      throw new ConflictError(
        `Tidak bisa mengekstrak karena '${path.relative(targetDir, dest)}' sudah ada`
      );
    }
  }

  await assertQuotaAvailable(dataDir, totalUncompressed, maxPercent);

  // Pass 2: extract into isolated staging directory while tracking actual written bytes
  await fs.promises.mkdir(stagingDir, { recursive: true });
  const extractZip = await openZip(zipFilePath);
  let extractedCount = 0;
  let actualWrittenBytes = 0;

  try {
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const fail = (err: unknown, rs?: Readable, ws?: fs.WriteStream) => {
        if (settled) return;
        settled = true;
        rs?.destroy();
        ws?.destroy();
        reject(err);
      };

      extractZip.on("entry", (entry: yauzl.Entry) => {
        let stagePath: string;
        try {
          stagePath = validateZipEntryTarget(stagingDir, entry.fileName);
        } catch (e) {
          fail(e);
          return;
        }

        if (/\/$/.test(entry.fileName)) {
          fs.promises
            .mkdir(stagePath, { recursive: true })
            .then(() => extractZip.readEntry())
            .catch((e) => fail(e));
          return;
        }

        extractZip.openReadStream(entry, (err, readStream) => {
          if (err || !readStream) {
            fail(err || new Error("Gagal membaca entri ZIP"));
            return;
          }
          fs.promises
            .mkdir(path.dirname(stagePath), { recursive: true })
            .then(() => {
              const writeStream = fs.createWriteStream(stagePath);
              const byteCounter = new Transform({
                transform(chunk: Buffer, _enc, cb) {
                  actualWrittenBytes += chunk.length;
                  cb(null, chunk);
                },
              });
              readStream.on("error", (e) => fail(e, readStream, writeStream));
              byteCounter.on("error", (e) => fail(e, readStream, writeStream));
              writeStream.on("error", (e) => fail(e, readStream, writeStream));
              writeStream.on("finish", () => {
                extractedCount++;
                extractZip.readEntry();
              });
              readStream.pipe(byteCounter).pipe(writeStream);
            })
            .catch((e) => fail(e, readStream));
        });
      });

      extractZip.on("end", () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      });
      extractZip.on("error", (err) => fail(err));
      extractZip.readEntry();
    });

    await assertQuotaAvailable(dataDir, 0, maxPercent);
    // Double-check quota after actual decompression in case zip headers understated size
    if (actualWrittenBytes > totalUncompressed) {
      await assertQuotaAvailable(
        dataDir,
        actualWrittenBytes - totalUncompressed,
        maxPercent
      );
    }

    // Move staged top-level entries into targetDir
    await fs.promises.mkdir(targetDir, { recursive: true });
    const stagedTop = await fs.promises.readdir(stagingDir);
    for (const item of stagedTop) {
      const src = path.join(stagingDir, item);
      const dst = path.join(targetDir, item);
      if (fs.existsSync(dst)) {
        await fs.promises.cp(src, dst, { recursive: true, errorOnExist: true, force: false });
      } else {
        await fs.promises.rename(src, dst);
      }
    }

    return { extractedCount };
  } finally {
    extractZip.close();
    await fs.promises.rm(stagingDir, { recursive: true, force: true }).catch(() => {});
  }
}
