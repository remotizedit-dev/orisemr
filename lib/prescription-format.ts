export const COMMON_MEDICINE_STRENGTHS = [
  "5 mg",
  "10 mg",
  "20 mg",
  "40 mg",
  "50 mg",
  "100 mg",
  "250 mg",
  "500 mg",
  "625 mg",
  "1000 mg",
  "5 ml",
] as const;

export const MEDICINE_FORM_OPTIONS = [
  "tablet",
  "capsule",
  "syrup",
  "suspension",
  "injection",
  "drops",
  "inhaler",
  "spray",
  "cream",
  "ointment",
  "gel",
  "lotion",
  "shampoo",
  "sachet",
  "suppository",
  "mouthwash",
  "paste",
  "toothpaste",
  "other",
] as const;

export type MedicineFormOption = (typeof MEDICINE_FORM_OPTIONS)[number];

/**
 * Normalizes a medicine strength / mg input:
 * - Pure numbers like "500" or "2.5" become "500 mg" or "2.5 mg"
 * - Attached units like "500mg", "20MG", "5ml", "100mcg" become "500 mg", "20 mg", "5 ml", "100 mcg"
 * - Compound strengths like "500 mg + 125 mg" or "0.5%" are preserved trimmed
 */
export function normalizeMedicineStrength(raw?: string | null): string {
  if (!raw) return "";
  const trimmed = raw.trim().replace(/\s+/g, " ");
  if (!trimmed) return "";

  // Bare number -> default to "mg"
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return `${trimmed} mg`;
  }

  // Number + standard unit with optional space
  const unitMatch = trimmed.match(
    /^(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml|iu)$/i
  );
  if (unitMatch) {
    const num = unitMatch[1];
    const unitRaw = unitMatch[2].toLowerCase();
    const unit = unitRaw === "iu" ? "IU" : unitRaw;
    return `${num} ${unit}`;
  }

  return trimmed;
}

/**
 * Parses a medicine search query that may include a trailing strength/mg
 * e.g. "Napa 500" -> { nameQuery: "Napa", parsedStrength: "500 mg" }
 * e.g. "Sergel 40mg" -> { nameQuery: "Sergel", parsedStrength: "40 mg" }
 * e.g. "Amoxicillin" -> { nameQuery: "Amoxicillin", parsedStrength: null }
 */
export function parseMedicineSearchWithStrength(query: string): {
  nameQuery: string;
  parsedStrength: string | null;
} {
  const clean = query.trim().replace(/\s+/g, " ");
  if (!clean) {
    return { nameQuery: "", parsedStrength: null };
  }

  const match = clean.match(
    /^(.+?)\s+(\d+(?:\.\d+)?(?:\s*(?:mg|mcg|g|ml|iu|%))?)$/i
  );
  if (match && match[1].trim().length >= 2) {
    return {
      nameQuery: match[1].trim(),
      parsedStrength: normalizeMedicineStrength(match[2]),
    };
  }

  return { nameQuery: clean, parsedStrength: null };
}

/**
 * Builds the canonical `medicineLineSnapshot` saved and printed on a prescription.
 */
export function formatMedicineLineSnapshot(item: {
  form?: string | null;
  brandName?: string | null;
  genericName: string;
  strength?: string | null;
}): string {
  const formPart = item.form ? `${item.form.toUpperCase()}. ` : "";
  const namePart = (item.brandName || item.genericName || "Medicine").trim();
  const strengthPart = normalizeMedicineStrength(item.strength);
  return `${formPart}${namePart}${strengthPart ? ` ${strengthPart}` : ""}`.trim();
}

/**
 * Extracts any customized strength (e.g., "40 mg" instead of catalog default "20 mg")
 * from a saved `medicineLineSnapshot` so follow-up Rx rewrites preserve the doctor's exact mg.
 */
export function extractStrengthFromSnapshot(
  snapshot: string | null | undefined,
  meta: {
    form?: string | null;
    brandName?: string | null;
    genericName: string;
    fallbackStrength?: string | null;
  }
): string | null {
  if (!snapshot || !snapshot.trim()) {
    return meta.fallbackStrength ?? null;
  }

  let rest = snapshot.trim();

  // Strip leading form prefix (e.g. "TABLET. " or "Tab. ")
  if (meta.form) {
    const escapedForm = meta.form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    rest = rest.replace(new RegExp(`^${escapedForm}\\.?\\s+`, "i"), "");
  }
  rest = rest.replace(/^[A-Za-z]+\.\s+/, "");

  // Strip brand name or generic name prefix
  const primaryName = (meta.brandName || meta.genericName || "").trim();
  if (primaryName) {
    const escapedName = primaryName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const afterName = rest.replace(new RegExp(`^${escapedName}\\s*`, "i"), "");
    if (afterName !== rest) {
      // Strip optional trailing "(GenericName)" if present
      const cleaned = afterName.replace(/\([^)]*\)\s*$/, "").trim();
      return cleaned || null;
    }
  }

  return meta.fallbackStrength ?? null;
}
