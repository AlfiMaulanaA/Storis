import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { resolveSafePath } from "@/lib/fs-guard";
import { getShareMetadata, validateShareAccess } from "@/lib/share-service";
import { serveFileResponse } from "@/lib/stream-service";
import { createZipStreamResponse } from "@/lib/zip-service";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);

    if (request.nextUrl.searchParams.get("meta") === "1") {
      const meta = getShareMetadata(db, token);
      if (!meta) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      if (Date.now() > meta.expiresAt) {
        return NextResponse.json({ error: "Expired" }, { status: 410 });
      }
      return NextResponse.json({
        name: path.basename(meta.path),
        hasPin: meta.hasPin,
        expiresAt: meta.expiresAt,
      });
    }

    const pin = request.nextUrl.searchParams.get("pin") || undefined;
    const access = validateShareAccess(db, token, pin);
    if (access.status !== 200) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status }
      );
    }

    const absPath = resolveSafePath(cfg.dataDir, access.path);
    if (!fs.existsSync(absPath)) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    const stat = await fs.promises.stat(absPath);
    if (stat.isDirectory()) {
      return await createZipStreamResponse(
        cfg.dataDir,
        [access.path],
        `${path.basename(absPath)}.zip`
      );
    }
    return await serveFileResponse(
      absPath,
      request.headers.get("range"),
      true
    );
  } catch (err) {
    return toErrorResponse(err);
  }
}
