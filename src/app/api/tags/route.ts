import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { resolveSafePath } from "@/lib/fs-guard";
import { guessMimeType, type FileEntry } from "@/lib/file-service";
import { toErrorResponse } from "@/lib/api-error";
import {
  listAllTags,
  addTag,
  removeTag,
  listPathsByTag,
} from "@/lib/tag-service";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const tag = request.nextUrl.searchParams.get("tag") || "";
    const tags = listAllTags(db);

    if (!tag) {
      return NextResponse.json({ tags });
    }

    const paths = listPathsByTag(db, tag);
    const entries: FileEntry[] = [];
    for (const rel of paths) {
      try {
        const abs = resolveSafePath(cfg.dataDir, rel);
        if (!fs.existsSync(abs)) continue;
        const st = await fs.promises.lstat(abs);
        if (st.isSymbolicLink()) continue;
        const isDir = st.isDirectory();
        entries.push({
          name: path.basename(abs),
          path: rel,
          isDir,
          size: isDir ? 0 : st.size,
          updatedAt: st.mtimeMs,
          mimeType: isDir ? null : guessMimeType(path.basename(abs)),
        });
      } catch {
        // Ignore stale or invalid paths
      }
    }

    return NextResponse.json({ tags, entries });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const body = (await request.json()) as { path?: string; tag?: string };
    const updated = addTag(db, body.path || "", body.tag || "");
    return NextResponse.json({ tags: updated });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const body = (await request.json()) as { path?: string; tag?: string };
    const updated = removeTag(db, body.path || "", body.tag || "");
    return NextResponse.json({ tags: updated });
  } catch (err) {
    return toErrorResponse(err);
  }
}
