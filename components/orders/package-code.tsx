"use client";

import { HandoverCode } from "@/components/delivery/handover-code";
import { Button } from "@/components/ui/button";
import { useNewHandoverCode } from "@/hooks/use-orders";
import type { PackageCodeState } from "@/libs/order-arrival";

/** The code the shopper reads out to the shop, at their door or at the counter. */
export function PackageCode({
  orderId,
  packageId,
  state,
  collecting,
}: {
  orderId: string;
  packageId: string;
  state: NonNullable<PackageCodeState>;
  collecting: boolean;
}) {
  const renew = useNewHandoverCode(orderId);

  if (state.kind === "code") {
    return (
      <HandoverCode
        label="Your code"
        code={state.code}
        instruction={
          collecting
            ? "Say it at the counter once you have your items."
            : "Say it to the person from the shop once you have your items. Don't share it before then."
        }
      />
    );
  }

  return (
    <div className="min-w-0 rounded-lg border border-line bg-surface p-3.5 sm:p-4">
      <p className="text-[15px] font-semibold">Your code is locked</p>
      <p className="mt-1 text-sm leading-6 text-muted">
        The wrong code was entered too many times. Get a new one and read it out when you have your items.
      </p>
      <Button
        variant="accent"
        className="mt-3"
        disabled={renew.isPending}
        onClick={() => renew.mutate(packageId)}
      >
        {renew.isPending ? "Getting a new code…" : "Get a new code"}
      </Button>
      {renew.isError && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {renew.error.message || "We couldn't get a new code. Please try again."}
        </p>
      )}
    </div>
  );
}
