"use server";

import { tempPasswordProblem } from "@/lib/temp-password";
import { revalidatePath } from "next/cache";
import {
  requireSuperAdmin,
  invalidateSession,
  invalidateTenantSessions,
} from "@/lib/session";
import { createClinicWithMasterCatalog } from "@/lib/clinic/create-clinic";
import {
  MODULE_KEYS,
  normalizeModulesMap,
  type ModuleKey,
  type TenantModulesMap,
} from "@/lib/modules";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { and, eq, ne, sql } from "drizzle-orm";
import {
  ensureCredentialAccountIntegrity,
  hashBetterAuthPassword,
  upsertCredentialPassword,
} from "@/lib/better-auth-account";
import { deleteCachePattern } from "@/lib/cache";
import { logAudit } from "@/lib/audit";
import { normalizeDoctorDegreesText } from "@/lib/doctor-degrees";

export async function createClinicAction(formData: FormData): Promise<{
  success?: boolean;
  tenantId?: string;
  error?: string;
}> {
  const session = await requireSuperAdmin();

  const name = (formData.get("name") as string || "").trim();
  const slug = (formData.get("slug") as string || "").toLowerCase().trim();
  const shortCode = (formData.get("shortCode") as string || "").toUpperCase().trim();
  const specialty = (formData.get("specialty") as string || "dental").trim();
  const enableToothChartRaw = formData.get("enableToothChart");
  const enableToothChart =
    enableToothChartRaw !== null ? enableToothChartRaw === "on" || enableToothChartRaw === "true" : undefined;
  const modulePackage = (formData.get("modulePackage") as string || "").trim() || undefined;
  const enabledModulesJson = (formData.get("enabledModulesJson") as string || "").trim();
  let parsedEnabledModules: Partial<Record<ModuleKey, boolean>> | undefined = undefined;
  if (enabledModulesJson) {
    try {
      const parsed = JSON.parse(enabledModulesJson);
      if (parsed && typeof parsed === "object") {
        parsedEnabledModules = parsed as Partial<Record<ModuleKey, boolean>>;
      }
    } catch {
      // Fallback cleanly to modulePackage defaults if JSON malformed
    }
  }
  const phone = (formData.get("phone") as string || "").trim() || undefined;
  const email = (formData.get("email") as string || "").trim() || undefined;
  const address = (formData.get("address") as string || "").trim() || undefined;

  const adminName = (formData.get("adminName") as string || "").trim();
  const adminEmail = (formData.get("adminEmail") as string || "").toLowerCase().trim();
  const adminPassword = (formData.get("adminPassword") as string || "").trim();
  const adminIsDoctor = formData.get("adminIsDoctor") === "on";
  const adminDoctorTitle = (formData.get("adminDoctorTitle") as string || "").trim() || undefined;
  const adminDoctorDegrees =
    normalizeDoctorDegreesText(formData.get("adminDoctorDegrees") as string) || undefined;
  const adminDoctorSpecialty = (formData.get("adminDoctorSpecialty") as string || "").trim() || undefined;
  const adminDoctorRegNo = (formData.get("adminDoctorRegNo") as string || "").trim() || undefined;

  const planName = (formData.get("planName") as string || "").trim() || "Standard";
  const priceBdt = parseInt(formData.get("priceBdt") as string, 10) || 2000;
  const billingCycle = (formData.get("billingCycle") as "monthly" | "yearly") || "monthly";
  const smsQuotaLimitRaw = parseInt(formData.get("smsQuotaLimit") as string, 10);
  const smsQuotaLimit = Number.isFinite(smsQuotaLimitRaw) && smsQuotaLimitRaw >= 0 ? smsQuotaLimitRaw : 0;

  // Validate required inputs
  if (!name) {
    return { error: "Clinic Name is required." };
  }
  if (!slug) {
    return { error: "Public URL Slug is required." };
  }
  if (!shortCode) {
    return { error: "Short Code is required." };
  }
  if (!adminName) {
    return { error: "Administrator Full Name is required." };
  }
  const adminPwProblem = tempPasswordProblem(adminPassword);
  if (adminPwProblem) {
    return { error: adminPwProblem };
  }
  if (!adminEmail) {
    return { error: "Administrator Email Address is required." };
  }

  try {
    // 1. Check unique slug
    const [existingSlug] = await db
      .select({ id: schema.tenants.id })
      .from(schema.tenants)
      .where(eq(schema.tenants.slug, slug))
      .limit(1);

    if (existingSlug) {
      return { error: `The URL slug "/book/${slug}" is already taken by another clinic. Please choose another slug.` };
    }

    // 2. Check unique short code
    const [existingShortCode] = await db
      .select({ id: schema.tenants.id })
      .from(schema.tenants)
      .where(eq(schema.tenants.shortCode, shortCode))
      .limit(1);

    if (existingShortCode) {
      return { error: `The short code "${shortCode}" is already taken. Please choose another code.` };
    }

    // 3. Check unique admin user email
    const [existingUser] = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, adminEmail))
      .limit(1);

    if (existingUser) {
      return { error: `An account with email "${adminEmail}" already exists. Please choose a different administrator email.` };
    }

    // 4. Provision tenant, batch clone catalog, and create admin user
    const result = await createClinicWithMasterCatalog({
      name,
      slug,
      shortCode,
      specialty,
      enableToothChart,
      modulePackage,
      enabledModules: parsedEnabledModules,
      phone,
      email,
      address,
      adminName,
      adminEmail,
      adminPassword,
      adminIsDoctor,
      adminDoctorTitle,
      adminDoctorDegrees,
      adminDoctorSpecialty,
      adminDoctorRegNo,
      planName,
      priceBdt,
      billingCycle,
      smsQuotaLimit,
    });

    await logAudit({
      action: "TENANT_CREATED",
      entityType: "tenant",
      entityId: result.tenant.id,
      actorId: session.user.id,
      tenantId: result.tenant.id,
      after: {
        name,
        slug,
        shortCode,
        specialty: result.tenant.specialty,
        enableToothChart: result.tenant.enableToothChart,
        modulePackage: modulePackage || "full_emr",
        enabledModules: parsedEnabledModules,
        smsQuotaLimit,
        phone,
        email,
        address,
        adminName,
        adminEmail,
        planName,
        priceBdt,
        billingCycle,
      },
    });

    revalidatePath("/platform/tenants");
    revalidatePath("/platform/audit");
    return { success: true, tenantId: result.tenant.id };
  } catch (err: any) {
    console.error("[CREATE CLINIC ACTION ERROR]:", err);
    return { error: err?.message || "Failed to create clinic. Please try again." };
  }
}

export async function toggleTenantStatusAction(
  tenantId: string,
  newStatus: "active" | "suspended",
  reason?: string
): Promise<{ success: boolean; error?: string }> {
  const session = await requireSuperAdmin();

  try {
    const [existing] = await db
      .select({
        id: schema.tenants.id,
        name: schema.tenants.name,
        status: schema.tenants.status,
      })
      .from(schema.tenants)
      .where(eq(schema.tenants.id, tenantId))
      .limit(1);

    if (!existing) {
      return { success: false, error: "Tenant clinic not found." };
    }

    const now = new Date();

    await db.transaction(async (tx) => {
      // 1. Update tenant status and suspension metadata
      await tx
        .update(schema.tenants)
        .set({
          status: newStatus,
          suspendedAt: newStatus === "suspended" ? now : null,
          suspendedReason:
            newStatus === "suspended"
              ? reason?.trim() || "Suspended by Super Administrator"
              : null,
          updatedAt: now,
        })
        .where(eq(schema.tenants.id, tenantId));

      // 2. Keep platform subscription status in sync
      await tx
        .update(schema.platformSubscriptions)
        .set({
          status: newStatus === "suspended" ? "suspended" : "active",
          updatedAt: now,
        })
        .where(eq(schema.platformSubscriptions.tenantId, tenantId));
    });

    // Invalidate in-memory session cache so any active staff sessions are instantly revoked
    invalidateSession();

    await logAudit({
      action: newStatus === "suspended" ? "TENANT_SUSPENDED" : "TENANT_ACTIVATED",
      entityType: "tenant",
      entityId: tenantId,
      actorId: session.user.id,
      tenantId: tenantId,
      before: {
        status: existing.status,
      },
      after: {
        status: newStatus,
        reason:
          newStatus === "suspended"
            ? reason?.trim() || "Suspended by Super Administrator"
            : "Reactivated by Super Administrator",
      },
    });

    revalidatePath("/platform/tenants");
    revalidatePath(`/platform/tenants/${tenantId}`);
    revalidatePath("/platform/subscriptions");
    revalidatePath("/platform/audit");
    revalidatePath("/platform");

    return { success: true };
  } catch (err: any) {
    console.error("[TOGGLE TENANT STATUS ERROR]:", err);
    return { success: false, error: err?.message || "Failed to update tenant status." };
  }
}

export interface UpdateTenantDetailsInput {
  tenantId: string;
  name: string;
  slug: string;
  shortCode: string;
  specialty?: string;
  enableToothChart?: boolean;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  // Primary Tenant Admin fields
  adminUserId?: string | null;
  adminName?: string | null;
  adminEmail?: string | null;
  adminIsDoctor?: boolean;
  adminDoctorTitle?: string | null;
  adminDoctorDegrees?: string | null;
  adminDoctorSpecialty?: string | null;
  adminDoctorRegNo?: string | null;
  newPassword?: string | null;
}

export async function updateTenantDetailsAction(input: UpdateTenantDetailsInput): Promise<{
  success: boolean;
  error?: string;
  updatedSlug?: string;
}> {
  const session = await requireSuperAdmin();

  const cleanName = (input.name || "").trim();
  const cleanSlug = (input.slug || "").toLowerCase().trim();
  const cleanShortCode = (input.shortCode || "").toUpperCase().trim();
  const cleanPhone = (input.phone || "").trim() || null;
  const cleanEmail = (input.email || "").trim() || null;
  const cleanAddress = (input.address || "").trim() || null;

  if (!cleanName) {
    return { success: false, error: "Clinic Name is required." };
  }
  if (!cleanSlug) {
    return { success: false, error: "Public URL Slug is required." };
  }
  if (!/^[a-z0-9-]+$/.test(cleanSlug)) {
    return {
      success: false,
      error: "Public URL Slug can only contain lowercase letters, numbers, and hyphens.",
    };
  }
  if (!cleanShortCode) {
    return { success: false, error: "Short Code is required." };
  }
  if (cleanShortCode.length < 2 || cleanShortCode.length > 6) {
    return { success: false, error: "Short Code must be between 2 and 6 characters." };
  }

  try {
    const [tenant] = await db
      .select()
      .from(schema.tenants)
      .where(eq(schema.tenants.id, input.tenantId))
      .limit(1);

    if (!tenant) {
      return { success: false, error: "Clinic chamber not found." };
    }

    // 1. Check slug uniqueness if changed
    if (cleanSlug !== tenant.slug) {
      const [slugClash] = await db
        .select({ id: schema.tenants.id })
        .from(schema.tenants)
        .where(and(eq(schema.tenants.slug, cleanSlug), ne(schema.tenants.id, tenant.id)))
        .limit(1);

      if (slugClash) {
        return {
          success: false,
          error: `The URL slug "/book/${cleanSlug}" is already in use by another clinic.`,
        };
      }
    }

    // 2. Check short code uniqueness if changed
    if (cleanShortCode !== tenant.shortCode) {
      const [codeClash] = await db
        .select({ id: schema.tenants.id })
        .from(schema.tenants)
        .where(and(eq(schema.tenants.shortCode, cleanShortCode), ne(schema.tenants.id, tenant.id)))
        .limit(1);

      if (codeClash) {
        return {
          success: false,
          error: `The short code "${cleanShortCode}" is already in use by another clinic.`,
        };
      }
    }

    // 3. Inspect target admin user if provided
    let targetAdminUser: typeof schema.users.$inferSelect | null = null;
    let cleanAdminEmail: string | null = null;

    if (input.adminUserId) {
      const [u] = await db
        .select()
        .from(schema.users)
        .where(and(eq(schema.users.id, input.adminUserId), eq(schema.users.tenantId, tenant.id)))
        .limit(1);

      if (u) {
        targetAdminUser = u;
        cleanAdminEmail = (input.adminEmail || "").toLowerCase().trim() || u.email;

        // Check email uniqueness if changing email
        if (cleanAdminEmail !== u.email) {
          const [emailClash] = await db
            .select({ id: schema.users.id })
            .from(schema.users)
            .where(and(eq(schema.users.email, cleanAdminEmail), ne(schema.users.id, u.id)))
            .limit(1);

          if (emailClash) {
            return {
              success: false,
              error: `The email "${cleanAdminEmail}" is already used by another account.`,
            };
          }
        }
      }
    }

    const cleanNewPassword = (input.newPassword || "").trim();
    if (cleanNewPassword.length > 0 && cleanNewPassword.length < 8) {
      return { success: false, error: "New password must be at least 8 characters long." };
    }

    // Hash scrypt password BEFORE opening the Neon WebSocket transaction
    const preHashedPassword =
      cleanNewPassword.length >= 8
        ? await hashBetterAuthPassword(cleanNewPassword)
        : null;

    const now = new Date();

    await db.transaction(async (tx) => {
      // A. Update clinic profile
      await tx
        .update(schema.tenants)
        .set({
          name: cleanName,
          slug: cleanSlug,
          shortCode: cleanShortCode,
          ...(input.specialty ? { specialty: input.specialty } : {}),
          ...(input.enableToothChart !== undefined
            ? { enableToothChart: input.enableToothChart }
            : {}),
          phone: cleanPhone,
          email: cleanEmail,
          address: cleanAddress,
          updatedAt: now,
        })
        .where(eq(schema.tenants.id, tenant.id));

      // B. Update primary admin user if provided
      if (targetAdminUser) {
        const cleanAdminName = (input.adminName || "").trim() || targetAdminUser.name;
        const isDoctor =
          input.adminIsDoctor !== undefined ? input.adminIsDoctor : targetAdminUser.isDoctor;
        const doctorTitle = (input.adminDoctorTitle || "").trim() || (isDoctor ? "Dr." : null);
        const doctorDegrees =
          input.adminDoctorDegrees !== undefined
            ? normalizeDoctorDegreesText(input.adminDoctorDegrees)
            : targetAdminUser.doctorDegrees;
        const doctorSpecialty = (input.adminDoctorSpecialty || "").trim() || null;
        const doctorRegNo = (input.adminDoctorRegNo || "").trim() || null;
        const prevPrefs =
          (targetAdminUser.preferences as Record<string, unknown> | null) || {};

        await tx
          .update(schema.users)
          .set({
            name: cleanAdminName,
            email: cleanAdminEmail || targetAdminUser.email,
            isDoctor,
            doctorTitle,
            doctorDegrees,
            doctorSpecialty,
            doctorRegNo,
            ...(preHashedPassword
              ? {
                  status: "active",
                  emailVerified: true,
                  preferences: { ...prevPrefs, mustChangePassword: false },
                }
              : {}),
            updatedAt: now,
          })
          .where(eq(schema.users.id, targetAdminUser.id));

        // C. Update password in accounts table if new password specified.
        // Better Auth strictly requires `accountId === user.id` for `providerId === "credential"`
        // (never the email address). Also revoke stale sessions when password is reset.
        if (preHashedPassword) {
          await upsertCredentialPassword(
            tx,
            targetAdminUser.id,
            cleanNewPassword,
            now,
            preHashedPassword
          );
          await tx
            .delete(schema.sessions)
            .where(eq(schema.sessions.userId, targetAdminUser.id));
        } else {
          await ensureCredentialAccountIntegrity(tx, targetAdminUser.id, now);
        }
      }
    });

    invalidateTenantSessions(tenant.id);
    invalidateSession();

    await logAudit({
      action: "TENANT_UPDATED",
      entityType: "tenant",
      entityId: tenant.id,
      actorId: session.user.id,
      tenantId: tenant.id,
      before: {
        name: tenant.name,
        slug: tenant.slug,
        shortCode: tenant.shortCode,
        phone: tenant.phone,
        email: tenant.email,
        address: tenant.address,
      },
      after: {
        name: cleanName,
        slug: cleanSlug,
        shortCode: cleanShortCode,
        phone: cleanPhone,
        email: cleanEmail,
        address: cleanAddress,
        adminEmail: cleanAdminEmail,
        adminName: input.adminName || undefined,
      },
    });

    // Purge cached tenant resolutions and public booking caches
    await deleteCachePattern("tenant:*");
    await deleteCachePattern("booking:*");

    revalidatePath("/platform/tenants");
    revalidatePath(`/platform/tenants/${tenant.id}`);
    revalidatePath(`/book/${cleanSlug}`);
    revalidatePath(`/display/${cleanSlug}`);
    if (cleanSlug !== tenant.slug) {
      revalidatePath(`/book/${tenant.slug}`);
      revalidatePath(`/display/${tenant.slug}`);
    }
    revalidatePath("/app");
    revalidatePath("/app/settings");
    revalidatePath("/platform/audit");

    return { success: true, updatedSlug: cleanSlug };
  } catch (err: any) {
    console.error("[UPDATE TENANT DETAILS ERROR]:", err);
    return { success: false, error: err?.message || "Failed to update clinic details." };
  }
}

export async function resetTenantAdminPasswordAction(input: {
  tenantId: string;
  adminUserId: string;
  newPassword: string;
}): Promise<{ success: boolean; error?: string }> {
  const session = await requireSuperAdmin();
  const cleanPassword = (input.newPassword || "").trim();

  if (cleanPassword.length < 8) {
    return {
      success: false,
      error: "New password must be at least 8 characters long.",
    };
  }

  try {
    const [targetUser] = await db
      .select()
      .from(schema.users)
      .where(
        and(
          eq(schema.users.id, input.adminUserId),
          eq(schema.users.tenantId, input.tenantId)
        )
      )
      .limit(1);

    if (!targetUser) {
      return {
        success: false,
        error: "Administrator user not found for this clinic.",
      };
    }

    const preHashedPassword = await hashBetterAuthPassword(cleanPassword);
    const now = new Date();
    const prevPrefs =
      (targetUser.preferences as Record<string, unknown> | null) || {};

    await db.transaction(async (tx) => {
      await upsertCredentialPassword(
        tx,
        targetUser.id,
        cleanPassword,
        now,
        preHashedPassword
      );

      await tx
        .update(schema.users)
        .set({
          status: "active",
          emailVerified: true,
          preferences: { ...prevPrefs, mustChangePassword: false },
          updatedAt: now,
        })
        .where(eq(schema.users.id, targetUser.id));

      await tx
        .delete(schema.sessions)
        .where(eq(schema.sessions.userId, targetUser.id));
    });

    invalidateTenantSessions(input.tenantId);
    invalidateSession();

    await logAudit({
      action: "TENANT_ADMIN_PASSWORD_RESET",
      entityType: "user",
      entityId: null,
      actorId: session.user.id,
      tenantId: input.tenantId,
      after: {
        adminUserId: targetUser.id,
        adminEmail: targetUser.email,
      },
    });

    revalidatePath(`/platform/tenants/${input.tenantId}`);
    return { success: true };
  } catch (err: any) {
    console.error("[RESET TENANT ADMIN PASSWORD ERROR]:", err);
    return {
      success: false,
      error: err?.message || "Failed to reset administrator password.",
    };
  }
}

export async function updateTenantModulesAction(
  tenantId: string,
  modulesInput: Partial<Record<ModuleKey, boolean>>
): Promise<{
  success: boolean;
  enabledModules?: TenantModulesMap;
  error?: string;
}> {
  const session = await requireSuperAdmin();

  try {
    const [tenant] = await db
      .select({
        id: schema.tenants.id,
        name: schema.tenants.name,
        slug: schema.tenants.slug,
      })
      .from(schema.tenants)
      .where(eq(schema.tenants.id, tenantId))
      .limit(1);

    if (!tenant) {
      return { success: false, error: "Clinic chamber not found." };
    }

    const normalized = normalizeModulesMap(modulesInput);
    const now = new Date();

    await db.transaction(async (tx) => {
      for (const featureKey of MODULE_KEYS) {
        const isEnabled = normalized[featureKey];
        await tx
          .insert(schema.tenantFeatures)
          .values({
            tenantId: tenant.id,
            featureKey,
            platformEnabled: isEnabled,
            tenantEnabled: isEnabled,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [schema.tenantFeatures.tenantId, schema.tenantFeatures.featureKey],
            set: {
              platformEnabled: isEnabled,
              tenantEnabled: isEnabled,
              updatedAt: now,
            },
          });
      }
    });

    // Immediately evict cached sessions so clinic staff UI updates without delay
    invalidateTenantSessions(tenant.id);
    invalidateSession();

    await logAudit({
      action: "TENANT_MODULES_UPDATED",
      entityType: "tenant",
      entityId: tenant.id,
      actorId: session.user.id,
      tenantId: tenant.id,
      after: {
        enabledModules: normalized,
      },
    });

    await deleteCachePattern("tenant:*");
    await deleteCachePattern("booking:*");

    revalidatePath(`/platform/tenants/${tenant.id}`);
    revalidatePath("/platform/tenants");
    revalidatePath("/app");
    revalidatePath(`/book/${tenant.slug}`);
    revalidatePath(`/display/${tenant.slug}`);

    return { success: true, enabledModules: normalized };
  } catch (err: any) {
    console.error("[UPDATE TENANT MODULES ERROR]:", err);
    return {
      success: false,
      error: err?.message || "Failed to update clinic modules.",
    };
  }
}

export async function updateTenantSmsQuotaAction(input: {
  tenantId: string;
  smsEnabled: boolean;
  smsQuotaLimit: number;
  resetUsedCounter?: boolean;
}): Promise<{
  success: boolean;
  smsEnabled?: boolean;
  smsQuotaLimit?: number;
  smsSentCount?: number;
  error?: string;
}> {
  const session = await requireSuperAdmin();
  const cleanLimit = Math.max(0, Math.floor(Number(input.smsQuotaLimit) || 0));

  try {
    const [existing] = await db
      .select({
        id: schema.tenants.id,
        smsEnabled: schema.tenants.smsEnabled,
        smsQuotaLimit: schema.tenants.smsQuotaLimit,
        smsSentCount: schema.tenants.smsSentCount,
      })
      .from(schema.tenants)
      .where(eq(schema.tenants.id, input.tenantId))
      .limit(1);

    if (!existing) {
      return { success: false, error: "Clinic chamber not found." };
    }

    const [updated] = await db
      .update(schema.tenants)
      .set({
        smsEnabled: Boolean(input.smsEnabled),
        smsQuotaLimit: cleanLimit,
        ...(input.resetUsedCounter ? { smsSentCount: 0 } : {}),
        updatedAt: new Date(),
      })
      .where(eq(schema.tenants.id, input.tenantId))
      .returning({
        smsEnabled: schema.tenants.smsEnabled,
        smsQuotaLimit: schema.tenants.smsQuotaLimit,
        smsSentCount: schema.tenants.smsSentCount,
      });

    invalidateTenantSessions(input.tenantId);
    invalidateSession();

    await logAudit({
      action: "TENANT_SMS_QUOTA_UPDATED",
      entityType: "tenant",
      entityId: input.tenantId,
      actorId: session.user.id,
      tenantId: input.tenantId,
      before: {
        smsEnabled: existing.smsEnabled,
        smsQuotaLimit: existing.smsQuotaLimit,
        smsSentCount: existing.smsSentCount,
      },
      after: {
        smsEnabled: updated.smsEnabled,
        smsQuotaLimit: updated.smsQuotaLimit,
        smsSentCount: updated.smsSentCount,
      },
    });

    revalidatePath(`/platform/tenants/${input.tenantId}`);
    revalidatePath("/platform/tenants");
    revalidatePath("/app");

    return {
      success: true,
      smsEnabled: updated.smsEnabled,
      smsQuotaLimit: updated.smsQuotaLimit,
      smsSentCount: updated.smsSentCount,
    };
  } catch (err: any) {
    console.error("[UPDATE TENANT SMS QUOTA ERROR]:", err);
    return {
      success: false,
      error: err?.message || "Failed to update SMS quota.",
    };
  }
}

export async function topUpTenantSmsQuotaAction(
  tenantId: string,
  addCredits: number
): Promise<{
  success: boolean;
  smsQuotaLimit?: number;
  smsSentCount?: number;
  error?: string;
}> {
  const session = await requireSuperAdmin();
  const cleanAdd = Math.max(1, Math.floor(Number(addCredits) || 0));

  try {
    const [updated] = await db
      .update(schema.tenants)
      .set({
        smsEnabled: true,
        smsQuotaLimit: sql`${schema.tenants.smsQuotaLimit} + ${cleanAdd}`,
        updatedAt: new Date(),
      })
      .where(eq(schema.tenants.id, tenantId))
      .returning({
        smsQuotaLimit: schema.tenants.smsQuotaLimit,
        smsSentCount: schema.tenants.smsSentCount,
      });

    if (!updated) {
      return { success: false, error: "Clinic chamber not found." };
    }

    invalidateTenantSessions(tenantId);
    invalidateSession();

    await logAudit({
      action: "TENANT_SMS_TOPPED_UP",
      entityType: "tenant",
      entityId: tenantId,
      actorId: session.user.id,
      tenantId,
      after: {
        addedCredits: cleanAdd,
        smsQuotaLimit: updated.smsQuotaLimit,
        smsSentCount: updated.smsSentCount,
      },
    });

    revalidatePath(`/platform/tenants/${tenantId}`);
    revalidatePath("/platform/tenants");
    revalidatePath("/app");

    return {
      success: true,
      smsQuotaLimit: updated.smsQuotaLimit,
      smsSentCount: updated.smsSentCount,
    };
  } catch (err: any) {
    console.error("[TOP UP TENANT SMS ERROR]:", err);
    return {
      success: false,
      error: err?.message || "Failed to recharge SMS balance.",
    };
  }
}

