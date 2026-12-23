/**
 * Which edits send a live or paused service listing back to ODOS review.
 *
 * Since BIZ-016 the API sets `pending_review` when an `active`/`paused`
 * listing changes its title, summary, description, category/subcategory,
 * requirements note or cancellation policy, or gains a photo. Price,
 * duration and scheduling edits don't. Providers were finding out only after
 * their listing had disappeared from the storefront.
 */
export const REVIEWED_SERVICE_FIELDS = ["title", "summary", "description", "categoryId"] as const;

type ReviewedFields = Record<(typeof REVIEWED_SERVICE_FIELDS)[number], string>;

export function editTriggersReview(status: string | undefined, initial: ReviewedFields, next: ReviewedFields): boolean {
  if (status !== "active" && status !== "paused") return false;
  return REVIEWED_SERVICE_FIELDS.some((key) => (initial[key] ?? "").trim() !== (next[key] ?? "").trim());
}

/** Whether adding a photo to a listing in this state sends it back to review. */
export function photoTriggersReview(status: string | undefined): boolean {
  return status === "active" || status === "paused";
}
