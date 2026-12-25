import Stripe from "stripe";

let stripeClient;
let configuredSecretKey;

export function getStripeClient() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("Stripe is not configured. Set STRIPE_SECRET_KEY.");
  }
  if (!secretKey.startsWith("sk_test_")) {
    throw new Error("The Care.IO Stripe sandbox requires an sk_test_ secret key.");
  }

  if (!stripeClient || configuredSecretKey !== secretKey) {
    stripeClient = new Stripe(secretKey);
    configuredSecretKey = secretKey;
  }

  return stripeClient;
}

export function getStripeWebhookSecret() {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    throw new Error("Stripe webhooks are not configured. Set STRIPE_WEBHOOK_SECRET.");
  }
  return secret;
}

export function verifyStripeEvent(rawBody, signature, webhookSecret) {
  return getStripeClient().webhooks.constructEvent(
    rawBody,
    signature,
    webhookSecret
  );
}
