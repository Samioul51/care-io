"use server";

import { ObjectId } from "mongodb";
import { collections, dbConnect } from "@/lib/dbConnect";
import { requireUser, UnauthorizedError } from "@/lib/session";
import { getStripeClient } from "@/lib/stripe";
import { PAYMENT_CURRENCY, toStripeMinorUnits } from "@/lib/payments";
import { hasBookingConflict, providerCanCoverBooking } from "@/lib/availability";
import { serializeOrder } from "@/lib/serializers";
import {
  calculateBookingPrice,
  getOrderOwnershipFilter,
  isOrderOwner,
} from "@/lib/booking";
import { isValidLocation } from "@/lib/locations";
import { bookingSchema, formatZodError, objectIdSchema } from "@/lib/validation";

export async function startCheckout(payload) {
  let user;
  try {
    user = await requireUser();
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { success: false, error: "You must be logged in to book a service" };
    }
    throw error;
  }

  if (!user.email) {
    return { success: false, error: "Your account is missing an email address" };
  }

  const parsed = bookingSchema.safeParse(payload ?? {});
  if (!parsed.success) {
    return { success: false, error: formatZodError(parsed.error) };
  }

  const { serviceId, duration, division, district, city, area, scheduledAt } = parsed.data;

  if (!isValidLocation({ division, district, city, area })) {
    return { success: false, error: "Please select a valid location" };
  }

  const servicesCollection = await dbConnect(collections.SERVICES);
  const service = await servicesCollection.findOne({
    _id: new ObjectId(serviceId),
    active: { $ne: false },
  });

  if (!service) {
    return { success: false, error: "Selected service was not found" };
  }

  const price = calculateBookingPrice(duration, service.pricePerHour);
  if (price === null) {
    return { success: false, error: "Service pricing is unavailable" };
  }
  const schedule = new Date(scheduledAt);
  if (schedule.getTime() < Date.now() + 60 * 60 * 1000 || schedule.getTime() > Date.now() + 90 * 24 * 60 * 60 * 1000) {
    return { success: false, error: "Choose a booking time at least one hour from now and within the next 90 days" };
  }

  const providerProfiles = await dbConnect(collections.PROVIDER_PROFILES);
  const eligibleProviders = await providerProfiles.find({
    verificationStatus: "verified",
    operationalStatus: "active",
    serviceIds: serviceId,
  }).toArray();
  const requestedBooking = { serviceId, duration, division, district, city, area, scheduledAt: schedule };
  const availabilityMatches = eligibleProviders.filter((provider) => providerCanCoverBooking(provider, requestedBooking));
  const existingOrders = availabilityMatches.length
    ? await dbConnect(collections.ORDERS)
      .then((orders) => orders.find({
        providerId: { $in: availabilityMatches.map((provider) => String(provider.userId)) },
        status: { $in: ["requested", "accepted", "in_progress"] },
        scheduledAt: {
          $gte: new Date(schedule.getTime() - 168 * 60 * 60 * 1000),
          $lte: new Date(schedule.getTime() + duration * 60 * 60 * 1000),
        },
      }).toArray())
    : [];
  const availableProviders = availabilityMatches.filter((provider) =>
    !hasBookingConflict(existingOrders.filter((order) => order.providerId === String(provider.userId)), requestedBooking)
  );
  if (availableProviders.length === 0) {
    return { success: false, error: "No verified caregiver is available for this service, area, and time. Please choose another time." };
  }

  let stripe;
  let amount;
  let origin;
  try {
    stripe = getStripeClient();
    amount = toStripeMinorUnits(price, PAYMENT_CURRENCY);
    origin = new URL(
      process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXTAUTH_URL
    ).origin;
  } catch (error) {
    return {
      success: false,
      error: error.message || "Payments are not configured",
    };
  }

  const newOrder = {
    userId: user.id || null,
    name: user.name || "",
    email: user.email,
    serviceId,
    service_name: String(service.service_name ?? ""),
    duration,
    scheduledAt: schedule,
    price,
    division,
    district,
    city,
    area,
    status: "pending_payment",
    paymentStatus: "unpaid",
    paymentCurrency: amount.currency,
    createdAt: new Date(),
    statusHistory: [{ status: "pending_payment", actorId: String(user.id || ""), actorRole: "user", at: new Date() }],
  };

  const collection = await dbConnect(collections.ORDERS);
  const res = await collection.insertOne(newOrder);

  if (!res.acknowledged) {
    return { success: false, error: "Unable to create booking" };
  }

  const orderId = res.insertedId.toString();
  try {
    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        allowed_payment_method_types: ["card"],
        customer_email: user.email,
        line_items: [
          {
            price_data: {
              currency: amount.currency,
              unit_amount: amount.amount,
              product_data: { name: newOrder.service_name },
            },
            quantity: 1,
          },
        ],
        metadata: { orderId, userId: String(user.id || ""), scheduledAt: schedule.toISOString() },
        payment_intent_data: { metadata: { orderId, userId: String(user.id || ""), scheduledAt: schedule.toISOString() } },
        success_url: `${origin}/booking/payment/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/booking/payment/cancel?order_id=${orderId}`,
      },
      { idempotencyKey: `careio-checkout-${orderId}` }
    );

    if (!session.url) throw new Error("Stripe did not return a Checkout URL");

    await collection.updateOne(
      { _id: res.insertedId, paymentStatus: "unpaid" },
      {
        $set: {
          stripeCheckoutSessionId: session.id,
          checkoutExpiresAt: session.expires_at
            ? new Date(session.expires_at * 1000)
            : null,
        },
      }
    );

    return { success: true, orderId, checkoutUrl: session.url };
  } catch (error) {
    console.error("Failed to create Stripe Checkout Session", { orderId, error });
    await collection.updateOne(
      { _id: res.insertedId, paymentStatus: "unpaid" },
      {
        $set: { status: "checkout_failed", paymentStatus: "checkout_failed", updatedAt: new Date() },
        $push: { statusHistory: { status: "checkout_failed", actorId: "system", actorRole: "system", reason: "Stripe Checkout session creation failed", at: new Date() } },
      }
    );
    return { success: false, error: "Unable to start secure checkout. Please try again." };
  }
}

export async function getPaymentStatus(sessionId) {
  let user;
  try {
    user = await requireUser();
  } catch (error) {
    if (error instanceof UnauthorizedError) return null;
    throw error;
  }

  if (typeof sessionId !== "string" || !/^cs_(test|live)_[A-Za-z0-9_]+$/.test(sessionId)) {
    return null;
  }

  const ownershipFilters = getOrderOwnershipFilter(user);
  if (!ownershipFilters.length) return null;

  const collection = await dbConnect(collections.ORDERS);
  const order = await collection.findOne({
    stripeCheckoutSessionId: sessionId,
    $or: ownershipFilters,
  });

  return order
    ? { paymentStatus: order.paymentStatus || "unpaid", bookingStatus: order.status }
    : null;
}

export async function getOrders() {
  const user = await requireUser();
  const ownershipFilters = getOrderOwnershipFilter(user);

  if (ownershipFilters.length === 0) {
    return [];
  }

  const collection = await dbConnect(collections.ORDERS);
  // Collation keeps legacy orders whose email was stored with different casing
  // visible after emails started being normalized to lowercase.
  const orders = await collection
    .find(
      { $or: ownershipFilters },
      { collation: { locale: "en", strength: 2 } }
    )
    .sort({ createdAt: -1 })
    .toArray();
  const ids = orders.map((order) => order._id.toString());
  const reviews = await dbConnect(collections.REVIEWS);
  const reviewedIds = ids.length ? new Set(await reviews.distinct("bookingId", { bookingId: { $in: ids } })) : new Set();
  return orders.map((order) => ({ ...serializeOrder(order), hasReview: reviewedIds.has(order._id.toString()) }));
}

export async function cancelOrder(id) {
  let user;
  try {
    user = await requireUser();
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { success: false, error: "You must be logged in to cancel a booking" };
    }
    throw error;
  }

  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) {
    return { success: false, error: "Invalid booking id" };
  }

  const collection = await dbConnect(collections.ORDERS);
  const order = await collection.findOne({
    _id: new ObjectId(parsedId.data),
  });

  if (!order || !isOrderOwner(order, user)) {
    return { success: false, error: "Booking not found" };
  }

  if (["paid", "processing"].includes(order.paymentStatus)) {
    return {
      success: false,
      error: "Paid bookings cannot be cancelled online. Contact support for help.",
    };
  }

  const cancellableStatuses = ["pending", "checkout_failed", "payment_failed", "payment_expired"];
  if (!cancellableStatuses.includes(order.status)) {
    return { success: false, error: "This booking cannot be cancelled while payment is pending or care is underway" };
  }

  const ownershipFilters = getOrderOwnershipFilter(user);
  const res = await collection.updateOne(
    {
      _id: order._id,
      status: { $in: cancellableStatuses },
      paymentStatus: { $nin: ["paid", "processing"] },
      $or: ownershipFilters,
    },
    {
      $set: { status: "cancelled", cancelledAt: new Date(), updatedAt: new Date() },
      $push: { statusHistory: { status: "cancelled", actorId: user.id, actorRole: user.role || "user", reason: "Customer cancelled the unpaid booking", at: new Date() } },
    }
  );

  if (res.modifiedCount !== 1) {
    return { success: false, error: "Unable to cancel booking" };
  }

  const audit = await dbConnect(collections.AUDIT_LOG);
  await audit.insertOne({ actorId: user.id, actorRole: user.role || "user", action: "booking.cancelled", entityType: "booking", entityId: parsedId.data, createdAt: new Date() });

  return { success: true, cancelledId: parsedId.data };
}
