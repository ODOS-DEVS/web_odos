"use client";

import { Check, Loader2, X } from "lucide-react";
import {
  PURCHASE_STEP_WAITING,
  purchaseStepInFlight,
  type PurchaseStepState,
} from "@/libs/purchase-progress";
import { cn } from "@/libs/cn";

const timeOf = (at: string) =>
  new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** Who moved it, in the shopper's words rather than the event log's. */
const MOVED_BY: Record<string, string> = {
  customer: "by you",
  system: "automatically",
  vendor: "by the shop",
  admin: "by ODOS",
};

/**
 * What a purchase is doing, while it is doing it.
 *
 * This screen used to be a spinner over the words "Confirming your payment…" —
 * so the most anxious half-minute of the whole flow said nothing about what was
 * happening, and someone whose mobile money prompt was still sitting unanswered
 * on their handset had no way to know that was what they were waiting for.
 *
 * Every tick is an event the API recorded, with the time it happened. Nothing
 * advances on a timer. A step with no evidence stays unticked, which is the
 * point: the absence is information, not an oversight.
 *
 * These are the first three links of the chain the order page continues, not a
 * separate set of stages invented for checkout, so the sequence a shopper
 * learns here is the one they keep seeing afterwards.
 */
export function PurchaseProgress({
  steps,
  failed = false,
}: {
  steps: PurchaseStepState[];
  /** The payment is dead. Stop implying the next step is coming. */
  failed?: boolean;
}) {
  const inFlight = failed ? null : purchaseStepInFlight(steps);

  return (
    <ol className="w-full max-w-md space-y-0 text-left">
      {steps.map((entry, index) => {
        const done = entry.at !== null;
        const active = entry.step === inFlight;
        const stalled = failed && !done;
        const last = index === steps.length - 1;

        return (
          <li key={entry.step} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full border transition-colors",
                  done && "border-success bg-success text-white",
                  active && "border-accent bg-accent-soft text-accent",
                  !done && !active && "border-line bg-surface text-muted",
                  stalled && "border-line bg-surface text-muted",
                )}
              >
                {done ? (
                  <Check className="size-4" strokeWidth={2.5} aria-hidden />
                ) : stalled ? (
                  <X className="size-3.5" strokeWidth={2.5} aria-hidden />
                ) : active ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden />
                ) : (
                  <span className="size-1.5 rounded-full bg-current" aria-hidden />
                )}
              </span>
              {/* The rail only fills as far as what has actually happened. */}
              {!last && (
                <span
                  className={cn(
                    "my-1 w-px flex-1",
                    done ? "bg-success/40" : "bg-line",
                  )}
                  aria-hidden
                />
              )}
            </div>

            <div className={cn("min-w-0 flex-1", last ? "pb-0" : "pb-5")}>
              <p
                className={cn(
                  "text-sm font-medium",
                  !done && !active && "text-muted",
                )}
              >
                {entry.label}
              </p>
              {done ? (
                <p className="mt-0.5 text-xs text-muted tabular-nums">
                  {timeOf(entry.at!)}
                  {entry.actorRole && MOVED_BY[entry.actorRole] ? (
                    <span className="ml-2">{MOVED_BY[entry.actorRole]}</span>
                  ) : null}
                </p>
              ) : active ? (
                <p className="mt-0.5 text-xs text-muted" aria-live="polite">
                  {PURCHASE_STEP_WAITING[entry.step]}
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
