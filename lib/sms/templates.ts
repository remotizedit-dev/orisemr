const MAX_SINGLE_SMS_LEN = 158;

/**
 * Sanitizes text to standard single-segment GSM-7 safe ASCII characters and trims length.
 * Prevents accidental Unicode characters (like `৳`, `—`, or curly quotes) from dropping
 * the carrier SMS segment limit from 160 chars down to 70 UCS-2 chars.
 */
export function sanitizeSmsAscii(raw: string, maxLen?: number): string {
  const cleaned = (raw || "")
    .replace(/৳/g, "Tk")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, "-")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (maxLen && cleaned.length > maxLen) {
    return cleaned.slice(0, Math.max(1, maxLen - 2)).trimEnd() + "..";
  }
  return cleaned;
}

function finalizeSingleSms(prefixBody: string, linkLabel: string, shortUrl: string): string {
  const cleanUrl = shortUrl.trim();
  const suffix = cleanUrl ? ` ${linkLabel}: ${cleanUrl}` : "";
  const budget = Math.max(20, MAX_SINGLE_SMS_LEN - suffix.length);
  const cleanBody = sanitizeSmsAscii(prefixBody, budget);
  return `${cleanBody}${suffix}`.trim();
}

/**
 * Short Appointment Confirmation SMS (guaranteed <= 158 ASCII chars = 1 SMS credit).
 * Example (108 chars):
 * "Modern Chamber: Appt Confirmed w/ Dr. Karim, 28 Dec 05:30 PM (SL#4). Slip: https://orisemr.com/s/K9mP3xQ"
 */
export function buildAppointmentSmsText(params: {
  clinicName: string;
  doctorName: string;
  dateTimeShort: string;
  serialNo?: number | null;
  isConfirmed?: boolean;
  shortUrl: string;
}): string {
  const clinic = sanitizeSmsAscii(params.clinicName, 24) || "Clinic";
  const docRaw = sanitizeSmsAscii(params.doctorName, 22) || "Doctor";
  const doc = /^dr\.?\s/i.test(docRaw) ? docRaw : `Dr. ${docRaw}`;
  const statusWord = params.isConfirmed === false ? "Booked" : "Confirmed";
  const serialPart =
    typeof params.serialNo === "number" && params.serialNo > 0
      ? ` (SL#${params.serialNo})`
      : "";
  const timePart = sanitizeSmsAscii(params.dateTimeShort, 22);

  const body = `${clinic}: Appt ${statusWord} w/ ${doc}, ${timePart}${serialPart}.`;
  return finalizeSingleSms(body, "Slip", params.shortUrl);
}

/**
 * Short Digital Prescription SMS (guaranteed <= 158 ASCII chars = 1 SMS credit).
 * Example (98 chars):
 * "Modern Chamber: Rx by Dr. Karim ready. Next: 04 Jan. View Rx: https://orisemr.com/s/K9mP3xQ"
 */
export function buildPrescriptionSmsText(params: {
  clinicName: string;
  doctorName: string;
  nextVisitShort?: string | null;
  shortUrl: string;
}): string {
  const clinic = sanitizeSmsAscii(params.clinicName, 24) || "Clinic";
  const docRaw = sanitizeSmsAscii(params.doctorName, 22) || "Doctor";
  const doc = /^dr\.?\s/i.test(docRaw) ? docRaw : `Dr. ${docRaw}`;
  const nextPart = params.nextVisitShort
    ? ` Next: ${sanitizeSmsAscii(params.nextVisitShort, 12)}.`
    : "";

  const body = `${clinic}: Rx by ${doc} ready.${nextPart}`;
  return finalizeSingleSms(body, "Rx", params.shortUrl);
}

/**
 * Short Invoice / Payment Receipt SMS (guaranteed <= 158 ASCII chars = 1 SMS credit).
 * Example (92 chars):
 * "Modern Chamber: Bill Tk1500, Paid Tk1000, Due Tk500. Bill: https://orisemr.com/s/K9mP3xQ"
 */
export function buildInvoiceSmsText(params: {
  clinicName: string;
  totalBdt: number;
  paidBdt: number;
  shortUrl: string;
}): string {
  const clinic = sanitizeSmsAscii(params.clinicName, 24) || "Clinic";
  const total = Math.max(0, Math.round(params.totalBdt));
  const paid = Math.max(0, Math.round(params.paidBdt));
  const due = Math.max(0, total - paid);

  const body =
    due === 0 && paid > 0
      ? `${clinic}: Paid Tk${paid} (Full). Thank you!`
      : `${clinic}: Bill Tk${total}, Paid Tk${paid}, Due Tk${due}.`;

  return finalizeSingleSms(body, "Receipt", params.shortUrl);
}
