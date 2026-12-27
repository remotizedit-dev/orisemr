import { describe, expect, it } from "vitest";
import {
  buildCredentialAccountPatch,
  buildNewCredentialAccountRow,
} from "@/lib/better-auth-account";

describe("Better Auth Credential Account Invariants", () => {
  it("always sets accountId equal to userId (never email) when updating a credential password", () => {
    const userId = "UdTinTpF8ZlrBVyT0wLYlJ3dun0jtjwX";
    const now = new Date("2026-12-28T00:00:00.000Z");

    const patch = buildCredentialAccountPatch({
      userId,
      hashedPassword: "scrypt_hashed_value",
      now,
    });

    expect(patch.accountId).toBe(userId);
    expect(patch.providerId).toBe("credential");
    expect(patch.password).toBe("scrypt_hashed_value");
    expect(patch.updatedAt).toBe(now);
  });

  it("always sets accountId equal to userId when inserting a new credential account row", () => {
    const userId = "user_abc_123";
    const row = buildNewCredentialAccountRow({
      id: "acc_123",
      userId,
      hashedPassword: "scrypt_hashed_value",
    });

    expect(row.id).toBe("acc_123");
    expect(row.userId).toBe(userId);
    expect(row.accountId).toBe(userId);
    expect(row.providerId).toBe("credential");
    expect(row.password).toBe("scrypt_hashed_value");
  });
});
