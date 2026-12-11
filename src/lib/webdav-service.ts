import fs from "node:fs";
import path from "node:path";
import type Database from "better-sqlite3";
import { isHiddenSystemEntry, resolveSafePath, PathGuardError } from "@/lib/fs-guard";
import { assertQuotaAvailable, QuotaExceededError } from "@/lib/quota";
import { getQuotaPercent, verifyOwnerPassword } from "@/lib/settings-service";
import { serveFileResponse } from "@/lib/stream-service";
import { moveToTrash } from "@/lib/file-service";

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
  if (!authenticateBasic(request, db, envPassword)) {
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
    const baseHref = `/api/webdav/${relPath ? encodeURI(relPath) : ""}`.replace(
      /\/+$/,
      ""
    );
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
        const childHref = `${baseHref}/${encodeURIComponent(entry.name)}${cStat.isDirectory() ? "/" : ""}`;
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
    const buf = Buffer.from(await request.arrayBuffer());
    const maxPercent = getQuotaPercent(db);
    const prevSize = fs.existsSync(absTarget)
      ? (await fs.promises.stat(absTarget)).size
      : 0;
    try {
      await assertQuotaAvailable(
        dataDir,
        Math.max(0, buf.length - prevSize),
        maxPercent
      );
    } catch (e) {
      if (e instanceof QuotaExceededError) {
        return new Response(e.message, { status: 507 });
      }
      throw e;
    }
    await fs.promises.mkdir(path.dirname(absTarget), { recursive: true });
    await fs.promises.writeFile(absTarget, buf);
    return new Response(null, { status: fs.existsSync(absTarget) ? 204 : 201 });
  }

  if (method === "DELETE") {
    if (!fs.existsSync(absTarget)) {
      return new Response("Not Found", { status: 404 });
    }
    await moveToTrash(dataDir, db, relPath);
    return new Response(null, { status: 204 });
  }

  if (method === "MOVE") {
    const destHeader = request.headers.get("destination") || "";
    const marker = "/api/webdav/";
    const idx = destHeader.indexOf(marker);
    if (idx < 0) return new Response("Bad Gateway", { status: 400 });
    const destRel = decodeURIComponent(destHeader.slice(idx + marker.length)).replace(
      /^\/+|\/+$/g,
      ""
    );
    let absDest: string;
    try {
      absDest = resolveSafePath(dataDir, destRel);
    } catch {
      return new Response("Forbidden", { status: 403 });
    }
    if (!fs.existsSync(absTarget)) {
      return new Response("Not Found", { status: 404 });
    }
    await fs.promises.mkdir(path.dirname(absDest), { recursive: true });
    await fs.promises.rename(absTarget, absDest);
    return new Response(null, { status: 201 });
  }

  return new Response("Method Not Allowed", { status: 405 });
}
