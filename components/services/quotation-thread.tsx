"use client";

import { type FormEvent, useState } from "react";
import { Check, Loader2, MessageSquareQuote } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/libs/cn";
import { formatMoney } from "@/libs/format";
import { formatDuration } from "@/libs/service-duration";
import { useCounterQuotation } from "@/hooks/use-services";
import { QuotationAttachments } from "./quotation-attachments";
import type { Quotation, QuotationOffer } from "@/types/services";

/** Prices are money, so decimals are allowed. */
const moneyOnly = (value: string) => value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");

const when = (iso: string) => {
  const date = new Date(iso);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  return sameDay
    ? date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

/**
 * One bid, as the reader sees it.
 *
 * Superseded offers stay, faded. Deleting them would make the history read
 * as a single clean price — and the movement between numbers is exactly what
 * makes a final one feel settled rather than imposed.
 *
 * Only the live offer carries buttons. Three verbs repeated down four cards
 * is how someone accepts the wrong amount.
 */
function OfferRow({
  offer,
  mine,
  live,
  children,
}: {
  offer: QuotationOffer;
  mine: boolean;
  live: boolean;
  children?: React.ReactNode;
}) {
  const settled = offer.status === "accepted";

  return (
    <li
      className={cn(
        "rounded-2xl border p-4",
        settled
          ? "border-success bg-success-soft"
          : live
            ? "border-foreground/25 bg-surface"
            : "border-line bg-surface opacity-60",
      )}
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs text-muted">
          {mine ? "You offered" : "They offered"} · {when(offer.createdAt)}
        </span>
        {!live && !settled && <span className="text-xs text-muted">Countered</span>}
        {settled && <span className="text-xs font-semibold text-success">Agreed</span>}
      </div>

      <p className="mt-1 text-2xl font-bold tracking-tight break-words tabular-nums">
        {formatMoney(offer.amount)}
      </p>

      {offer.message && <p className="mt-1.5 text-sm leading-6 text-muted">{offer.message}</p>}
      {offer.estimatedDurationMinutes && (
        <p className="mt-1 text-xs text-muted">{formatDuration(offer.estimatedDurationMinutes)}</p>
      )}

      {children && <div className="mt-4">{children}</div>}
    </li>
  );
}

/**
 * The back-and-forth over what a job costs.
 *
 * For work like this the quote *is* the product — "paint my three-bedroom"
 * has no list price — so the expensive mistake is not haggling badly, it is
 * agreeing a number for two different jobs. That is why every offer carries
 * the words that came with it: the scope is the argument, the number is only
 * its conclusion.
 *
 * Talking and offering are deliberately separate. People need to ask "does
 * that include the paint?" without it counting as a bid. Photographs sit
 * alongside for the same reason: a picture of the room is part of the brief,
 * not part of the price.
 */
export function QuotationThread({
  quotation,
  viewer,
  onAccept,
  accepting,
}: {
  quotation: Quotation;
  /** Which side of the table this reader is on. */
  viewer: "customer" | "provider";
  onAccept?: () => void;
  accepting?: boolean;
}) {
  const counter = useCounterQuotation(quotation.id);
  const [countering, setCountering] = useState(false);
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);

  const offers = quotation.offers ?? [];
  const liveOffer = offers.find((o) => o.status === "pending") ?? null;
  const closed = ["accepted", "declined", "withdrawn", "expired"].includes(quotation.status);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const value = Number(amount);
    if (!value || value <= 0) return setError("Enter the amount you're offering.");

    counter.mutate(
      { amount: value, message: message.trim() || null },
      {
        onSuccess: () => {
          toast.success("Your offer is with them");
          setCountering(false);
          setAmount("");
          setMessage("");
        },
        onError: (e) =>
          setError(e instanceof Error ? e.message : "We couldn't send that offer."),
      },
    );
  };

  // Attachments are offered even before the first price, which is the point:
  // a photograph of the job is what lets a provider quote at all.
  const attachments = (
    <QuotationAttachments
      quotationId={quotation.id}
      attachments={quotation.attachments ?? []}
      viewer={viewer}
      canAttach={!closed}
    />
  );

  if (offers.length === 0) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-dashed border-line p-5 text-center">
          <MessageSquareQuote className="mx-auto size-7 text-muted" aria-hidden />
          <p className="mt-2 text-sm font-medium">
            {viewer === "customer" ? "Waiting for their price" : "Send them a price"}
          </p>
          <p className="mt-1 text-sm text-muted">
            {viewer === "customer"
              ? "You'll be able to accept it, or offer your own."
              : "They can accept it, or come back with their own."}
          </p>
        </div>
        {attachments}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-2.5">
        {offers.map((offer) => {
          const mine = offer.actorRole === viewer;
          const isLive = offer.id === liveOffer?.id;

          return (
            <OfferRow key={offer.id} offer={offer} mine={mine} live={isLive}>
              {isLive && !closed && (
                <div className="flex flex-wrap gap-2">
                  {/* `canAccept` is the server's answer, not ours: whether
                      this offer is yours to take depends on which side put
                      it up, and the rule lives in one place. */}
                  {quotation.canAccept && onAccept && (
                    <Button type="button" onClick={onAccept} disabled={accepting}>
                      {accepting ? (
                        <>
                          <Loader2 className="size-4 animate-spin" aria-hidden />
                          Accepting…
                        </>
                      ) : (
                        <>
                          <Check className="size-4" aria-hidden />
                          Accept {formatMoney(offer.amount)}
                        </>
                      )}
                    </Button>
                  )}
                  {!countering && (
                    <Button type="button" variant="outline" onClick={() => setCountering(true)}>
                      {mine ? "Change your offer" : "Counter"}
                    </Button>
                  )}
                  {mine && !quotation.canAccept && (
                    <span className="self-center text-xs text-muted">
                      Waiting for their answer
                    </span>
                  )}
                </div>
              )}
            </OfferRow>
          );
        })}
      </ul>

      {attachments}

      {countering && !closed && (
        <form onSubmit={submit} className="rounded-xl border border-line bg-surface-muted p-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Your offer (GH₵)</span>
            <input
              className="h-12 w-full rounded-lg border border-line bg-surface px-3.5 text-base outline-none focus:border-foreground sm:h-11 sm:text-sm"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(moneyOnly(e.target.value))}
              placeholder={liveOffer ? String(liveOffer.amount) : "0"}
              autoFocus
            />
          </label>

          <label className="mt-3 block">
            <span className="mb-1.5 block text-sm font-medium">
              Why? <span className="text-muted">Say what it covers.</span>
            </span>
            <textarea
              className="h-24 w-full resize-y rounded-lg border border-line bg-surface px-3.5 py-2.5 text-base outline-none focus:border-foreground sm:h-20 sm:text-sm"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                viewer === "customer"
                  ? "I'll buy the paint myself."
                  : "Two coats, and I supply the paint."
              }
              maxLength={1000}
            />
            {/* Scope is what the argument is actually about. A bare number
                is the thing both sides remember differently afterwards. */}
          </label>

          {error && (
            <p role="alert" className="mt-3 rounded-xl bg-danger-soft p-3 text-sm text-danger">
              {error}
            </p>
          )}

          <div className="mt-3 flex gap-2">
            <Button type="submit" disabled={counter.isPending}>
              {counter.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Sending…
                </>
              ) : (
                "Send offer"
              )}
            </Button>
            <Button type="button" variant="outline" onClick={() => setCountering(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
