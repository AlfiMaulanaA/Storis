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
          let sizeText = "-";
          let modText = "-";
          try {
            const st = fs.lstatSync(path.join(absTarget, e.name));
            if (!e.isDirectory()) {
              const b = st.size;
              sizeText =
                b < 1024
                  ? `${b} B`
                  : b < 1024 * 1024
                    ? `${(b / 1024).toFixed(1)} KB`
                    : b < 1024 * 1024 * 1024
                      ? `${(b / (1024 * 1024)).toFixed(1)} MB`
                      : `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
            }
            modText = st.mtime.toLocaleString();
          } catch {
            // ignore stat error
          }
          const iconSvg = e.isDirectory()
            ? `<svg class="icon folder" viewBox="0 0 24 24" fill="currentColor"><path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"/></svg>`
            : `<svg class="icon file" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>`;
          return `<tr>
            <td><a class="row-link" href="${href}">${iconSvg}<span>${escapeHtml(e.name)}</span></a></td>
            <td class="num">${sizeText}</td>
            <td class="num">${escapeHtml(modText)}</td>
          </tr>`;
        })
        .join("\n");

      const parts = cleanRel ? cleanRel.split("/").filter(Boolean) : [];
      const breadcrumbs = [
        `<a class="crumb" href="/api/webdav">WebDAV Root</a>`,
        ...parts.map((part, idx) => {
          const sub = parts.slice(0, idx + 1).map(encodeURIComponent).join("/");
          return `<span class="sep">/</span><a class="crumb" href="/api/webdav/${sub}/">${escapeHtml(part)}</a>`;
        }),
      ].join("");

      const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Storis WebDAV — /${escapeHtml(cleanRel)}</title>
  <script>
    try { if (localStorage.getItem('storis_theme') === 'dark') document.documentElement.classList.add('dark'); } catch (e) {}
  </script>
  <style>
    :root {
      --bg: #f7f9fc; --surface: #ffffff; --surface-2: #f0f4f9; --border: #e5e9f0;
      --text: #1f1f1f; --muted: #5f6368; --primary: #0b57d0; --primary-soft: #e8f0fe;
    }
    html.dark {
      --bg: #0b1120; --surface: #111827; --surface-2: #1e293b; --border: #1e293b;
      --text: #f1f5f9; --muted: #94a3b8; --primary: #60a5fa; --primary-soft: rgba(30,58,138,0.4);
    }
    * { box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: var(--bg); color: var(--text); margin: 0; min-height: 100vh; }
    header { height: 64px; padding: 0 20px; display: flex; align-items: center; justify-content: space-between; max-width: 1040px; margin: 0 auto; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 17px; color: var(--text); text-decoration: none; }
    .btn { display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 999px; background: var(--surface); border: 1px solid var(--border); color: var(--text); text-decoration: none; font-size: 12px; font-weight: 500; cursor: pointer; }
    .btn:hover { background: var(--surface-2); }
    main { max-width: 1040px; margin: 0 auto; padding: 0 16px 32px; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; padding: 24px; }
    .breadcrumbs { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 16px; font-weight: 600; margin-bottom: 8px; }
    .crumb { color: var(--text); text-decoration: none; padding: 4px 8px; border-radius: 8px; }
    .crumb:hover { background: var(--surface-2); }
    .sep { color: var(--muted); font-weight: 400; }
    .hint { font-size: 12px; color: var(--muted); margin: 0 0 18px; line-height: 1.5; }
    .hint code { background: var(--surface-2); padding: 2px 6px; border-radius: 6px; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { text-align: left; font-size: 12px; font-weight: 500; color: var(--muted); padding: 10px 12px; border-bottom: 1px solid var(--border); }
    td { padding: 4px 12px; border-bottom: 1px solid var(--border); }
    tr:last-child td { border-bottom: none; }
    tr:hover td { background: var(--surface-2); }
    .row-link { display: flex; align-items: center; gap: 10px; padding: 8px 0; color: var(--text); text-decoration: none; font-weight: 500; }
    .row-link:hover { color: var(--primary); }
    .icon { width: 18px; height: 18px; flex-shrink: 0; }
    .icon.folder { color: var(--muted); }
    .icon.file { color: var(--primary); }
    .num { color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .empty { padding: 32px 12px; text-align: center; color: var(--muted); font-size: 13px; }
  </style>
</head>
<body>
  <header>
    <a class="brand" href="/">
      <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
        <rect width="36" height="36" rx="10" fill="#0B57D0" />
        <path d="M11 13.5C11 12.12 12.12 11 13.5 11H16.5L18.5 13H22.5C23.88 13 25 14.12 25 15.5V22.5C25 23.88 23.88 25 22.5 25H13.5C12.12 25 11 23.88 11 22.5V13.5Z" fill="white" />
      </svg>
      <span>Storis WebDAV</span>
    </a>
    <a class="btn" href="/">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <span>Back to Drive</span>
    </a>
  </header>
  <main>
    <div class="card">
      <div class="breadcrumbs">${breadcrumbs}</div>
      <p class="hint">
        Mount this endpoint in macOS Finder, Windows Explorer, or Linux Files using username <code>owner</code> and your Storis password.
      </p>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Size</th>
            <th>Modified</th>
          </tr>
        </thead>
        <tbody>
          ${cleanRel ? `<tr><td colspan="3"><a class="row-link" href="${parentHref}"><svg class="icon folder" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>.. (Parent folder)</span></a></td></tr>` : ""}
          ${rows || `<tr><td colspan="3" class="empty">This folder is empty.</td></tr>`}
        </tbody>
      </table>
    </div>
  </main>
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
