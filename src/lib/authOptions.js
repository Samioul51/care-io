import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { ObjectId } from "mongodb";
import { collections, dbConnect } from "./dbConnect";
import { authenticateUser } from "@/lib/auth";
import { normalizeEmail } from "@/lib/validation";
import { rateLimit, resetRateLimit } from "@/lib/rateLimit";
import { getClientIp } from "@/lib/request";

export const authOptions = {
  secret: process.env.NEXTAUTH_SECRET,

  session: {
    strategy: "jwt",
  },

  providers: [
    CredentialsProvider({
      async authorize(credentials) {
        const email = credentials?.email
          ? normalizeEmail(credentials.email)
          : "";
        const password = credentials?.password;

        if (!email || typeof password !== "string" || password.length === 0) {
          return null;
        }

        const ip = await getClientIp();
        const ipLimit = rateLimit(`login-ip:${ip}`, {
          limit: 30,
          windowMs: 10 * 60 * 1000,
        });
        if (!ipLimit.success) {
          return null;
        }

        const emailLimitKey = `login:${email}`;
        const emailLimit = rateLimit(emailLimitKey, {
          limit: 10,
          windowMs: 10 * 60 * 1000,
        });

        if (!emailLimit.success) {
          return null;
        }

        const user = await authenticateUser({ email, password });
        if (!user) {
          return null;
        }

        resetRateLimit(emailLimitKey);
        return user;
      },
    }),

    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
  ],

  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") {
        return true;
      }

      if (!user?.email) {
        return false;
      }

      // Reject unverified Google emails outright; only verified addresses may
      // create accounts or be linked to existing credential accounts.
      if (profile && profile.email_verified === false) {
        return false;
      }

      const email = normalizeEmail(user.email);
      const collection = await dbConnect(collections.USERS);
      const existingUser = await collection.findOne(
        { email },
        { collation: { locale: "en", strength: 2 } }
      );

      if (!existingUser) {
        if (profile?.email_verified !== true) {
          return false;
        }

        const newUser = {
          provider: "google",
          email,
          name: user.name || "",
          image: user.image || null,
          role: "user",
          emailVerified: true,
          createdAt: new Date(),
        };

        try {
          const res = await collection.insertOne(newUser);
          return res.acknowledged;
        } catch (error) {
          // Concurrent first logins can race on the unique email index; let the
          // login continue because the account now exists.
          if (error?.code === 11000) {
            return true;
          }
          throw error;
        }
      }

      // Avoid automatically linking a Google login to an existing credentials
      // account unless Google has verified the email address.
      if (
        existingUser.provider !== "google" &&
        profile?.email_verified !== true
      ) {
        return false;
      }

      return true;
    },

    async jwt({ token, user, account, trigger }) {
      if (user) {
        if (account?.provider === "google") {
          const email = normalizeEmail(user.email);
          const collection = await dbConnect(collections.USERS);
          const dbUser = await collection.findOne(
            { email },
            { collation: { locale: "en", strength: 2 } }
          );

          token.id = dbUser?._id?.toString();
          token.role = dbUser?.role || "user";
          token.email = normalizeEmail(dbUser?.email || email);
          token.name = dbUser?.name || user.name || token.name;
        } else {
          token.id = user.id;
          token.role = user.role || "user";
          token.email = normalizeEmail(user.email);
          token.name = user.name || token.name;
        }
      }

      if (trigger === "update" && token.id && ObjectId.isValid(String(token.id))) {
        const collection = await dbConnect(collections.USERS);
        const dbUser = await collection.findOne(
          { _id: new ObjectId(String(token.id)) },
          { projection: { name: 1, role: 1, email: 1 } }
        );
        if (dbUser) {
          token.name = dbUser.name || token.name;
          token.role = dbUser.role || "user";
          token.email = normalizeEmail(dbUser.email || token.email);
        }
      }
      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id || token.sub;
        let role = token.role || "user";
        if (token.id && ObjectId.isValid(String(token.id))) {
          const accounts = await dbConnect(collections.USERS);
          const account = await accounts.findOne(
            { _id: new ObjectId(String(token.id)) },
            { projection: { role: 1, name: 1 } }
          );
          if (account) {
            role = account.role || "user";
            session.user.name = account.name || session.user.name;
          }
        }
        session.user.role = role;
        session.user.email = token.email;
      }
      return session;
    },
  },
};
