"use server";

import { ObjectId } from "mongodb";
import { collections, dbConnect } from "@/lib/dbConnect";
import { orderInvoiceTemplate } from "@/lib/orderInvoice";
import { sendEmail } from "@/lib/sendEmail";
import { requireUser, UnauthorizedError } from "@/lib/session";
import { serializeOrder } from "@/lib/serializers";
import {
  calculateBookingPrice,
  getOrderOwnershipFilter,
  isOrderOwner,
} from "@/lib/booking";
import { isValidLocation } from "@/lib/locations";
import { bookingSchema, formatZodError, objectIdSchema } from "@/lib/validation";

export async function postOrder(payload) {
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

  const { serviceId, duration, division, district, city, area } = parsed.data;

  if (!isValidLocation({ division, district, city, area })) {
    return { success: false, error: "Please select a valid location" };
  }

  const servicesCollection = await dbConnect(collections.SERVICES);
  const service = await servicesCollection.findOne({
    _id: new ObjectId(serviceId),
  });

  if (!service) {
    return { success: false, error: "Selected service was not found" };
  }

  const price = calculateBookingPrice(duration, service.pricePerHour);
  if (price === null) {
    return { success: false, error: "Service pricing is unavailable" };
  }

  const newOrder = {
    userId: user.id || null,
    name: user.name || "",
    email: user.email,
    serviceId,
    service_name: String(service.service_name ?? ""),
    duration,
    price,
    division,
    district,
    city,
    area,
    status: "pending",
    createdAt: new Date(),
  };

  const collection = await dbConnect(collections.ORDERS);
  const res = await collection.insertOne(newOrder);

  if (!res.acknowledged) {
    return { success: false, error: "Unable to create booking" };
  }

  const orderId = res.insertedId.toString();
  let emailSent = false;

  try {
    await sendEmail({
      to: user.email,
      subject: "Your Order Invoice - Care IO",
      html: orderInvoiceTemplate({
        order: {
          ...newOrder,
          _id: orderId,
        },
      }),
    });
    emailSent = true;
  } catch (error) {
    console.error("Failed to send order invoice email", { orderId, error });
  }

  return {
    success: true,
    orderId,
    emailSent,
  };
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

  return orders.map(serializeOrder);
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

  if (order.status !== "pending") {
    return { success: false, error: "Only pending bookings can be cancelled" };
  }

  const ownershipFilters = getOrderOwnershipFilter(user);
  const res = await collection.updateOne(
    { _id: order._id, status: "pending", $or: ownershipFilters },
    { $set: { status: "cancelled", cancelledAt: new Date() } }
  );

  if (res.modifiedCount !== 1) {
    return { success: false, error: "Unable to cancel booking" };
  }

  return { success: true, cancelledId: parsedId.data };
}
