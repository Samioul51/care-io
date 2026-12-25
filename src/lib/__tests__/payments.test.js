import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import {
  checkoutMatchesOrder,
  getCheckoutPaymentUpdate,
  toStripeMinorUnits,
} from "../payments";
import { getStripeClient, verifyStripeEvent } from "../stripe";

const originalStripeKey = process.env.STRIPE_SECRET_KEY;

afterEach(() => {
  if (originalStripeKey === undefined) delete process.env.STRIPE_SECRET_KEY;
  else process.env.STRIPE_SECRET_KEY = originalStripeKey;
});

describe("Stripe amount conversion", () => {
  it("converts whole BDT taka into paisa", () => {
    expect(toStripeMinorUnits(250, "BDT")).toEqual({
      amount: 25000,
      currency: "bdt",
    });
  });

  it("preserves two decimal places and rejects invalid values", () => {
    expect(toStripeMinorUnits(12.34)).toEqual({ amount: 1234, currency: "bdt" });
    expect(() => toStripeMinorUnits(-1)).toThrow();
    expect(() => toStripeMinorUnits(Number.NaN)).toThrow();
  });
});

describe("Checkout webhook state mapping", () => {
  const event = (type, paymentStatus = "unpaid") => ({
    type,
    data: {
      object: {
        id: "cs_test_123",
        payment_status: paymentStatus,
        metadata: { orderId: "507f1f77bcf86cd799439011" },
      },
    },
  });

  it("maps paid completion and delayed payment outcomes", () => {
    expect(getCheckoutPaymentUpdate(event("checkout.session.completed", "paid"))?.paymentStatus).toBe("paid");
    expect(getCheckoutPaymentUpdate(event("checkout.session.completed"))?.paymentStatus).toBe("processing");
    expect(getCheckoutPaymentUpdate(event("checkout.session.async_payment_succeeded"))?.paymentStatus).toBe("paid");
    expect(getCheckoutPaymentUpdate(event("checkout.session.async_payment_failed"))?.paymentStatus).toBe("failed");
    expect(getCheckoutPaymentUpdate(event("checkout.session.expired"))?.paymentStatus).toBe("expired");
  });

  it("ignores events without a session or booking identifier", () => {
    expect(getCheckoutPaymentUpdate({ type: "checkout.session.completed" })).toBeNull();
    expect(getCheckoutPaymentUpdate(event("charge.succeeded"))).toBeNull();
  });
});

describe("Checkout session validation", () => {
  const order = { price: 250, paymentCurrency: "bdt" };

  it("requires Stripe total and currency to match the server booking", () => {
    expect(checkoutMatchesOrder({ amount_total: 25000, currency: "bdt" }, order)).toBe(true);
    expect(checkoutMatchesOrder({ amount_total: 24999, currency: "bdt" }, order)).toBe(false);
    expect(checkoutMatchesOrder({ amount_total: 25000, currency: "usd" }, order)).toBe(false);
  });
});

describe("Stripe webhook signature verification", () => {
  it("refuses a live key in the sandbox integration", () => {
    process.env.STRIPE_SECRET_KEY = "sk_live_not_allowed";
    expect(() => getStripeClient()).toThrow(/requires an sk_test_/);
  });

  it("accepts a correctly signed event and rejects a tampered signature", () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_careio_unit_test";
    const secret = "whsec_careio_unit_test";
    const payload = JSON.stringify({ id: "evt_test_123", type: "ping", data: { object: {} } });
    const timestamp = Math.floor(Date.now() / 1000);
    const digest = createHmac("sha256", secret)
      .update(`${timestamp}.${payload}`)
      .digest("hex");
    const signature = `t=${timestamp},v1=${digest}`;

    expect(verifyStripeEvent(payload, signature, secret).id).toBe("evt_test_123");
    expect(() => verifyStripeEvent(payload, "t=1,v1=invalid", secret)).toThrow();
  });
});
