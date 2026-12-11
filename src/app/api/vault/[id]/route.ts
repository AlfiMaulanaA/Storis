import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { toErrorResponse } from "@/lib/api-error";
import {
  VAULT_COOKIE_NAME,
  getVaultSessionPassphrase,
  readVaultItem,
} from "@/lib/vault-service";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const token = request.cookies.get(VAULT_COOKIE_NAME)?.value;
    const passphrase = getVaultSessionPassphrase(token);
    if (!passphrase) {
      return NextResponse.json({ error: "Vault is locked" }, { status: 403 });
    }

    const { item, buffer } = await readVaultItem(
      cfg.metaDir,
      db,
      passphrase,
      id
    );
    const download = request.nextUrl.searchParams.get("download") === "1";
    const disposition = download ? "attachment" : "inline";

    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": item.mimeType || "application/octet-stream",
        "Content-Length": String(buffer.length),
        "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(item.name)}`,
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
