import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { guessMimeType } from "@/lib/file-service";

export function parseRangeHeader(
  rangeHeader: string | null,
  fileSize: number
): { start: number; end: number } | "invalid" | null {
  if (!rangeHeader) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return "invalid";

  const [, startStr, endStr] = match;
  if (!startStr && !endStr) return "invalid";

  let start: number;
  let end: number;

  if (!startStr) {
    const suffixLength = Number(endStr);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) return "invalid";
    start = Math.max(0, fileSize - suffixLength);
    end = fileSize - 1;
  } else {
    start = Number(startStr);
    end = endStr ? Math.min(fileSize - 1, Number(endStr)) : fileSize - 1;
  }

  if (
    fileSize === 0 ||
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    start >= fileSize ||
    start > end
  ) {
    return "invalid";
  }

  return { start, end };
}

export async function serveFileResponse(
  filePath: string,
  rangeHeader: string | null,
  download = false
): Promise<Response> {
  const stat = await fs.promises.stat(filePath);
  if (stat.isDirectory()) {
    return new Response("Cannot stream a directory", { status: 400 });
  }

  const fileName = path.basename(filePath);
  const mimeType = guessMimeType(fileName);
  const headers = new Headers({
    "Content-Type": mimeType,
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
  });

  if (mimeType === "image/svg+xml" && !download) {
    headers.set("Content-Security-Policy", "sandbox");
  }

  if (download) {
    headers.set(
      "Content-Disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`
    );
  }

  if (stat.size === 0) {
    if (rangeHeader) {
      return new Response(null, {
        status: 416,
        headers: {
          "Content-Range": "bytes */0",
        },
      });
    }
    headers.set("Content-Length", "0");
    return new Response(null, { status: 200, headers });
  }

  const parsedRange = parseRangeHeader(rangeHeader, stat.size);
  if (parsedRange === "invalid") {
    return new Response(null, {
      status: 416,
      headers: {
        "Content-Range": `bytes */${stat.size}`,
      },
    });
  }

  if (parsedRange) {
    const { start, end } = parsedRange;
    const chunkSize = end - start + 1;
    headers.set("Content-Range", `bytes ${start}-${end}/${stat.size}`);
    headers.set("Content-Length", String(chunkSize));
    const nodeStream = fs.createReadStream(filePath, { start, end });
    return new Response(Readable.toWeb(nodeStream) as ReadableStream, {
      status: 206,
      headers,
    });
  }

  headers.set("Content-Length", String(stat.size));
  const nodeStream = fs.createReadStream(filePath);
  return new Response(Readable.toWeb(nodeStream) as ReadableStream, {
    status: 200,
    headers,
  });
}
