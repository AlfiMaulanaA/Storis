import crypto from "node:crypto";

export const SESSION_COOKIE_NAME = "storis_session";

/**
 * Constant-time password comparison using SHA-256 digests so lengths never leak.
 */
export function verifyPassword(input: string, expected: string): boolean {
  const inputHash = crypto.createHash("sha256").update(input, "utf8").digest();
  const expectedHash = crypto
    .createHash("sha256")
    .update(expected, "utf8")
    .digest();
  return crypto.timingSafeEqual(inputHash, expectedHash);
}

/**
 * Creates an HMAC-SHA256 signed session token valid for ttlSeconds.
 */
export function createSessionToken(
  secret: string,
  ttlSeconds = 60 * 60 * 24 * 7
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const nonce = crypto.randomBytes(16).toString("hex");
  const payload = Buffer.from(JSON.stringify({ exp, nonce }), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

/**
 * Verifies signature and expiration of a session token synchronously in Node.
 */
export function verifySessionToken(token: string, secret: string): boolean {
  if (!token || !secret) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { exp?: number };
    if (typeof parsed.exp !== "number") return false;
    return parsed.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}
