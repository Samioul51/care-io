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
  scheduledAt: z.string().datetime({ message: "Choose a valid care date and start time" }),
});

const availabilityWindowSchema = z.object({
  day: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
}).refine((value) => value.endTime > value.startTime, {
  message: "Availability end time must be after start time",
});

const weeklyAvailabilitySchema = z.array(availabilityWindowSchema)
  .min(1)
  .max(7)
  .refine((windows) => new Set(windows.map((window) => window.day)).size === windows.length, {
    message: "Set one availability window per day",
  });

export const providerApplicationSchema = z.object({
  headline: z.string().trim().min(5).max(100),
  bio: z.string().trim().min(80).max(2000),
  experienceYears: z.coerce.number().int().min(0).max(60),
  serviceIds: z.array(objectIdSchema).min(1).max(12),
  division: z.string().trim().min(1).max(100),
  district: z.string().trim().min(1).max(100),
  city: z.string().trim().min(1).max(100),
  areas: z.array(z.string().trim().min(1).max(150)).min(1).max(30),
  availability: weeklyAvailabilitySchema,
  blackoutDates: z.array(z.string().date()).max(90).default([]),
});

export const providerAvailabilitySchema = z.object({
  availability: weeklyAvailabilitySchema,
  blackoutDates: z.array(z.string().date()).max(90).default([]),
});

export const serviceSchema = z.object({
  service_name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(100),
  description: z.string().trim().min(20).max(3000),
  pricePerHour: z.coerce.number().positive().max(100000),
  image: z.string().trim().url().max(2000),
});

export const reviewSchema = z.object({
  bookingId: objectIdSchema,
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(10).max(1200),
});

const savedAddressSchema = z.object({
  id: z.string().uuid().optional(),
  label: z.string().trim().min(2).max(50),
  division: z.string().trim().min(1).max(100),
  district: z.string().trim().min(1).max(100),
  city: z.string().trim().min(1).max(100),
  area: z.string().trim().min(1).max(150),
});

export const customerProfileSchema = z.object({
  name: nameSchema,
  contact: z.string().trim().min(7).max(30),
  savedAddresses: z.array(savedAddressSchema).max(10),
});

export const bookingIssueSchema = z.object({
  bookingId: objectIdSchema,
  message: z.string().trim().min(10).max(1500),
});

export const newsletterSchema = z.object({
  email: emailSchema,
});

export const formatZodError = (error) => {
  if (!error?.issues?.length) return "Invalid input";
  return error.issues[0].message || "Invalid input";
};
