import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { SESSION_COOKIE_NAME, createSessionToken } from "@/lib/auth";
import { verifyOwnerPassword } from "@/lib/settings-service";
import { logActivity } from "@/lib/server-status";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { password?: string };
    const password = typeof body.password === "string" ? body.password : "";
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);

    if (!verifyOwnerPassword(db, password, cfg.password)) {
      logActivity(db, "login_failed", "owner");
      return NextResponse.json(
        { error: "Incorrect password" },
        { status: 401 }
      );
    }

    logActivity(db, "login", "owner");
    const token = createSessionToken(cfg.sessionSecret);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: "Invalid login request" },
      { status: 400 }
    );
  }
}
