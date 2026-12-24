import { describe, expect, it } from "vitest";
import { rateLimit, resetRateLimit } from "../rateLimit";

describe("rateLimit", () => {
  it("allows requests up to the limit then rejects within the window", () => {
    const key = "test:basic";
    resetRateLimit(key);

    expect(rateLimit(key, { limit: 2, windowMs: 60000 }).success).toBe(true);
    expect(rateLimit(key, { limit: 2, windowMs: 60000 }).success).toBe(true);

    const blocked = rateLimit(key, { limit: 2, windowMs: 60000 });
    expect(blocked.success).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    resetRateLimit(key);
    expect(rateLimit(key, { limit: 2, windowMs: 60000 }).success).toBe(true);
  });

  it("tracks keys independently", () => {
    resetRateLimit("test:a");
    resetRateLimit("test:b");

    expect(rateLimit("test:a", { limit: 1, windowMs: 60000 }).success).toBe(true);
    expect(rateLimit("test:a", { limit: 1, windowMs: 60000 }).success).toBe(false);
    expect(rateLimit("test:b", { limit: 1, windowMs: 60000 }).success).toBe(true);
  });

  it("reports remaining capacity", () => {
    const key = "test:remaining";
    resetRateLimit(key);

    const first = rateLimit(key, { limit: 3, windowMs: 60000 });
    expect(first.remaining).toBe(2);

    const second = rateLimit(key, { limit: 3, windowMs: 60000 });
    expect(second.remaining).toBe(1);
  });
});
