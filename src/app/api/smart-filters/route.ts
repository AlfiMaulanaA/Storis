import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { toErrorResponse } from "@/lib/api-error";
import {
  listSmartFilters,
  createSmartFilter,
  deleteSmartFilter,
} from "@/lib/tag-service";

export const runtime = "nodejs";

export async function GET() {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    return NextResponse.json({ filters: listSmartFilters(db) });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const body = (await request.json()) as {
      name?: string;
      query?: string;
      typeFilter?: string;
      dateFilter?: string;
      tagFilter?: string;
      sortOption?: string;
    };
    const filter = createSmartFilter(db, {
      name: body.name || "",
      query: body.query,
      typeFilter: body.typeFilter,
      dateFilter: body.dateFilter,
      tagFilter: body.tagFilter,
      sortOption: body.sortOption,
    });
    return NextResponse.json({ filter }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const id = request.nextUrl.searchParams.get("id") || "";
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }
    deleteSmartFilter(db, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
