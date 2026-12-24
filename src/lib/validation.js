import { z } from "zod";
import { MAX_BOOKING_HOURS, MIN_BOOKING_HOURS } from "./booking";

export const normalizeEmail = (email) => String(email ?? "").trim().toLowerCase();

const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required")
  .max(254, "Email is too long")
  .email("Invalid email address")
  .transform((value) => value.toLowerCase());

const nameSchema = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(100, "Name is too long");

const passwordSchema = z
  .string()
  .min(6, "Password must be at least 6 characters")
  .max(128, "Password is too long")
  .regex(/[a-z]/, "Password must include at least one lowercase letter")
  .regex(/[A-Z]/, "Password must include at least one uppercase letter");

export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid identifier");

export const signupSchema = z.object({
  nid: z.string().trim().min(1, "NID is required").max(50, "NID is too long"),
  name: nameSchema,
  email: emailSchema,
  contact: z
    .string()
    .trim()
    .min(1, "Contact number is required")
    .max(30, "Contact number is too long"),
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(128),
});

export const bookingSchema = z.object({
  serviceId: objectIdSchema,
  duration: z.coerce
    .number()
    .int("Duration must be a whole number of hours")
    .min(MIN_BOOKING_HOURS, "Duration must be at least 1 hour")
    .max(MAX_BOOKING_HOURS, `Duration cannot exceed ${MAX_BOOKING_HOURS} hours`),
  division: z.string().trim().min(1, "Division is required").max(100),
  district: z.string().trim().min(1, "District is required").max(100),
  city: z.string().trim().min(1, "City is required").max(100),
  area: z.string().trim().min(1, "Area is required").max(150),
});

export const newsletterSchema = z.object({
  email: emailSchema,
});

export const formatZodError = (error) => {
  if (!error?.issues?.length) return "Invalid input";
  return error.issues[0].message || "Invalid input";
};
