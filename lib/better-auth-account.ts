import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import * as schema from "@/db/schema";

type DbOrTx = Pick<typeof db, "select" | "update" | "insert">;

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
 * Hashes `plainPassword` using Better Auth's configured password context and
 * upserts the user's `credential` account while guaranteeing `accountId === userId`.
 */
export async function upsertCredentialPassword(
  executor: DbOrTx,
  userId: string,
  plainPassword: string,
  now = new Date()
) {
  const ctx = await auth.$context;
  const hashedPassword = await ctx.password.hash(plainPassword);

  const [existingCredentialAccount] = await executor
    .select({ id: schema.accounts.id })
    .from(schema.accounts)
    .where(
      and(
        eq(schema.accounts.userId, userId),
        eq(schema.accounts.providerId, "credential")
      )
    )
    .limit(1);

  if (existingCredentialAccount) {
    await executor
      .update(schema.accounts)
      .set(
        buildCredentialAccountPatch({
          userId,
          hashedPassword,
          now,
        })
      )
      .where(eq(schema.accounts.id, existingCredentialAccount.id));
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
  const [existingCredentialAccount] = await executor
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
    )
    .limit(1);

  if (existingCredentialAccount && existingCredentialAccount.accountId !== userId) {
    await executor
      .update(schema.accounts)
      .set({
        accountId: userId,
        updatedAt: now,
      })
      .where(eq(schema.accounts.id, existingCredentialAccount.id));
  }
}
