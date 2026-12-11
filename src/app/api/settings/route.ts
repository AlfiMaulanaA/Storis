import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import {
  getQuotaPercent,
  setQuotaPercent,
  getTrashRetentionDays,
  setTrashRetentionDays,
  updateOwnerPassword,
} from "@/lib/settings-service";
import { logActivity } from "@/lib/server-status";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function GET() {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    return NextResponse.json({
      quotaPercent: getQuotaPercent(db),
      trashRetentionDays: getTrashRetentionDays(db),
    });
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
      trashRetentionDays?: number;
      currentPassword?: string;
      newPassword?: string;
    };

    if (body.quotaPercent !== undefined) {
      setQuotaPercent(db, Number(body.quotaPercent));
      logActivity(db, "update_quota", `${body.quotaPercent}%`);
    }

    if (body.trashRetentionDays !== undefined) {
      setTrashRetentionDays(db, Number(body.trashRetentionDays));
      logActivity(db, "update_retention", `${body.trashRetentionDays}d`);
    }

    if (body.newPassword !== undefined) {
      updateOwnerPassword(
        db,
        body.currentPassword || "",
        body.newPassword,
        cfg.password
      );
      logActivity(db, "update_password", "owner");
    }

    return NextResponse.json({
      ok: true,
      quotaPercent: getQuotaPercent(db),
      trashRetentionDays: getTrashRetentionDays(db),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
