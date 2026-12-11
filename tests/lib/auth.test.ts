import { describe, it, expect } from "vitest";
import {
  verifyPassword,
  createSessionToken,
  verifySessionToken,
} from "@/lib/auth";

describe("single-owner auth", () => {
  const secret = "super-secret-key-for-storis-session";

  it("verifies password using constant-time comparison", () => {
    expect(verifyPassword("my-pass", "my-pass")).toBe(true);
    expect(verifyPassword("wrong", "my-pass")).toBe(false);
  });

  it("creates and validates signed session tokens and rejects tampered/expired tokens", () => {
    const token = createSessionToken(secret, 3600);
    expect(verifySessionToken(token, secret)).toBe(true);
    expect(verifySessionToken(token + "x", secret)).toBe(false);

    const expired = createSessionToken(secret, -10);
    expect(verifySessionToken(expired, secret)).toBe(false);
  });
});
