import { ObjectId } from "mongodb";
import { collections, dbConnect } from "@/lib/dbConnect";
import { checkoutMatchesOrder, getCheckoutPaymentUpdate } from "@/lib/payments";
import { getStripeWebhookSecret, verifyStripeEvent } from "@/lib/stripe";
import { sendPaidOrderInvoice } from "@/lib/paidOrderInvoice";

export const runtime = "nodejs";

async function processCheckoutEvent(event) {
  const payment = getCheckoutPaymentUpdate(event);
  if (!payment || !/^[a-fA-F0-9]{24}$/.test(payment.orderId)) return;

  const orders = await dbConnect(collections.ORDERS);
  const orderId = new ObjectId(payment.orderId);
  const order = await orders.findOne({
    _id: orderId,
    stripeCheckoutSessionId: payment.session.id,
  });
  if (!order || !checkoutMatchesOrder(payment.session, order)) {
    console.error("Stripe session does not match booking", {
      orderId: payment.orderId,
      sessionId: payment.session.id,
    });
    throw new Error("Stripe session amount or currency did not match booking");
  }

  const baseFilter = {
    _id: orderId,
    stripeCheckoutSessionId: payment.session.id,
    $and: [
      { paymentStatus: { $ne: "paid" } },
      { paymentStatus: { $ne: payment.paymentStatus } },
    ],
  };

  const changes = { paymentStatus: payment.paymentStatus };
  if (payment.paymentStatus === "paid") {
    changes.status = "requested";
    changes.paidAt = new Date();
    changes.stripePaymentIntentId =
      typeof payment.session.payment_intent === "string"
        ? payment.session.payment_intent
        : payment.session.payment_intent?.id || null;
  } else if (payment.paymentStatus === "failed") {
    changes.status = "payment_failed";
  } else if (payment.paymentStatus === "expired") {
    changes.status = "payment_expired";
  }

  await orders.updateOne(baseFilter, {
    $set: changes,
    $push: {
      statusHistory: {
        status: changes.status || order.status,
        paymentStatus: payment.paymentStatus,
        actorId: "stripe",
        actorRole: "system",
        action: event.type,
        at: new Date(),
      },
    },
  });
  const currentOrder = await orders.findOne({ _id: orderId });
  if (currentOrder?.paymentStatus === payment.paymentStatus) {
    const notifications = await dbConnect(collections.NOTIFICATIONS);
    await notifications.updateOne(
      { stripeEventId: event.id },
      { $setOnInsert: {
        stripeEventId: event.id,
        userId: String(order.userId),
        type: payment.paymentStatus === "paid" ? "payment_confirmed" : `payment_${payment.paymentStatus}`,
        message: payment.paymentStatus === "paid"
          ? "Your payment is confirmed. Care.IO operations will match your booking with an available caregiver."
          : `Your Stripe checkout ${payment.paymentStatus}. You can start a new booking when you are ready.`,
        bookingId: orderId.toString(),
        readAt: null,
        createdAt: new Date(),
      } },
      { upsert: true }
    );
  }
  if (payment.paymentStatus !== "paid") return;

  const paidOrder = currentOrder;
  if (!paidOrder || paidOrder.paymentStatus !== "paid") return;
  const claim = await orders.updateOne(
    {
      _id: orderId,
      paymentStatus: "paid",
      $or: [
        { invoiceEmailStatus: { $nin: ["sent", "sending"] } },
        { invoiceEmailStatus: "sending", invoiceEmailClaimedAt: { $lt: new Date(Date.now() - 5 * 60 * 1000) } },
      ],
    },
    { $set: { invoiceEmailStatus: "sending", invoiceEmailClaimedAt: new Date() } }
  );
  if (claim.modifiedCount !== 1) return;
  const sent = await sendPaidOrderInvoice(paidOrder);
  await orders.updateOne(
    { _id: orderId, paymentStatus: "paid" },
    {
      $set: {
        invoiceEmailStatus: sent ? "sent" : "failed",
        invoiceEmailUpdatedAt: new Date(),
      },
    }
  );
  if (!sent) throw new Error("Paid booking invoice delivery failed; retry the Stripe webhook");
}

export async function POST(request) {
  let webhookSecret;
  try {
    webhookSecret = getStripeWebhookSecret();
  } catch (error) {
    console.error("Stripe webhook configuration error", error);
    return Response.json({ error: "Payment webhook is not configured" }, { status: 500 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return Response.json({ error: "Missing Stripe signature" }, { status: 400 });
  }

  let event;
  try {
    const rawBody = await request.text();
    event = verifyStripeEvent(rawBody, signature, webhookSecret);
  } catch (error) {
    console.error("Invalid Stripe webhook signature", error.message);
    return Response.json({ error: "Invalid webhook signature" }, { status: 400 });
  }

  const events = await dbConnect(collections.STRIPE_EVENTS);
  try {
    await events.updateOne(
      { _id: event.id },
      {
        $setOnInsert: {
          type: event.type,
          status: "received",
          receivedAt: new Date(),
        },
      },
      { upsert: true }
    );

    const receipt = await events.findOne({ _id: event.id });
    if (receipt?.status === "processed") {
      return Response.json({ received: true, duplicate: true });
    }

    await processCheckoutEvent(event);
    await events.updateOne(
      { _id: event.id },
      { $set: { status: "processed", processedAt: new Date() } }
    );
    return Response.json({ received: true });
  } catch (error) {
    console.error("Failed to process Stripe webhook", { eventId: event.id, error });
    await events.updateOne(
      { _id: event.id },
      { $set: { status: "retrying", lastErrorAt: new Date() } }
    ).catch(() => {});
    return Response.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
