"use client";

import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { CalendarClock, MapPin, MessageSquareQuote, Wrench } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { TIME_WINDOWS } from "@/types/services";
import { HOUR, WORKING_DAY } from "@/libs/service-duration";
import { Media } from "@/components/ui/media";
import { Button } from "@/components/ui/button";
import { DisputePanel } from "@/components/services/dispute-panel";
import { EmptyState } from "@/components/ui/empty-state";
import { inputClass } from "@/components/ui/field";
import { cn } from "@/libs/cn";
import { PageHeader, Panel, PanelHeader, SegmentedControl, SkeletonRows, MetaList } from "@/components/vendor/vendor-ui";
import { formatDateTime, formatMoney } from "@/libs/format";
import { formatElapsedSince } from "@/libs/vendor-elapsed";
import {
  BOOKING_ACTION_LABELS,
  BOOKING_STATUS_LABELS,
  isBookingOpen,
  providerActions,
  completionOpensAt,
  quotationStatusLabel,
} from "@/libs/service-bookings";
import {
  useAssignBookingMember,
  useProviderBookings,
  useAcceptQuotation,
  useProviderQuotations,
  useProviderTeam,
  useSendQuote,
  useTransitionBooking,
} from "@/hooks/use-services";
import { QuotationThread } from "@/components/services/quotation-thread";
import type { Booking, Quotation, TeamMember } from "@/types/services";
import { bookingPaymentLabel, cancelledPaymentNote, isAlreadyCancelled } from "@/libs/booking-terms";

const STATUS_TONE: Record<string, BadgeTone> = {
  pending_provider: "warning",
  pending_payment: "warning",
  confirmed: "accent",
  in_progress: "accent",
  completed: "success",
  cancelled: "neutral",
  declined: "neutral",
  expired: "neutral",
  disputed: "danger",
};

/**
 * Who is going.
 *
 * Only shown once the provider has someone to pick: a one-person trade has no
 * use for the control, and an empty dropdown is a worse answer than no
 * dropdown. Inactive members are left out — the API refuses them anyway, so
 * offering one would only produce an error.
 */
/**
 * Statuses that can carry a dispute. Matches the customer side, so one list
 * of bookings does not query for a case the other would not.
 */
const DISPUTABLE_STATUSES = ["confirmed", "in_progress", "completed", "disputed"];

const windowLabel = (value: string | null) =>
  TIME_WINDOWS.find((w) => w.value === value)?.label ?? null;

function AssigneePicker({ booking, team }: { booking: Booking; team: TeamMember[] }) {
  const assign = useAssignBookingMember();
  const assignable = team.filter((member) => member.isActive);
  if (assignable.length === 0) return null;

  return (
    <label className="flex flex-col gap-1.5 text-[13px] text-muted sm:flex-row sm:items-center sm:gap-2 sm:text-xs">
      <span className="shrink-0">Who is going</span>
      <select
        value={booking.assignedMember?.id ?? ""}
        disabled={assign.isPending}
        onChange={(event) =>
          assign.mutate(
            { bookingId: booking.id, memberId: event.target.value || null },
            {
              onError: (error) =>
                toast.error(error instanceof Error ? error.message : "We couldn't save that"),
            },
          )
        }
        className={cn(inputClass, "h-11 py-0 sm:h-9 sm:w-auto sm:min-w-40 sm:text-xs")}
      >
        <option value="">Not decided yet</option>
        {assignable.map((member) => (
          <option key={member.id} value={member.id}>
            {member.fullName}
            {member.roleTitle ? ` — ${member.roleTitle}` : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

function BookingRow({ booking, team }: { booking: Booking; team: TeamMember[] }) {
  const transition = useTransitionBooking();
  // Only transitions the API lets a *provider* make — see libs/service-bookings.ts.
  // On a service paid for upfront the straight-to-confirmed accept is gone:
  // it held the slot against GH₵0, the customer was never asked to pay, and
  // the server refuses the move now. "Accept, ask for payment" is the only
  // accept there is.
  const actions = providerActions(booking.status, {
    takesPaymentUpfront: booking.paymentTiming === "upfront" && booking.totalAmount > 0,
  });
  // Read once when the row mounts, not on every render. The API is the
  // authority, and a row left open past the start time still gets a clear
  // 400 message.
  const [mountedAt] = useState(() => Date.now());
  const completeOpensAt = completionOpensAt(booking.scheduledStartAt, mountedAt);

  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {/* A row said "Booking BKG-123456" and nothing else: not who, not
              what, not which tier. A provider with six of them could not tell
              them apart without opening each one. */}
          <p className="text-sm font-medium break-words sm:truncate">
            {booking.serviceTitle ?? `Booking ${booking.bookingNumber}`}
            {booking.packageTitle && (
              <span className="ml-2 font-normal text-muted">{booking.packageTitle}</span>
            )}
          </p>
          <MetaList
            className="mt-0.5 text-xs text-muted"
            items={[
              booking.customerName ?? "Customer",
              booking.bookingNumber,
              booking.quotationReference && `From ${booking.quotationReference}`,
            ]}
          />
          <p className="mt-0.5 text-xs text-muted">
            {booking.scheduledStartAt ? (
              <>
                <CalendarClock className="mr-1 inline size-3.5" aria-hidden />
                <time dateTime={booking.scheduledStartAt}>{formatDateTime(booking.scheduledStartAt)}</time>
              </>
            ) : booking.preferredDate ? (
              <>
                <CalendarClock className="mr-1 inline size-3.5" aria-hidden />
                {/* The customer did answer "when?" — it was being dropped on
                    the way here, so every provider asked again in chat. */}
                {new Date(booking.preferredDate).toLocaleDateString(undefined, {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}
                {windowLabel(booking.preferredTimeWindow)
                  ? `, ${windowLabel(booking.preferredTimeWindow)}`
                  : ""}
                <span className="ml-1">(requested)</span>
              </>
            ) : (
              "No time scheduled yet"
            )}
          </p>
          {(booking.locationCity || booking.locationAddress) && (
            <p className="mt-0.5 flex items-start gap-1 text-xs break-words text-muted">
              <MapPin className="mt-px size-3.5 shrink-0" aria-hidden />
              {[booking.locationAddress, booking.locationCity].filter(Boolean).join(", ")}
            </p>
          )}
          {booking.customerNote && <p className="mt-1.5 text-xs break-words text-muted">“{booking.customerNote}”</p>}
          {booking.status === "cancelled" && cancelledPaymentNote(booking.paymentStatus, "provider") && (
            <p className="mt-1.5 text-xs text-muted">{cancelledPaymentNote(booking.paymentStatus, "provider")}</p>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1.5 text-right">
          <Badge tone={STATUS_TONE[booking.status] ?? "neutral"}>{BOOKING_STATUS_LABELS[booking.status]}</Badge>
          <span className="text-sm font-semibold tabular-nums">{formatMoney(booking.totalAmount)}</span>
          {booking.amountPaid > 0 && !bookingPaymentLabel(booking.paymentStatus) && (
            <span className="text-xs text-success">{formatMoney(booking.amountPaid)} paid</span>
          )}
          {bookingPaymentLabel(booking.paymentStatus) && (
            <span className="text-xs text-muted">{bookingPaymentLabel(booking.paymentStatus)}</span>
          )}
        </div>
      </div>

      <div className="mt-3">
        <AssigneePicker booking={booking} team={team} />
      </div>

      {/* A provider accused of bad work needs to see the accusation and
          answer it. Without this their payment is frozen by a complaint they
          never read, and support decides it on one side's account. */}
      <DisputePanel
        bookingId={booking.id}
        viewer="provider"
        enabled={DISPUTABLE_STATUSES.includes(booking.status)}
      />

      {/* A booking the vendor made on their own service. The actor resolution
          matches the customer first, so their own Accept comes back as a
          permission error; new ones are refused outright. */}
      {booking.isSelfBooking && (
        <p className="mt-3 rounded-lg bg-surface-muted p-3 text-xs text-muted">
          You can&apos;t accept your own booking — this one was made from the
          account that owns the service. Book from a different account to test
          the flow.
        </p>
      )}

      {!booking.isSelfBooking && actions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
          {actions.map((next) => (
            <Button
              key={next}
              type="button"
              size="sm"
              variant={next === "declined" || next === "cancelled" ? "ghost" : "outline"}
              className="h-11 grow sm:h-9 sm:grow-0"
              disabled={transition.isPending || (next === "completed" && Boolean(completeOpensAt))}
              title={
                next === "completed" && completeOpensAt
                  ? `You can mark this complete once the work is done, from ${formatDateTime(completeOpensAt.toISOString())}.`
                  : undefined
              }
              onClick={() =>
                transition.mutate(
                  { id: booking.id, status: next },
                  {
                    onSuccess: () => toast.success(`Booking ${booking.bookingNumber} is now ${BOOKING_STATUS_LABELS[next].toLowerCase()}`),
                    onError: (e) => {
                      // D22: the booking was cancelled by the time this landed.
                      if (next === "cancelled" && isAlreadyCancelled(e)) {
                        toast.info(`Booking ${booking.bookingNumber} was already cancelled.`);
                        return;
                      }
                      toast.error(e instanceof Error ? e.message : "We couldn't update that booking.");
                    },
                  },
                )
              }
            >
              {BOOKING_ACTION_LABELS[next] ?? BOOKING_STATUS_LABELS[next]}
            </Button>
          ))}
          {actions.includes("completed") && completeOpensAt && (
            <p className="w-full text-xs text-muted">
              Mark complete opens at the scheduled start, {formatDateTime(completeOpensAt.toISOString())}.
            </p>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * What a provider measures a job in.
 *
 * The API stores minutes, which is right for a calendar and wrong for a
 * human: a three-week fit-out is 30,240 of them. Entered in a unit that fits
 * the work and multiplied on the way out.
 */
const DURATION_UNITS = {
  hours: { label: "hours", minutes: HOUR },
  // A working day, taken from the formatter rather than redeclared. This said
  // `60 * 24`, so five days was stored as 7200 minutes and rendered as
  // "About 15 days" to the provider who typed it and the customer reading it.
  days: { label: "days", minutes: WORKING_DAY },
} as const;

type DurationUnit = keyof typeof DURATION_UNITS;

function QuoteForm({ quotation, onDone }: { quotation: Quotation; onDone: () => void }) {
  const send = useSendQuote();
  const [amount, setAmount] = useState(quotation.quotedAmount ? String(quotation.quotedAmount) : "");
  const [message, setMessage] = useState(quotation.providerMessage ?? "");
  // Stored in minutes, entered in whatever unit the job is actually measured
  // in. "Estimated minutes" asked a carpenter quoting a three-week fit-out to
  // type 30240, so the field was left empty on almost every quote.
  const stored = quotation.estimatedDurationMinutes;
  const initialUnit: DurationUnit =
    stored && stored % (60 * 24) === 0 ? "days" : stored && stored % 60 === 0 ? "hours" : "hours";
  const [durationUnit, setDurationUnit] = useState<DurationUnit>(initialUnit);
  const [duration, setDuration] = useState(
    stored ? String(stored / DURATION_UNITS[initialUnit].minutes) : "",
  );

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!amount) return;
    send.mutate(
      {
        id: quotation.id,
        amount: Number(amount),
        message: message.trim() || null,
        durationMinutes: duration
          ? Number(duration) * DURATION_UNITS[durationUnit].minutes
          : null,
      },
      {
        onSuccess: () => {
          toast.success("Quote sent");
          onDone();
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't send that quote."),
      },
    );
  };

  return (
    <form onSubmit={onSubmit} className="mt-3 space-y-3 border-t border-line pt-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium">Your price (GH₵)</span>
          <input
            className={inputClass}
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
            required
          />
        </label>
        <div className="block">
          <span className="mb-1.5 block text-xs font-medium">
            How long will it take? <span className="font-normal text-muted">(optional)</span>
          </span>
          <div className="flex gap-2">
            <input
              className={inputClass}
              inputMode="numeric"
              value={duration}
              onChange={(e) => setDuration(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="e.g. 3"
              aria-label="Estimated duration"
            />
            <select
              className={inputClass}
              value={durationUnit}
              onChange={(e) => setDurationUnit(e.target.value as DurationUnit)}
              aria-label="Duration unit"
            >
              {(Object.keys(DURATION_UNITS) as DurationUnit[]).map((unit) => (
                <option key={unit} value={unit}>
                  {DURATION_UNITS[unit].label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium">Message to the customer</span>
        <textarea
          className={`${inputClass} h-20 resize-y py-3`}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="What's included, and anything you need from them."
        />
      </label>
      <div className="flex gap-2">
        <Button type="submit" size="sm" className="h-11 grow sm:h-9 sm:grow-0" disabled={send.isPending || !amount}>
          {send.isPending ? "Sending…" : "Send quote"}
        </Button>
        <Button type="button" size="sm" variant="ghost" className="h-11 sm:h-9" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function QuotationRow({ quotation }: { quotation: Quotation }) {
  const [quoting, setQuoting] = useState(false);
  const accept = useAcceptQuotation();

  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {/* The enquiry form collects a date, a place, a budget, a package
              and photographs. None of it reached here, so a provider was
              pricing a brief with no idea when, where, for how much, or what
              the customer was even looking at. */}
          <p className="text-sm font-medium break-words sm:truncate">
            {quotation.customerName ?? "A customer"}
            <span className="ml-2 font-normal text-muted">{quotation.reference}</span>
          </p>
          {quotation.status === "requested" && quotation.createdAt && (
            <p className="mt-0.5 text-xs text-muted">
              Waiting{" "}
              <time dateTime={quotation.createdAt}>{formatElapsedSince(quotation.createdAt)}</time>
            </p>
          )}
          <p className="mt-1 text-sm break-words">“{quotation.customerBrief}”</p>

          <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            {quotation.packageTitle && (
              <div>
                <dt className="inline">Looking at: </dt>
                <dd className="inline font-medium text-foreground">
                  {quotation.packageTitle}
                </dd>
              </div>
            )}
            {quotation.budgetAmount !== null && (
              <div>
                <dt className="inline">Budget: </dt>
                <dd className="inline font-medium text-foreground">
                  {formatMoney(quotation.budgetAmount)}
                </dd>
              </div>
            )}
            {quotation.preferredDate && (
              <div>
                <dt className="inline">Wants it: </dt>
                <dd className="inline font-medium text-foreground">
                  {new Date(quotation.preferredDate).toLocaleDateString(undefined, {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
                </dd>
              </div>
            )}
            {quotation.locationCity && (
              <div>
                <dt className="inline">Where: </dt>
                <dd className="inline font-medium text-foreground">
                  {quotation.locationCity}
                </dd>
              </div>
            )}
          </dl>

          {quotation.attachments.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {quotation.attachments.slice(0, 6).map((file) => (
                <li key={file.id}>
                  <a
                    href={file.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${file.fileName ?? (file.fileKind === "image" ? "photo" : "file")} in a new tab`}
                    className="block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                  >
                    {file.fileKind === "image" ? (
                      <Media
                        src={file.fileUrl}
                        alt={file.caption ?? "Attached photo"}
                        name={file.fileName ?? "Photo"}
                        sizes="4rem"
                        className="size-14 rounded-lg border border-line"
                      />
                    ) : (
                      <span className="grid size-14 place-items-center rounded-lg border border-line bg-surface-muted text-[10px] text-muted">
                        File
                      </span>
                    )}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5 text-right">
          <Badge tone={quotation.status === "accepted" ? "success" : quotation.status === "requested" ? "warning" : "neutral"}>
            {quotationStatusLabel(quotation.status, "provider")}
          </Badge>
          {quotation.quotedAmount !== null && (
            <span className="text-sm font-semibold tabular-nums">{formatMoney(quotation.quotedAmount)}</span>
          )}
        </div>
      </div>

      {/* The first quote still goes through its own form: it sets the
          expiry and the estimate, which a counter does not. Everything after
          that is the thread. */}
      {quotation.status === "requested" && !quoting && (
        <Button type="button" size="sm" className="mt-3 h-11 w-full sm:h-9 sm:w-auto" onClick={() => setQuoting(true)}>
          <MessageSquareQuote className="size-4" aria-hidden />
          Send a quote
        </Button>
      )}
      {quoting && <QuoteForm quotation={quotation} onDone={() => setQuoting(false)} />}

      {/* Once a price is on the table the provider needs to answer back, not
          just wait. A customer who counters GH₵1,000 on a GH₵1,400 quote was
          previously unanswerable -- the provider could only watch. */}
      {(quotation.offers?.length ?? 0) > 0 && (
        <div className="mt-4">
          <QuotationThread
            quotation={quotation}
            viewer="provider"
            onAccept={() => {
              accept.mutate(
                { quotationId: quotation.id },
                {
                  onSuccess: () => toast.success("Agreed. The booking is waiting on payment."),
                  onError: (error) =>
                    toast.error(
                      error instanceof Error ? error.message : "We couldn't accept that.",
                    ),
                },
              );
            }}
            accepting={accept.isPending}
          />
        </div>
      )}
    </li>
  );
}

/** Provider view of service bookings and quotation requests. */
export function VendorBookingsView() {
  const bookings = useProviderBookings();
  // Needed to offer an assignee. A provider with no team gets an empty list
  // and the picker hides itself.
  const team = useProviderTeam();
  const quotations = useProviderQuotations();
  // A quotation notification links to ?queue=quotes (INT-004), so the page
  // opens on the enquiries rather than on bookings. The seller shell renders
  // its children only after mount (useMounted), so `window` is always there
  // and there is no server render to disagree with.
  const [queue, setQueue] = useState<"open" | "done" | "quotes">(() => {
    if (typeof window === "undefined") return "open";
    const wanted = new URLSearchParams(window.location.search).get("queue");
    return wanted === "quotes" || wanted === "done" ? wanted : "open";
  });

  const rows = useMemo(() => bookings.data ?? [], [bookings.data]);
  const open = rows.filter((b) => isBookingOpen(b.status));
  const done = rows.filter((b) => !isBookingOpen(b.status));
  const quotes = quotations.data ?? [];

  if (bookings.isError && quotations.isError) {
    return (
      <div className="space-y-5">
        <PageHeader title="Bookings" description="Service bookings and enquiries from customers." />
        <EmptyState
          icon={<Wrench className="size-10 text-muted" aria-hidden />}
          iconBadge
          title="Services aren't enabled yet"
          description="The ODOS services marketplace isn't live on this environment."
        />
      </div>
    );
  }

  const list = queue === "open" ? open : queue === "done" ? done : [];

  return (
    <div className="space-y-5">
      <PageHeader title="Bookings" description="Service bookings and quotation requests from customers." />

      <SegmentedControl
        label="Booking queue"
        value={queue}
        onChange={setQueue}
        options={[
          { value: "open", label: "Open", count: open.length },
          { value: "done", label: "Closed", count: done.length },
          { value: "quotes", label: "Enquiries", count: quotes.filter((q) => q.status === "requested").length },
        ]}
      />

      {bookings.isPending || quotations.isPending ? (
        <SkeletonRows count={3} />
      ) : queue === "quotes" ? (
        quotes.length === 0 ? (
          <EmptyState
            icon={<MessageSquareQuote className="size-10 text-muted" aria-hidden />}
            title="No enquiries yet"
            description="When a customer asks for a quote on one of your services, it appears here."
          />
        ) : (
          <Panel>
            <PanelHeader title={`Quotation requests (${quotes.length})`} />
            <ul className="divide-y divide-line">
              {quotes.map((q) => (
                <QuotationRow key={q.id} quotation={q} />
              ))}
            </ul>
          </Panel>
        )
      ) : list.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="size-10 text-muted" aria-hidden />}
          title={queue === "open" ? "No open bookings" : "Nothing closed yet"}
          description={
            queue === "open"
              ? "New service bookings will appear here as customers book you."
              : "Completed and cancelled bookings collect here."
          }
        />
      ) : (
        <Panel>
          <PanelHeader title={queue === "open" ? `Open bookings (${open.length})` : `Closed (${done.length})`} />
          <ul className="divide-y divide-line">
            {list.map((booking) => (
              <BookingRow key={booking.id} booking={booking} team={team.data ?? []} />
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
