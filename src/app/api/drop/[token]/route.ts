import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { getQuotaPercent } from "@/lib/settings-service";
import { logActivity } from "@/lib/server-status";
import { toErrorResponse } from "@/lib/api-error";
import {
  getUploadRequestMeta,
  verifyUploadRequestPin,
  saveDropzoneFile,
} from "@/lib/dropzone-service";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const meta = getUploadRequestMeta(db, token);
    return NextResponse.json({
      title: meta.title,
      expiresAt: meta.expiresAt,
      hasPin: meta.hasPin,
      uploadCount: meta.uploadCount,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const meta = getUploadRequestMeta(db, token);

    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const body = (await request.json()) as { pin?: string };
      if (!verifyUploadRequestPin(db, token, body.pin || "")) {
        return NextResponse.json({ error: "Invalid PIN" }, { status: 401 });
      }
      return NextResponse.json({ ok: true });
    }

    const form = await request.formData();
    const pin = String(form.get("pin") || "");
    if (meta.hasPin && !verifyUploadRequestPin(db, token, pin)) {
      return NextResponse.json({ error: "Invalid PIN" }, { status: 401 });
    }

    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const saved = await saveDropzoneFile(
      cfg.dataDir,
      db,
      token,
      file.name,
      buf,
      getQuotaPercent(db)
    );
    logActivity(
      db,
      "dropzone_upload",
      meta.targetDir ? `${meta.targetDir}/${saved.savedName}` : saved.savedName
    );
    return NextResponse.json({ saved }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
