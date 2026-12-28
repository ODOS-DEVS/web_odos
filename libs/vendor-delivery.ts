/**
 * Copy and checks for the seller "Who delivers your orders" and "Your riders" sections.
 * Pure, so the wording and the validation rules are tested without rendering.
 */
import type { RiderOption, VendorDeliveryMode } from "@/types/vendor";
import { deliveryStep, riderIsComingToShop } from "./delivery-status";
import { extractPhoneDigits, normalizeGhanaPhone, validateGhanaPhone } from "./phone";

/** Server-enforced bounds for `hybrid_fallback_minutes`. */
export const FALLBACK_MINUTES_MIN = 2;
export const FALLBACK_MINUTES_MAX = 120;

export type DeliveryModeOption = {
  value: VendorDeliveryMode;
  title: string;
  /** Who collects the order. */
  pickup: string;
  /** Who pays the rider. */
  pay: string;
  /** Whether this option relies on ODOS riders, and so needs an ODOS zone around the shop. */
  usesOdos: boolean;
};

export function deliveryModeOptions(fallbackMinutes: number): DeliveryModeOption[] {
  return [
    {
      value: "own",
      title: "Your own riders",
      pickup: "You or your riders collect and deliver every order.",
      pay: "You keep the delivery fee the shopper pays and pay your riders yourself.",
      usesOdos: false,
    },
    {
      value: "odos",
      title: "ODOS riders",
      pickup: "An ODOS rider collects every order from your shop.",
      pay: "The shopper's delivery fee pays the rider.",
      usesOdos: true,
    },
    {
      value: "hybrid",
      title: "Both — your riders first",
      pickup: `Your riders are offered each order first. If none accepts within ${minutesLabel(fallbackMinutes)}, an ODOS rider takes it.`,
      pay: "When an ODOS rider delivers, the shopper's delivery fee pays them.",
      usesOdos: true,
    },
  ];
}

export function minutesLabel(minutes: number): string {
  return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}

/** The sentence to show under the minutes box, or null when the value is acceptable. */
export function fallbackMinutesProblem(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return "Enter how many minutes your riders get.";
  if (!/^\d+$/.test(trimmed)) return "Use a whole number of minutes.";
  const value = Number(trimmed);
  if (value < FALLBACK_MINUTES_MIN || value > FALLBACK_MINUTES_MAX) {
    return `Choose between ${FALLBACK_MINUTES_MIN} and ${FALLBACK_MINUTES_MAX} minutes.`;
  }
  return null;
}

/**
 * A note about the chosen mode given the shop's situation, or null.
 * In `hybrid` with no riders the API skips straight to the ODOS pool, which the vendor should know.
 */
export function deliveryModeNote(mode: VendorDeliveryMode, activeRiderCount: number): string | null {
  if (mode === "hybrid" && activeRiderCount === 0) {
    return "You have no riders yet, so ODOS riders will take every order until one of yours signs up.";
  }
  return null;
}

export type RiderInviteInput = { fullName: string; phone: string };
export type RiderInviteProblems = { fullName?: string; phone?: string };

/** Field-by-field problems with an invite. An empty object means it can be sent. */
export function riderInviteProblems(input: RiderInviteInput): RiderInviteProblems {
  const problems: RiderInviteProblems = {};
  const name = input.fullName.trim();
  if (name.length < 2) problems.fullName = "Enter the rider's full name.";
  else if (name.length > 160) problems.fullName = "Keep the name under 160 characters.";

  if (!extractPhoneDigits(input.phone)) {
    problems.phone = "Enter the rider's phone number.";
  } else {
    const phoneError = validateGhanaPhone(input.phone);
    if (phoneError) problems.phone = phoneError;
    else if (!normalizeGhanaPhone(input.phone)) problems.phone = "Enter a 10-digit Ghana phone number (e.g. 0541234567).";
  }
  return problems;
}

const VEHICLES: Record<string, string> = {
  on_foot: "On foot",
  bike: "Bicycle",
  motorbike: "Motorbike",
  car: "Car",
  van: "Van",
};

export function vehicleLabel(type: string | null | undefined): string {
  if (!type) return "Vehicle not set";
  return VEHICLES[type] ?? type.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

/** How soon a rider could be at the shop, or why not. */
export function riderAvailability(rider: Pick<RiderOption, "state" | "minutesAway">): string {
  if (rider.state === "busy") return "On a delivery";
  if (rider.state === "offline") return "Offline";
  return rider.minutesAway === null ? "Online" : `${minutesLabel(Math.max(rider.minutesAway, 1))} away`;
}

/** Why a shop asks for another rider. Sent as written, and kept on the delivery's record. */
const CHANGE_RIDER_REASONS = [
  "They are taking too long",
  "I can't reach them",
  "They told me they can't come",
];

export const changeRiderReasons = (fleet: string | undefined): readonly string[] =>
  fleet === "vendor" ? CHANGE_RIDER_REASONS : [...CHANGE_RIDER_REASONS, "I want my own rider to take it"];

export function riderInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}

/** Where a delivery stands, in the seller's words. Unknown statuses read as their raw words. */
export function deliveryStepLabel(status: string): string {
  return deliveryStep(status, "seller");
}

export { riderIsComingToShop };
