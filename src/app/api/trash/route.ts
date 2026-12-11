import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import {
  deleteTrashPermanently,
  listTrash,
  restoreFromTrash,
} from "@/lib/file-service";
import {
  getTrashRetentionDays,
  purgeExpiredTrash,
} from "@/lib/settings-service";
import { logActivity } from "@/lib/server-status";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function GET() {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const retention = getTrashRetentionDays(db);
    if (retention > 0) {
      await purgeExpiredTrash(cfg.dataDir, db, retention);
    }
    return NextResponse.json({ items: listTrash(db) });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const body = (await request.json()) as { id?: string };
    const entry = await restoreFromTrash(cfg.dataDir, db, body.id || "");
    logActivity(db, "restore", entry.path);
    return NextResponse.json({ entry });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const id = request.nextUrl.searchParams.get("id") || undefined;
    await deleteTrashPermanently(cfg.dataDir, db, id);
    logActivity(db, "delete_permanent", id || "all_trash");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
