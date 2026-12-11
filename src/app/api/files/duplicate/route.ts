import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { duplicateEntry } from "@/lib/file-service";
import { getQuotaPercent } from "@/lib/settings-service";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const body = (await request.json()) as { path?: string };
    const entry = await duplicateEntry(
      cfg.dataDir,
      body.path || "",
      getQuotaPercent(db)
    );
    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
