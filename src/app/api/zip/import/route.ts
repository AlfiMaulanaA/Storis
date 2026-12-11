import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { resolveSafePath } from "@/lib/fs-guard";
import { assertQuotaAvailable } from "@/lib/quota";
import { getQuotaPercent } from "@/lib/settings-service";
import { extractZipSafe } from "@/lib/zip-service";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let tmpZipPath = "";
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const maxPercent = getQuotaPercent(db);
    const targetDir = request.nextUrl.searchParams.get("targetDir") || "";
    resolveSafePath(cfg.dataDir, targetDir);

    const contentLength = Number(request.headers.get("content-length") || "0");
    if (Number.isFinite(contentLength) && contentLength > 0) {
      await assertQuotaAvailable(cfg.dataDir, contentLength, maxPercent);
    }

    if (!request.body) {
      return NextResponse.json(
        { error: "Body ZIP tidak ditemukan" },
        { status: 400 }
      );
    }

    tmpZipPath = path.join(
      cfg.dataDir,
      ".storis-tmp",
      `import-${crypto.randomUUID()}.zip`
    );

    const reader = request.body.getReader();
    const writeStream = fs.createWriteStream(tmpZipPath);
    let receivedBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.length > 0) {
          receivedBytes += value.length;
          await assertQuotaAvailable(cfg.dataDir, value.length, maxPercent);
          await new Promise<void>((resolve, reject) => {
            writeStream.write(value, (err) => (err ? reject(err) : resolve()));
          });
        }
      }
      await new Promise<void>((resolve, reject) => {
        writeStream.end((err?: Error | null) => (err ? reject(err) : resolve()));
      });
    } catch (e) {
      writeStream.destroy();
      await reader.cancel().catch(() => {});
      throw e;
    }

    if (receivedBytes === 0) {
      return NextResponse.json(
        { error: "File ZIP kosong" },
        { status: 400 }
      );
    }

    const result = await extractZipSafe(
      cfg.dataDir,
      tmpZipPath,
      targetDir,
      maxPercent
    );
    return NextResponse.json(result);
  } catch (err) {
    return toErrorResponse(err);
  } finally {
    if (tmpZipPath) {
      await fs.promises.rm(tmpZipPath, { force: true }).catch(() => {});
    }
  }
}
