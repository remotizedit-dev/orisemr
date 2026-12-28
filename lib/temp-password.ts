// Client- and server-safe helpers for temporary staff passwords.
// Known default passwords (previously pre-filled in the UI) are always rejected.

const KNOWN_DEFAULTS = new Set(["ClinicAdmin123!", "Doctor12345!", "Staff12345!"]);
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

/** 12-char random password from an unambiguous alphabet, plus a symbol. */
export function generateTempPassword(length = 12): string {
  const bytes = new Uint32Array(length);
  globalThis.crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return `${out}!`;
}

/** Returns an error message, or null if the password is acceptable (min 8 chars, matching Better Auth). */
export function tempPasswordProblem(password: string | null | undefined): string | null {
  const pw = (password || "").trim();
  if (pw.length < 8) return "Password must be at least 8 characters long.";
  if (KNOWN_DEFAULTS.has(pw)) return "This default password is not allowed. Use a unique password.";
  return null;
}
