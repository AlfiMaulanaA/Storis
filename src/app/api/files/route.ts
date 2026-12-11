import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import {
  createFolder,
  listDirectory,
  listStarredPaths,
  moveToTrash,
  renameOrMoveEntry,
} from "@/lib/file-service";
import { logActivity } from "@/lib/server-status";
import { toErrorResponse } from "@/lib/api-error";
import { getTagsForPaths } from "@/lib/tag-service";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const relPath = request.nextUrl.searchParams.get("path") || "";
    const entries = await listDirectory(cfg.dataDir, relPath);
    return NextResponse.json({
      path: relPath,
      entries,
      starredPaths: listStarredPaths(db),
      tagsByPath: getTagsForPaths(db, entries.map((e) => e.path)),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const body = (await request.json()) as { path?: string; name?: string };
    const entry = await createFolder(
      cfg.dataDir,
      body.path || "",
      body.name || ""
    );
    logActivity(db, "create_folder", entry.path);
    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const body = (await request.json()) as {
      sourcePath?: string;
      targetPath?: string;
    };
    const entry = await renameOrMoveEntry(
      cfg.dataDir,
      body.sourcePath || "",
      body.targetPath || ""
    );
    logActivity(db, "move_rename", entry.path, `from ${body.sourcePath || ""}`);
    return NextResponse.json({ entry });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const body = (await request.json()) as { paths?: string[]; path?: string };
    const targets = Array.isArray(body.paths)
      ? body.paths
      : body.path
        ? [body.path]
        : [];
    const trashed = [];
    for (const p of targets) {
      trashed.push(await moveToTrash(cfg.dataDir, db, p));
      logActivity(db, "trash", p);
    }
    return NextResponse.json({ trashed });
  } catch (err) {
    return toErrorResponse(err);
  }
}
