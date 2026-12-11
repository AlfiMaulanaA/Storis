import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { toErrorResponse } from "@/lib/api-error";
import { logActivity } from "@/lib/server-status";
import {
  createUploadRequest,
  listUploadRequests,
  revokeUploadRequest,
} from "@/lib/dropzone-service";

export const runtime = "nodejs";

export async function GET() {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    return NextResponse.json({ requests: listUploadRequests(db) });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const body = (await request.json()) as {
      targetDir?: string;
      title?: string;
      ttlSeconds?: number;
      pin?: string;
    };
    const item = createUploadRequest(db, {
      targetDir: body.targetDir || "",
      title: body.title || "Upload Dropzone",
      ttlSeconds: body.ttlSeconds,
      pin: body.pin,
    });
    logActivity(db, "create_dropzone", item.targetDir || "/");
    return NextResponse.json({ request: item }, { status: 201 });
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
    revokeUploadRequest(db, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
