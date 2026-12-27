/**
 * Splits a stored `doctorDegrees` text value into clean, non-empty lines
 * for multi-line rendering on prescription letterheads and doctor cards.
 */
export function parseDoctorDegreesLines(raw?: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/**
 * Normalizes multi-line `doctorDegrees` text before saving to Postgres:
 * - Normalizes CRLF to LF (`\n`)
 * - Trims whitespace on each line
 * - Drops blank lines
 * - Returns `null` if no non-empty lines remain
 */
export function normalizeDoctorDegreesText(raw?: string | null): string | null {
  const lines = parseDoctorDegreesLines(raw);
  return lines.length > 0 ? lines.join("\n") : null;
}
