import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { resolveSafePath } from "@/lib/fs-guard";
import {
  createShareLink,
  listShareLinks,
  revokeShareLink,
} from "@/lib/share-service";
import { logActivity } from "@/lib/server-status";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function GET() {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    return NextResponse.json({ links: listShareLinks(db) });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const body = (await request.json()) as {
      path?: string;
      ttlSeconds?: number;
      pin?: string;
    };
    const relPath = body.path || "";
    resolveSafePath(cfg.dataDir, relPath);
    const ttl = Number(body.ttlSeconds ?? 3600);
    const link = createShareLink(
      db,
      relPath,
      Number.isFinite(ttl) && ttl > 0 ? ttl : 3600,
      body.pin
    );
    logActivity(db, "create_share", relPath);
    return NextResponse.json({ link }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const id = request.nextUrl.searchParams.get("id") || "";
    revokeShareLink(db, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
