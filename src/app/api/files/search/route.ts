import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import {
  searchEntriesFiltered,
  listStarredPaths,
  type FileTypeFilter,
  type DateRangeFilter,
  type SortOption,
} from "@/lib/file-service";
import { toErrorResponse } from "@/lib/api-error";
import { getTagsForPaths, listPathsByTag } from "@/lib/tag-service";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const cfg = getConfig();
    const db = getDb(cfg.metaDir);
    const sp = request.nextUrl.searchParams;
    const q = sp.get("q") || "";
    const type = (sp.get("type") || "all") as FileTypeFilter;
    const dateRange = (sp.get("date") || "all") as DateRangeFilter;
    const sort = (sp.get("sort") || "name_asc") as SortOption;
    const dateFromRaw = sp.get("dateFrom");
    const dateToRaw = sp.get("dateTo");
    const limitRaw = sp.get("limit");
    const tag = sp.get("tag") || "";

    const dateFrom = dateFromRaw ? new Date(dateFromRaw).getTime() : undefined;
    const dateTo = dateToRaw
      ? new Date(dateToRaw).getTime() + 24 * 60 * 60 * 1000 - 1
      : undefined;
    const limit = limitRaw ? Number(limitRaw) : 300;

    let entries = await searchEntriesFiltered(cfg.dataDir, {
      query: q,
      type,
      dateRange,
      dateFrom,
      dateTo,
      sort,
      limit: Number.isFinite(limit) && limit > 0 ? limit : 300,
    });

    if (tag) {
      const taggedSet = new Set(listPathsByTag(db, tag));
      entries = entries.filter((e) => taggedSet.has(e.path));
    }

    return NextResponse.json({
      query: q,
      entries,
      starredPaths: listStarredPaths(db),
      tagsByPath: getTagsForPaths(db, entries.map((e) => e.path)),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
