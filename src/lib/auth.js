import bcrypt from "bcryptjs";
import { collections, dbConnect } from "@/lib/dbConnect";
import {
  formatZodError,
  loginSchema,
  normalizeEmail,
  signupSchema,
} from "@/lib/validation";

const BCRYPT_ROUNDS = 12;
// Valid bcrypt hash (cost 12, matching real hashes) used only to keep
// unknown-email login attempts from returning noticeably faster than known-email
// attempts.
const DUMMY_HASH =
  "$2b$12$8G/hV8yGPQRQtJCZj2pEvubnZ0JfnWuM7naOy30E2hIpWlK8ELGP6";

export async function registerUser(payload) {
  const parsed = signupSchema.safeParse(payload ?? {});
  if (!parsed.success) {
    return {
      success: false,
      status: 400,
      error: formatZodError(parsed.error),
    };
  }

  const { nid, name, email, contact, password } = parsed.data;
  const normalizedEmail = normalizeEmail(email);
  const usersCollection = await dbConnect(collections.USERS);

  const existingUser = await usersCollection.findOne(
    { email: normalizedEmail },
    { collation: { locale: "en", strength: 2 } }
  );
  if (existingUser) {
    return {
      success: false,
      status: 409,
      error: "An account with this email already exists",
    };
  }

  const newUser = {
    provider: "credentials",
    nid: nid.trim(),
    name: name.trim(),
    email: normalizedEmail,
    contact: contact.trim(),
    password: await bcrypt.hash(password, BCRYPT_ROUNDS),
    role: "user",
    createdAt: new Date(),
  };

  try {
    const res = await usersCollection.insertOne(newUser);
    return {
      success: res.acknowledged,
      status: 201,
      insertedId: res.insertedId.toString(),
    };
  } catch (error) {
    if (error?.code === 11000) {
      return {
        success: false,
        status: 409,
        error: "An account with this email already exists",
      };
    }
    throw error;
  }
}

export async function authenticateUser(payload) {
  const parsed = loginSchema.safeParse(payload ?? {});
  if (!parsed.success) {
    return null;
  }

  const { email, password } = parsed.data;
  const normalizedEmail = normalizeEmail(email);
  const usersCollection = await dbConnect(collections.USERS);
  const user = await usersCollection.findOne(
    { email: normalizedEmail },
    { collation: { locale: "en", strength: 2 } }
  );

  // Google-only users have no password field; never pass undefined to bcrypt.
  if (!user?.password) {
    await bcrypt.compare(password, DUMMY_HASH).catch(() => false);
    return null;
  }

  const isMatched = await bcrypt.compare(password, user.password).catch(
    () => false
  );
  if (!isMatched) {
    return null;
  }

  return {
    id: user._id.toString(),
    email: normalizeEmail(user.email),
    name: user.name || "",
    role: user.role || "user",
    image: user.image || null,
  };
}
