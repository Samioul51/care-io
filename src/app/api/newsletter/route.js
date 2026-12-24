import { NextResponse } from "next/server";
import { collections, dbConnect } from "@/lib/dbConnect";
import { formatZodError, newsletterSchema, normalizeEmail } from "@/lib/validation";
import { rateLimit } from "@/lib/rateLimit";
import { extractClientIp } from "@/lib/request";

export async function POST(req) {
  try {
    const ip = extractClientIp(req.headers);

    const limit = rateLimit(`newsletter:${ip}`, {
      limit: 5,
      windowMs: 10 * 60 * 1000,
    });

    if (!limit.success) {
      return NextResponse.json(
        {
          success: false,
          error: `Too many requests. Please try again in ${limit.retryAfterSeconds} seconds.`,
        },
        { status: 429 }
      );
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid request body" },
        { status: 400 }
      );
    }

    const parsed = newsletterSchema.safeParse(body ?? {});
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const collection = await dbConnect(collections.NEWSLETTER_SUBSCRIBERS);

    try {
      await collection.insertOne({ email, createdAt: new Date() });
    } catch (error) {
      // Duplicate subscription is idempotent.
      if (error?.code !== 11000) {
        throw error;
      }
    }

    return NextResponse.json(
      { success: true, message: "Subscribed successfully" },
      { status: 201 }
    );
  } catch (error) {
    console.error("Newsletter subscription failed", error);
    return NextResponse.json(
      { success: false, error: "Unable to subscribe right now" },
      { status: 500 }
    );
  }
}
