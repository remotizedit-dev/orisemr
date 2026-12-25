import { describe, expect, it } from "vitest";
import {
  SPECIALTIES,
  getSpecialtyDefinition,
  isValidSpecialtyKey,
  type SpecialtyKey,
} from "@/lib/specialties";
import { getSpecialtyPresetBundle } from "@/lib/specialty-presets";
import { medicineFormEnum, formGroupEnum } from "@/db/schema/enums";
import { checkMedicineAllergy } from "@/lib/clinical-flags";

describe("Multi-Specialty Registry & Clinical Auto-Presets", () => {
  const requiredUserSpecialties: SpecialtyKey[] = [
    "dental",
    "general_practice",
    "gynecology",
    "cardiology",
    "dermatology",
    "endocrinology",
    "gastroenterology",
    "pulmonology",
    "nephrology",
    "neurology",
    "rheumatology",
    "hematology_oncology",
    "allergy_immunology",
    "infectious_disease",
  ];

  it("registers all requested medical specialties", () => {
    for (const key of requiredUserSpecialties) {
      expect(isValidSpecialtyKey(key)).toBe(true);
      const def = getSpecialtyDefinition(key);
      expect(def.key).toBe(key);
      expect(def.name.length).toBeGreaterThan(2);
    }
    expect(SPECIALTIES.length).toBeGreaterThanOrEqual(20);
  });

  it("enables FDI Tooth Chart by default ONLY for dental chambers and hides it for all other medical categories", () => {
    for (const spec of SPECIALTIES) {
      if (spec.key === "dental") {
        expect(spec.defaultEnableToothChart).toBe(true);
        expect(spec.defaultEnableChairManagement).toBe(true);
      } else {
        expect(spec.defaultEnableToothChart).toBe(false);
        expect(spec.defaultEnableChairManagement).toBe(false);
      }
    }
  });

  it("provides valid, complete, referentially intact service & medicine preset bundles for every specialty", () => {
    const validForms = new Set<string>(medicineFormEnum.enumValues);
    const validFormGroups = new Set<string>(formGroupEnum.enumValues);

    for (const spec of SPECIALTIES) {
      const bundle = getSpecialtyPresetBundle(spec.key);

      expect(bundle.categories.length).toBeGreaterThanOrEqual(2);
      expect(bundle.services.length).toBeGreaterThanOrEqual(5);
      expect(bundle.medicines.length).toBeGreaterThanOrEqual(15);
      expect(bundle.dosagePatterns.length).toBeGreaterThanOrEqual(15);
      expect(bundle.mealTimings.length).toBeGreaterThanOrEqual(5);
      expect(bundle.durations.length).toBeGreaterThanOrEqual(8);
      expect(bundle.adviceTemplates.length).toBeGreaterThanOrEqual(6);
      expect(bundle.quickTexts.length).toBeGreaterThanOrEqual(12);
      expect(bundle.procedureLogSuggestions.length).toBeGreaterThanOrEqual(2);

      // Verify every service references an existing category key in the bundle
      const catKeys = new Set(bundle.categories.map((c) => c.key));
      for (const svc of bundle.services) {
        expect(catKeys.has(svc.categoryKey)).toBe(true);
        expect(svc.durationMinutes).toBeGreaterThan(0);
      }

      // Verify all medicine forms and dosage formGroups match Postgres pgEnums
      for (const med of bundle.medicines) {
        expect(validForms.has(med.form)).toBe(true);
      }
      for (const dp of bundle.dosagePatterns) {
        expect(validFormGroups.has(dp.formGroup)).toBe(true);
      }

      // Verify non-dental specialties do not contain dental-only procedures or toothpaste dosages
      if (spec.key !== "dental") {
        const hasRootCanal = bundle.services.some((s) =>
          s.name.toLowerCase().includes("root canal")
        );
        expect(hasRootCanal).toBe(false);

        const hasToothpasteDosage = bundle.dosagePatterns.some(
          (d) => d.formGroup === "toothpaste" || d.formGroup === "mouthwash"
        );
        expect(hasToothpasteDosage).toBe(false);
      }
    }
  });

  it("integrates specialty medicines cleanly with the Drug Allergy Guard engine", () => {
    const cardioMeds = getSpecialtyPresetBundle("cardiology").medicines;
    const aspirin = cardioMeds.find((m) => m.brandName === "Ecosprin");
    expect(aspirin).toBeDefined();
    expect(checkMedicineAllergy(aspirin!, ["NSAIDs / Aspirin"]).level).toBe("block");

    const idMeds = getSpecialtyPresetBundle("infectious_disease").medicines;
    const moxaclav = idMeds.find((m) => m.brandName === "Moxaclav");
    expect(moxaclav).toBeDefined();
    expect(checkMedicineAllergy(moxaclav!, ["Penicillin"]).level).toBe("block");
  });
});
