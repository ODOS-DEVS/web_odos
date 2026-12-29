"use client";

import { useState } from "react";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Panel, PanelHeader } from "@/components/vendor/vendor-ui";
import { useHandOverWithCode } from "@/hooks/use-vendor";
import { isCollect } from "@/libs/order-arrival";
import type { VendorOrder } from "@/types/vendor";

const DIGITS = [0, 1, 2, 3];

/** The customer reads out their code when they have the package, and that completes the order. */
export function CustomerCodeEntry({ order }: { order: VendorOrder }) {
  const handOver = useHandOverWithCode();
  const [code, setCode] = useState("");
  const collecting = isCollect(order.deliveryMethod);
  const who = order.receiverName ?? "the customer";

  return (
    <Panel className="print:hidden">
      <PanelHeader title="Customer's code" />
      <form
        className="px-4 py-4 sm:px-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (code.length !== DIGITS.length) return;
          handOver.mutate(
            { orderId: order.id, code },
            {
              onSuccess: () => toast.success(collecting ? `Order ${order.number} is collected` : `Order ${order.number} is delivered`),
              onError: () => setCode(""),
            },
          );
        }}
      >
        <label htmlFor="customer-code" className="block max-w-[60ch] text-sm leading-6">
          {collecting
            ? `Give ${who} the items, then ask for the 4-digit code on the order page and type it here.`
            : `At the door, hand the package to ${who}, then ask for the 4-digit code and type it here.`}
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <InputOTP
            id="customer-code"
            maxLength={DIGITS.length}
            pattern={REGEXP_ONLY_DIGITS}
            inputMode="numeric"
            autoComplete="off"
            aria-describedby={handOver.isError ? "customer-code-error" : undefined}
            aria-invalid={handOver.isError || undefined}
            value={code}
            onChange={(next) => {
              setCode(next);
              if (next) handOver.reset();
            }}
          >
            <InputOTPGroup>
              {DIGITS.map((index) => (
                <InputOTPSlot key={index} index={index} className="size-12 text-xl" />
              ))}
            </InputOTPGroup>
          </InputOTP>
          <Button type="submit" variant="accent" size="lg" disabled={code.length !== DIGITS.length || handOver.isPending}>
            {handOver.isPending ? "Checking…" : collecting ? "Confirm it's collected" : "Confirm delivery"}
          </Button>
        </div>
        {handOver.isError && (
          <p id="customer-code-error" role="alert" className="mt-3 text-sm text-danger">
            {handOver.error.message || "We couldn't check that code. Please try again."}
          </p>
        )}
      </form>
    </Panel>
  );
}
