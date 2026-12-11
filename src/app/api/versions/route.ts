import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { getQuotaPercent } from "@/lib/settings-service";
import { logActivity } from "@/lib/server-status";
import { toErrorResponse } from "@/lib/api-error";
import {
  listFileVersions,
  restoreFileVersion,
  deleteFileVersion,
} from "@/lib/version-service";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const filePath = request.nextUrl.searchParams.get("path") || "";
    const versions = listFileVersions(db, filePath);
    return NextResponse.json({ versions });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const body = (await request.json()) as { versionId?: string };
    if (!body.versionId) {
      return NextResponse.json({ error: "versionId is required" }, { status: 400 });
    }
    const restored = await restoreFileVersion(
      cfg.dataDir,
      cfg.metaDir,
      db,
      body.versionId,
      getQuotaPercent(db)
    );
    logActivity(db, "restore_version", restored.path);
    return NextResponse.json({ restored });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const id = request.nextUrl.searchParams.get("id") || "";
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }
    await deleteFileVersion(cfg.metaDir, db, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
