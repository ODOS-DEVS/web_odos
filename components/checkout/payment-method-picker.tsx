"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/libs/cn";
import { LogoBadge, type Logo } from "./logo-badge";

export type PaymentMethod = {
  id: string;
  label: string;
  subtitle: string;
  cta: string;
  kind: "wallet" | "momo" | "card";
  isDefault?: boolean;
  logo: Logo;
  /** Why this method can't pay the current total (e.g. a short wallet); the row stays visible but can't be chosen. */
  unavailableReason?: string | null;
};

/**
 * Every option the shopper has, as one radio list.
 *
 * It used to show only the chosen method behind a "Change payment method"
 * toggle, then a stack of cards each with its own full-width button. A plain
 * list is what a shopper expects at the moment they pay: every choice visible,
 * one selected, and the ones that can't be used saying why.
 */
export function PaymentMethodPicker({
  value,
  options,
  onChange,
}: {
  value: PaymentMethod;
  /** The shopper's real options — see `usePaymentOptions`. */
  options: PaymentMethod[];
  onChange: (method: PaymentMethod) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Payment method</legend>
      <div className="divide-y divide-line overflow-hidden rounded-xl border border-line">
        {options.map((method) => (
          <PaymentMethodRow
            key={method.id}
            method={method}
            selected={method.id === value.id}
            onSelect={() => onChange(method)}
          />
        ))}
      </div>
    </fieldset>
  );
}

function PaymentMethodRow({ method, selected, onSelect }: { method: PaymentMethod; selected: boolean; onSelect: () => void }) {
  const reasonId = `payment-${method.id}-unavailable`;
  const unavailable = Boolean(method.unavailableReason);
  return (
    <div className={cn("relative", selected && "bg-surface-muted/60")}>
      <label
        className={cn(
          "flex items-center gap-3 px-4 py-3.5 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-foreground",
          unavailable ? "cursor-not-allowed" : "cursor-pointer hover:bg-surface-muted/40",
        )}
      >
        <input
          type="radio"
          name="payment-method"
          value={method.id}
          checked={selected}
          disabled={unavailable}
          onChange={onSelect}
          aria-describedby={unavailable ? reasonId : undefined}
          className="size-4 shrink-0 accent-(--accent)"
        />
        <LogoBadge logo={method.logo} className={cn("size-9", unavailable && "opacity-50")} />
        <span className={cn("min-w-0 flex-1", unavailable && "text-muted")}>
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-medium">{method.label}</span>
            {method.isDefault && <Badge tone="neutral">Default</Badge>}
          </span>
          <span className="block truncate text-[13px] text-muted">{method.subtitle}</span>
        </span>
      </label>
      {unavailable && (
        <div className="-mt-1.5 pr-4 pb-3.5 pl-[4.75rem] text-[13px] leading-5 text-muted">
          <p id={reasonId}>{method.unavailableReason}</p>
          {method.kind === "wallet" && (
            <Link
              href="/account?tab=wallet"
              className="mt-1 inline-flex font-medium text-foreground underline underline-offset-2 hover:text-accent"
            >
              Top up wallet
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
