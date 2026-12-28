"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Container } from "@/components/ui/container";
import {
  forgetPendingPayment,
  pendingPaymentServerSnapshot,
  pendingPaymentSnapshot,
  subscribePendingPayment,
} from "@/libs/pending-payment";

/**
 * Forwards a shopper coming back from the payment provider to whichever
 * screen settles what they were paying for.
 *
 * Nothing is verified here — the destination does that. This exists only
 * because KutanaPay allows one redirect URL per merchant account, so orders
 * and wallet top-ups have to arrive at the same door and be sorted out on
 * this side of it.
 */
export function PaymentReturn({
  reference,
  cancelled,
  kind,
  bookingId,
  payment,
}: {
  reference?: string;
  cancelled?: boolean;
  /** "order", "topup" or "booking", stated by the backend in the redirect. */
  kind?: string;
  /** Which booking, when this was one. The backend names it in the redirect. */
  bookingId?: string;
  /** "paid" or "failed", so the destination can say so without guessing. */
  payment?: string;
}) {
  const router = useRouter();

  const pending = useSyncExternalStore(
    subscribePendingPayment,
    pendingPaymentSnapshot,
    pendingPaymentServerSnapshot,
  );

  // The stash is in localStorage, so the server cannot read it. Waiting for
  // the client avoids forwarding an order payment to the wallet (or worse,
  // to "nothing to confirm") on the strength of a snapshot taken before
  // anyone had looked.
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  // The URL is authoritative when it says what this was; the stash is the
  // fallback for a redirect that arrives bare (the dashboard-wide one, or a
  // payment started before this shipped).
  const resolvedKind = kind ?? pending?.kind;

  useEffect(() => {
    if (!hydrated) return;

    const params = new URLSearchParams();
    if (reference) params.set("reference", reference);
    if (cancelled) params.set("cancelled", "1");
    const query = params.toString();

    // A top-up settles on the wallet, where the balance they are waiting to
    // see change actually lives.
    if (resolvedKind === "topup") {
      const topupRef = reference ?? pending?.reference;
      router.replace(
        topupRef
          ? `/account?tab=wallet&topup=${encodeURIComponent(topupRef)}`
          : "/account?tab=wallet",
      );
      return;
    }

    // A booking settles on its own page, which shows the escrow state the
    // customer now cares about and can say plainly whether the payment landed.
    //
    // This used to pass the *payment reference* as `?booking=` to the account
    // tab, which matches no booking id and so highlighted nothing. The id is
    // in the URL the backend built; the stash is the fallback.
    if (resolvedKind === "booking") {
      const id = bookingId ?? pending?.targetId;
      // The payment is settled by now -- the simulator settles server-side,
      // the real gateway by webhook -- so the stash has done its job. Clearing
      // it here is what takes the "still unconfirmed" banner away.
      forgetPendingPayment();
      const outcome = payment ? `?payment=${encodeURIComponent(payment)}` : "";
      router.replace(id ? `/account/bookings/${id}${outcome}` : "/account?tab=bookings");
      return;
    }

    // Orders, and the no-stash case: the checkout result screen already
    // handles a missing reference honestly, and is the right place to land
    // if this browser has lost track of what was being paid for.
    router.replace(`/checkout/success${query ? `?${query}` : ""}`);
  }, [bookingId, cancelled, hydrated, payment, pending, reference, resolvedKind, router]);

  return (
    <Container className="grid place-items-center py-16 text-center sm:py-24" aria-busy="true">
      <Loader2 className="size-10 animate-spin text-muted" aria-hidden />
      <h1 className="mt-6 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Bringing you back…</h1>
      <p className="mt-3 max-w-md text-muted" role="status">
        One moment while we pick your payment back up.
      </p>
    </Container>
  );
}
