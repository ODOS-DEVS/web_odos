"use client";

import CONFIG from "@/utils/config";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { ButtonLink, Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Container } from "@/components/ui/container";
import { useQuery } from "@tanstack/react-query";
import { useCart } from "@/hooks/use-cart";
import { useCancelOrder } from "@/hooks/use-orders";
import { useBookingPaymentByReference } from "@/hooks/use-services";
import {
  forgetPendingPayment,
  pendingPaymentServerSnapshot,
  pendingPaymentSnapshot,
  subscribePendingPayment,
} from "@/libs/pending-payment";
import { closePaymentWindow } from "@/libs/payment-window";
import { formatMoney } from "@/libs/format";
import { isExpiredPayment, isLatePaymentOnClosedOrder } from "@/libs/payment-outcome";
import { orderQueries, paymentQueries } from "@/services/queries";
import { PurchaseProgress } from "@/components/checkout/purchase-progress";
import { nextAfterPaying } from "@/libs/order-arrival";
import { purchaseStepsForOrder } from "@/libs/purchase-progress";

/** Development builds pointed at a local API: the only place a simulated gateway can exist. */
const SIMULATED_GATEWAY_AVAILABLE =
  process.env.NODE_ENV !== "production" && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(CONFIG.API_BASE_URL);

/**
 * Where the hosted payment page sends the shopper back. It asks the API whether the payment really
 * went through (never trusting the redirect alone), and only then empties the cart.
 */
export function CheckoutResult({
  reference: referenceFromUrl,
  orderId: settledOrderId,
}: {
  reference?: string;
  /**
   * A wallet purchase, which settled server-side and has no provider reference.
   *
   * There is nothing to verify, so the order itself is read instead. It still
   * shows the same chain of custody: the payment is already confirmed by the
   * time this renders, so two steps are ticked and the seller's is open.
   */
  orderId?: string;
}) {
  const { clear } = useCart();
  const router = useRouter();
  const cancelOrder = useCancelOrder();
  const [abandoning, setAbandoning] = useState(false);

  // KutanaPay has no per-checkout return URL, so the only way back is a
  // redirect configured once in its dashboard — and that arrives bare, with
  // no reference on it. The stash written at checkout is what names the
  // payment in that case. The app solves the same problem the same way,
  // backfilling from the session it already holds.
  const stashed = useSyncExternalStore(
    subscribePendingPayment,
    pendingPaymentSnapshot,
    pendingPaymentServerSnapshot,
  );

  const reference =
    // An older unfinished card payment says nothing about a wallet purchase.
    referenceFromUrl ?? (!settledOrderId && stashed?.kind === "order" ? stashed.reference : undefined);

  // The stash lives in localStorage, so the server cannot see it and the first
  // paint of a bare redirect would otherwise read "No payment to confirm" —
  // on the one screen where that is the most alarming thing we could say, to
  // someone who has just paid. Until the client has looked, the honest state
  // is "checking", not "nothing here".
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const verification = useQuery({ ...paymentQueries.verify(reference ?? ""), enabled: Boolean(reference) });

  // Only consulted once the order lookup has failed: a reference that is not
  // an order payment may still be a service booking one, and telling somebody
  // who just paid for a service that their session was not found — then
  // offering them their cart — is the outcome this avoids.
  const bookingPayment = useBookingPaymentByReference(reference, verification.isError);

  // Only one of the two ever runs: a reference means a provider payment to
  // verify, an order id means one already settled from the wallet.
  const settledOrder = useQuery({
    ...orderQueries.detail(settledOrderId ?? ""),
    enabled: Boolean(settledOrderId) && !reference,
    // The seller's acceptance lands within minutes, and this is the screen
    // someone is watching while it does.
    refetchInterval: 15_000,
  });

  const paid = verification.data?.paid;
  // Paid, but for an order that had already been cancelled or had expired: the
  // API refunds it in full (BIZ-003). Nothing ships, so the cart is kept.
  const closedAndRefunding = isLatePaymentOnClosedOrder(Boolean(paid), verification.data?.order);
  useEffect(() => {
    if (!paid || closedAndRefunding) return;
    clear();
  }, [paid, closedAndRefunding, clear]);

  const settled = verification.data ? !verification.data.pending : false;

  useEffect(() => {
    if (!settled) return;
    // The provider's tab is still in front of the shopper, showing its own
    // receipt. Closing it is what actually brings them back to this page —
    // KutanaPay cannot redirect, so nothing else will. It mirrors the app,
    // where the payment sheet dismisses itself once the charge lands.
    closePaymentWindow();
  }, [settled]);

  // The stash is cleared when this screen goes away, not the moment the
  // payment settles — while it is open the stash may be the only thing
  // naming the payment, since a dashboard-configured redirect arrives with
  // no reference on it. Dropping it mid-flight would pull the reference out
  // from under the verification still on screen. An unsettled payment keeps
  // its stash so the shopper can pick it up again later.
  const settledRef = useRef(settled);
  useEffect(() => {
    settledRef.current = settled;
  }, [settled]);
  useEffect(
    () => () => {
      if (settledRef.current) {
        forgetPendingPayment();
      }
    },
    [],
  );

  let body;
  // A wallet purchase: already paid, nothing to confirm. It still gets the
  // chain rather than a bare receipt, because the seller's step is open and
  // that is the thing the shopper is actually waiting on next.
  if (settledOrderId && !reference) {
    const order = settledOrder.data;
    body = order ? (
      <>
        <span className="rise-in grid size-14 place-items-center rounded-full bg-success-soft">
          <CheckCircle2 className="size-7 text-success" aria-hidden />
        </span>
        <h1 className="rise-in mt-5 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Thank you, your order is in</h1>
        <p className="rise-in mt-3 max-w-md text-muted">
          Order <span className="font-medium text-foreground">{order.number}</span> for{" "}
          <span className="tabular-nums">{formatMoney(order.total)}</span>, paid from your ODOS wallet. {nextAfterPaying(order)}
        </p>
        <div className="rise-in mt-8 flex w-full justify-center">
          <PurchaseProgress steps={purchaseStepsForOrder(order)} />
        </div>
      </>
    ) : settledOrder.isError ? (
      <>
        <AlertTriangle className="size-10 text-warning" aria-hidden />
        <h1 className="mt-6 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">We couldn’t load your order</h1>
        <p className="mt-3 max-w-md text-muted">
          Your payment went through. The order is in your orders list — this page just couldn’t
          fetch it.
        </p>
      </>
    ) : (
      <>
        <Loader2 className="size-10 animate-spin text-muted" aria-hidden />
        <h1 className="mt-6 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Finishing your order…</h1>
        <p className="mt-3 max-w-md text-muted">One moment.</p>
      </>
    );
  } else if (!reference && !hydrated) {
    body = (
      <>
        <Loader2 className="size-10 animate-spin text-muted" aria-hidden />
        <h1 className="mt-6 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Checking your payment…</h1>
        <p className="mt-3 max-w-md text-muted">One moment.</p>
      </>
    );
  } else if (!reference) {
    body = (
      <>
        <AlertTriangle className="size-10 text-warning" aria-hidden />
        <h1 className="mt-6 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">No payment to confirm</h1>
        <p className="mt-3 max-w-md text-muted">We couldn’t find a payment reference. If you were charged, check your orders.</p>
      </>
    );
  } else if (verification.isPending) {
    body = (
      <>
        <Loader2 className="size-10 animate-spin text-muted" aria-hidden />
        <h1 className="mt-6 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Confirming your payment…</h1>
        <p className="mt-3 max-w-md text-muted">This only takes a moment. Please don’t close this page.</p>
      </>
    );
  } else if (verification.isError && bookingPayment.data?.bookingId) {
    // A service booking reference reached the order result page.
    //
    // It looks a reference up as an order, does not find a booking one, and
    // told somebody who had just paid for a service that the session was not
    // found -- then offered them their orders and their cart. The booking
    // verify endpoint recognises the reference, so this says what actually
    // happened and sends them to the booking.
    const { bookingId: paidBookingId, paid } = bookingPayment.data;
    body = (
      <>
        <span className="rise-in grid size-14 place-items-center rounded-full bg-success-soft">
          <CheckCircle2 className="size-7 text-success" aria-hidden />
        </span>
        <h1 className="rise-in mt-5 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
          {paid ? "Payment received" : "That payment didn’t go through"}
        </h1>
        <p className="rise-in mt-3 max-w-md text-muted">
          {paid
            ? "This was a service booking. ODOS is holding the payment until you confirm the work is done."
            : "This was a service booking, and nothing has been charged. You can try paying again from the booking."}
        </p>
        <div className="mt-8">
          <ButtonLink href={`/account/bookings/${paidBookingId}`} size="lg">
            Go to your booking
          </ButtonLink>
        </div>
      </>
    );
  } else if (verification.isError) {
    body = (
      <>
        <AlertTriangle className="size-10 text-warning" aria-hidden />
        <h1 className="mt-6 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">We couldn’t confirm your payment</h1>
        <p className="mt-3 max-w-md text-muted">
          {verification.error instanceof Error ? verification.error.message : "Something went wrong."} If you were charged, your order will still appear in
          your orders.
        </p>
        <Button className="mt-6" variant="outline" onClick={() => verification.refetch()}>
          Check again
        </Button>
      </>
    );
  } else if (closedAndRefunding) {
    const { order } = verification.data;
    body = (
      <>
        <span className="rise-in grid size-14 place-items-center rounded-full bg-warning-soft">
          <AlertTriangle className="size-7 text-warning" aria-hidden />
        </span>
        <h1 className="rise-in mt-5 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">This order was closed</h1>
        <p className="rise-in mt-3 max-w-md text-muted">
          Order <span className="font-medium text-foreground">{order.number}</span> was{" "}
          {/expired/i.test(order.lifecycle) ? "closed because the payment didn’t arrive in time" : "cancelled"}, so
          nothing will be sent.{" "}
          {order.refundStatus === "successful"
            ? `Your payment of ${formatMoney(order.total)} has been refunded.`
            : `Your payment of ${formatMoney(order.total)} is being refunded in full — you don’t need to do anything.`}{" "}
          You can follow the refund on the order.
        </p>
      </>
    );
  } else if (verification.data.paid) {
    const { order } = verification.data;
    body = (
      <>
        <span className="rise-in grid size-14 place-items-center rounded-full bg-success-soft">
          <CheckCircle2 className="size-7 text-success" aria-hidden />
        </span>
        <h1 className="rise-in mt-5 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Thank you, your order is in</h1>
        <p className="rise-in mt-3 max-w-md text-muted">
          Order <span className="font-medium text-foreground">{order.number}</span> for{" "}
          <span className="tabular-nums">{formatMoney(order.total)}</span>. {nextAfterPaying(order)}
        </p>
        {/* Kept on screen after success rather than swapped for a tick. The
            seller's step is still open here, and showing it is how someone
            learns the sequence continues instead of ending at payment. */}
        <div className="rise-in mt-8 flex w-full justify-center">
          <PurchaseProgress steps={purchaseStepsForOrder(order)} />
        </div>
      </>
    );
  } else if (verification.data.pending) {
    body = (
      <>
        <Loader2 className="size-10 animate-spin text-muted" aria-hidden />
        <h1 className="mt-6 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Waiting for your payment</h1>
        <p className="mt-3 max-w-md text-muted">
          Approve the prompt on your phone to finish paying. This page updates itself the moment it
          comes through — you don’t need to do anything else here.
        </p>
        <div className="mt-8 flex w-full justify-center">
          <PurchaseProgress steps={purchaseStepsForOrder(verification.data.order)} />
        </div>
        {/* UX-022: on a local stack with simulated payments, no phone prompt
            ever arrives, so the simulated gateway page is offered here.
            Development builds against a local API only. The API's route 404s
            unless payments are simulated. */}
        {SIMULATED_GATEWAY_AVAILABLE && reference && (
          <a
            href={`${CONFIG.API_PREFIX}/payments/simulated/${encodeURIComponent(reference)}`}
            className="mt-6 rounded-lg border border-dashed border-line px-4 py-2 text-sm font-medium text-muted hover:text-foreground"
          >
            Local only: open the simulated payment page
          </a>
        )}
      </>
    );
  } else {
    body = (
      <>
        <AlertTriangle className="size-10 text-warning" aria-hidden />
        {/* D13: an attempt the API closed because the order's payment
            window ran out ends like a failure, but says why. */}
        <h1 className="mt-6 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
          {isExpiredPayment(verification.data.status) || isExpiredPayment(verification.data.order.lifecycle)
            ? "Payment window closed"
            : "Payment not completed"}
        </h1>
        <p className="mt-3 max-w-md text-muted">
          {isExpiredPayment(verification.data.status) || isExpiredPayment(verification.data.order.lifecycle)
            ? "The time to pay for this order ran out, so it was closed and nothing was charged. If money does leave your account, we refund it in full automatically."
            : verification.data.message || "Your payment didn’t go through, and you haven’t been charged."}
        </p>
        {/* `failed` so the open steps read as stopped rather than spinning. A
            step that still looks in progress on a dead payment is the one
            thing here that would actively mislead. */}
        <div className="mt-8 flex w-full justify-center">
          <PurchaseProgress steps={purchaseStepsForOrder(verification.data.order)} failed />
        </div>
      </>
    );
  }

  const fromWallet = Boolean(settledOrderId) && !reference;
  const ok = fromWallet || (paid === true && !closedAndRefunding);
  const waiting = verification.data?.pending === true;
  const orderId = fromWallet ? settledOrder.data?.id : verification.data?.order.id;

  return (
    <Container className="grid place-items-center py-12 text-center sm:py-24">
      {/* The status changes in place (confirming, waiting, paid), so it is
          announced rather than left for a screen reader user to discover. */}
      <div aria-live="polite" className="flex w-full flex-col items-center text-balance">
        {body}
      </div>

      {/* Always a way out of here. Waiting on a charge is not a reason to strand
          someone on a page -- the payment settles server-side whether or not
          this tab is open, and the result is in their orders either way. */}
      <div className="mt-8 flex w-full max-w-sm flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row sm:flex-wrap sm:justify-center">
        <ButtonLink href={(ok || closedAndRefunding) && orderId ? `/orders/${orderId}` : "/orders"} size="lg">
          {ok && orderId ? "Track your order" : closedAndRefunding ? "View the order and refund" : "View your orders"}
        </ButtonLink>
        <ButtonLink href={ok ? "/products" : "/cart"} size="lg" variant="outline">
          {ok ? "Keep shopping" : "Back to cart"}
        </ButtonLink>
      </div>

      {waiting && orderId && (
        <>
          <button
            type="button"
            onClick={() => setAbandoning(true)}
            className="press mt-4 inline-flex min-h-11 items-center px-2 text-sm text-muted underline underline-offset-4 hover:text-foreground"
          >
            I’m not paying for this
          </button>
          <ConfirmDialog
            open={abandoning}
            title="Give up on this payment?"
            description="We’ll cancel the order so nothing is held for it. If your payment has already gone through, we’ll refund it in full automatically — you don’t need to do anything."
            confirmLabel={cancelOrder.isPending ? "Cancelling…" : "Cancel the order"}
            cancelLabel="Keep waiting"
            pending={cancelOrder.isPending}
            onCancel={() => setAbandoning(false)}
            onConfirm={() =>
              cancelOrder.mutate(
                { id: orderId, reasonCode: "changed_my_mind" },
                {
                  onSuccess: (order) => {
                    // Nothing left to come back to, so stop offering it.
                    forgetPendingPayment();
                    setAbandoning(false);
                    // If the provider still has an open attempt the server
                    // records the request and settles it on reconciliation, so
                    // don't claim the order is gone when it isn't yet.
                    toast.success(
                      order.cancellationStatus === "requested"
                        ? "We’ve noted it. Once the provider confirms the payment didn’t go through, we’ll cancel the order."
                        : "Order cancelled",
                    );
                    router.push("/orders");
                  },
                  onError: (error) => {
                    setAbandoning(false);
                    toast.error(error instanceof Error ? error.message : "We couldn’t cancel that order.");
                  },
                },
              )
            }
          />
        </>
      )}
    </Container>
  );
}
