import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type Database from "better-sqlite3";
import {
  isHiddenSystemEntry,
  resolveSafePath,
  PathGuardError,
} from "@/lib/fs-guard";
import { assertQuotaAvailable, QuotaExceededError } from "@/lib/quota";
import { getQuotaPercent, verifyOwnerPassword } from "@/lib/settings-service";
import { serveFileResponse } from "@/lib/stream-service";
import {
  ConflictError,
  NotFoundError,
  moveToTrash,
  renameOrMoveEntry,
} from "@/lib/file-service";
import { snapshotFileVersion } from "@/lib/version-service";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function authenticateBasic(
  request: Request,
  db: Database.Database,
  envPassword: string
): boolean {
  const auth = request.headers.get("authorization") || "";
  if (!auth.toLowerCase().startsWith("basic ")) return false;
  const decoded = Buffer.from(auth.slice(6).trim(), "base64").toString("utf8");
  const idx = decoded.indexOf(":");
  if (idx < 0) return false;
  const pass = decoded.slice(idx + 1);
  return verifyOwnerPassword(db, pass, envPassword);
}

function authenticateSessionCookie(request: Request): boolean {
  const secret = process.env.STORIS_SESSION_SECRET?.trim() || "";
  if (!secret) return false;
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!match) return false;
  const token = decodeURIComponent(match.slice(SESSION_COOKIE_NAME.length + 1));
  return verifySessionToken(token, secret);
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildPropResponse(
  href: string,
  stat: fs.Stats,
  displayName: string
): string {
  const isDir = stat.isDirectory();
  const modified = stat.mtime.toUTCString();
  return `  <D:response>
    <D:href>${escapeXml(href)}</D:href>
    <D:propstat>
      <D:prop>
        <D:displayname>${escapeXml(displayName)}</D:displayname>
        <D:getlastmodified>${escapeXml(modified)}</D:getlastmodified>
        ${
          isDir
            ? "<D:resourcetype><D:collection/></D:resourcetype>"
            : `<D:resourcetype/><D:getcontentlength>${stat.size}</D:getcontentlength>`
        }
      </D:prop>
      <D:status>HTTP/1.1 200 OK</D:status>
    </D:propstat>
  </D:response>`;
}

export async function handleWebDavRequest(
  request: Request,
  relPath: string,
  dataDir: string,
  db: Database.Database,
  envPassword: string
): Promise<Response> {
  if (!authenticateBasic(request, db, envPassword) && !authenticateSessionCookie(request)) {
    const accept = request.headers.get("accept") || "";
    const hasAuth = Boolean(request.headers.get("authorization"));
    if (request.method.toUpperCase() === "GET" && accept.includes("text/html") && !hasAuth) {
      return new Response(null, {
        status: 302,
        headers: { Location: "/login" },
      });
    }
    return new Response("Unauthorized", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Storis"' },
    });
  }

  let absTarget: string;
  try {
    absTarget = resolveSafePath(dataDir, relPath);
  } catch (e) {
    if (e instanceof PathGuardError) {
      return new Response(e.message, { status: 403 });
    }
    return new Response("Forbidden", { status: 403 });
  }

  const rootAbs = path.resolve(dataDir);
  const method = request.method.toUpperCase();

  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        Allow: "OPTIONS, PROPFIND, GET, HEAD, PUT, MKCOL, DELETE, MOVE",
        DAV: "1",
      },
    });
  }

  if (method === "PROPFIND") {
    if (!fs.existsSync(absTarget)) {
      return new Response("Not Found", { status: 404 });
    }
    const stat = await fs.promises.lstat(absTarget);
    const depth = request.headers.get("depth") || "1";
    const encodedBase = relPath
      ? relPath.split("/").filter(Boolean).map(encodeURIComponent).join("/")
      : "";
    const baseHref = `/api/webdav${encodedBase ? `/${encodedBase}` : ""}`;
    const responses: string[] = [
      buildPropResponse(
        stat.isDirectory() ? `${baseHref}/` : baseHref,
        stat,
        path.basename(absTarget) || "Storis"
      ),
    ];

    if (stat.isDirectory() && depth !== "0") {
      const entries = await fs.promises.readdir(absTarget, {
        withFileTypes: true,
      });
      for (const entry of entries) {
        if (isHiddenSystemEntry(entry.name) || entry.isSymbolicLink()) continue;
        const childAbs = path.join(absTarget, entry.name);
        let cStat: fs.Stats;
        try {
          cStat = await fs.promises.lstat(childAbs);
        } catch {
          continue;
        }
        if (cStat.isSymbolicLink()) continue;
        const childHref = `${baseHref}/${encodeURIComponent(entry.name)}${
          cStat.isDirectory() ? "/" : ""
        }`;
        responses.push(buildPropResponse(childHref, cStat, entry.name));
      }
    }

    const xml = `<?xml version="1.0" encoding="utf-8"?>
<D:multistatus xmlns:D="DAV:">
${responses.join("\n")}
</D:multistatus>`;
    return new Response(xml, {
      status: 207,
      headers: { "Content-Type": "application/xml; charset=utf-8" },
    });
  }

  if (method === "GET" || method === "HEAD") {
    if (!fs.existsSync(absTarget)) {
      return new Response("Not Found", { status: 404 });
    }
    const targetStat = await fs.promises.lstat(absTarget);
    if (targetStat.isDirectory()) {
      if (method === "HEAD") {
        return new Response(null, {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      }
      const entries = await fs.promises.readdir(absTarget, {
        withFileTypes: true,
      });
      const cleanRel = relPath.replace(/^\/+|\/+$/g, "");
      const baseHref = `/api/webdav${cleanRel ? `/${cleanRel.split("/").map(encodeURIComponent).join("/")}` : ""}`;
      const parentRel = cleanRel.includes("/")
        ? cleanRel.slice(0, cleanRel.lastIndexOf("/"))
        : "";
      const parentHref = `/api/webdav${parentRel ? `/${parentRel.split("/").map(encodeURIComponent).join("/")}` : ""}`;

      const rows = entries
        .filter((e) => !isHiddenSystemEntry(e.name) && !e.isSymbolicLink())
        .sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name))
        .map((e) => {
          const href = `${baseHref}/${encodeURIComponent(e.name)}${e.isDirectory() ? "/" : ""}`;
          const icon = e.isDirectory() ? "📁" : "📄";
          return `<li><a href="${href}">${icon} ${escapeHtml(e.name)}</a></li>`;
        })
        .join("\n");

      const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Storis WebDAV — /${escapeHtml(cleanRel)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f7f9fc; color: #1f1f1f; margin: 0; padding: 24px; }
    .card { max-width: 720px; margin: 0 auto; background: #fff; border: 1px solid #e5e9f0; border-radius: 16px; padding: 24px; }
    h1 { font-size: 18px; margin: 0 0 8px; }
    p { font-size: 13px; color: #5f6368; margin: 0 0 16px; }
    ul { list-style: none; padding: 0; margin: 0; border-top: 1px solid #e5e9f0; }
    li { border-bottom: 1px solid #e5e9f0; }
    a { display: block; padding: 10px 8px; color: #0b57d0; text-decoration: none; font-size: 14px; }
    a:hover { background: #f0f4f9; }
    .top-link { display: inline-block; margin-bottom: 14px; padding: 6px 12px; border-radius: 999px; background: #e8f0fe; color: #0b57d0; font-size: 12px; font-weight: 600; }
  </style>
</head>
<body>
  <div class="card">
    <a class="top-link" href="/">← Back to Storis Drive</a>
    <h1>WebDAV Directory: /${escapeHtml(cleanRel)}</h1>
    <p>Mount this URL in macOS Finder, Windows Explorer, or Linux Files using username <strong>owner</strong> and your Storis password.</p>
    <ul>
      ${cleanRel ? `<li><a href="${parentHref}">↩ .. (Parent Directory)</a></li>` : ""}
      ${rows || "<li style='padding:12px 8px;color:#5f6368;font-size:13px;'>Empty directory</li>"}
    </ul>
  </div>
</body>
</html>`;
      return new Response(html, {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }

    const res = await serveFileResponse(
      absTarget,
      request.headers.get("range"),
      false
    );
    if (method === "HEAD") {
      return new Response(null, { status: res.status, headers: res.headers });
    }
    return res;
  }

  if (method === "MKCOL") {
    if (fs.existsSync(absTarget)) {
      return new Response("Method Not Allowed", { status: 405 });
    }
    await fs.promises.mkdir(absTarget, { recursive: true });
    return new Response(null, { status: 201 });
  }

  if (method === "PUT") {
    if (absTarget === rootAbs) {
      return new Response("Cannot PUT to root directory", { status: 405 });
    }
    const existed = fs.existsSync(absTarget);
    if (existed && (await fs.promises.lstat(absTarget)).isDirectory()) {
      return new Response("Conflict: target is a directory", { status: 409 });
    }

    const maxPercent = getQuotaPercent(db);
    const prevSize = existed ? (await fs.promises.stat(absTarget)).size : 0;
    const contentLength = Number(request.headers.get("content-length") || "0");
    if (Number.isFinite(contentLength) && contentLength > prevSize) {
      try {
        await assertQuotaAvailable(
          dataDir,
          contentLength - prevSize,
          maxPercent
        );
      } catch (e) {
        if (e instanceof QuotaExceededError) {
          return new Response(e.message, { status: 507 });
        }
        throw e;
      }
    }

    const tmpDir = path.join(dataDir, ".storis-tmp");
    await fs.promises.mkdir(tmpDir, { recursive: true });
    const tmpFile = path.join(tmpDir, `webdav-${crypto.randomUUID()}`);

    try {
      if (request.body) {
        const reader = request.body.getReader();
        const ws = fs.createWriteStream(tmpFile);
        let written = 0;
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value && value.length > 0) {
              written += value.length;
              if (written > prevSize) {
                await assertQuotaAvailable(
                  dataDir,
                  Math.min(value.length, written - prevSize),
                  maxPercent
                );
              }
              await new Promise<void>((resolve, reject) => {
                ws.write(value, (err) => (err ? reject(err) : resolve()));
              });
            }
          }
          await new Promise<void>((resolve, reject) => {
            ws.end((err?: Error | null) => (err ? reject(err) : resolve()));
          });
        } catch (err) {
          ws.destroy();
          await reader.cancel().catch(() => {});
          throw err;
        }
      } else {
        await fs.promises.writeFile(tmpFile, Buffer.alloc(0));
      }

      if (existed) {
        await snapshotFileVersion(
          path.dirname(db.name),
          db,
          relPath,
          absTarget,
          "webdav"
        );
      }
      await fs.promises.mkdir(path.dirname(absTarget), { recursive: true });
      await fs.promises.rename(tmpFile, absTarget);
      return new Response(null, { status: existed ? 204 : 201 });
    } catch (e) {
      await fs.promises.rm(tmpFile, { force: true }).catch(() => {});
      if (e instanceof QuotaExceededError) {
        return new Response(e.message, { status: 507 });
      }
      throw e;
    }
  }

  if (method === "DELETE") {
    if (absTarget === rootAbs) {
      return new Response("Cannot delete root", { status: 403 });
    }
    try {
      await moveToTrash(dataDir, db, relPath);
      return new Response(null, { status: 204 });
    } catch (e) {
      if (e instanceof NotFoundError) {
        return new Response("Not Found", { status: 404 });
      }
      throw e;
    }
  }

  if (method === "MOVE") {
    const destHeader = request.headers.get("destination") || "";
    const marker = "/api/webdav/";
    const idx = destHeader.indexOf(marker);
    if (idx < 0) return new Response("Bad Request", { status: 400 });
    let destRel: string;
    try {
      destRel = decodeURIComponent(destHeader.slice(idx + marker.length)).replace(
        /^\/+|\/+$/g,
        ""
      );
    } catch {
      return new Response("Invalid Destination URI", { status: 400 });
    }
    try {
      await renameOrMoveEntry(dataDir, relPath, destRel);
      return new Response(null, { status: 201 });
    } catch (e) {
      if (e instanceof PathGuardError) return new Response(e.message, { status: 403 });
      if (e instanceof NotFoundError) return new Response(e.message, { status: 404 });
      if (e instanceof ConflictError) return new Response(e.message, { status: 409 });
      return new Response(e instanceof Error ? e.message : "Bad Request", {
        status: 400,
      });
    }
  }

  return new Response("Method Not Allowed", { status: 405 });
}
