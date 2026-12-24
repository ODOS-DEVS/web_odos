"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { cn } from "@/libs/cn";
import { usePathname } from "next/navigation";
import { Loader2, X } from "lucide-react";
import {
  forgetPendingPayment,
  pendingPaymentServerSnapshot,
  pendingPaymentSnapshot,
  subscribePendingPayment,
} from "@/libs/pending-payment";

/**
 * Offers a way back to a payment the shopper left mid-flight.
 *
 * KutanaPay cannot redirect anyone back -- see libs/pending-payment -- so
 * someone who closes the provider's tab would otherwise return to the site
 * with their order sitting unconfirmed and no sign of it anywhere.
 *
 * It *offers*, and does not navigate. An earlier version redirected to the
 * result page on sight, which trapped anyone whose payment never completed:
 * every page they opened bounced them back to a screen waiting on a charge
 * that was never coming, and the only way out was to log out. A payment left
 * unfinished is a thing to mention, never a thing to seize the session over.
 */
export function PendingPaymentResumer() {
  const pathname = usePathname();
  // Subscribed rather than read once, so clearing it -- here, on the result
  // screen, or in the tab next door -- takes this away immediately.
  const pending = useSyncExternalStore(
    subscribePendingPayment,
    pendingPaymentSnapshot,
    pendingPaymentServerSnapshot,
  );

  const onResultScreen =
    pathname.startsWith("/checkout/success") || pathname.startsWith("/account");
  if (!pending || onResultScreen) return null;
  // Cart and checkout have their own sticky total bar on phones and tablets,
  // in the same spot this pill would sit.
  const hasStickyBar = pathname === "/cart" || pathname.startsWith("/checkout");

  // A booking goes to the booking, not to the order result page. That page
  // looks a reference up as an order, does not find a booking one, and tells
  // somebody who was paying for a service that the session was not found
  // while offering them their orders and their cart.
  const href =
    pending.kind === "topup"
      ? `/account?tab=wallet&topup=${encodeURIComponent(pending.reference)}`
      : pending.kind === "booking"
        ? pending.targetId
          ? `/account/bookings/${encodeURIComponent(pending.targetId)}`
          : "/account?tab=bookings"
        : `/checkout/success?reference=${encodeURIComponent(pending.reference)}`;

  return (
    // Phones: above the tab bar, and short of the Help launcher in the right
    // corner. Tablets: clear of the wider "Help" pill. Centred from lg.
    <div
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom)+0.75rem)] z-40 flex justify-start pr-[4.5rem] pl-3 sm:bottom-6 sm:pr-36 sm:pl-6 lg:justify-center lg:px-4 no-print",
        hasStickyBar && "max-lg:hidden",
      )}
    >
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto flex max-w-full min-w-0 items-center gap-2 rounded-full border border-line bg-surface py-1 pr-1 pl-4 text-sm shadow-lg sm:gap-3"
      >
        <Loader2 className="size-4 shrink-0 animate-spin text-muted" aria-hidden />
        <span className="truncate">
          {pending.kind === "topup"
            ? "A top-up is still unconfirmed."
            : pending.kind === "booking"
              ? "A booking payment is still unconfirmed."
              : "A payment is still unconfirmed."}
        </span>
        <Link href={href} className="press inline-flex min-h-10 shrink-0 items-center px-1 font-medium text-accent underline-offset-4 hover:underline">
          Check it
        </Link>
        <button
          type="button"
          // Dismissing forgets the stash rather than merely hiding this: a
          // shopper who walked away from a payment should not be asked again
          // on every page, and the order is still in their orders either way.
          onClick={forgetPendingPayment}
          aria-label="Dismiss this reminder"
          className="press grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-muted hover:text-foreground"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
