/** Client-safe rules for the one-time Master initialization. */
export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}
/** True only when an authorized e-mail is configured and the given e-mail matches it. */
export function isAuthorizedInitialEmail(email: string, authorized: string | undefined): boolean {
  if (!authorized) return false;
  const expected = normalizeEmail(authorized);
  return expected.length > 0 && normalizeEmail(email) === expected;
}
/** True when the session was opened by an e-mailed link (not by typing a password). */
export function isEmailLinkSession(amr: unknown): boolean {
  if (!Array.isArray(amr)) return false;
  return amr.some((entry: unknown) => {
    const method =
      typeof entry === "string"
        ? entry
        : entry && typeof entry === "object" && "method" in entry
          ? (entry as { method: unknown }).method
          : null;
    return method === "recovery" || method === "otp";
  });
}
