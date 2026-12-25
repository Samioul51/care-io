import { cookies } from "next/headers";
import { getToken } from "next-auth/jwt";
import { ObjectId } from "mongodb";
import { collections, dbConnect } from "@/lib/dbConnect";
import { normalizeEmail } from "@/lib/validation";

export class UnauthorizedError extends Error {
  constructor(message = "Unauthorized") {
    super(message);
    this.name = "UnauthorizedError";
    this.code = "UNAUTHORIZED";
  }
}

export class ForbiddenError extends Error {
  constructor(message = "You do not have access to this area") {
    super(message);
    this.name = "ForbiddenError";
    this.code = "FORBIDDEN";
  }
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const allCookies = cookieStore.getAll();

  if (allCookies.length === 0) {
    return null;
  }

  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error("NEXTAUTH_SECRET is not configured");
  }

  const cookieMap = Object.fromEntries(
    allCookies.map((cookie) => [cookie.name, cookie.value])
  );
  const cookieHeader = allCookies
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");

  let token;
  try {
    token = await getToken({
      req: {
        cookies: cookieMap,
        headers: { cookie: cookieHeader },
      },
      secret,
    });
  } catch (error) {
    console.error("Failed to read session token", error);
    return null;
  }

  if (!token) {
    return null;
  }

  const id = token.id || token.sub || null;
  const email = token.email ? normalizeEmail(token.email) : null;

  if (!id && !email) {
    return null;
  }

  return {
    id: id ? String(id) : null,
    email,
    name: token.name || "",
    role: token.role || "user",
  };
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    throw new UnauthorizedError();
  }
  return user;
}

export async function requireRole(...allowedRoles) {
  const user = await requireUser();
  const users = await dbConnect(collections.USERS);
  const account = ObjectId.isValid(user.id)
    ? await users.findOne({ _id: new ObjectId(user.id) })
    : await users.findOne({ email: user.email });

  if (!account || !allowedRoles.includes(account.role)) {
    throw new ForbiddenError();
  }

  return {
    ...user,
    id: account._id.toString(),
    role: account.role,
  };
}
