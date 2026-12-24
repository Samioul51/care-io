"use server";

import { registerUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { getClientIp } from "@/lib/request";

export async function postUser(payload) {
  const ip = await getClientIp();
  const limit = rateLimit(`signup:${ip}`, {
    limit: 5,
    windowMs: 10 * 60 * 1000,
  });

  if (!limit.success) {
    return {
      success: false,
      error: `Too many signup attempts. Please try again in ${limit.retryAfterSeconds} seconds.`,
    };
  }

  try {
    return await registerUser(payload);
  } catch (error) {
    console.error("Signup failed", error);
    return {
      success: false,
      error: "Unable to create account. Please try again.",
    };
  }
}
