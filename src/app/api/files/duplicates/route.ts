import { NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { findDuplicateFiles } from "@/lib/file-service";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function GET() {
  try {
    const cfg = getConfig();
    const groups = await findDuplicateFiles(cfg.dataDir);
    return NextResponse.json({ groups });
  } catch (err) {
    return toErrorResponse(err);
  }
}
