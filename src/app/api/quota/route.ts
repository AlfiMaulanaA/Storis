import { NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getStorageQuota } from "@/lib/quota";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function GET() {
  try {
    const cfg = getConfig();
    const quota = await getStorageQuota(cfg.dataDir);
    return NextResponse.json(quota);
  } catch (err) {
    return toErrorResponse(err);
  }
}
