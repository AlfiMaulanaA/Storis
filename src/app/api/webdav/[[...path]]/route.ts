import { NextRequest } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { handleWebDavRequest } from "@/lib/webdav-service";

export const runtime = "nodejs";

async function handler(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> }
) {
  const { path: segments } = await context.params;
  const relPath = Array.isArray(segments)
    ? segments.map((s) => decodeURIComponent(s)).join("/")
    : "";
  const cfg = getConfig();
  const db = getDb(cfg.metaDir);
  return handleWebDavRequest(request, relPath, cfg.dataDir, db, cfg.password);
}

export const GET = handler;
export const HEAD = handler;
export const PUT = handler;
export const DELETE = handler;
export const OPTIONS = handler;
export const PROPFIND = handler;
export const MKCOL = handler;
export const MOVE = handler;
