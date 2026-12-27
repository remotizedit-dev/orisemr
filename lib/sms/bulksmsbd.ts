export const BULKSMSBD_CODE_MEANINGS: Record<number, string> = {
  202: "SMS Submitted Successfully",
  1001: "Invalid Mobile Number",
  1002: "Sender ID is incorrect or disabled",
  1003: "Missing required fields",
  1005: "SMS Gateway Internal Error",
  1006: "Gateway Balance Validity Not Available",
  1007: "Gateway Master Balance Insufficient",
  1011: "Gateway User ID not found",
  1012: "Masking SMS must be sent in Bengali",
  1013: "Sender ID has no gateway configured for API key",
  1014: "Sender Type Name not found",
  1015: "No valid gateway found for Sender ID",
  1016: "Sender Type active price info not found",
  1017: "Sender Type price info not found",
  1018: "Gateway account owner is disabled",
  1019: "Sender Type price for account is disabled",
  1020: "Parent account not found",
  1021: "Parent active Sender Type price not found",
  1031: "Gateway account not verified",
  1032: "Server IP not whitelisted in BulkSMSBD portal",
};

/**
 * Normalizes a Bangladeshi phone number to BulkSMSBD's required 13-digit format (`8801XXXXXXXXX`).
 * Accepts `01712345678`, `+8801712345678`, `8801712345678`, or `1712345678`.
 */
export function normalizeBdSmsPhone(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (/^8801[3-9]\d{8}$/.test(digits)) {
    return digits;
  }
  if (/^01[3-9]\d{8}$/.test(digits)) {
    return `88${digits}`;
  }
  if (/^1[3-9]\d{8}$/.test(digits)) {
    return `880${digits}`;
  }
  return null;
}

export interface BulkSmsBdGatewayResult {
  ok: boolean;
  code: number;
  description: string;
  rawBody?: string;
}

/**
 * Parses BulkSMSBD API responses (JSON or plain status code string).
 */
export function parseBulkSmsBdResponse(rawText: string): BulkSmsBdGatewayResult {
  const trimmed = (rawText || "").trim();
  if (!trimmed) {
    return {
      ok: false,
      code: 0,
      description: "Empty response from SMS gateway",
      rawBody: rawText,
    };
  }

  try {
    const parsed = JSON.parse(trimmed);
    const code =
      typeof parsed === "number"
        ? parsed
        : Number(parsed?.response_code ?? parsed?.code ?? 0);
    const ok = code === 202;
    const description =
      (typeof parsed === "object" && parsed !== null
        ? ok
          ? parsed?.success_message
          : parsed?.error_message
        : undefined) ||
      BULKSMSBD_CODE_MEANINGS[code] ||
      `Gateway returned code ${code || "unknown"}`;

    return {
      ok,
      code,
      description: String(description),
      rawBody: trimmed,
    };
  } catch {
    const codeMatch = trimmed.match(/\b(202|10\d{2})\b/);
    const code = codeMatch ? Number(codeMatch[1]) : 0;
    const ok = code === 202;
    return {
      ok,
      code,
      description:
        BULKSMSBD_CODE_MEANINGS[code] ||
        trimmed.slice(0, 140) ||
        "Unrecognized SMS gateway response",
      rawBody: trimmed,
    };
  }
}

/**
 * Dispatches a single SMS via BulkSMSBD HTTP POST (`application/x-www-form-urlencoded`,
 * automatically URL-encoding special characters such as `&`, `$`, `@`).
 */
export async function sendViaBulkSmsBd(params: {
  toPhone: string;
  message: string;
}): Promise<BulkSmsBdGatewayResult> {
  const apiKey = (process.env.BULKSMSBD_API_KEY || "").trim();
  const senderId = (process.env.BULKSMSBD_SENDER_ID || "8809617645778").trim();
  const apiUrl = (
    process.env.BULKSMSBD_API_URL || "http://bulksmsbd.net/api/smsapi"
  ).trim();

  if (!apiKey) {
    return {
      ok: false,
      code: 0,
      description: "SMS gateway API key is not configured on the server.",
    };
  }

  const normalizedPhone = normalizeBdSmsPhone(params.toPhone);
  if (!normalizedPhone) {
    return {
      ok: false,
      code: 1001,
      description: BULKSMSBD_CODE_MEANINGS[1001],
    };
  }

  try {
    const body = new URLSearchParams({
      api_key: apiKey,
      type: "text",
      number: normalizedPhone,
      senderid: senderId,
      message: params.message,
    });

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });

    const rawText = await response.text();
    return parseBulkSmsBdResponse(rawText);
  } catch (err: any) {
    return {
      ok: false,
      code: 0,
      description: err?.message || "Network timeout connecting to SMS gateway",
    };
  }
}

/**
 * Queries BulkSMSBD's `getBalanceApi` endpoint for the Super Admin portal overview.
 */
export async function getBulkSmsBdMasterBalance(): Promise<{
  configured: boolean;
  ok: boolean;
  balanceBdt: number | null;
  error?: string;
}> {
  const apiKey = (process.env.BULKSMSBD_API_KEY || "").trim();
  const balanceUrl = (
    process.env.BULKSMSBD_BALANCE_URL ||
    "http://bulksmsbd.net/api/getBalanceApi"
  ).trim();

  if (!apiKey) {
    return {
      configured: false,
      ok: false,
      balanceBdt: null,
      error: "BULKSMSBD_API_KEY is not configured",
    };
  }

  try {
    const url = `${balanceUrl}?api_key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "GET",
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    const text = (await res.text()).trim();
    const parsed = JSON.parse(text);
    const code = Number(parsed?.response_code ?? 0);
    if (code === 202 && parsed?.balance !== undefined) {
      return {
        configured: true,
        ok: true,
        balanceBdt: Math.round(Number(parsed.balance) * 100) / 100,
      };
    }
    return {
      configured: true,
      ok: false,
      balanceBdt: null,
      error:
        BULKSMSBD_CODE_MEANINGS[code] ||
        parsed?.error_message ||
        "Could not fetch gateway balance",
    };
  } catch (err: any) {
    return {
      configured: true,
      ok: false,
      balanceBdt: null,
      error: err?.message || "Failed to reach BulkSMSBD balance API",
    };
  }
}
