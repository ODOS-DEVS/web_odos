"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { useCancelVendorOrder } from "@/hooks/use-vendor";
import { cn } from "@/libs/cn";
import { VendorSheet } from "@/components/vendor/vendor-sheet";
import { formatMoney } from "@/libs/format";
import { VENDOR_CANCEL_REASONS, type VendorCancelReason, type VendorOrder } from "@/types/vendor";

/**
 * A vendor withdrawing their own package, with the reason the customer is told.
 *
 * The reason is required because it is what the shopper reads — "out of stock"
 * and "I can't fulfil this" mean very different things to someone waiting. On a
 * shared basket only this shop's items come out, which the copy says plainly so
 * a vendor doesn't think they are cancelling someone else's sale.
 */
export function VendorCancelOrderDialog({
  order,
  open,
  onClose,
}: {
  order: VendorOrder | null;
  open: boolean;
  onClose: () => void;
}) {
  const cancel = useCancelVendorOrder();
  const [reasonCode, setReasonCode] = useState<VendorCancelReason>("out_of_stock");
  const [note, setNote] = useState("");

  if (!order) return null;

  const shared = order.packageCount > 1;
  const paid = Boolean(order.paidAt);

  const submit = () =>
    cancel.mutate(
      { orderId: order.id, reasonCode, note: note.trim() || null },
      {
        onSuccess: () => {
          onClose();
          setNote("");
          toast.success(
            paid
              ? `Order ${order.number} withdrawn. We'll refund the customer.`
              : `Order ${order.number} withdrawn.`,
          );
        },
        onError: (error) =>
          toast.error(error instanceof Error ? error.message : "We couldn't cancel that order."),
      },
    );

  return (
    <VendorSheet
      open={open}
      onClose={onClose}
      size="sm"
      title={`Cancel your items on order ${order.number}?`}
      description={
        <>
          {shared
            ? `Only your ${order.productCount} item${order.productCount === 1 ? "" : "s"} come out of this order — the other shops on it are unaffected. `
            : ""}
          The stock goes back on your shelf
          {!paid
            ? "."
            : order.delivery?.status === "returned"
              ? ", and we refund the customer. The delivery fee is kept if they weren't there to take it."
              : `, and we refund the customer ${formatMoney(order.total)}.`}
        </>
      }
      footer={
        <>
          <Button type="button" variant="outline" size="lg" className="w-full sm:w-auto" onClick={onClose} disabled={cancel.isPending}>
            Keep the order
          </Button>
          <Button
            type="button"
            size="lg"
            className="w-full sm:w-auto"
            onClick={submit}
            disabled={cancel.isPending}
            aria-busy={cancel.isPending || undefined}
          >
            {cancel.isPending ? "Please wait…" : "Cancel my items"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">
            Why? <span className="font-normal text-muted">The customer sees this.</span>
          </span>
          <select
            className={inputClass}
            value={reasonCode}
            onChange={(event) => setReasonCode(event.target.value as VendorCancelReason)}
          >
            {VENDOR_CANCEL_REASONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">
            Anything to add? <span className="font-normal text-muted">(optional)</span>
          </span>
          <textarea
            className={cn(inputClass, "h-24 resize-y py-3")}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="e.g. back in stock on Friday if they'd rather wait"
          />
        </label>
      </div>
    </VendorSheet>
  );
}
