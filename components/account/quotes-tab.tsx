"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CalendarClock, Clock, FileText, MapPin } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryError } from "@/components/ui/query-error";
import { formatDate, formatDateTime, formatMoney } from "@/libs/format";
import { locationModeLabel, quotationStatusLabel } from "@/libs/service-bookings";
import {
  useAcceptQuotation,
  useDeclineQuotation,
  useMyQuotations,
} from "@/hooks/use-services";
import { ApiError } from "@/services/http";
import type { Quotation } from "@/types/services";

const TONE: Record<string, BadgeTone> = {
  requested: "warning",
  sent: "accent",
  accepted: "success",
  declined: "neutral",
  expired: "neutral",
  withdrawn: "neutral",
};

/** Quotes expire, so the deadline reads as time left rather than a timestamp. */
function expiryLabel(iso: string) {
  const ms = Date.parse(iso) - Date.now();
  if (!Number.isFinite(ms)) return null;
  if (ms <= 0) return "expired";
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return `expires in ${Math.max(1, Math.floor(ms / 60_000))} minutes`;
  if (hours < 48) return `expires in ${hours} hour${hours === 1 ? "" : "s"}`;
  return `expires in ${Math.floor(hours / 24)} days`;
}

function QuoteRow({ quotation }: { quotation: Quotation }) {
  const accept = useAcceptQuotation();
  const decline = useDeclineQuotation();
  const [confirming, setConfirming] = useState(false);
  const [declining, setDeclining] = useState(false);

  const priced = quotation.quotedAmount != null;
  // Deliberately not gated on a clock read during render: the server decides
  // whether a quote has lapsed, and reading Date.now() here would make the
  // component's output depend on when React happened to render it. An expired
  // quote that still shows the button is refused by the API with a message,
  // which is a better outcome than a button that vanishes mid-read.
  const actionable = quotation.status === "sent" && priced;
  const busy = accept.isPending || decline.isPending;

  const onAccept = () =>
    accept.mutate(
      { quotationId: quotation.id },
      {
        onSuccess: () => {
          setConfirming(false);
          toast.success("Accepted. It's in your bookings now — pay there to confirm the slot.");
        },
        onError: (error) => {
          setConfirming(false);
          toast.error(
            error instanceof ApiError ? error.message : "We couldn't accept that quote.",
          );
        },
      },
    );

  const onDecline = () =>
    decline.mutate(quotation.id, {
      onSuccess: () => {
        setDeclining(false);
        toast.success("Declined. The provider has been told.");
      },
      onError: (error) => {
        setDeclining(false);
        toast.error(error instanceof ApiError ? error.message : "We couldn't decline that.");
      },
    });

  return (
    <li className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{quotation.reference}</p>
          <p className="mt-0.5 text-xs text-muted">
            Asked {formatDate(quotation.createdAt)}
          </p>
        </div>
        <Badge tone={TONE[quotation.status] ?? "neutral"}>
          {quotationStatusLabel(quotation.status)}
        </Badge>
      </div>

      <p className="mt-3 text-sm leading-6">{quotation.customerBrief}</p>

      <dl className="mt-3 space-y-1 text-xs text-muted">
        {quotation.preferredDate && (
          <div className="flex items-center gap-1.5">
            <CalendarClock className="size-3.5 shrink-0" aria-hidden />
            <dt className="sr-only">Preferred date</dt>
            <dd>Wanted for {formatDate(quotation.preferredDate)}</dd>
          </div>
        )}
        {locationModeLabel(quotation.locationMode) && (
          <div className="flex items-center gap-1.5">
            <MapPin className="size-3.5 shrink-0" aria-hidden />
            <dt className="sr-only">Where</dt>
            <dd>
              {locationModeLabel(quotation.locationMode)}
              {quotation.locationCity ? ` · ${quotation.locationCity}` : ""}
            </dd>
          </div>
        )}
      </dl>

      {priced ? (
        <div className="mt-4 rounded-xl border border-line bg-surface-muted p-4">
          <p className="text-xs text-muted">The provider quoted</p>
          <p className="mt-0.5 text-xl font-semibold tabular-nums">
            {formatMoney(quotation.quotedAmount!)}
          </p>
          {quotation.estimatedDurationMinutes != null && (
            <p className="mt-1 text-xs text-muted">
              Around {Math.round(quotation.estimatedDurationMinutes / 60)} hour
              {Math.round(quotation.estimatedDurationMinutes / 60) === 1 ? "" : "s"} of work
            </p>
          )}
          {quotation.providerMessage && (
            <p className="mt-2 text-sm leading-6">&ldquo;{quotation.providerMessage}&rdquo;</p>
          )}
          {quotation.expiresAt && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
              <Clock className="size-3.5 shrink-0" aria-hidden />
              {expiryLabel(quotation.expiresAt)}
              {" · "}
              {formatDateTime(quotation.expiresAt)}
            </p>
          )}
        </div>
      ) : quotation.status === "requested" ? (
        <p className="mt-4 rounded-xl bg-surface-muted p-3 text-xs text-muted">
          Waiting for the provider to send a price. We&apos;ll let you know as soon as they do.
        </p>
      ) : null}

      {actionable && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" size="sm" disabled={busy} onClick={() => setConfirming(true)}>
            Accept {formatMoney(quotation.quotedAmount!)}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => setDeclining(true)}
          >
            Decline
          </Button>
        </div>
      )}

      {quotation.status === "accepted" && quotation.bookingId && (
        <ButtonLink href="/account?tab=bookings" variant="outline" size="sm" className="mt-4">
          View the booking
        </ButtonLink>
      )}

      <ConfirmDialog
        open={confirming}
        title={`Accept ${formatMoney(quotation.quotedAmount ?? 0)}?`}
        description="This creates a booking at that price. You pay from your bookings afterwards, and ODOS holds the money until you confirm the work is done."
        confirmLabel="Accept and book"
        pending={accept.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={onAccept}
      />

      <ConfirmDialog
        open={declining}
        title="Turn down this quote?"
        description="The provider is told you've declined. You can always ask them again later."
        confirmLabel="Decline"
        cancelLabel="Keep it"
        pending={decline.isPending}
        onCancel={() => setDeclining(false)}
        onConfirm={onDecline}
      />
    </li>
  );
}

/**
 * Quotes the customer has asked for, and the prices that came back.
 *
 * The data layer for this already existed and nothing called it, so a quote
 * requested on the app was invisible on the website — including the accept
 * button that turns the agreed figure into a booking at that exact price.
 */
export function QuotesTab() {
  const { data, isPending, isError, error, refetch } = useMyQuotations();

  if (isPending) {
    return (
      <div className="space-y-3" aria-busy="true">
        {[0, 1].map((i) => (
          <div key={i} className="h-40 animate-pulse rounded-2xl bg-surface-muted" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <QueryError title="We couldn't load your quotes" error={error} onRetry={() => refetch()} />
    );
  }

  if (!data?.length) {
    return (
      <EmptyState
        icon={<FileText className="size-10 text-muted" aria-hidden />}
        iconBadge
        title="No quotes yet"
        description="Some services are priced per job. Ask a provider what yours would cost and their answer shows up here."
        action={
          <ButtonLink href="/services" size="lg">
            Browse services
          </ButtonLink>
        }
      />
    );
  }

  const waiting = data.filter((q) => q.status === "sent").length;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        {data.length} quote{data.length === 1 ? "" : "s"}
        {waiting > 0 ? ` · ${waiting} waiting on your answer` : ""}. Accepting one creates a
        booking at that price —{" "}
        <Link href="/account?tab=bookings" className="press font-medium text-accent">
          see your bookings
        </Link>
        .
      </p>
      <ul className="space-y-4">
        {data.map((quotation) => (
          <QuoteRow key={quotation.id} quotation={quotation} />
        ))}
      </ul>
    </div>
  );
}
