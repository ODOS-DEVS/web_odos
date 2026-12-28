/**
 * Inline checks for the signup form (UX-004).
 *
 * Only the password fields used to explain themselves. An invalid email or a
 * 5-digit phone left the button grey with no reason given. Each check returns
 * the sentence to show under the field, or null.
 */
export function emailProblem(value: string): string | null {
  const v = value.trim();
  if (!v) return "Enter your email address.";
  // Deliberately loose: the API and the verification email are the real test.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return "That doesn't look like an email address. Check for a typo.";
  return null;
}

/** Ghana mobile numbers: 0XXXXXXXXX (10 digits) or +233XXXXXXXXX. Optional field: empty is fine. */
export function phoneProblem(value: string): string | null {
  const v = value.replace(/[\s-]/g, "");
  if (!v) return null;
  if (/^0\d{9}$/.test(v) || /^\+233\d{9}$/.test(v) || /^233\d{9}$/.test(v)) return null;
  return "Enter a 10-digit number like 024 123 4567, or leave it blank.";
}

export function signupRateLimitMessage(): string {
  return "Too many sign-ups from this network for now. Wait about an hour and try again, or log in if you already have an account.";
}
