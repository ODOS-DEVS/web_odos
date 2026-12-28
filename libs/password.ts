/**
 * What makes an acceptable ODOS password, in one place.
 *
 * The backend is the authority — `ResetPasswordRequest` and `UserCreate` both
 * validate server-side, and bcrypt's 72-byte input limit is why the maximum is
 * what it is rather than an arbitrary choice. This exists so the form can say
 * the same thing *before* a round trip, not instead of one.
 */

/** Bcrypt silently truncates past 72 bytes, so anything longer is a password the user cannot reproduce. */
export const PASSWORD_MAX = 72;

/**
 * Eight, but a short password has to earn it.
 *
 * Mirrors `app/core/password_policy.py` exactly — the backend is the authority
 * and this exists so the form can say the same thing before a round trip. Keep
 * the two in step; a client that promises eight while the server demands more
 * is a form that fails after it is filled in.
 *
 *   under 12 characters -> all four character classes, 5+ distinct characters
 *   12 or more          -> length is doing the work, no composition rules
 *
 * A flat complexity rule at every length is what produces `Password1!`, a shape
 * attackers try early, and it penalises the long passphrase that is genuinely
 * stronger. Asking for density only where length is missing avoids both.
 */
export const PASSWORD_MIN = 8;

/** At or above this, composition rules are dropped. */
export const PASSWORD_PASSPHRASE_LENGTH = 12;

/** `Aa1!Aa1!` has all four classes and four distinct characters — a 4-character password in disguise. */
const MIN_DISTINCT_SHORT = 5;

/** Which classes are missing, phrased for the person typing. */
function missingClasses(value: string): string[] {
  const missing: string[] = [];
  if (!/[a-z]/.test(value)) missing.push("a lower-case letter");
  if (!/[A-Z]/.test(value)) missing.push("a capital letter");
  if (!/[0-9]/.test(value)) missing.push("a number");
  // Anything not a letter or digit, matching the backend's `not c.isalnum()`.
  if (!/[^a-zA-Z0-9]/.test(value)) missing.push("a symbol");
  return missing;
}

function joinPlainly(items: string[]): string {
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/**
 * The shapes credential-stuffing lists are built from. Not a serious breach
 * corpus — that belongs server-side against a real dataset — but it catches
 * the handful of patterns a person types when they are not really choosing.
 */
const WEAK_PATTERNS = [
  /^password/i,
  /^letmein/i,
  /^welcome/i,
  /^qwerty/i,
  /^abc123/i,
  /^admin/i,
  /^odos/i,
  /^(.)\1+$/,
  /^0?1234567890/,
];

export type PasswordVerdict = {
  /** Long enough and not an obvious guess — the two things actually enforced. */
  acceptable: boolean;
  /** 0–4, for the meter. Advisory: a 2 that meets the rules can still be submitted. */
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  /** The single most useful next step, or null when there is nothing to say. */
  hint: string | null;
};

export function assessPassword(password: string, context: { email?: string; name?: string } = {}): PasswordVerdict {
  const value = password ?? "";

  if (!value) return { acceptable: false, score: 0, label: "Enter a password", hint: null };

  if (new TextEncoder().encode(value).length > PASSWORD_MAX) {
    return {
      acceptable: false,
      score: 0,
      label: "Too long",
      hint: `Passwords are limited to ${PASSWORD_MAX} characters.`,
    };
  }

  if (value.length < PASSWORD_MIN) {
    return {
      acceptable: false,
      score: 0,
      label: "Too short",
      hint: `${PASSWORD_MIN - value.length} more character${PASSWORD_MIN - value.length === 1 ? "" : "s"} to go.`,
    };
  }

  if (WEAK_PATTERNS.some((pattern) => pattern.test(value))) {
    return {
      acceptable: false,
      score: 0,
      label: "Too easy to guess",
      hint: "This is one of the first passwords an attacker tries. Pick something else.",
    };
  }

  // Short passwords only: the backend drops these rules at PASSWORD_PASSPHRASE_LENGTH.
  if (value.length < PASSWORD_PASSPHRASE_LENGTH) {
    const missing = missingClasses(value);
    if (missing.length > 0) {
      return {
        acceptable: false,
        score: 1,
        label: "Needs more variety",
        hint: `Add ${joinPlainly(missing)}, or use ${PASSWORD_PASSPHRASE_LENGTH} characters or more.`,
      };
    }
    if (new Set(value).size < MIN_DISTINCT_SHORT) {
      return {
        acceptable: false,
        score: 1,
        label: "Too repetitive",
        hint: `Repeating a few characters is not enough. Try ${PASSWORD_PASSPHRASE_LENGTH} characters or more.`,
      };
    }
  }

  // A password containing the account's own email or name is the first thing
  // guessed after the common list, and the user is the only one who can see
  // that they have done it.
  const ownWords = [context.email?.split("@")[0], ...(context.name ?? "").split(/\s+/)]
    .map((word) => (word ?? "").trim().toLowerCase())
    .filter((word) => word.length >= 4);
  if (ownWords.some((word) => value.toLowerCase().includes(word))) {
    return {
      acceptable: false,
      score: 1,
      label: "Too personal",
      hint: "Avoid using your name or email address in your password.",
    };
  }

  // Advisory from here down: everything below is acceptable, the meter just
  // encourages better. Variety and length both count, length more.
  let score = 2;
  if (value.length >= 16) score += 1;
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) => pattern.test(value)).length;
  if (classes >= 3 || value.length >= 20) score += 1;

  const capped = Math.min(score, 4) as 0 | 1 | 2 | 3 | 4;
  return {
    acceptable: true,
    score: capped,
    label: capped >= 4 ? "Strong" : capped === 3 ? "Good" : "Acceptable",
    hint: capped < 3 ? "A longer password, or a few unrelated words, would be stronger." : null,
  };
}
