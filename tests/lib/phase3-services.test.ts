import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/lib/db";
import {
  snapshotFileVersion,
  listFileVersions,
  restoreFileVersion,
} from "@/lib/version-service";
import {
  isVaultConfigured,
  setupVault,
  verifyVaultPassphrase,
  addVaultItem,
  readVaultItem,
  listVaultItems,
  deleteVaultItem,
} from "@/lib/vault-service";
import {
  addTag,
  removeTag,
  listAllTags,
  listPathsByTag,
  createSmartFilter,
  listSmartFilters,
  deleteSmartFilter,
} from "@/lib/tag-service";
import {
  createUploadRequest,
  getUploadRequestMeta,
  verifyUploadRequestPin,
  saveDropzoneFile,
} from "@/lib/dropzone-service";

describe("Phase 3 backend services", () => {
  let tmpRoot: string;
  let dataDir: string;
  let metaDir: string;

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "storis-p3-"));
    dataDir = path.join(tmpRoot, "data");
    metaDir = path.join(tmpRoot, "meta");
    fs.mkdirSync(dataDir, { recursive: true });
    fs.mkdirSync(metaDir, { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  it("snapshots and restores file versions reversibly", async () => {
    const db = getDb(metaDir);
    const absFile = path.join(dataDir, "notes.txt");
    fs.writeFileSync(absFile, "v1 content", "utf8");

    const snap1 = await snapshotFileVersion(
      metaDir,
      db,
      "notes.txt",
      absFile,
      "edit"
    );
    expect(snap1).not.toBeNull();

    fs.writeFileSync(absFile, "v2 content", "utf8");
    const versions = listFileVersions(db, "notes.txt");
    expect(versions).toHaveLength(1);

    await restoreFileVersion(dataDir, metaDir, db, versions[0].id, 100);
    expect(fs.readFileSync(absFile, "utf8")).toBe("v1 content");

    // Restoring also snapshotted v2 before overwriting
    const afterRestore = listFileVersions(db, "notes.txt");
    expect(afterRestore).toHaveLength(2);
  });

  it("encrypts, verifies, reads, and deletes Vault items with AES-256-GCM", async () => {
    const db = getDb(metaDir);
    expect(isVaultConfigured(db)).toBe(false);

    setupVault(db, "secret-pin-1234");
    expect(isVaultConfigured(db)).toBe(true);
    expect(verifyVaultPassphrase(db, "wrong")).toBe(false);
    expect(verifyVaultPassphrase(db, "secret-pin-1234")).toBe(true);

    const secretPayload = Buffer.from("KTP-1234567890-CONFIDENTIAL", "utf8");
    const added = await addVaultItem(
      metaDir,
      db,
      "secret-pin-1234",
      "ktp.txt",
      secretPayload
    );

    const encOnDisk = fs.readFileSync(
      path.join(metaDir, "vault", `${added.id}.enc`)
    );
    expect(encOnDisk.includes(secretPayload)).toBe(false);

    const { buffer } = await readVaultItem(
      metaDir,
      db,
      "secret-pin-1234",
      added.id
    );
    expect(buffer.toString("utf8")).toBe("KTP-1234567890-CONFIDENTIAL");
    expect(listVaultItems(db)).toHaveLength(1);

    await expect(
      readVaultItem(metaDir, db, "wrong-pin", added.id)
    ).rejects.toThrow();

    await deleteVaultItem(metaDir, db, added.id);
    expect(listVaultItems(db)).toHaveLength(0);
  });

  it("manages file tags and smart filters", () => {
    const db = getDb(metaDir);
    addTag(db, "Documents/tax.pdf", "#Pajak 2026");
    addTag(db, "Documents/tax.pdf", "important");
    expect(listPathsByTag(db, "pajak-2026")).toEqual(["Documents/tax.pdf"]);
    expect(listAllTags(db)).toHaveLength(2);

    removeTag(db, "Documents/tax.pdf", "important");
    expect(listAllTags(db)).toHaveLength(1);

    const sf = createSmartFilter(db, {
      name: "Tax Docs",
      typeFilter: "document",
      tagFilter: "pajak-2026",
    });
    expect(listSmartFilters(db).map((x) => x.name)).toContain("Tax Docs");
    deleteSmartFilter(db, sf.id);
    expect(listSmartFilters(db)).toHaveLength(0);
  });

  it("creates upload request dropzone with PIN and auto-renames collisions", async () => {
    const db = getDb(metaDir);
    const req = createUploadRequest(db, {
      targetDir: "Inbox",
      title: "Send Photos",
      pin: "4321",
    });

    const meta = getUploadRequestMeta(db, req.id);
    expect(meta.hasPin).toBe(true);
    expect(verifyUploadRequestPin(db, req.id, "0000")).toBe(false);
    expect(verifyUploadRequestPin(db, req.id, "4321")).toBe(true);

    const first = await saveDropzoneFile(
      dataDir,
      db,
      req.id,
      "photo.jpg",
      Buffer.from("img1"),
      100
    );
    const second = await saveDropzoneFile(
      dataDir,
      db,
      req.id,
      "photo.jpg",
      Buffer.from("img2"),
      100
    );

    expect(first.savedName).toBe("photo.jpg");
    expect(second.savedName).toBe("photo (1).jpg");
    expect(getUploadRequestMeta(db, req.id).uploadCount).toBe(2);
  });
});
