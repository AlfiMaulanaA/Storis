import type { NextApiRequest, NextApiResponse } from "next";
import { Readable } from "node:stream";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { handleWebDavRequest } from "@/lib/webdav-service";

export const config = {
  api: {
    bodyParser: false,
    responseLimit: false,
  },
};

export default async function webdavHandler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const pathParam = req.query.path;
  const segments = Array.isArray(pathParam)
    ? pathParam
    : pathParam
      ? [pathParam]
      : [];
  const relPath = segments.join("/");

  const cfg = getConfig();
  const db = getDb(cfg.metaDir);

  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (Array.isArray(v)) headers.set(k, v.join(", "));
    else if (typeof v === "string") headers.set(k, v);
  }

  const method = (req.method || "GET").toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD" && method !== "OPTIONS" && method !== "PROPFIND" && method !== "DELETE" && method !== "MOVE" && method !== "MKCOL";

  const webReq = new Request(`http://localhost${req.url || "/api/webdav"}`, {
    method,
    headers,
    ...(hasBody
      ? {
          body: Readable.toWeb(req) as unknown as ReadableStream,
          duplex: "half",
        }
      : {}),
  } as RequestInit);

  const webRes = await handleWebDavRequest(
    webReq,
    relPath,
    cfg.dataDir,
    db,
    cfg.password
  );

  res.status(webRes.status);
  webRes.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });

  if (!webRes.body) {
    res.end();
    return;
  }

  const nodeStream = Readable.fromWeb(
    webRes.body as unknown as import("node:stream/web").ReadableStream
  );
  nodeStream.pipe(res);
}
