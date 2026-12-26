import { describe, expect, it } from "vitest";
import {
  DEFAULT_ENABLED_MODULES,
  MODULE_KEYS,
  MODULE_PACKAGES,
  detectModulePackage,
  getModulePackagePreset,
  isDigitalRxOnlyMode,
  normalizeModulesMap,
  resolveEnabledModules,
} from "@/lib/modules";
import {
  extractStrengthFromSnapshot,
  formatMedicineLineSnapshot,
  normalizeMedicineStrength,
  parseMedicineSearchWithStrength,
} from "@/lib/prescription-format";

describe("Modular EMR Architecture (lib/modules.ts)", () => {
  it("defaults all modules to true when featureRows are empty for backward compatibility", () => {
    const resolved = resolveEnabledModules([]);
    expect(resolved).toEqual(DEFAULT_ENABLED_MODULES);
    for (const key of MODULE_KEYS) {
      expect(resolved[key]).toBe(true);
    }
    expect(detectModulePackage(resolved)).toBe("full_emr");
    expect(isDigitalRxOnlyMode(resolved)).toBe(false);
  });

  it("correctly configures the Digital Rx Only preset (Patients + Digital Rx only)", () => {
    const preset = getModulePackagePreset("digital_rx_only");
    expect(preset.modules.appointments).toBe(false);
    expect(preset.modules.queue).toBe(false);
    expect(preset.modules.billing).toBe(false);
    expect(preset.modules.public_booking).toBe(false);
    expect(preset.modules.reports).toBe(true);
    expect(isDigitalRxOnlyMode(preset.modules)).toBe(true);
    expect(detectModulePackage(preset.modules)).toBe("digital_rx_only");
  });

  it("enforces dependency rule: disabling appointments automatically disables public_booking", () => {
    const normalized = normalizeModulesMap({
      appointments: false,
      public_booking: true,
    });
    expect(normalized.appointments).toBe(false);
    expect(normalized.public_booking).toBe(false);

    const fromDbRows = resolveEnabledModules([
      { featureKey: "appointments", platformEnabled: false, tenantEnabled: false },
      { featureKey: "public_booking", platformEnabled: true, tenantEnabled: true },
    ]);
    expect(fromDbRows.appointments).toBe(false);
    expect(fromDbRows.public_booking).toBe(false);
  });

  it("detects standard presets and custom module combinations", () => {
    for (const pkg of MODULE_PACKAGES) {
      expect(detectModulePackage(pkg.modules)).toBe(pkg.key);
    }

    const custom = normalizeModulesMap({
      appointments: true,
      queue: false,
      billing: true,
      public_booking: false,
      reports: false,
      camera_scan: false,
      email_notifications: false,
    });
    expect(detectModulePackage(custom)).toBe("custom");
  });
});

describe("Prescription Medicine Strength / mg Formatting (lib/prescription-format.ts)", () => {
  it("normalizes bare numbers and compact unit strings into clean mg/ml formats", () => {
    expect(normalizeMedicineStrength("500")).toBe("500 mg");
    expect(normalizeMedicineStrength("20")).toBe("20 mg");
    expect(normalizeMedicineStrength("2.5")).toBe("2.5 mg");
    expect(normalizeMedicineStrength("40mg")).toBe("40 mg");
    expect(normalizeMedicineStrength("625MG")).toBe("625 mg");
    expect(normalizeMedicineStrength("5ml")).toBe("5 ml");
    expect(normalizeMedicineStrength("100mcg")).toBe("100 mcg");
    expect(normalizeMedicineStrength("500iu")).toBe("500 IU");
    expect(normalizeMedicineStrength("500 mg + 125 mg")).toBe("500 mg + 125 mg");
    expect(normalizeMedicineStrength("0.5%")).toBe("0.5%");
    expect(normalizeMedicineStrength("")).toBe("");
  });

  it("parses medicine search queries that include trailing strength / mg", () => {
    expect(parseMedicineSearchWithStrength("Napa 500")).toEqual({
      nameQuery: "Napa",
      parsedStrength: "500 mg",
    });
    expect(parseMedicineSearchWithStrength("Sergel 40mg")).toEqual({
      nameQuery: "Sergel",
      parsedStrength: "40 mg",
    });
    expect(parseMedicineSearchWithStrength("Monas 10 mg")).toEqual({
      nameQuery: "Monas",
      parsedStrength: "10 mg",
    });
    expect(parseMedicineSearchWithStrength("Amoxicillin")).toEqual({
      nameQuery: "Amoxicillin",
      parsedStrength: null,
    });
  });

  it("formats and extracts customized medicine strength from prescription snapshots", () => {
    const snapshot = formatMedicineLineSnapshot({
      form: "capsule",
      brandName: "Sergel",
      genericName: "Esomeprazole",
      strength: "40",
    });
    expect(snapshot).toBe("CAPSULE. Sergel 40 mg");

    const extracted = extractStrengthFromSnapshot(snapshot, {
      form: "capsule",
      brandName: "Sergel",
      genericName: "Esomeprazole",
      fallbackStrength: "20 mg",
    });
    expect(extracted).toBe("40 mg");

    const withoutStrength = formatMedicineLineSnapshot({
      form: "ointment",
      brandName: "Bactrocin",
      genericName: "Mupirocin",
      strength: "",
    });
    expect(withoutStrength).toBe("OINTMENT. Bactrocin");
    expect(
      extractStrengthFromSnapshot(withoutStrength, {
        form: "ointment",
        brandName: "Bactrocin",
        genericName: "Mupirocin",
        fallbackStrength: "2%",
      })
    ).toBeNull();
  });
});
