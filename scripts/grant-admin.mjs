import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";

function loadEnvFile(filename) {
  const filePath = path.resolve(process.cwd(), filename);
  if (!existsSync(filePath)) return;
  for (const rawLine of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separatorIndex = line.indexOf("=");
    if (separatorIndex < 0) continue;
    const key = line.slice(0, separatorIndex).trim();
    let value = line.slice(separatorIndex + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnvFile(".env.local");
loadEnvFile(".env");

const email = String(process.argv[2] || "").trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Usage: npm run admin:grant -- user@example.com");
  process.exit(1);
}

const uri = process.env.MONGODB_URI;
const dbName = process.env.DB_NAME || process.env.MONGODB_DB_NAME;
if (!uri || !dbName) {
  console.error("MONGODB_URI and DB_NAME are required (see .env.example).");
  process.exit(1);
}

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
try {
  await client.connect();
  const result = await client.db(dbName).collection("users").updateOne(
    { email },
    { $set: { role: "admin", roleUpdatedAt: new Date() } }
  );
  if (result.matchedCount !== 1) {
    console.error(`No user account found for ${email}. Create the account first.`);
    process.exitCode = 1;
  } else {
    console.log(`Admin role granted to ${email}. The user should sign out and back in.`);
  }
} catch (error) {
  console.error("Failed to grant admin role:", error.message);
  process.exitCode = 1;
} finally {
  await client.close().catch(() => {});
}
