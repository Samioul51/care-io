export const PAYMENT_CURRENCY = "bdt";

export function toStripeMinorUnits(amount, currency = PAYMENT_CURRENCY) {
  const value = Number(amount);
  const normalizedCurrency = String(currency).toLowerCase();

  if (!Number.isFinite(value) || value < 0) {
    throw new Error("Payment amount must be a non-negative number");
  }

  // BDT is a two-decimal currency for Stripe API amounts (taka -> paisa).
  const minorUnits = Math.round(value * 100);
  if (!Number.isSafeInteger(minorUnits)) {
    throw new Error("Payment amount is outside the supported range");
  }

  return { amount: minorUnits, currency: normalizedCurrency };
}

export function getCheckoutPaymentUpdate(event) {
  const session = event?.data?.object;
  if (!session?.id || !session?.metadata?.orderId) return null;

  if (event.type === "checkout.session.completed") {
    return {
      orderId: session.metadata.orderId,
      session,
      paymentStatus: session.payment_status === "paid" ? "paid" : "processing",
    };
  }

  if (event.type === "checkout.session.async_payment_succeeded") {
    return { orderId: session.metadata.orderId, session, paymentStatus: "paid" };
  }

  if (event.type === "checkout.session.async_payment_failed") {
    return { orderId: session.metadata.orderId, session, paymentStatus: "failed" };
  }

  if (event.type === "checkout.session.expired") {
    return { orderId: session.metadata.orderId, session, paymentStatus: "expired" };
  }

  return null;
}

export function checkoutMatchesOrder(session, order) {
  if (!session || !order) return false;
  try {
    const expected = toStripeMinorUnits(
      order.price,
      order.paymentCurrency || PAYMENT_CURRENCY
    );
    return (
      Number(session.amount_total) === expected.amount &&
      String(session.currency).toLowerCase() === expected.currency
    );
  } catch {
    return false;
  }
}
