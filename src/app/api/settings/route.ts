import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import {
  getQuotaPercent,
  setQuotaPercent,
  updateOwnerPassword,
} from "@/lib/settings-service";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function GET() {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    return NextResponse.json({ quotaPercent: getQuotaPercent(db) });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const body = (await request.json()) as {
      quotaPercent?: number;
      currentPassword?: string;
      newPassword?: string;
    };

    if (body.quotaPercent !== undefined) {
      setQuotaPercent(db, Number(body.quotaPercent));
    }

    if (body.newPassword !== undefined) {
      updateOwnerPassword(
        db,
        body.currentPassword || "",
        body.newPassword,
        cfg.password
      );
    }

    return NextResponse.json({
      ok: true,
      quotaPercent: getQuotaPercent(db),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
