export const MODULE_KEYS = [
  "appointments",
  "queue",
  "billing",
  "public_booking",
  "reports",
  "camera_scan",
  "email_notifications",
] as const;

export type ModuleKey = (typeof MODULE_KEYS)[number];

export type TenantModulesMap = Record<ModuleKey, boolean>;

export const DEFAULT_ENABLED_MODULES: TenantModulesMap = {
  appointments: true,
  queue: true,
  billing: true,
  public_booking: true,
  reports: true,
  camera_scan: true,
  email_notifications: true,
};

export interface ModuleDefinition {
  key: ModuleKey;
  label: string;
  shortLabel: string;
  description: string;
  requires?: ModuleKey[];
}

export const CORE_ALWAYS_ON_MODULES = [
  {
    key: "patients",
    label: "Patient Registry & Profiles",
    description: "Register patients, search by phone/name/card, medical history & allergies",
  },
  {
    key: "prescriptions",
    label: "Smart Digital Prescription (Rx)",
    description: "Write, rewrite & print Bangla/English Digital Rx with medicine strength (mg) & catalog",
  },
] as const;

export const MODULE_DEFINITIONS: ModuleDefinition[] = [
  {
    key: "appointments",
    label: "Appointment Scheduling",
    shortLabel: "Appointments",
    description: "Doctor time-slot calendar, shift schedules & visit bookings (/app/appointments)",
  },
  {
    key: "queue",
    label: "Live Queue & TV Display",
    shortLabel: "Live Queue",
    description: "Waiting lounge serial tracking, room/chair calling & TV display (/app/queue)",
  },
  {
    key: "billing",
    label: "Billing, Invoices & Ledger",
    shortLabel: "Billing",
    description: "Rx fee charging, whole-BDT invoices, payment collection & patient financial ledger",
  },
  {
    key: "public_booking",
    label: "Online Public Booking Portal",
    shortLabel: "Public Booking",
    description: "Self-service patient booking page (/book/[slug]); requires Appointments",
    requires: ["appointments"],
  },
  {
    key: "reports",
    label: "Clinical Scans & Lab Reports",
    shortLabel: "Scans & Reports",
    description: "Upload and attach lab reports, X-rays & clinical documents to patient records",
  },
  {
    key: "camera_scan",
    label: "Barcode & Card Scanner",
    shortLabel: "Card Scanner",
    description: "Camera & USB barcode lookup for patient cards and printed Rx codes",
  },
  {
    key: "email_notifications",
    label: "Automated Email Notifications",
    shortLabel: "Email Alerts",
    description: "Automated email confirmations, reminders & payment receipts",
  },
];

export const MODULE_PACKAGE_KEYS = [
  "digital_rx_only",
  "rx_and_billing",
  "rx_and_queue",
  "full_emr",
] as const;

export type ModulePackageKey = (typeof MODULE_PACKAGE_KEYS)[number];

export interface ModulePackagePreset {
  key: ModulePackageKey;
  name: string;
  badge: string;
  tagline: string;
  description: string;
  recommendedPlanName: string;
  recommendedPriceBdt: number;
  modules: TenantModulesMap;
}

export const MODULE_PACKAGES: ModulePackagePreset[] = [
  {
    key: "digital_rx_only",
    name: "Digital Rx Only",
    badge: "Lite • Solo Doctor",
    tagline: "Patient Registry + Smart Digital Rx Only",
    description:
      "Zero-clutter chamber workspace for doctors who only want to create/search patients and write & print Digital Prescriptions.",
    recommendedPlanName: "Digital Rx Lite",
    recommendedPriceBdt: 1000,
    modules: {
      appointments: false,
      queue: false,
      billing: false,
      public_booking: false,
      reports: true,
      camera_scan: true,
      email_notifications: false,
    },
  },
  {
    key: "rx_and_billing",
    name: "Rx + Billing",
    badge: "Rx & Accounts",
    tagline: "Patients + Digital Rx + Invoices & Dues",
    description:
      "Write prescriptions, set visit fees on Rx, and collect payments with patient financial ledgers — without slot calendars or queues.",
    recommendedPlanName: "Rx + Billing",
    recommendedPriceBdt: 1500,
    modules: {
      appointments: false,
      queue: false,
      billing: true,
      public_booking: false,
      reports: true,
      camera_scan: true,
      email_notifications: false,
    },
  },
  {
    key: "rx_and_queue",
    name: "Rx + Queue & Booking",
    badge: "Serial & Visits",
    tagline: "Patients + Appointments + Live Queue + Rx",
    description:
      "Manage online booking, daily serial queue, waiting room TV, and Digital Rx without invoices or financial accounting.",
    recommendedPlanName: "Rx + Queue",
    recommendedPriceBdt: 1500,
    modules: {
      appointments: true,
      queue: true,
      billing: false,
      public_booking: true,
      reports: true,
      camera_scan: true,
      email_notifications: true,
    },
  },
  {
    key: "full_emr",
    name: "Full Clinic EMR Suite",
    badge: "All Modules",
    tagline: "Complete Chamber & Clinic Operations",
    description:
      "Every module active: Public Booking, Appointments, Live TV Queue, Digital Rx, Scans/Reports, and Full Billing & Ledger.",
    recommendedPlanName: "Standard",
    recommendedPriceBdt: 2000,
    modules: {
      appointments: true,
      queue: true,
      billing: true,
      public_booking: true,
      reports: true,
      camera_scan: true,
      email_notifications: true,
    },
  },
];

export function isValidModuleKey(key: string): key is ModuleKey {
  return (MODULE_KEYS as readonly string[]).includes(key);
}

export function isValidModulePackageKey(key: string): key is ModulePackageKey {
  return (MODULE_PACKAGE_KEYS as readonly string[]).includes(key);
}

export function getModulePackagePreset(key: ModulePackageKey): ModulePackagePreset {
  return MODULE_PACKAGES.find((p) => p.key === key) || MODULE_PACKAGES[3];
}

/**
 * Normalizes a partial module map into a complete TenantModulesMap,
 * defaulting unspecified keys to true and enforcing module dependencies
 * (e.g., public_booking requires appointments).
 */
export function normalizeModulesMap(
  partial?: Partial<Record<string, boolean>> | null
): TenantModulesMap {
  const result: TenantModulesMap = { ...DEFAULT_ENABLED_MODULES };

  if (partial) {
    for (const key of MODULE_KEYS) {
      if (typeof partial[key] === "boolean") {
        result[key] = partial[key] as boolean;
      }
    }
  }

  // Dependency rule: Online public booking cannot operate when Appointment Scheduling is disabled
  if (!result.appointments) {
    result.public_booking = false;
  }

  return result;
}

/**
 * Resolves enabled modules from `tenant_features` DB rows.
 * Backward compatibility: any missing row defaults to `true` so existing clinics
 * created before granular module rows were introduced retain full access.
 */
export function resolveEnabledModules(
  featureRows?: Array<{
    featureKey: string;
    platformEnabled: boolean;
    tenantEnabled: boolean;
  }> | null
): TenantModulesMap {
  const raw: Partial<Record<ModuleKey, boolean>> = { ...DEFAULT_ENABLED_MODULES };

  if (featureRows && featureRows.length > 0) {
    for (const row of featureRows) {
      if (isValidModuleKey(row.featureKey)) {
        raw[row.featureKey] = Boolean(row.platformEnabled && row.tenantEnabled);
      }
    }
  }

  return normalizeModulesMap(raw);
}

/**
 * Detects whether a TenantModulesMap matches one of the 4 standard presets or is a custom mix.
 */
export function detectModulePackage(
  modules: TenantModulesMap
): ModulePackageKey | "custom" {
  const normalized = normalizeModulesMap(modules);
  for (const pkg of MODULE_PACKAGES) {
    const matchesAll = MODULE_KEYS.every((k) => pkg.modules[k] === normalized[k]);
    if (matchesAll) {
      return pkg.key;
    }
  }
  return "custom";
}

/**
 * Returns true when the chamber is operating in pure Digital Rx mode
 * (Appointments, Live Queue, and Billing are all turned off).
 */
export function isDigitalRxOnlyMode(modules: TenantModulesMap): boolean {
  return !modules.appointments && !modules.queue && !modules.billing;
}
