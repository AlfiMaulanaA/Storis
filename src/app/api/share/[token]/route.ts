import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { resolveSafePath } from "@/lib/fs-guard";
import { createSessionToken, verifySessionToken } from "@/lib/auth";
import {
  getShareMetadata,
  validateShareAccessAsync,
} from "@/lib/share-service";
import { serveFileResponse } from "@/lib/stream-service";
import { createZipStreamResponse } from "@/lib/zip-service";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

function shareCookieName(token: string): string {
  return `storis_share_${token.replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const body = (await request.json().catch(() => ({}))) as { pin?: string };
    const pin = typeof body.pin === "string" ? body.pin : undefined;

    const access = await validateShareAccessAsync(db, token, pin);
    if (access.status !== 200) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status }
      );
    }

    const res = NextResponse.json({ ok: true });
    const cookieVal = createSessionToken(`${cfg.sessionSecret}:${token}`, 3600);
    res.cookies.set(shareCookieName(token), cookieVal, {
      httpOnly: true,
      sameSite: "lax",
      path: `/api/share/${encodeURIComponent(token)}`,
      maxAge: 3600,
    });
    return res;
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);

    if (request.nextUrl.searchParams.get("meta") === "1") {
      const meta = getShareMetadata(db, token);
      if (!meta) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      if (Date.now() > meta.expiresAt) {
        return NextResponse.json({ error: "Expired" }, { status: 410 });
      }
      return NextResponse.json({
        name: path.basename(meta.path),
        hasPin: meta.hasPin,
        expiresAt: meta.expiresAt,
      });
    }

    const meta = getShareMetadata(db, token);
    if (!meta) {
      return NextResponse.json({ error: "Share link not found" }, { status: 404 });
    }
    if (Date.now() > meta.expiresAt) {
      return NextResponse.json({ error: "Share link has expired" }, { status: 410 });
    }

    if (meta.hasPin) {
      const cookieVal = request.cookies.get(shareCookieName(token))?.value || "";
      const cookieValid = verifySessionToken(
        cookieVal,
        `${cfg.sessionSecret}:${token}`
      );
      if (!cookieValid) {
        const headerPin = request.headers.get("x-share-pin") || undefined;
        const access = await validateShareAccessAsync(db, token, headerPin);
        if (access.status !== 200) {
          return NextResponse.json(
            { error: access.error },
            { status: access.status }
          );
        }
      }
    }

    const absPath = resolveSafePath(cfg.dataDir, meta.path);
    if (!fs.existsSync(absPath)) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    const stat = await fs.promises.stat(absPath);
    if (stat.isDirectory()) {
      return await createZipStreamResponse(
        cfg.dataDir,
        [meta.path],
        `${path.basename(absPath)}.zip`
      );
    }
    return await serveFileResponse(
      absPath,
      request.headers.get("range"),
      true
    );
  } catch (err) {
    return toErrorResponse(err);
  }
}
