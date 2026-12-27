import crypto from "crypto";
import { and, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";

const BASE62_ALPHABET =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

export type ShortLinkTargetType = "appointment" | "prescription" | "invoice";

/**
 * Generates a cryptographically random URL-safe Base62 short code (default 7 chars = 3.52 trillion combinations).
 */
export function generateShortCode(length = 7): string {
  const bytes = crypto.randomBytes(length * 2);
  let out = "";
  for (let i = 0; i < bytes.length && out.length < length; i++) {
    // Reject >= 248 (62 * 4) to avoid modulo bias
    if (bytes[i] < 248) {
      out += BASE62_ALPHABET[bytes[i] % 62];
    }
  }
  while (out.length < length) {
    out += BASE62_ALPHABET[crypto.randomInt(0, 62)];
  }
  return out;
}

/**
 * Resolves the canonical public base URL used inside SMS preview links.
 */
export function getPublicAppBaseUrl(): string {
  const explicit = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.BETTER_AUTH_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");

  if (explicit && !explicit.includes("localhost")) {
    return explicit;
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/\/+$/, "")}`;
  }

  return explicit || "https://orisemr.com";
}

/**
 * Creates (or reuses an active) ultra-short `/s/[code]` preview URL for an Appointment,
 * Digital Prescription, or Invoice so the entire SMS stays under 160 GSM-7 characters.
 */
export async function createOrGetShortPreviewUrl(params: {
  tenantId: string;
  targetType: ShortLinkTargetType;
  targetId: string;
  expiresInDays?: number;
}): Promise<string> {
  const baseUrl = getPublicAppBaseUrl();
  const now = new Date();

  const [existing] = await db
    .select({
      code: schema.shortLinks.code,
      expiresAt: schema.shortLinks.expiresAt,
    })
    .from(schema.shortLinks)
    .where(
      and(
        eq(schema.shortLinks.tenantId, params.tenantId),
        eq(schema.shortLinks.targetType, params.targetType),
        eq(schema.shortLinks.targetId, params.targetId),
        gt(schema.shortLinks.expiresAt, now)
      )
    )
    .orderBy(desc(schema.shortLinks.expiresAt))
    .limit(1);

  if (existing) {
    return `${baseUrl}/s/${existing.code}`;
  }

  const expiresInDays = params.expiresInDays ?? 30;
  const expiresAt = new Date(now.getTime() + expiresInDays * 24 * 3600 * 1000);

  for (let attempt = 0; attempt < 4; attempt++) {
    const code = generateShortCode(7);
    try {
      await db.insert(schema.shortLinks).values({
        code,
        tenantId: params.tenantId,
        targetType: params.targetType,
        targetId: params.targetId,
        expiresAt,
      });
      return `${baseUrl}/s/${code}`;
    } catch {
      // Retry with a fresh random code on the near-zero chance of collision
    }
  }

  const fallbackCode = generateShortCode(8);
  await db.insert(schema.shortLinks).values({
    code: fallbackCode,
    tenantId: params.tenantId,
    targetType: params.targetType,
    targetId: params.targetId,
    expiresAt,
  });
  return `${baseUrl}/s/${fallbackCode}`;
}
