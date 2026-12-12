import type { VendorStatus as WireVendorStatus } from "@/types/api";

/**
 * One source of truth for what a vendor's status means and what we say about it.
 *
 * The two screens that report this disagreed. `/seller` headed its gate with
 * "Your application is still being reviewed" while the body underneath said the
 * application was suspended, and its "View my application" button led to
 * `/account?tab=vendor`, which said "Not Applied" and offered a blank form.
 *
 * The cause was not the copy, it was the domain: the account tab modelled four
 * states (`none | pending | approved | rejected`) and the wire has six, so
 * `suspended` and `under_review` fell through a final `: "none"` and came out
 * as a vendor who had never applied. Two screens cannot agree about a status
 * one of them cannot represent, so the status lives here now and the copy is
 * derived from it rather than re-decided per screen.
 *
 * `under_review` collapses into `pending` deliberately -- the distinction is
 * ours, not something an applicant can act on -- but nothing else collapses.
 */

/** What a person is, as far as selling goes. Five states, all of them reachable. */
export type VendorStatus = "not_applied" | "pending" | "approved" | "rejected" | "suspended";

export type VendorStatusTone = "neutral" | "warning" | "success" | "danger";

export type VendorStatusCopy = {
  /** Badge text. Title case, because it is a label and not a sentence. */
  label: string;
  tone: VendorStatusTone;
  /** Gate heading on `/seller`. */
  heading: string;
  /** Gate body. Says what is true and what happens next, in that order. */
  body: string;
  /** The one thing worth doing from here, or nothing if there is nothing to do. */
  action: { href: string; label: string } | null;
  /** Whether the application form should be offered. */
  canApply: boolean;
  /** Whether a submitted application exists to show back, read-only. */
  hasApplication: boolean;
};

/**
 * Wire value to domain status.
 *
 * An unrecognised status reads as `not_applied`, which is the one safe default:
 * it grants nothing. Access is gated on `approved` elsewhere, so a status this
 * function has never heard of cannot open a door by being misread.
 */
export function normaliseVendorStatus(raw: WireVendorStatus | string | null | undefined): VendorStatus {
  switch ((raw ?? "").trim().toLowerCase()) {
    case "pending":
    case "under_review":
      return "pending";
    case "approved":
      return "approved";
    case "rejected":
      return "rejected";
    case "suspended":
      return "suspended";
    default:
      return "not_applied";
  }
}

const SUPPORT_HREF = "/help";
const APPLICATION_HREF = "/account?tab=vendor";

export type VendorStatusContext = {
  /** An admin's note from a rejection, when one was left. */
  reason?: string | null;
  /** When the application was submitted, ISO. Shown to a waiting applicant. */
  submittedAt?: string | null;
};

function submittedLine(submittedAt?: string | null): string {
  if (!submittedAt) return "We have your application.";
  const when = new Date(submittedAt);
  if (Number.isNaN(when.getTime())) return "We have your application.";
  const formatted = when.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  return `We have your application from ${formatted}.`;
}

/** What to say about a status, for both screens, from one place. */
export function vendorStatusCopy(status: VendorStatus, context: VendorStatusContext = {}): VendorStatusCopy {
  const reason = context.reason?.trim() || null;

  switch (status) {
    case "approved":
      return {
        label: "Approved",
        tone: "success",
        heading: "Your store is open",
        body: "You can list products, take orders and withdraw your earnings.",
        action: { href: "/seller", label: "Seller Center" },
        canApply: false,
        hasApplication: true,
      };

    case "pending":
      return {
        label: "Pending review",
        tone: "warning",
        heading: "Your application is being reviewed",
        body: `${submittedLine(context.submittedAt)} Our team checks your business details and certificate, and we email you the decision — you do not need to apply again while you wait.`,
        action: { href: APPLICATION_HREF, label: "View my application" },
        canApply: false,
        hasApplication: true,
      };

    case "rejected":
      return {
        label: "Needs changes",
        tone: "danger",
        heading: "Your application needs changes",
        // Never claims a reason exists. An admin can reject without leaving a
        // note, and inventing one would be worse than admitting we have none.
        body: reason
          ? `${reason} Applying again reopens the form with your answers still in it, so you only need to change what is mentioned here.`
          : "Our team asked for changes but did not leave a note. Write to us and we will tell you exactly what we need.",
        action: { href: APPLICATION_HREF, label: "Apply again" },
        canApply: true,
        hasApplication: true,
      };

    case "suspended":
      return {
        label: "Suspended",
        tone: "danger",
        heading: "Your vendor account is suspended",
        // Suspension stores no reason anywhere, so this does not pretend to
        // have one or invite the vendor to go looking for it. It says what is
        // true -- the store is closed and selling has stopped -- and routes to
        // the only thing that can actually resolve it.
        body: reason
          ? `${reason} Your store is closed and you cannot take new orders while this lasts.`
          : "Your store is closed and you cannot take new orders while this lasts. Contact support and we will explain why and what it takes to reopen.",
        action: { href: SUPPORT_HREF, label: "Contact support" },
        canApply: false,
        hasApplication: true,
      };

    case "not_applied":
      return {
        label: "Not applied",
        tone: "neutral",
        heading: "Start selling on ODOS",
        body: "Apply for a vendor account to open your store, list products and take orders.",
        action: { href: `${APPLICATION_HREF}&apply=1`, label: "Apply to sell" },
        canApply: true,
        hasApplication: false,
      };
  }
}
