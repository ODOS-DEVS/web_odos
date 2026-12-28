/**
 * Which edits send a live or paused service listing back to ODOS review.
 *
 * Since BIZ-016 the API sets `pending_review` when an `active`/`paused`
 * listing changes its title, summary, description, category/subcategory,
 * requirements note, cancellation policy or service areas, or gains a photo. Price,
 * duration and scheduling edits don't. Providers were finding out only after
 * their listing had disappeared from the storefront.
 */
// `serviceAreas` is free text shoppers read, so it is reviewed too (D24).
export const REVIEWED_SERVICE_FIELDS = ["title", "summary", "description", "categoryId", "serviceAreas"] as const;

type ReviewedFields = Record<(typeof REVIEWED_SERVICE_FIELDS)[number], string>;

export function editTriggersReview(status: string | undefined, initial: ReviewedFields, next: ReviewedFields): boolean {
  if (status !== "active" && status !== "paused") return false;
  return REVIEWED_SERVICE_FIELDS.some((key) => (initial[key] ?? "").trim() !== (next[key] ?? "").trim());
}

/** Whether adding a photo to a listing in this state sends it back to review. */
export function photoTriggersReview(status: string | undefined): boolean {
  return status === "active" || status === "paused";
}

/**
 * Packages and add-ons (D18 / BIZ-016 bypass): on an `active`/`paused`
 * listing, adding one, or changing its name, description or inclusions,
 * sends the listing back to review. Price, duration and quantity don't.
 * `initial` is null for a new package or add-on.
 */
type MenuText = { name: string; description?: string | null; inclusions?: readonly string[] };

export function menuEditTriggersReview(status: string | undefined, initial: MenuText | null, next: MenuText): boolean {
  if (status !== "active" && status !== "paused") return false;
  if (!initial) return true;
  const text = (m: MenuText) =>
    [m.name.trim(), (m.description ?? "").trim(), ...(m.inclusions ?? []).map((i) => i.trim()).filter(Boolean)].join("\n");
  return text(initial) !== text(next);
}
