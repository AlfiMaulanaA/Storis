import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { toErrorResponse } from "@/lib/api-error";
import { logActivity } from "@/lib/server-status";
import {
  VAULT_COOKIE_NAME,
  isVaultConfigured,
  setupVault,
  verifyVaultPassphrase,
  createVaultSession,
  getVaultSessionPassphrase,
  clearVaultSession,
  listVaultItems,
  addVaultItem,
  deleteVaultItem,
} from "@/lib/vault-service";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const configured = isVaultConfigured(db);
    const token = request.cookies.get(VAULT_COOKIE_NAME)?.value;
    const passphrase = getVaultSessionPassphrase(token);
    const unlocked = Boolean(configured && passphrase);
    const items = unlocked ? listVaultItems(db) : [];
    return NextResponse.json({ configured, unlocked, items });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const body = (await request.json()) as {
      action?: "setup" | "unlock" | "lock";
      passphrase?: string;
    };

    if (body.action === "lock") {
      const token = request.cookies.get(VAULT_COOKIE_NAME)?.value;
      clearVaultSession(token);
      const res = NextResponse.json({ ok: true, unlocked: false });
      res.cookies.delete(VAULT_COOKIE_NAME);
      return res;
    }

    const passphrase = body.passphrase || "";
    if (body.action === "setup") {
      if (isVaultConfigured(db)) {
        return NextResponse.json(
          { error: "Vault is already configured" },
          { status: 409 }
        );
      }
      setupVault(db, passphrase);
      const token = createVaultSession(passphrase);
      logActivity(db, "vault_setup", "vault");
      const res = NextResponse.json({ ok: true, configured: true, unlocked: true });
      res.cookies.set(VAULT_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 1800,
      });
      return res;
    }

    if (body.action === "unlock") {
      if (!verifyVaultPassphrase(db, passphrase)) {
        return NextResponse.json(
          { error: "Invalid vault PIN / passphrase" },
          { status: 401 }
        );
      }
      const token = createVaultSession(passphrase);
      logActivity(db, "vault_unlock", "vault");
      const res = NextResponse.json({ ok: true, unlocked: true });
      res.cookies.set(VAULT_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 1800,
      });
      return res;
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const token = request.cookies.get(VAULT_COOKIE_NAME)?.value;
    const passphrase = getVaultSessionPassphrase(token);
    if (!passphrase) {
      return NextResponse.json({ error: "Vault is locked" }, { status: 403 });
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }
    const buf = Buffer.from(await file.arrayBuffer());
    const item = await addVaultItem(cfg.metaDir, db, passphrase, file.name, buf);
    logActivity(db, "vault_upload", item.name);
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const token = request.cookies.get(VAULT_COOKIE_NAME)?.value;
    const passphrase = getVaultSessionPassphrase(token);
    if (!passphrase) {
      return NextResponse.json({ error: "Vault is locked" }, { status: 403 });
    }
    const id = request.nextUrl.searchParams.get("id") || "";
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }
    await deleteVaultItem(cfg.metaDir, db, id);
    logActivity(db, "vault_delete", id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
