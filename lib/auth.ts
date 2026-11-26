import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { env } from "@/lib/env";
import { rateLimit } from "@/lib/cache";

import { sendEmailInBackground, renderPasswordResetHtml } from "@/lib/email/mailer";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.users,
      session: schema.sessions,
      account: schema.accounts,
      verification: schema.verifications,
    },
  }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [
    "https://orisemr.com",
    "https://www.orisemr.com",
    "https://*.orisemr.com",
    // NOTE: no "https://*.vercel.app" wildcard: anyone can host a site there.
    // This deployment's own preview/production URLs are added below from VERCEL_URL.
    ...(process.env.NODE_ENV !== "production" ? ["http://localhost:3000"] : []),
    ...(env.BETTER_AUTH_URL ? [env.BETTER_AUTH_URL] : []),
    ...(env.NEXT_PUBLIC_APP_URL ? [env.NEXT_PUBLIC_APP_URL] : []),
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
    ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
      : []),
  ],
  // Login / reset brute-force protection. Counters live in Redis (Upstash) so the limit
  // is shared across all Vercel serverless instances; without Redis it falls back to memory.
  rateLimit: {
    enabled: true,
    customStorage: {
      consume: async (key: string, rule: { window: number; max: number }) => {
        const allowed = await rateLimit(`auth:${key}`, rule.max, rule.window);
        return { allowed, retryAfter: allowed ? null : rule.window };
      },
    } as any,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 300, max: 10 },
      "/request-password-reset": { window: 900, max: 5 },
      "/forget-password": { window: 900, max: 5 },
      "/reset-password": { window: 900, max: 10 },
      "/change-password": { window: 300, max: 10 },
    },
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
    ipAddress: {
      // Vercel sets x-real-ip / x-forwarded-for from the real client connection
      ipAddressHeaders: ["x-real-ip", "x-forwarded-for"],
    },
    crossSubDomainCookies: {
      enabled: true,
    },
  },
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    sendResetPassword: async ({ user, url, token }) => {
      // Determine the canonical base URL for the client reset page
      const baseUrl = (env.NEXT_PUBLIC_APP_URL || env.BETTER_AUTH_URL || "https://orisemr.com").replace(/\/+$/, "");
      // Direct token-based reset link matching /reset-password?token=...
      const resetUrl = token
        ? `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`
        : url;

      try {
        sendEmailInBackground({
          to: user.email,
          subject: "Reset Your Oris EMR Password",
          html: renderPasswordResetHtml({
            userName: user.name,
            resetUrl,
          }),
        });
      } catch (err) {
        console.error("[BETTER-AUTH] Password reset email dispatch failed:", err);
      }
    },
  },
  user: {
    additionalFields: {
      tenantId: {
        type: "string",
        required: false,
        input: false, // Set only server-side
      },
      role: {
        type: "string",
        required: true,
        defaultValue: "RECEPTIONIST",
        input: false,
      },
      isDoctor: {
        type: "boolean",
        required: true,
        defaultValue: false,
        input: false,
      },
      status: {
        type: "string",
        required: true,
        defaultValue: "active",
        input: false,
      },
      phone: {
        type: "string",
        required: false,
        input: false,
      },
      doctorTitle: {
        type: "string",
        required: false,
        input: false,
      },
      doctorDegrees: {
        type: "string",
        required: false,
        input: false,
      },
      doctorSpecialty: {
        type: "string",
        required: false,
        input: false,
      },
      doctorRegNo: {
        type: "string",
        required: false,
        input: false,
      },
      signatureKey: {
        type: "string",
        required: false,
        input: false,
      },
      calendarColor: {
        type: "string",
        required: false,
        input: false,
      },
      sortOrder: {
        type: "number",
        required: false,
        input: false,
        defaultValue: 0,
      },
    },
  },
});

export type Auth = typeof auth;
export type Session = typeof auth.$Infer.Session;
