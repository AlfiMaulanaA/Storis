import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { searchEntries } from "@/lib/file-service";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const cfg = getConfig();
    const q = request.nextUrl.searchParams.get("q") || "";
    const entries = await searchEntries(cfg.dataDir, q);
    return NextResponse.json({ query: q, entries });
  } catch (err) {
    return toErrorResponse(err);
  }
}
