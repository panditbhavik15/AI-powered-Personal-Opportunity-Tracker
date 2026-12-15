import { beforeEach, describe, expect, it } from "vitest";

import {
  checkRateLimit,
  resetAllRateLimits,
  resetRateLimit,
} from "@/lib/rate-limit";

describe("checkRateLimit", () => {
  const start = 5_000_000;

  beforeEach(() => {
    resetAllRateLimits();
  });

  it("allows requests up to the limit", () => {
    for (let i = 0; i < 3; i += 1) {
      const result = checkRateLimit("user:u1", 3, 60_000, start + i);
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(2 - i);
    }
  });

  it("blocks requests over the limit and reports the retry time", () => {
    for (let i = 0; i < 3; i += 1) {
      checkRateLimit("user:u1", 3, 60_000, start);
    }
    const blocked = checkRateLimit("user:u1", 3, 60_000, start + 1_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(59);
  });

  it("allows requests again after the window ends", () => {
    for (let i = 0; i < 3; i += 1) {
      checkRateLimit("user:u1", 3, 60_000, start);
    }
    const later = checkRateLimit("user:u1", 3, 60_000, start + 60_001);
    expect(later.allowed).toBe(true);
    expect(later.remaining).toBe(2);
  });

  it("keeps separate counters per key", () => {
    for (let i = 0; i < 3; i += 1) {
      checkRateLimit("user:u1", 3, 60_000, start);
    }
    const other = checkRateLimit("user:u2", 3, 60_000, start);
    expect(other.allowed).toBe(true);
    expect(other.remaining).toBe(2);
  });

  it("resets one key without touching others", () => {
    for (let i = 0; i < 3; i += 1) {
      checkRateLimit("user:u1", 3, 60_000, start);
      checkRateLimit("user:u2", 3, 60_000, start);
    }
    resetRateLimit("user:u1");
    expect(checkRateLimit("user:u1", 3, 60_000, start).allowed).toBe(true);
    expect(checkRateLimit("user:u2", 3, 60_000, start).allowed).toBe(false);
  });

  it("uses a sensible minimum limit", () => {
    const result = checkRateLimit("user:zero", 0, 60_000, start);
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
  });
});
