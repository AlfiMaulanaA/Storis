import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { resolveSafePath } from "@/lib/fs-guard";
import { serveFileResponse } from "@/lib/stream-service";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const cfg = getConfig();
    const relPath = request.nextUrl.searchParams.get("path") || "";
    const download = request.nextUrl.searchParams.get("download") === "1";
    const absPath = resolveSafePath(cfg.dataDir, relPath);

    if (!fs.existsSync(absPath)) {
      return NextResponse.json({ error: "File tidak ditemukan" }, { status: 404 });
    }

    return await serveFileResponse(
      absPath,
      request.headers.get("range"),
      download
    );
  } catch (err) {
    return toErrorResponse(err);
  }
}
