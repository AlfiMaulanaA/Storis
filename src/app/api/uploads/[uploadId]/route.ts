import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import {
  abortUpload,
  appendChunk,
  finalizeUpload,
} from "@/lib/upload-service";
import { logActivity } from "@/lib/server-status";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ uploadId: string }> }
) {
  try {
    const { uploadId } = await context.params;
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const chunkIndex = Number(
      request.nextUrl.searchParams.get("chunkIndex") || "0"
    );
    const buf = Buffer.from(await request.arrayBuffer());
    const result = await appendChunk(cfg.dataDir, db, uploadId, chunkIndex, buf);
    return NextResponse.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ uploadId: string }> }
) {
  try {
    const { uploadId } = await context.params;
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const result = await finalizeUpload(cfg.dataDir, db, uploadId);
    logActivity(db, "upload", result.path, `${result.size} B`);
    return NextResponse.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ uploadId: string }> }
) {
  try {
    const { uploadId } = await context.params;
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    await abortUpload(cfg.dataDir, db, uploadId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
