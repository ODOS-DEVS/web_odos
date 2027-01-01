"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarDays, Loader2, Lock, Minus, Plus, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { cn } from "@/libs/cn";
import { formatMoney } from "@/libs/format";
import { LOCATION_MODES, locationModeLabel, missingBookingField } from "@/libs/service-bookings";
import { rememberPendingPayment } from "@/libs/pending-payment";
import { useSession } from "@/hooks/use-auth";
import { ApiError } from "@/services/http";
import { useBookingCheckout, useBookingQuote, useCreateBooking, useServiceSlots } from "@/hooks/use-services";
import { TIME_WINDOWS } from "@/types/services";
import type { BookingDraft, ServiceDetail } from "@/types/services";
import { dayLabel, nextDays, timeLabel } from "@/libs/booking-days";

//: Half-hour steps, matching `_base_amount` in `service_pricing.py` -- finer
//: increments invite disputes over minutes, coarser over-bills a 90-minute
//: job as two hours. A server-side `PricingError` is the only other way a
//: customer would find out.
//: What choosing each one commits the customer to. The labels themselves come
//: from `LOCATION_MODES` in `libs/service-bookings`, which mirrors the model
//: and is what the bookings list and quote thread already use -- a second
//: vocabulary for the same four values is how "They come to me" and "At my
//: place" end up describing one booking on two screens.
//:
//: `location_mode` is required on every booking whose listing declares any
//: mode, which is all of them. The panel never sent it, so `POST /bookings`
//: answered "Choose where the service should happen." with a 400 for every
//: booking anyone tried to make.
const LOCATION_HINTS: Record<string, string> = {
  customer: "They travel to the address you give.",
  provider: "You go to the provider.",
  remote: "Done remotely — no travel either way.",
  agreed: "Settle the place between you.",
};

const HOUR_STEP = 0.5;
const MIN_HOURS = 1;
const MAX_HOURS = 12;

/** "2 hours", "1 hour 30 mins" -- read aloud, not printed as a decimal. */
function hoursLabel(value: number) {
  const whole = Math.floor(value);
  const half = value - whole >= HOUR_STEP;
  const hourPart = whole > 0 ? `${whole} hour${whole === 1 ? "" : "s"}` : "";
  return [hourPart, half ? "30 mins" : ""].filter(Boolean).join(" ");
}

/**
 * Configure and pay for a booking.
 *
 * The money model is escrow, and the panel says so plainly: the customer pays in full now, ODOS
 * holds it, and the provider is paid once the work is confirmed. Hiding that would make a
 * full-price upfront charge feel like a risk rather than a protection.
 *
 * The quote shown is the API's advisory figure. The booking reprices server-side on write, so
 * nothing here is treated as the amount actually charged.
 */
export function BookingPanel({
  service,
  packageId,
  onPackageChange,
}: {
  service: ServiceDetail;
  packageId: string | null;
  onPackageChange: (packageId: string | null) => void;
}) {
  const router = useRouter();
  const session = useSession();
  // Controlled by the page. The packages are chosen in the main column,
  // where there is room to show what each one includes -- a second radio
  // group in here meant the same decision was offered twice, in two
  // different shapes, and only one of them explained what you were buying.
  const [addonQty, setAddonQty] = useState<Record<string, number>>({});
  // Hourly listings are priced by the hour, and nobody was ever asked for
  // one: `POST /quote` answered "Tell us how many hours you need." with a
  // 400, so the whole breakdown read "Service —  Total —" on every hourly
  // service while the panel still offered a Book button. Seeded from the
  // listing's own appointment length, which is the provider's estimate of a
  // normal job.
  const [hours, setHours] = useState<number>(() =>
    service.pricingModel === "hourly"
      ? Math.max(MIN_HOURS, Math.round(((service.durationMinutes ?? 120) / 60) * 2) / 2)
      : 0,
  );
  const [day, setDay] = useState<string | null>(null);
  const [startAt, setStartAt] = useState<string | null>(null);
  // Pre-selected when the listing offers exactly one way of working, because
  // a radio group of one is a question with no answer to give.
  const offeredModes = (service.locationModes ?? []).filter((mode) =>
    LOCATION_MODES.some((option) => option.value === mode),
  );
  const [locationMode, setLocationMode] = useState<string | null>(
    offeredModes.length === 1 ? offeredModes[0] : null,
  );
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [timeWindow, setTimeWindow] = useState<string>("any");
  const [busy, setBusy] = useState(false);
  // One key per attempt, regenerated only once a booking actually lands. A
  // retry after a network failure must reuse it, or the retry becomes a
  // second booking.
  const attemptKey = useRef<string>(crypto.randomUUID());

  const create = useCreateBooking();
  const checkout = useBookingCheckout();

  // `instant` means the slot is held outright; `request` needs the provider to accept first, so
  // a time is a preference rather than a commitment.
  const needsSlot = service.bookingType === "instant";

  // A menu means the menu. The listing advertises tiers, so a booking must
  // name one -- otherwise the panel quotes the bare `basePrice`, which on a
  // package listing is a number lower than anything actually for sale.
  const activePackages = service.packages.filter((pkg) => pkg.isActive !== false);
  const needsPackage = activePackages.length > 0;
  const packageChosen = Boolean(packageId);

  // Slots can only exist for a service with an appointment length. Without
  // one the generator has nothing to size a booking with and correctly
  // returns nothing -- which the panel used to render as "Nothing free on
  // Saturday. Try another day.", so a by-request listing looked fully booked
  // on every date in the calendar.
  const canOfferSlots = (service.durationMinutes ?? 0) > 0;
  const priceReady = !needsPackage || packageChosen;

  const isHourly = service.pricingModel === "hourly";

  //: Who the customer is dealing with. `provider` is null only when the API
  //: has not been upgraded yet, and "the provider" is a truthful stand-in --
  //: unlike the listing title, which is what these sentences used to name.
  const providerName = service.provider?.name ?? "the provider";

  const draft: BookingDraft = useMemo(
    () => ({
      packageId,
      // Only hourly listings carry one. Sending `hours` on a fixed-price
      // service is ignored by the pricing engine, but it would show up in
      // the booking's stored breakdown as though it had meant something.
      hours: isHourly ? hours : null,
      locationMode,
      addons: Object.entries(addonQty)
        .filter(([, qty]) => qty > 0)
        .map(([addonId, quantity]) => ({ addonId, quantity })),
      startAt,
      // Only where someone has to travel to it. An online tutor has no use
      // for the customer's street, and the API rejects the pairing anyway.
      locationAddress: locationMode === "customer" ? address.trim() || null : null,
      customerNote: note.trim() || null,
      // The day the customer picked is their answer to "when?", and on a
      // by-request listing it is the only one there is -- `startAt` stays
      // null because no slot was ever offered.
      preferredDate: !needsSlot ? day : null,
      preferredTimeWindow: !needsSlot && day ? timeWindow : null,
    }),
    [
      packageId,
      addonQty,
      startAt,
      address,
      note,
      day,
      timeWindow,
      needsSlot,
      isHourly,
      hours,
      locationMode,
    ],
  );

  const quote = useBookingQuote(service.id, draft);
  // Only ask for slots when the service can have them. A by-request listing
  // with no appointment length has nothing to offer and the empty answer
  // was being read as a full diary.
  // The length is part of the question: a two-hour job does not fit every
  // gap a one-hour job fits, and asking without it offers times the provider
  // cannot actually honour.
  const slots = useServiceSlots(service.id, canOfferSlots ? day : null, {
    packageId,
    hours: isHourly ? hours : null,
  });

  const onBook = async () => {
    if (!session) {
      router.push(`/login?next=/services/${service.id}`);
      return;
    }
    // One list of requirements, mirroring the server's. Six separate inline
    // checks is how two of them came to be missing entirely.
    const missing = missingBookingField(service, draft);
    if (missing) {
      toast.error(missing);
      return;
    }

    setBusy(true);
    try {
      const booking = await create.mutateAsync({
        serviceId: service.id,
        draft: { ...draft, idempotencyKey: attemptKey.current },
      });

      // The booking exists from here on. Everything below is about where to
      // send the customer, and no failure in it may be reported as though
      // the booking had not been made -- which is exactly what happened
      // before: a by-request booking cannot be paid until the provider
      // accepts, the checkout call 400'd, and the customer was shown an
      // error for a booking that was sitting in the vendor's queue.
      attemptKey.current = crypto.randomUUID();

      if (booking.status !== "pending_payment") {
        // Awaiting the provider. There is nothing to pay yet, and asking the
        // gateway would fail by design.
        toast.success(`Request sent. ${providerName} will confirm.`);
        router.push(`/account/bookings/${booking.id}`);
        return;
      }

      const { checkoutUrl, reference } = await checkout.mutateAsync(booking.id).catch(() => ({
        checkoutUrl: null as string | null,
        reference: null as string | null,
      }));

      if (!checkoutUrl) {
        // No gateway session. The booking is real and awaiting payment, so
        // send them to where they can settle it.
        toast.success("Booking created. Finish payment below.");
        router.push(`/account/bookings/${booking.id}`);
        return;
      }

      // Stashed so the return screen knows what came back, even on a bare redirect.
      if (reference) rememberPendingPayment(reference, "booking", booking.id);
      window.location.href = checkoutUrl;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "We couldn't start that booking.");
    } finally {
      setBusy(false);
    }
  };

  // No fallback to `basePrice`. On a listing sold as packages that number is
  // below every tier, and showing it produced a page that said "choose a
  // package to see the price" directly above a confident payable total.
  const quoteTotal = quote.data?.totalAmount ?? null;

  // Every fieldset below carries min-w-0. A fieldset's default
  // min-inline-size is min-content, which no amount of overflow-x-auto on a
  // child can override: the date strip kept forcing its fieldset to full
  // intrinsic width and took the whole page with it, which is where the 96px
  // of horizontal scroll on this page came from.

  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      {service.packages.length > 0 && (
        <div className="mb-4 min-w-0 rounded-xl border border-line bg-surface-muted p-3">
          {(() => {
            const chosen = service.packages.find((pkg) => pkg.id === packageId);
            if (!chosen) {
              return (
                <p className="text-sm text-muted">
                  {/* Not "above": the packages sit beside this panel on a
                      desktop and below it on a phone, so the old wording
                      pointed at nothing in either layout. */}
                  Pick one of the packages to see the price.
                </p>
              );
            }
            return (
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block text-xs text-muted">Your choice</span>
                  <span className="mt-0.5 block truncate text-sm font-semibold">{chosen.name}</span>
                </span>
                <span className="shrink-0 text-sm font-semibold tabular-nums">
                  {formatMoney(chosen.price)}
                </span>
              </div>
            );
          })()}
          {/* With nothing chosen, "Change" cleared an empty choice and did
              nothing visible; it now takes you to the packages. */}
          {(packageId ? service.packages.length > 1 : true) && (
            <button
              type="button"
              onClick={() => {
                if (packageId) onPackageChange(null);
                document.getElementById("service-packages")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="press mt-1 inline-flex min-h-10 items-center text-xs font-medium text-accent hover:underline"
            >
              {packageId ? "Change" : "See the packages"}
            </button>
          )}
        </div>
      )}

      {service.addons.length > 0 && (
        <fieldset className="mb-4 min-w-0">
          <legend className="mb-2 text-sm font-semibold">Add extras</legend>
          <div className="space-y-2">
            {service.addons.map((addon) => (
              <div key={addon.id} className="flex items-center gap-3 rounded-xl border border-line p-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{addon.name}</span>
                  <span className="block text-xs text-muted">+{formatMoney(addon.price)}</span>
                </span>
                <input
                  type="number"
                  min={0}
                  max={addon.maxQuantity}
                  value={addonQty[addon.id] ?? 0}
                  onChange={(event) =>
                    setAddonQty((q) => ({
                      ...q,
                      [addon.id]: Math.max(0, Math.min(addon.maxQuantity, Number(event.target.value) || 0)),
                    }))
                  }
                  aria-label={`Quantity of ${addon.name}`}
                  className={cn(inputClass, "h-11 w-16 px-2 text-center sm:h-9")}
                />
              </div>
            ))}
          </div>
        </fieldset>
      )}

      {isHourly && (
        <fieldset className="mb-4 min-w-0">
          <legend className="mb-2 text-sm font-semibold">How long do you need?</legend>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 rounded-full border border-line p-1">
              <button
                type="button"
                onClick={() => setHours((h) => Math.max(MIN_HOURS, h - HOUR_STEP))}
                disabled={hours <= MIN_HOURS}
                aria-label="Half an hour less"
                className="press grid size-10 place-items-center rounded-full text-base hover:bg-surface-muted disabled:opacity-40 sm:size-8"
              >
                <Minus className="size-4" aria-hidden />
              </button>
              <span
                className="min-w-24 text-center text-sm font-semibold tabular-nums"
                aria-live="polite"
              >
                {hoursLabel(hours)}
              </span>
              <button
                type="button"
                onClick={() => setHours((h) => Math.min(MAX_HOURS, h + HOUR_STEP))}
                disabled={hours >= MAX_HOURS}
                aria-label="Half an hour more"
                className="press grid size-10 place-items-center rounded-full text-base hover:bg-surface-muted disabled:opacity-40 sm:size-8"
              >
                <Plus className="size-4" aria-hidden />
              </button>
            </div>
            <p className="text-xs text-muted">
              {formatMoney(service.basePrice)} an hour
            </p>
          </div>
        </fieldset>
      )}

      <fieldset className="mb-4 min-w-0">
        <legend className="mb-2 text-sm font-semibold">
          {needsSlot ? "Pick a time" : "Preferred date"}
          {!needsSlot && <span className="ml-1.5 text-xs font-normal text-muted">the provider confirms</span>}
        </legend>

        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {nextDays().map((iso) => (
            <button
              key={iso}
              type="button"
              onClick={() => {
                setDay(iso);
                setStartAt(null);
              }}
              className={cn(
                "press shrink-0 rounded-xl border px-3 py-2 text-xs font-medium",
                day === iso ? "border-foreground bg-foreground text-background" : "border-line hover:border-foreground",
              )}
            >
              {dayLabel(iso)}
            </button>
          ))}
        </div>

        {/* A listing with no appointment length has no slots to offer, and the
            empty answer used to render as "Nothing free on Saturday. Try
            another day." — so a by-request service looked fully booked on
            every date in the calendar. Ask for a rough window instead, which
            is what a trade can actually commit to before seeing the job. */}
        {day && !canOfferSlots && (
          <div className="mt-3">
            <p className="mb-2 text-xs text-muted">
              What time suits you? {providerName} confirms the exact time.
            </p>
            <div className="flex flex-wrap gap-2">
              {TIME_WINDOWS.map((window) => (
                <button
                  key={window.value}
                  type="button"
                  onClick={() => setTimeWindow(window.value)}
                  aria-pressed={timeWindow === window.value}
                  className={cn(
                    "press rounded-xl border px-3 py-2 text-xs font-medium",
                    timeWindow === window.value
                      ? "border-foreground bg-foreground text-background"
                      : "border-line hover:border-foreground",
                  )}
                >
                  {window.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {day && canOfferSlots && (
          <div className="mt-3">
            {slots.isPending ? (
              <p className="flex items-center gap-2 text-xs text-muted">
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
                Checking availability…
              </p>
            ) : slots.isError ? (
              <p className="text-xs text-muted">
                We couldn&apos;t load times. {needsSlot ? "Try another day." : "You can still send a request."}
              </p>
            ) : !slots.data?.length ? (
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <CalendarDays className="size-3.5 shrink-0" aria-hidden />
                Nothing free on {dayLabel(day).toLowerCase()}. Try another day.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {slots.data.map((slot) => (
                  <button
                    key={slot.startAt}
                    type="button"
                    onClick={() => setStartAt(slot.startAt)}
                    className={cn(
                      "press rounded-full border px-3 py-1.5 text-xs font-medium",
                      startAt === slot.startAt
                        ? "border-accent bg-accent text-accent-foreground"
                        : "border-line hover:border-foreground",
                    )}
                  >
                    {timeLabel(slot.startAt)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </fieldset>

      {offeredModes.length > 1 && (
        <fieldset className="mb-4 min-w-0">
          <legend className="mb-2 text-sm font-semibold">Where</legend>
          <div className="flex flex-wrap gap-2">
            {offeredModes.map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setLocationMode(mode)}
                aria-pressed={locationMode === mode}
                className={cn(
                  "press rounded-xl border px-3 py-2 text-xs font-medium",
                  locationMode === mode
                    ? "border-foreground bg-foreground text-background"
                    : "border-line hover:border-foreground",
                )}
              >
                {locationModeLabel(mode)}
              </button>
            ))}
          </div>
          {locationMode && (
            <p className="mt-2 text-xs text-muted">{LOCATION_HINTS[locationMode]}</p>
          )}
        </fieldset>
      )}

      {/* The address only exists when someone is travelling to it. This was
          asked of everyone, so an online tutoring booking opened with a box
          for the customer's street. */}
      {locationMode === "customer" && (
        <label className="mb-4 block">
          <span className="mb-1.5 block text-sm font-semibold">Your address</span>
          <input
            className={inputClass}
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            maxLength={500}
            placeholder="Street or landmark"
          />
        </label>
      )}

      {offeredModes.length === 1 && (
        <p className="mb-4 text-xs text-muted">{LOCATION_HINTS[offeredModes[0]]}</p>
      )}

      <label className="mb-4 block">
        <span className="mb-1.5 block text-sm font-semibold">Anything they should know</span>
        <textarea
          className={cn(inputClass, "h-20 resize-y py-3")}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={2000}
        />
      </label>

      {/* Nothing is priced until there is something to price. A listing sold
          as packages has no meaningful total before a tier is chosen, and
          inventing one from `basePrice` is what put a GH₵1,000 total under a
          menu starting at GH₵1,500. */}
      {!priceReady ? (
        <div className="border-t border-line pt-4">
          <p className="text-sm text-muted">
            Choose a package to see what this costs.
          </p>
        </div>
      ) : (
        <>
          <dl className="space-y-1.5 border-t border-line pt-4 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Service</dt>
              <dd className="tabular-nums">
                {quote.data ? formatMoney(quote.data.baseAmount) : "—"}
              </dd>
            </div>
            {(quote.data?.addonsAmount ?? 0) > 0 && (
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Extras</dt>
                <dd className="tabular-nums">{formatMoney(quote.data!.addonsAmount)}</dd>
              </div>
            )}
            <div className="flex justify-between gap-3 border-t border-line pt-1.5 text-base font-semibold">
              <dt>Total</dt>
              <dd className="tabular-nums">
                {quoteTotal === null ? "—" : formatMoney(quoteTotal)}
              </dd>
            </div>
          </dl>
          {/* Outside the list: a `dl` may only contain `dt`/`dd` pairs (or
              `div`s wrapping them), and a loose `p` between the rows breaks
              the term/definition structure a screen reader reads out. */}
          {quote.isPending && <p className="mt-1.5 text-xs text-muted">Pricing this…</p>}
          {quote.isError && (
            <p role="alert" className="mt-1.5 text-sm text-danger">
              {quote.error instanceof ApiError ? quote.error.message : "We couldn’t work out the price."}{" "}
              <button type="button" onClick={() => quote.refetch()} className="font-medium underline underline-offset-2">
                Try again
              </button>
            </p>
          )}
          <p className="mt-1.5 text-xs text-muted">
            An estimate — the final amount is confirmed when the booking is created.
          </p>

          {quoteTotal !== null && (
            <div className="mt-4 rounded-xl bg-surface-muted p-3">
              <p className="flex items-start gap-2 text-xs leading-5 text-muted">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                <span>
                  {needsSlot ? (
                    <>
                      You pay <strong className="text-foreground">{formatMoney(quoteTotal)}</strong> now and{" "}
                    </>
                  ) : (
                    <>
                      Once {providerName} accepts, you pay{" "}
                      <strong className="text-foreground">{formatMoney(quoteTotal)}</strong> and{" "}
                    </>
                  )}
                  <strong className="text-foreground">ODOS holds it</strong>. The provider is only paid once you
                  confirm the work is done — or automatically 48 hours after they mark it complete, so nobody is
                  left chasing. Raise a problem instead and ODOS steps in.
                </span>
              </p>
            </div>
          )}
        </>
      )}

      {session ? (
        <Button
          type="button"
          size="lg"
          className="mt-4 w-full"
          onClick={() => void onBook()}
          disabled={busy || !priceReady || quote.isError}
        >
          {busy ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              {needsSlot ? "Starting…" : "Sending…"}
            </>
          ) : !priceReady ? (
            "Choose a package first"
          ) : (
            <>
              <Lock className="size-4" aria-hidden />
              {/* "Request and pay" promised a charge that does not happen
                  here: a by-request booking is not payable until the
                  provider accepts it. */}
              {needsSlot ? "Book and pay" : "Send request"}
            </>
          )}
        </Button>
      ) : (
        <ButtonLink href={`/login?next=/services/${service.id}`} size="lg" className="mt-4 w-full">
          Sign in to book
        </ButtonLink>
      )}

      <p className="mt-2 text-center text-xs text-muted">
        <Badge tone="neutral">{service.bookingType === "instant" ? "Instant booking" : "Provider confirms first"}</Badge>
      </p>
    </div>
  );
}
