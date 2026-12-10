import { headers } from "next/headers";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { drizzle } from "drizzle-orm/neon-serverless";

import * as schema from "../../db/schema";
import {
  requireAdminUser,
  requireSessionUser,
  type AppSession,
  type SessionUser,
} from "./authz";
import { getPool } from "./db";
import { sendOtpMail } from "./mailer";

const db = drizzle(getPool(), { schema });

const baseURL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";

export const auth = betterAuth({
  baseURL,
  trustedOrigins: [
    baseURL,
    "http://localhost:3000",
    "https://management-ticketing-gsd6.vercel.app",
    "https://management-ticketing-gsd6-*.vercel.app",
    "https://*.management-ticketing-gsd6.vercel.app",
  ],
  ...(process.env.BETTER_AUTH_SECRET
    ? { secret: process.env.BETTER_AUTH_SECRET }
    : {}),
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
  },
  user: {
    additionalFields: {
      role: {
        type: ["user", "admin"],
        required: false,
        defaultValue: "user",
        input: false,
      },
    },
  },
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 300,
      overrideDefaultEmailVerification: true,
      async sendVerificationOTP({ email, otp, type }) {
        await sendOtpMail(email, otp, type);
      },
    }),
    nextCookies(),
  ],
});

async function getSession(): Promise<AppSession | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  return { user: session.user as unknown as SessionUser };
}

/** Untuk halaman dan server action: wajib login. */
export async function requireUser(): Promise<AppSession> {
  return requireSessionUser(await getSession());
}

/** Untuk halaman dan server action: wajib admin. */
export async function requireAdmin(): Promise<AppSession> {
  return requireAdminUser(await getSession());
}

export { getSession };
