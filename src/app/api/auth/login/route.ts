import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  verifyPassword,
} from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { password?: string };
    const password = typeof body.password === "string" ? body.password : "";
    const cfg = getConfig();

    if (!verifyPassword(password, cfg.password)) {
      return NextResponse.json(
        { error: "Password salah" },
        { status: 401 }
      );
    }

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
      { error: "Permintaan login tidak valid" },
      { status: 400 }
    );
  }
}
