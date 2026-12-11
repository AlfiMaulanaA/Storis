import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { listStarredEntries, toggleStarred } from "@/lib/file-service";
import { resolveSafePath } from "@/lib/fs-guard";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function GET() {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const entries = await listStarredEntries(cfg.dataDir, db);
    return NextResponse.json({
      entries,
      starredPaths: entries.map((e) => e.path),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const body = (await request.json()) as { path?: string };
    const relPath = body.path || "";
    resolveSafePath(cfg.dataDir, relPath);
    const starred = toggleStarred(db, relPath);
    return NextResponse.json({ starred });
  } catch (err) {
    return toErrorResponse(err);
  }
}
