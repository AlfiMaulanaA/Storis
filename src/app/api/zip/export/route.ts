import { NextRequest } from "next/server";
import { getConfig } from "@/lib/config";
import { createZipStreamResponse } from "@/lib/zip-service";
import { toErrorResponse } from "@/lib/api-error";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const cfg = getConfig();
    const body = (await request.json()) as {
      paths?: string[];
      archiveName?: string;
    };
    const paths = Array.isArray(body.paths) ? body.paths : [];
    return await createZipStreamResponse(
      cfg.dataDir,
      paths,
      body.archiveName || "storis-export.zip"
    );
  } catch (err) {
    return toErrorResponse(err);
  }
}
