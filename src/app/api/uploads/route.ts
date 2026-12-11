import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { initUpload } from "@/lib/upload-service";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const body = (await request.json()) as {
      targetDir?: string;
      fileName?: string;
      totalSize?: number;
      overwrite?: boolean;
    };

    const res = await initUpload(cfg.dataDir, db, {
      targetDir: body.targetDir || "",
      fileName: body.fileName || "",
      totalSize: Number(body.totalSize ?? 0),
      overwrite: Boolean(body.overwrite),
    });

    return NextResponse.json(res, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
