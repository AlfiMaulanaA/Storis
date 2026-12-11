import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { saveTextFile } from "@/lib/file-service";
import { resolveSafePath } from "@/lib/fs-guard";
import { getQuotaPercent } from "@/lib/settings-service";
import { serveFileResponse } from "@/lib/stream-service";
import { toErrorResponse } from "@/lib/api-error";
import { snapshotFileVersion } from "@/lib/version-service";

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

export async function PUT(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const body = (await request.json()) as {
      path?: string;
      content?: unknown;
      createOnly?: boolean;
    };
    if (typeof body.content !== "string") {
      return NextResponse.json(
        { error: "Content must be a string" },
        { status: 400 }
      );
    }
    if (!body.createOnly && body.path) {
      try {
        const absExisting = resolveSafePath(cfg.dataDir, body.path);
        await snapshotFileVersion(cfg.metaDir, db, body.path, absExisting, "edit");
      } catch {
        // Let saveTextFile handle invalid paths
      }
    }
    const entry = await saveTextFile(
      cfg.dataDir,
      body.path || "",
      body.content,
      getQuotaPercent(db),
      Boolean(body.createOnly)
    );
    return NextResponse.json({ entry });
  } catch (err) {
    return toErrorResponse(err);
  }
}
