import { NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { getStorageQuota } from "@/lib/quota";
import { getQuotaPercent } from "@/lib/settings-service";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function GET() {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const quota = await getStorageQuota(cfg.dataDir, getQuotaPercent(db));
    return NextResponse.json(quota);
  } catch (err) {
    return toErrorResponse(err);
  }
}
