/**
 * How a return request's status reads to the shopper (UX-032).
 *
 * The API's statuses (return_request_service.ALLOWED_RETURN_STATUS_TRANSITIONS)
 * are requested → under_review / approved → awaiting_return → received →
 * refunded / exchanged, or rejected. The web only knew "pending", "approved"
 * and "rejected", so a fresh request showed an empty pill. Anything not in
 * the list still shows, as words, rather than vanishing.
 */
export type ReturnTone = "neutral" | "accent" | "success" | "warning" | "danger";

type StatusCopy = { label: string; tone: ReturnTone; next: string };

const COPY: Record<string, StatusCopy> = {
  requested: { label: "Requested", tone: "warning", next: "The seller and ODOS will review it, and we'll tell you when that changes." },
  pending: { label: "Requested", tone: "warning", next: "The seller and ODOS will review it, and we'll tell you when that changes." },
  under_review: { label: "Under review", tone: "warning", next: "ODOS is looking at your request." },
  in_review: { label: "Under review", tone: "warning", next: "ODOS is looking at your request." },
  approved: { label: "Approved", tone: "success", next: "Approved. We'll tell you how to send the item back if it's needed." },
  awaiting_return: { label: "Send it back", tone: "accent", next: "Approved. Send the item back so the seller can check it." },
  received: { label: "Item received", tone: "accent", next: "The seller has the item back. Your refund or exchange is next." },
  refunded: { label: "Refunded", tone: "success", next: "Your refund has been issued." },
  exchanged: { label: "Exchanged", tone: "success", next: "Your exchange is done." },
  rejected: { label: "Not approved", tone: "danger", next: "This request was not approved. Contact support if you think that's wrong." },
};

export function returnStatusCopy(status: string): StatusCopy {
  const known = COPY[status];
  if (known) return known;
  const words = status.replace(/[_-]+/g, " ").trim();
  return {
    label: words ? words[0].toUpperCase() + words.slice(1) : "Submitted",
    tone: "neutral",
    next: "We'll let you know when it changes.",
  };
}
