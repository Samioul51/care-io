import { MongoClient, ServerApiVersion } from "mongodb";

export const collections = {
  USERS: "users",
  SERVICES: "services",
  ORDERS: "orders",
  NEWSLETTER_SUBSCRIBERS: "newsletter_subscribers",
  STRIPE_EVENTS: "stripe_events",
  PROVIDER_PROFILES: "provider_profiles",
  REVIEWS: "reviews",
  AUDIT_LOG: "audit_log",
  NOTIFICATIONS: "notifications",
  SUPPORT_CASES: "support_cases",
};

function getMongoConfig() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.DB_NAME || process.env.MONGODB_DB_NAME;

  const missing = [];
  if (!uri) missing.push("MONGODB_URI");
  if (!dbName) missing.push("DB_NAME");

  if (missing.length > 0) {
    throw new Error(
      `Missing required MongoDB environment variable(s): ${missing.join(", ")}`
    );
  }

  return { uri, dbName };
}

const globalForMongo = globalThis;

function createMongoClient(uri) {
  return new MongoClient(uri, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true,
    },
    serverSelectionTimeoutMS:
      Number(process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS) || 10000,
    maxPoolSize: 10,
  });
}

export async function getMongoClient() {
  if (!globalForMongo.__careIoMongoClientPromise) {
    const { uri } = getMongoConfig();
    const client = createMongoClient(uri);
    globalForMongo.__careIoMongoClientPromise = client
      .connect()
      .catch((error) => {
        globalForMongo.__careIoMongoClientPromise = null;
        console.error("Failed to connect to MongoDB", error);
        throw error;
      });
  }

  return globalForMongo.__careIoMongoClientPromise;
}

export const dbConnect = async (cname) => {
  if (!cname) {
    throw new Error("Collection name is required");
  }

  const { dbName } = getMongoConfig();
  const client = await getMongoClient();
  return client.db(dbName).collection(cname);
};
