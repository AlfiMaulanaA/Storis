import { NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { getStorageBreakdown } from "@/lib/file-service";
import { getServerHealth, listActivityLogs } from "@/lib/server-status";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function GET() {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const health = getServerHealth();
    const breakdown = await getStorageBreakdown(cfg.dataDir);
    const logs = listActivityLogs(db, 40);
    return NextResponse.json({ health, breakdown, logs });
  } catch (err) {
    return toErrorResponse(err);
  }
}
