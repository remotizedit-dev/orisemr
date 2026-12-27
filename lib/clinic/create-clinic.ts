import { tempPasswordProblem } from "@/lib/temp-password";
import { normalizeDoctorDegreesText } from "@/lib/doctor-degrees";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { auth } from "@/lib/auth";
import { getSpecialtyDefinition, isValidSpecialtyKey, type SpecialtyKey } from "@/lib/specialties";
import { getSpecialtyPresetBundle } from "@/lib/specialty-presets";
import {
  MODULE_KEYS,
  getModulePackagePreset,
  isValidModulePackageKey,
  normalizeModulesMap,
  type ModuleKey,
  type ModulePackageKey,
} from "@/lib/modules";

export interface CreateClinicInput {
  name: string;
  slug: string;
  shortCode: string;
  specialty?: SpecialtyKey | string;
  enableToothChart?: boolean;
  enableChairManagement?: boolean;
  modulePackage?: ModulePackageKey | string;
  enabledModules?: Partial<Record<ModuleKey, boolean>>;
  smsQuotaLimit?: number;
  phone?: string;
  email?: string;
  address?: string;
  brandColor?: string;
  patientIdMode?: "PRE_PRINTED" | "AUTO_GENERATE";
  adminName: string;
  adminEmail: string;
  adminPassword?: string;
  adminIsDoctor?: boolean;
  adminDoctorTitle?: string;
  adminDoctorDegrees?: string;
  adminDoctorSpecialty?: string;
  adminDoctorRegNo?: string;
  planName?: string;
  priceBdt?: number;
  billingCycle?: "monthly" | "yearly";
}

/**
 * Creates a clinic atomically in a single transaction with high-performance batch inserts:
 * - Inserts tenant row with medical specialty, FDI tooth chart flag, and chair/room mode
 * - Provisions specialty-tailored catalogs (services, Bangladesh brand/generic medicines, Bangla dosage patterns,
 *   meal timings, durations, Bangla advice, and clinical quick texts)
 * - Seeds default tenant features and counters in batch
 * - Creates default "Chair 1" (Dental) or "Chamber Room 1" (Medical Specialties)
 * - Creates clinic Admin user via Better Auth
 * - Creates initial platform subscription
 */
export async function createClinicWithMasterCatalog(input: CreateClinicInput) {
  const cleanEmail = input.adminEmail.toLowerCase().trim();
  const resolvedSpecialty: SpecialtyKey =
    input.specialty && isValidSpecialtyKey(input.specialty) ? input.specialty : "dental";
  const specialtyDef = getSpecialtyDefinition(resolvedSpecialty);

  const resolvedEnableToothChart =
    input.enableToothChart !== undefined
      ? input.enableToothChart
      : specialtyDef.defaultEnableToothChart;

  const resolvedEnableChairManagement =
    input.enableChairManagement !== undefined
      ? input.enableChairManagement
      : specialtyDef.defaultEnableChairManagement;

  const packageModules =
    input.modulePackage && isValidModulePackageKey(input.modulePackage)
      ? getModulePackagePreset(input.modulePackage).modules
      : undefined;

  const resolvedModules = normalizeModulesMap({
    ...(packageModules || {}),
    ...(input.enabledModules || {}),
  });

  // 1. Atomically provision tenant, specialty catalogs, and subscription in high-speed batches
  const result = await db.transaction(async (tx) => {
    // 1. Create tenant
    const [tenant] = await tx
      .insert(schema.tenants)
      .values({
        name: input.name.trim(),
        slug: input.slug.toLowerCase().trim(),
        shortCode: input.shortCode.toUpperCase().trim(),
        specialty: resolvedSpecialty,
        enableToothChart: resolvedEnableToothChart,
        enableChairManagement: resolvedEnableChairManagement,
        smsEnabled: true,
        smsQuotaLimit: Math.max(0, Math.floor(input.smsQuotaLimit ?? 0)),
        smsSentCount: 0,
        phone: input.phone?.trim() || null,
        email: input.email?.trim() || null,
        address: input.address?.trim() || null,
        brandColor: input.brandColor || "#2A5CAA",
        patientIdMode: input.patientIdMode || "PRE_PRINTED",
      })
      .returning();

    const tenantId = tenant.id;

    // 2. Determine whether to clone from DB master_* tables (Dental if populated) or provision from specialty preset bundle
    let useDbMasterForDental = false;
    if (resolvedSpecialty === "dental") {
      const existingMasterCats = await tx
        .select({ id: schema.masterServiceCategories.id })
        .from(schema.masterServiceCategories)
        .where(eq(schema.masterServiceCategories.isActive, true))
        .limit(1);
      useDbMasterForDental = existingMasterCats.length > 0;
    }

    if (useDbMasterForDental) {
      // Clone Dental master_* tables from DB
      const masterCats = await tx
        .select()
        .from(schema.masterServiceCategories)
        .where(eq(schema.masterServiceCategories.isActive, true));

      const categoryMap = new Map<string, string>(); // masterId -> clinicCategoryId
      if (masterCats.length > 0) {
        const insertedCats = await tx
          .insert(schema.serviceCategories)
          .values(
            masterCats.map((mc) => ({
              tenantId,
              masterId: mc.id,
              source: "master" as const,
              name: mc.name,
              sortOrder: mc.sortOrder,
              isActive: true,
            }))
          )
          .returning({
            id: schema.serviceCategories.id,
            masterId: schema.serviceCategories.masterId,
          });

        for (const ic of insertedCats) {
          if (ic.masterId) {
            categoryMap.set(ic.masterId, ic.id);
          }
        }
      }

      const masterSvcs = await tx
        .select()
        .from(schema.masterServices)
        .where(eq(schema.masterServices.isActive, true));

      const servicesToInsert = masterSvcs
        .filter((ms) => categoryMap.has(ms.categoryId))
        .map((ms) => ({
          tenantId,
          masterId: ms.id,
          categoryId: categoryMap.get(ms.categoryId)!,
          source: "master" as const,
          name: ms.name,
          durationMinutes: ms.durationMinutes,
          priceBdt: ms.priceBdt || 0,
          bookableOnline: ms.bookableOnline,
          sortOrder: ms.sortOrder,
          isActive: true,
        }));

      if (servicesToInsert.length > 0) {
        await tx.insert(schema.services).values(servicesToInsert);
      }

      const masterMeds = await tx
        .select()
        .from(schema.masterMedicines)
        .where(eq(schema.masterMedicines.isActive, true));

      if (masterMeds.length > 0) {
        await tx.insert(schema.medicines).values(
          masterMeds.map((mm) => ({
            tenantId,
            masterId: mm.id,
            source: "master" as const,
            brandName: mm.brandName,
            genericName: mm.genericName,
            strength: mm.strength,
            form: mm.form,
            drugClass: mm.drugClass,
            sortOrder: mm.sortOrder,
            isActive: true,
          }))
        );
      }

      const masterDp = await tx
        .select()
        .from(schema.masterDosagePatterns)
        .where(eq(schema.masterDosagePatterns.isActive, true));

      if (masterDp.length > 0) {
        await tx.insert(schema.dosagePatterns).values(
          masterDp.map((dp) => ({
            tenantId,
            masterId: dp.id,
            source: "master" as const,
            labelBn: dp.labelBn,
            code: dp.code,
            formGroup: dp.formGroup,
            sortOrder: dp.sortOrder,
            isActive: true,
          }))
        );
      }

      const masterMt = await tx
        .select()
        .from(schema.masterMealTimings)
        .where(eq(schema.masterMealTimings.isActive, true));

      if (masterMt.length > 0) {
        await tx.insert(schema.mealTimings).values(
          masterMt.map((mt) => ({
            tenantId,
            masterId: mt.id,
            source: "master" as const,
            labelBn: mt.labelBn,
            code: mt.code,
            sortOrder: mt.sortOrder,
            isActive: true,
          }))
        );
      }

      const masterDur = await tx
        .select()
        .from(schema.masterDurationOptions)
        .where(eq(schema.masterDurationOptions.isActive, true));

      if (masterDur.length > 0) {
        await tx.insert(schema.durationOptions).values(
          masterDur.map((dur) => ({
            tenantId,
            masterId: dur.id,
            source: "master" as const,
            labelBn: dur.labelBn,
            daysCount: dur.daysCount,
            sortOrder: dur.sortOrder,
            isActive: true,
          }))
        );
      }

      const masterAdv = await tx
        .select()
        .from(schema.masterAdviceTemplates)
        .where(eq(schema.masterAdviceTemplates.isActive, true));

      if (masterAdv.length > 0) {
        await tx.insert(schema.adviceTemplates).values(
          masterAdv.map((adv) => ({
            tenantId,
            masterId: adv.id,
            source: "master" as const,
            groupName: adv.groupName,
            textBn: adv.textBn,
            sortOrder: adv.sortOrder,
            isActive: true,
          }))
        );
      }

      const masterQt = await tx
        .select()
        .from(schema.masterQuickTexts)
        .where(eq(schema.masterQuickTexts.isActive, true));

      if (masterQt.length > 0) {
        await tx.insert(schema.quickTexts).values(
          masterQt.map((qt) => ({
            tenantId,
            masterId: qt.id,
            source: "master" as const,
            kind: qt.kind,
            text: qt.text,
            sortOrder: qt.sortOrder,
            isActive: true,
          }))
        );
      }
    } else {
      // Provision specialty-specific preset catalog bundle (Cardiology, Dermatology, Gynecology, GP, Endocrinology, etc.)
      const preset = getSpecialtyPresetBundle(resolvedSpecialty);

      const categoryKeyMap = new Map<string, string>(); // preset.category.key -> insertedCategoryId
      if (preset.categories.length > 0) {
        const insertedCats = await tx
          .insert(schema.serviceCategories)
          .values(
            preset.categories.map((cat) => ({
              tenantId,
              masterId: null,
              source: "master" as const,
              name: cat.name,
              sortOrder: cat.sortOrder,
              isActive: true,
            }))
          )
          .returning({
            id: schema.serviceCategories.id,
            name: schema.serviceCategories.name,
          });

        // Map by index/name back to category keys
        preset.categories.forEach((cat, idx) => {
          const matched = insertedCats[idx] || insertedCats.find((ic) => ic.name === cat.name);
          if (matched) {
            categoryKeyMap.set(cat.key, matched.id);
          }
        });
      }

      const servicesToInsert = preset.services
        .filter((svc) => categoryKeyMap.has(svc.categoryKey))
        .map((svc) => ({
          tenantId,
          masterId: null,
          categoryId: categoryKeyMap.get(svc.categoryKey)!,
          source: "master" as const,
          name: svc.name,
          durationMinutes: svc.durationMinutes,
          priceBdt: svc.priceBdt || 0,
          bookableOnline: svc.bookableOnline,
          sortOrder: svc.sortOrder,
          isActive: true,
        }));

      if (servicesToInsert.length > 0) {
        await tx.insert(schema.services).values(servicesToInsert);
      }

      if (preset.medicines.length > 0) {
        await tx.insert(schema.medicines).values(
          preset.medicines.map((med) => ({
            tenantId,
            masterId: null,
            source: "master" as const,
            brandName: med.brandName,
            genericName: med.genericName,
            strength: med.strength,
            form: med.form,
            drugClass: med.drugClass,
            sortOrder: med.sortOrder,
            isActive: true,
          }))
        );
      }

      if (preset.dosagePatterns.length > 0) {
        await tx.insert(schema.dosagePatterns).values(
          preset.dosagePatterns.map((dp) => ({
            tenantId,
            masterId: null,
            source: "master" as const,
            labelBn: dp.labelBn,
            code: dp.code,
            formGroup: dp.formGroup,
            sortOrder: dp.sortOrder,
            isActive: true,
          }))
        );
      }

      if (preset.mealTimings.length > 0) {
        await tx.insert(schema.mealTimings).values(
          preset.mealTimings.map((mt) => ({
            tenantId,
            masterId: null,
            source: "master" as const,
            labelBn: mt.labelBn,
            code: mt.code,
            sortOrder: mt.sortOrder,
            isActive: true,
          }))
        );
      }

      if (preset.durations.length > 0) {
        await tx.insert(schema.durationOptions).values(
          preset.durations.map((dur) => ({
            tenantId,
            masterId: null,
            source: "master" as const,
            labelBn: dur.labelBn,
            daysCount: dur.daysCount,
            sortOrder: dur.sortOrder,
            isActive: true,
          }))
        );
      }

      if (preset.adviceTemplates.length > 0) {
        await tx.insert(schema.adviceTemplates).values(
          preset.adviceTemplates.map((adv) => ({
            tenantId,
            masterId: null,
            source: "master" as const,
            groupName: adv.groupName,
            textBn: adv.textBn,
            sortOrder: adv.sortOrder,
            isActive: true,
          }))
        );
      }

      if (preset.quickTexts.length > 0) {
        await tx.insert(schema.quickTexts).values(
          preset.quickTexts.map((qt) => ({
            tenantId,
            masterId: null,
            source: "master" as const,
            kind: qt.kind,
            text: qt.text,
            sortOrder: qt.sortOrder,
            isActive: true,
          }))
        );
      }
    }

    // 10. Seed tenant features in a single bulk insert according to selected module package / toggles
    await tx.insert(schema.tenantFeatures).values(
      MODULE_KEYS.map((featureKey) => ({
        tenantId,
        featureKey,
        platformEnabled: resolvedModules[featureKey],
        tenantEnabled: resolvedModules[featureKey],
      }))
    );

    // 11. Seed tenant counters in a single bulk insert
    const counterKeys = ["APT", "RX", "INV", "RPT", "CARD"];
    await tx.insert(schema.tenantCounters).values(
      counterKeys.map((key) => ({
        tenantId,
        key,
        nextValue: 1,
      }))
    );

    // 12. Seed default chair or consultation room
    await tx.insert(schema.chairs).values({
      tenantId,
      name: specialtyDef.defaultUnitName,
      isActive: true,
      sortOrder: 1,
    });

    // 13. Create initial platform subscription
    const now = new Date();
    const currentPeriodEnd = new Date(now);
    if (input.billingCycle === "yearly") {
      currentPeriodEnd.setFullYear(currentPeriodEnd.getFullYear() + 1);
    } else {
      currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + 1);
    }

    await tx.insert(schema.platformSubscriptions).values({
      tenantId,
      planName: input.planName || "Standard",
      priceBdt: input.priceBdt ?? 2000,
      billingCycle: input.billingCycle || "monthly",
      status: "active",
      currentPeriodStart: now.toISOString().split("T")[0],
      currentPeriodEnd: currentPeriodEnd.toISOString().split("T")[0],
    });

    return { tenant };
  });

  // 14. Create Admin User using Better Auth
  let adminUserId: string | null = null;
  if (cleanEmail) {
    const pwProblem = tempPasswordProblem(input.adminPassword);
    if (pwProblem) throw new Error(pwProblem);
    try {
      const authResult = await auth.api.signUpEmail({
        body: {
          name: input.adminName.trim(),
          email: cleanEmail,
          password: input.adminPassword as string,
        },
      });

      if (authResult?.user) {
        adminUserId = authResult.user.id;
        await db
          .update(schema.users)
          .set({
            tenantId: result.tenant.id,
            role: "TENANT_ADMIN",
            isDoctor: input.adminIsDoctor ?? false,
            doctorTitle: input.adminDoctorTitle?.trim() || (input.adminIsDoctor ? "Dr." : null),
            doctorDegrees:
              normalizeDoctorDegreesText(input.adminDoctorDegrees) ||
              (input.adminIsDoctor ? specialtyDef.defaultDegrees : null),
            doctorSpecialty:
              input.adminDoctorSpecialty?.trim() ||
              (input.adminIsDoctor ? specialtyDef.practitionerTitle : null),
            doctorRegNo: input.adminDoctorRegNo?.trim() || null,
            status: "active",
            emailVerified: true,
            preferences: {
              mustChangePassword: true,
            },
          })
          .where(eq(schema.users.id, adminUserId));
      }
    } catch (e: any) {
      console.error("[CLINIC ADMIN ONBOARDING ERROR]:", e);
      throw new Error(
        `Failed to create clinic administrator account: ${e?.message || "Email may already be in use"}`
      );
    }
  }

  return {
    tenant: result.tenant,
    adminUserId,
  };
}
