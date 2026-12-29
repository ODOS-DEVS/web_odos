"use client";

import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { READY_IN_CHOICES } from "@/libs/vendor-orders";
import type { VendorOrder } from "@/types/vendor";

/** Asks when an order will be packed, on the way to its next step. */
export function ReadyInSheet({
  order,
  pending,
  onChoose,
  onClose,
}: {
  /** Null while closed. */
  order: VendorOrder | null;
  pending: boolean;
  onChoose: (minutes?: number) => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={order !== null}
      onClose={onClose}
      title="When will it be ready?"
      labelId="ready-in-heading"
      footer={
        <Button variant="outline" size="lg" className="w-full" disabled={pending} onClick={() => onChoose()}>
          {pending ? "Updating…" : "Continue without a time"}
        </Button>
      }
    >
      <p className="text-sm leading-6 text-muted">
        The customer sees this for order {order?.number}, and riders are timed to it.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {READY_IN_CHOICES.map(({ minutes, label }) => (
          <Button key={minutes} variant="outline" size="lg" disabled={pending} onClick={() => onChoose(minutes)}>
            {label}
          </Button>
        ))}
      </div>
    </Sheet>
  );
}
