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
    { email: 1, createdAt: -1 },
    { name: "orders_email_createdAt" }
  );
  await db.collection("services").createIndex(
    { pricePerHour: -1 },
    { name: "services_pricePerHour" }
  );
  await db.collection("newsletter_subscribers").createIndex(
    { email: 1 },
    { unique: true, name: "unique_newsletter_email" }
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
