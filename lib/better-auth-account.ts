import { and, eq, inArray } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db } from "@/db";
import * as schema from "@/db/schema";

type DbOrTx = Pick<typeof db, "select" | "update" | "insert" | "delete">;

/**
 * Pure builder for Better Auth `credential` account updates.
 * CRITICAL INVARIANT: Better Auth's `signInEmail`, `findCredentialAccount`, and `updatePassword`
 * all query `WHERE provider_id = 'credential' AND user_id = user.id AND account_id = user.id`.
 * Therefore `accountId` MUST ALWAYS equal `userId` (NEVER the user's email address).
 */
export function buildCredentialAccountPatch(params: {
  userId: string;
  hashedPassword: string;
  now?: Date;
}) {
  return {
    accountId: params.userId,
    providerId: "credential" as const,
    password: params.hashedPassword,
    updatedAt: params.now ?? new Date(),
  };
}

export function buildNewCredentialAccountRow(params: {
  id?: string;
  userId: string;
  hashedPassword: string;
  now?: Date;
}) {
  const timestamp = params.now ?? new Date();
  return {
    id: params.id ?? crypto.randomUUID(),
    userId: params.userId,
    accountId: params.userId,
    providerId: "credential" as const,
    password: params.hashedPassword,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

/**
 * Computes a Better Auth scrypt password hash outside of any database transaction.
 */
export async function hashBetterAuthPassword(plainPassword: string): Promise<string> {
  return hashPassword(plainPassword);
}

/**
 * Upserts the user's `credential` account while guaranteeing `accountId === userId`
 * and cleaning up any duplicate `credential` rows for that user.
 * Accepts an optional `preHashedPassword` so CPU-intensive scrypt hashing can run
 * BEFORE opening a Neon database transaction.
 */
export async function upsertCredentialPassword(
  executor: DbOrTx,
  userId: string,
  plainPassword: string,
  now = new Date(),
  preHashedPassword?: string
) {
  const hashedPassword =
    preHashedPassword || (await hashPassword(plainPassword));

  const existingCredentialAccounts = await executor
    .select({ id: schema.accounts.id })
    .from(schema.accounts)
    .where(
      and(
        eq(schema.accounts.userId, userId),
        eq(schema.accounts.providerId, "credential")
      )
    );

  if (existingCredentialAccounts.length > 0) {
    const primaryId = existingCredentialAccounts[0].id;
    await executor
      .update(schema.accounts)
      .set(
        buildCredentialAccountPatch({
          userId,
          hashedPassword,
          now,
        })
      )
      .where(eq(schema.accounts.id, primaryId));

    // Remove any accidental duplicate credential rows for the same user
    if (existingCredentialAccounts.length > 1) {
      const extraIds = existingCredentialAccounts.slice(1).map((r) => r.id);
      await executor
        .delete(schema.accounts)
        .where(inArray(schema.accounts.id, extraIds));
    }
  } else {
    await executor.insert(schema.accounts).values(
      buildNewCredentialAccountRow({
        userId,
        hashedPassword,
        now,
      })
    );
  }
}

/**
 * Self-heals any `credential` account row whose `accountId` drifted from `userId`.
 */
export async function ensureCredentialAccountIntegrity(
  executor: DbOrTx,
  userId: string,
  now = new Date()
) {
  const existingCredentialAccounts = await executor
    .select({
      id: schema.accounts.id,
      accountId: schema.accounts.accountId,
    })
    .from(schema.accounts)
    .where(
      and(
        eq(schema.accounts.userId, userId),
        eq(schema.accounts.providerId, "credential")
      )
    );

  for (const row of existingCredentialAccounts) {
    if (row.accountId !== userId) {
      await executor
        .update(schema.accounts)
        .set({
          accountId: userId,
          updatedAt: now,
        })
        .where(eq(schema.accounts.id, row.id));
    }
  }
}
