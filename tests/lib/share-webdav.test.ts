import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getDb } from "@/lib/db";
import { createShareLink, validateShareAccess } from "@/lib/share-service";
import { handleWebDavRequest } from "@/lib/webdav-service";

describe("temporary share links and WebDAV", () => {
  let root: string;
  let dataDir: string;
  let metaDir: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "storis-t5p2-"));
    dataDir = path.join(root, "data");
    metaDir = path.join(root, "meta");
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(path.join(dataDir, "doc.txt"), "shared");
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("enforces PIN and expiration on share links", () => {
    const db = getDb(metaDir);
    const link = createShareLink(db, "doc.txt", 3600, "1234");
    expect(validateShareAccess(db, link.id, undefined).status).toBe(401);
    expect(validateShareAccess(db, link.id, "9999").status).toBe(401);
    expect(validateShareAccess(db, link.id, "1234")).toEqual({
      status: 200,
      path: "doc.txt",
    });

    const expired = createShareLink(db, "doc.txt", -10);
    expect(validateShareAccess(db, expired.id).status).toBe(410);
  });

  it("requires Basic auth on WebDAV and blocks hidden system paths", async () => {
    const db = getDb(metaDir);
    const unauth = await handleWebDavRequest(
      new Request("http://localhost/api/webdav/", { method: "PROPFIND" }),
      "",
      dataDir,
      db,
      "pass"
    );
    expect(unauth.status).toBe(401);

    const authHeader = "Basic " + Buffer.from("owner:pass").toString("base64");
    const propfind = await handleWebDavRequest(
      new Request("http://localhost/api/webdav/", {
        method: "PROPFIND",
        headers: { Authorization: authHeader, Depth: "1" },
      }),
      "",
      dataDir,
      db,
      "pass"
    );
    expect(propfind.status).toBe(207);
    expect(await propfind.text()).toContain("doc.txt");

    const forbidden = await handleWebDavRequest(
      new Request("http://localhost/api/webdav/.storis-trash", {
        method: "GET",
        headers: { Authorization: authHeader },
      }),
      ".storis-trash",
      dataDir,
      db,
      "pass"
    );
    expect(forbidden.status).toBe(403);

    // WebDAV PUT returns 201 for new file, 204 for overwrite, and rejects self-move
    const putNew = await handleWebDavRequest(
      new Request("http://localhost/api/webdav/new.txt", {
        method: "PUT",
        headers: { Authorization: authHeader },
        body: "created",
      }),
      "new.txt",
      dataDir,
      db,
      "pass"
    );
    expect(putNew.status).toBe(201);

    const putOverwrite = await handleWebDavRequest(
      new Request("http://localhost/api/webdav/new.txt", {
        method: "PUT",
        headers: { Authorization: authHeader },
        body: "updated",
      }),
      "new.txt",
      dataDir,
      db,
      "pass"
    );
    expect(putOverwrite.status).toBe(204);

    // Share link rate-limits repeated failed PIN attempts (429)
    const pinLink = createShareLink(db, "doc.txt", 3600, "4321");
    for (let i = 0; i < 5; i++) {
      expect(validateShareAccess(db, pinLink.id, "0000").status).toBe(401);
    }
    expect(validateShareAccess(db, pinLink.id, "4321").status).toBe(429);
  });
});
