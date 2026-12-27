import { describe, expect, it } from "vitest";
import {
  normalizeBdSmsPhone,
  parseBulkSmsBdResponse,
} from "@/lib/sms/bulksmsbd";
import { generateShortCode } from "@/lib/sms/short-links";
import {
  buildAppointmentSmsText,
  buildInvoiceSmsText,
  buildPrescriptionSmsText,
  sanitizeSmsAscii,
} from "@/lib/sms/templates";

describe("BulkSMSBD Gateway Utilities (lib/sms/bulksmsbd.ts)", () => {
  it("normalizes valid BD numbers to 8801XXXXXXXXX format", () => {
    expect(normalizeBdSmsPhone("01712345678")).toBe("8801712345678");
    expect(normalizeBdSmsPhone("+880 1920-709034")).toBe("8801920709034");
    expect(normalizeBdSmsPhone("8801811223344")).toBe("8801811223344");
    expect(normalizeBdSmsPhone("1612345678")).toBe("8801612345678");
    expect(normalizeBdSmsPhone("12345")).toBeNull();
    expect(normalizeBdSmsPhone("")).toBeNull();
  });

  it("parses BulkSMSBD 202 success and error codes accurately", () => {
    const okRes = parseBulkSmsBdResponse(
      JSON.stringify({
        response_code: 202,
        message_id: 991234,
        success_message: "SMS Submitted Successfully",
        error_message: "",
      })
    );
    expect(okRes.ok).toBe(true);
    expect(okRes.code).toBe(202);

    const lowBal = parseBulkSmsBdResponse(
      JSON.stringify({
        response_code: 1007,
        error_message: "Balance Insufficient",
      })
    );
    expect(lowBal.ok).toBe(false);
    expect(lowBal.code).toBe(1007);
    expect(lowBal.description).toContain("Balance Insufficient");

    const ipErr = parseBulkSmsBdResponse("1032");
    expect(ipErr.ok).toBe(false);
    expect(ipErr.code).toBe(1032);
    expect(ipErr.description).toContain("IP not whitelisted");
  });
});

describe("Short URLs & Single-Segment SMS Templates (< 160 GSM-7 chars)", () => {
  const shortUrl = "https://orisemr.com/s/generate"; // ~30 chars

  it("generates URL-safe 7-char Base62 short codes", () => {
    const code = generateShortCode(7);
    expect(code).toMatch(/^[0-9A-Za-z]{7}$/);
  });

  it("converts Unicode symbols like ৳ and — to ASCII so GSM-7 160-char limit is preserved", () => {
    expect(sanitizeSmsAscii("Paid ৳1500 — Thank you")).toBe(
      "Paid Tk1500 - Thank you"
    );
  });

  it("keeps Appointment, Prescription, and Invoice SMS strictly under 160 characters even with long clinic/doctor names", () => {
    const longClinic =
      "International Specialized Cardiology & Multi-Specialty Medical Center Dhaka";
    const longDoctor =
      "Prof. Dr. Mohammad Abdul Karim Chowdhury";
    const sampleShort = `https://orisemr.com/s/${generateShortCode(7)}`;

    const aptSms = buildAppointmentSmsText({
      clinicName: longClinic,
      doctorName: longDoctor,
      dateTimeShort: "28 Dec 05:30 PM",
      serialNo: 14,
      isConfirmed: true,
      shortUrl: sampleShort,
    });
    expect(aptSms.length).toBeLessThanOrEqual(158);
    expect(aptSms).toContain(sampleShort);
    expect(/^[\x20-\x7E]+$/.test(aptSms)).toBe(true);

    const rxSms = buildPrescriptionSmsText({
      clinicName: longClinic,
      doctorName: longDoctor,
      nextVisitShort: "04 Jan",
      shortUrl: sampleShort,
    });
    expect(rxSms.length).toBeLessThanOrEqual(158);
    expect(rxSms).toContain(sampleShort);
    expect(/^[\x20-\x7E]+$/.test(rxSms)).toBe(true);

    const invPartialSms = buildInvoiceSmsText({
      clinicName: longClinic,
      totalBdt: 2500,
      paidBdt: 1500,
      shortUrl: sampleShort,
    });
    expect(invPartialSms.length).toBeLessThanOrEqual(158);
    expect(invPartialSms).toContain("Bill Tk2500, Paid Tk1500, Due Tk1000");
    expect(invPartialSms).toContain(sampleShort);

    const invFullSms = buildInvoiceSmsText({
      clinicName: "Modern Chamber",
      totalBdt: 1000,
      paidBdt: 1000,
      shortUrl: sampleShort,
    });
    expect(invFullSms.length).toBeLessThanOrEqual(158);
    expect(invFullSms).toContain("Paid Tk1000 (Full)");
    expect(invFullSms).toContain(sampleShort);
  });
});
