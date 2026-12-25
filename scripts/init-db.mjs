import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";

function loadEnvFile(filename) {
  const filePath = path.resolve(process.cwd(), filename);
  if (!existsSync(filePath)) return;

  const contents = readFileSync(filePath, "utf8");
  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const separatorIndex = line.indexOf("=");
    if (separatorIndex === -1) continue;

    const key = line.slice(0, separatorIndex).trim();
    let value = line.slice(separatorIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(".env.local");
loadEnvFile(".env");

const uri = process.env.MONGODB_URI;
const dbName = process.env.DB_NAME || process.env.MONGODB_DB_NAME;

if (!uri || !dbName) {
  console.error(
    "Missing required environment variables: MONGODB_URI and DB_NAME must be set (see .env.example)."
  );
  process.exit(1);
}

const client = new MongoClient(uri, {
  serverSelectionTimeoutMS:
    Number(process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS) || 10000,
});

try {
  await client.connect();
  const db = client.db(dbName);

  await db.collection("users").createIndex(
    { email: 1 },
    { unique: true, name: "unique_users_email" }
  );
  await db.collection("orders").createIndex(
    { userId: 1, createdAt: -1 },
    { name: "orders_userId_createdAt" }
  );
  await db.collection("orders").createIndex(
    { providerId: 1, scheduledAt: 1 },
    { name: "orders_provider_scheduledAt" }
  );
  await db.collection("orders").createIndex(
    { email: 1, createdAt: -1 },
    { name: "orders_email_createdAt" }
  );
  await db.collection("orders").createIndex(
    { stripeCheckoutSessionId: 1 },
    {
      unique: true,
      sparse: true,
      name: "unique_orders_stripe_checkout_session",
    }
  );
  await db.collection("services").createIndex(
    { pricePerHour: -1 },
    { name: "services_pricePerHour" }
  );
  await db.collection("newsletter_subscribers").createIndex(
    { email: 1 },
    { unique: true, name: "unique_newsletter_email" }
  );
  await db.collection("provider_profiles").createIndex(
    { userId: 1 },
    { unique: true, name: "unique_provider_user" }
  );
  await db.collection("provider_profiles").createIndex(
    { verificationStatus: 1, operationalStatus: 1, serviceIds: 1 },
    { name: "providers_verification_services" }
  );
  await db.collection("reviews").createIndex(
    { bookingId: 1 },
    { unique: true, name: "unique_review_booking" }
  );
  await db.collection("reviews").createIndex(
    { serviceId: 1, createdAt: -1 },
    { name: "reviews_service_createdAt" }
  );
  await db.collection("audit_log").createIndex(
    { entityType: 1, entityId: 1, createdAt: -1 },
    { name: "audit_entity_createdAt" }
  );
  await db.collection("notifications").createIndex(
    { userId: 1, createdAt: -1 },
    { name: "notifications_user_createdAt" }
  );
  await db.collection("notifications").createIndex(
    { stripeEventId: 1 },
    { unique: true, sparse: true, name: "unique_notification_stripe_event" }
  );
  await db.collection("support_cases").createIndex(
    { status: 1, createdAt: 1 },
    { name: "support_cases_status_createdAt" }
  );
  await db.collection("support_cases").createIndex(
    { bookingId: 1, createdAt: -1 },
    { name: "support_cases_booking_createdAt" }
  );

  console.log(`Indexes created successfully in database "${dbName}".`);
} catch (error) {
  if (error?.code === 11000 || error?.codeName === "DuplicateKey") {
    console.error(
      "Cannot create unique indexes because duplicate values already exist. Normalize/deduplicate users.email and newsletter_subscribers.email, then rerun npm run db:init."
    );
  } else {
    console.error("Failed to initialize database indexes:", error.message);
  }
  process.exitCode = 1;
} finally {
  await client.close().catch(() => {});
}
