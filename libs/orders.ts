import type { FulfilmentStatus, OrderPackage, TrackingEvent } from "@/types/order";

/** Happy-path progression, least to most advanced. */
export const PROGRESS_STEPS = [
  "confirmed",
  "preparing",
  "out_for_delivery",
  "delivered",
] as const satisfies readonly FulfilmentStatus[];

export const STATUS_LABEL: Record<FulfilmentStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  preparing: "Preparing",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  delayed: "Delayed",
  rescheduled: "Rescheduled",
  cancelled: "Cancelled",
};

const RANK: Record<FulfilmentStatus, number> = {
  pending: 0,
  confirmed: 1,
  preparing: 2,
  // Left the shop once, but not on its way now.
  rescheduled: 2.5,
  out_for_delivery: 3,
  delivered: 4,
  // Not on the happy path; handled explicitly in `rollupStatus`.
  delayed: -1,
  cancelled: -1,
};

/**
 * An order's overall status is the least advanced of its packages, so problems surface above
 * "delivered": two delivered packages plus one delayed reads as delayed. Cancelled packages are
 * ignored unless every package is cancelled.
 */
export function rollupStatus(packages: Pick<OrderPackage, "status">[]): FulfilmentStatus {
  if (packages.some((p) => p.status === "delayed")) return "delayed";

  const live = packages.filter((p) => p.status !== "cancelled");
  if (live.length === 0) return "cancelled";

  return live.reduce<FulfilmentStatus>(
    (least, p) => (RANK[p.status] < RANK[least] ? p.status : least),
    live[0].status,
  );
}

/** Index of the current step in PROGRESS_STEPS (-1 before the first step). */
export function progressIndex(status: FulfilmentStatus) {
  return PROGRESS_STEPS.indexOf(status as (typeof PROGRESS_STEPS)[number]);
}

/**
 * Which recorded statuses count as evidence for each step on the bar.
 *
 * Matched exactly, never by stem. The event log also carries payment stages, and
 * `payment_confirmed` contains "confirm" — a loose match would tick "Confirmed by seller"
 * the moment money cleared, which is the kind of false claim this whole module exists to
 * stop. "processing" and "ready" are two vendor stages a shopper has no use for; both mean
 * the order is being prepared.
 */
const STEP_EVIDENCE: Record<(typeof PROGRESS_STEPS)[number], readonly string[]> = {
  confirmed: ["confirmed"],
  preparing: ["processing", "ready"],
  out_for_delivery: ["out_for_delivery"],
  delivered: ["delivered"],
};

/** When a step happened, and who moved it. Null means nobody recorded it. */
export type StepEvidence = { at: string; actorRole: string } | null;

/**
 * Evidence for each step of one package, in display order.
 *
 * Only two steps leave a mark on the package itself — `dispatchedAt` and `deliveredAt` —
 * and those are exact per package. Confirm and prepare live in the order's event log, which
 * is recorded per *order*, so they can only be attributed to a package when the order has
 * just one. A multi-vendor order splits into a package each, and an event there might belong
 * to the other vendor.
 *
 * Where nothing can be proved the step returns null and the bar leaves it unticked. That is
 * the point: a tick now means "this happened, here is when", and its absence is information
 * rather than an oversight.
 */
export function stepEvidence(
  pkg: Pick<OrderPackage, "dispatchedAt" | "deliveredAt">,
  orderEvents: readonly TrackingEvent[],
  { packageCount }: { packageCount: number },
): StepEvidence[] {
  const attributable = packageCount === 1 ? orderEvents : [];

  const earliest = (step: (typeof PROGRESS_STEPS)[number]): StepEvidence => {
    const matches = attributable
      .filter((event) => STEP_EVIDENCE[step].includes(event.status))
      .sort((a, b) => a.at.localeCompare(b.at));
    const first = matches[0];
    return first ? { at: first.at, actorRole: first.actorRole } : null;
  };

  return PROGRESS_STEPS.map((step) => {
    // The package's own stamps are exact whatever the order looks like, so they win.
    if (step === "out_for_delivery" && pkg.dispatchedAt) {
      return { at: pkg.dispatchedAt, actorRole: earliest(step)?.actorRole ?? "vendor" };
    }
    if (step === "delivered" && pkg.deliveredAt) {
      return { at: pkg.deliveredAt, actorRole: earliest(step)?.actorRole ?? "vendor" };
    }
    return earliest(step);
  });
}

/** The delivery moment, from the record rather than from a label someone may have overwritten. */
export function deliveredAtFrom(events: readonly TrackingEvent[]): string | null {
  const delivered = events.filter((e) => e.status === "delivered").sort((a, b) => a.at.localeCompare(b.at));
  return delivered[0]?.at ?? null;
}

export const packageTotal = (pkg: OrderPackage) => pkg.itemsSubtotal - pkg.discountShare + pkg.deliveryFee;

export const isActive = (status: FulfilmentStatus) => status !== "delivered" && status !== "cancelled";

const COMING_BACK = ["return_required", "returning_to_vendor"];

/**
 * The rider couldn't hand it over and is taking it back to the shop, or already has. Once the
 * shop sends a returned package out again itself, the old delivery no longer describes it.
 */
export const packageIsGoingBack = (pkg: Pick<OrderPackage, "delivery" | "status">): boolean =>
  COMING_BACK.includes(pkg.delivery?.status ?? "") || packageIsBack(pkg);

export const packageIsBack = (pkg: Pick<OrderPackage, "delivery" | "status">): boolean =>
  pkg.delivery?.status === "returned" && pkg.status !== "out_for_delivery";

/**
 * Whether the shop can be asked for another time. While an ODOS rider holds a package the server
 * refuses, because the rider is the one to talk to; one sent out again by the shop itself is fine.
 */
export function mayReschedule(packages: Pick<OrderPackage, "delivery" | "status">[]): boolean {
  const out = packages.filter((p) => p.status === "out_for_delivery");
  return out.length > 0 && out.every((p) => !p.delivery || p.delivery.status === "returned");
}

/** One of several shops has sent its part, so the order can't be cancelled as a whole. */
export function partIsSent(packages: Pick<OrderPackage, "delivery" | "status" | "dispatchedAt" | "deliveredAt">[]): boolean {
  const live = packages.filter((p) => p.status !== "cancelled");
  return live.length > 1 && live.some((p) => (p.dispatchedAt || p.deliveredAt) && !packageIsBack(p));
}

/**
 * Whether a package has left the shop and could still be handed over, so there is something to
 * confirm. One the rider is taking back to the shop, or already has, can't be, whatever
 * `dispatchedAt` says.
 */
export function packageMayArrive(pkg: Pick<OrderPackage, "dispatchedAt" | "deliveredAt" | "delivery" | "status">): boolean {
  return Boolean(pkg.dispatchedAt && !pkg.deliveredAt && !packageIsGoingBack(pkg));
}
