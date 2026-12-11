import { NextResponse } from "next/server";
import { PathGuardError } from "@/lib/fs-guard";
import { QuotaExceededError } from "@/lib/quota";
import { ConflictError, NotFoundError } from "@/lib/file-service";

export function toErrorResponse(err: unknown): NextResponse {
  if (
    err instanceof PathGuardError ||
    err instanceof QuotaExceededError ||
    err instanceof ConflictError ||
    err instanceof NotFoundError
  ) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err && typeof err === "object" && "status" in err && typeof err.status === "number") {
    const msg = err instanceof Error ? err.message : "Request failed";
    return NextResponse.json({ error: msg }, { status: err.status });
  }
  const message = err instanceof Error ? err.message : "Internal server error";
  return NextResponse.json({ error: message }, { status: 400 });
}
