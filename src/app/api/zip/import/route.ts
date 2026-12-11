import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { assertQuotaAvailable } from "@/lib/quota";
import { extractZipSafe } from "@/lib/zip-service";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let tmpZipPath = "";
  try {
    const cfg = getConfig();
    const formData = await request.formData();
    const file = formData.get("file");
    const targetDir = String(formData.get("targetDir") || "");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File ZIP tidak ditemukan" },
        { status: 400 }
      );
    }

    await assertQuotaAvailable(cfg.dataDir, file.size);

    tmpZipPath = path.join(
      cfg.dataDir,
      ".storis-tmp",
      `import-${crypto.randomUUID()}.zip`
    );
    const webStream = file.stream() as unknown as ReadableStream<Uint8Array>;
    await pipeline(
      Readable.fromWeb(webStream as unknown as import("node:stream/web").ReadableStream),
      fs.createWriteStream(tmpZipPath)
    );

    const result = await extractZipSafe(cfg.dataDir, tmpZipPath, targetDir);
    return NextResponse.json(result);
  } catch (err) {
    return toErrorResponse(err);
  } finally {
    if (tmpZipPath) {
      await fs.promises.rm(tmpZipPath, { force: true }).catch(() => {});
    }
  }
}
