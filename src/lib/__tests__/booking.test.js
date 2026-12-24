import { describe, expect, it } from "vitest";
import {
  MAX_BOOKING_HOURS,
  MIN_BOOKING_HOURS,
  calculateBookingPrice,
  getOrderOwnershipFilter,
  isOrderOwner,
} from "../booking";

describe("calculateBookingPrice", () => {
  it("computes duration multiplied by hourly rate rounded to two decimals", () => {
    expect(calculateBookingPrice(3, 100)).toBe(300);
    expect(calculateBookingPrice(2, 99.999)).toBe(200);
    expect(calculateBookingPrice(3, 0.335)).toBe(1.01);
    expect(calculateBookingPrice(1, 0)).toBe(0);
  });

  it("rejects invalid durations", () => {
    expect(calculateBookingPrice(0, 100)).toBeNull();
    expect(calculateBookingPrice(-1, 100)).toBeNull();
    expect(calculateBookingPrice(1.5, 100)).toBeNull();
    expect(calculateBookingPrice(MAX_BOOKING_HOURS + 1, 100)).toBeNull();
    expect(calculateBookingPrice(Number.NaN, 100)).toBeNull();
    expect(calculateBookingPrice("2", 100)).toBeNull();
  });

  it("rejects invalid hourly rates", () => {
    expect(calculateBookingPrice(2, -1)).toBeNull();
    expect(calculateBookingPrice(2, Number.NaN)).toBeNull();
    expect(calculateBookingPrice(2, undefined)).toBeNull();
  });

  it("accepts the lower and upper duration bounds", () => {
    expect(calculateBookingPrice(MIN_BOOKING_HOURS, 50)).toBe(50);
    expect(calculateBookingPrice(MAX_BOOKING_HOURS, 50)).toBe(8400);
  });
});

describe("order ownership helpers", () => {
  const user = { id: "user-1", email: "user@example.com" };

  it("builds filters only for identity fields that exist", () => {
    expect(getOrderOwnershipFilter(user)).toEqual([
      { userId: "user-1" },
      { email: "user@example.com" },
    ]);
    expect(getOrderOwnershipFilter({ id: "user-1" })).toEqual([
      { userId: "user-1" },
    ]);
    expect(getOrderOwnershipFilter({ email: "user@example.com" })).toEqual([
      { email: "user@example.com" },
    ]);
    expect(getOrderOwnershipFilter({ id: null, email: "" })).toEqual([]);
    expect(getOrderOwnershipFilter(null)).toEqual([]);
  });

  it("matches ownership by user id or legacy email", () => {
    expect(isOrderOwner({ userId: "user-1", email: "other@example.com" }, user)).toBe(
      true
    );
    expect(isOrderOwner({ email: "user@example.com" }, user)).toBe(true);
    expect(isOrderOwner({ email: "User@Example.COM" }, user)).toBe(true);
    expect(isOrderOwner({ userId: "user-2", email: "other@example.com" }, user)).toBe(
      false
    );
  });

  it("does not treat missing fields as a match", () => {
    expect(isOrderOwner({ userId: null, email: null }, { id: null, email: null })).toBe(
      false
    );
    expect(isOrderOwner({}, user)).toBe(false);
    expect(isOrderOwner({ userId: "user-1" }, null)).toBe(false);
  });
});
