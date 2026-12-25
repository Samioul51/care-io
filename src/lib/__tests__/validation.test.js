import { describe, expect, it } from "vitest";
import {
  bookingSchema,
  formatZodError,
  loginSchema,
  normalizeEmail,
  objectIdSchema,
  signupSchema,
} from "../validation";

const validSignup = {
  nid: "1234567890",
  name: "Test User",
  email: "  Test.User@Example.com ",
  contact: "+8801700000000",
  password: "StrongPass1",
};

const validBooking = {
  serviceId: "507f1f77bcf86cd799439011",
  duration: 2,
  division: "Dhaka",
  district: "Dhaka",
  city: "Dhaka",
  area: "Uttara",
  scheduledAt: "2030-06-15T09:00:00.000Z",
};

describe("normalizeEmail", () => {
  it("trims and lowercases values", () => {
    expect(normalizeEmail("  User@Example.COM ")).toBe("user@example.com");
    expect(normalizeEmail(null)).toBe("");
    expect(normalizeEmail(undefined)).toBe("");
  });
});

describe("signupSchema", () => {
  it("accepts valid input and normalizes the email", () => {
    const parsed = signupSchema.safeParse(validSignup);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe("test.user@example.com");
    }
  });

  it("rejects weak passwords and invalid emails", () => {
    expect(signupSchema.safeParse({ ...validSignup, password: "short" }).success).toBe(
      false
    );
    expect(
      signupSchema.safeParse({ ...validSignup, password: "alllowercase1" }).success
    ).toBe(false);
    expect(signupSchema.safeParse({ ...validSignup, email: "not-an-email" }).success).toBe(
      false
    );
  });

  it("requires every field", () => {
    for (const field of Object.keys(validSignup)) {
      const input = { ...validSignup };
      delete input[field];
      expect(signupSchema.safeParse(input).success).toBe(false);
    }
  });
});

describe("loginSchema", () => {
  it("normalizes email and requires a password", () => {
    const parsed = loginSchema.safeParse({
      email: " User@Example.com ",
      password: "x",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe("user@example.com");
    }

    expect(loginSchema.safeParse({ email: "user@example.com", password: "" }).success).toBe(
      false
    );
  });
});

describe("bookingSchema", () => {
  it("accepts valid booking input and coerces numeric strings", () => {
    const parsed = bookingSchema.safeParse({ ...validBooking, duration: "4" });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.duration).toBe(4);
    }
  });

  it("rejects invalid durations, service ids, and venues", () => {
    expect(bookingSchema.safeParse({ ...validBooking, duration: 0 }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...validBooking, duration: -2 }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...validBooking, duration: 1.5 }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...validBooking, duration: 169 }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...validBooking, duration: "" }).success).toBe(false);
    expect(
      bookingSchema.safeParse({ ...validBooking, serviceId: "not-an-object-id" }).success
    ).toBe(false);
    expect(bookingSchema.safeParse({ ...validBooking, division: "  " }).success).toBe(
      false
    );
    expect(bookingSchema.safeParse({ ...validBooking, area: undefined }).success).toBe(
      false
    );
  });

  it("strips unknown fields from parsed input", () => {
    const parsed = bookingSchema.safeParse({
      ...validBooking,
      price: 0,
      status: "completed",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).not.toHaveProperty("price");
      expect(parsed.data).not.toHaveProperty("status");
    }
  });
});

describe("objectIdSchema and formatZodError", () => {
  it("validates 24-char hex ids", () => {
    expect(objectIdSchema.safeParse("507f1f77bcf86cd799439011").success).toBe(true);
    expect(objectIdSchema.safeParse("123").success).toBe(false);
    expect(objectIdSchema.safeParse(null).success).toBe(false);
  });

  it("returns the first validation message", () => {
    const parsed = bookingSchema.safeParse({ ...validBooking, duration: 0 });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(formatZodError(parsed.error)).toMatch(/at least 1 hour/i);
    }
    expect(formatZodError(null)).toBe("Invalid input");
  });
});
