"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarDays, Loader2, Lock, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { cn } from "@/libs/cn";
import { formatMoney } from "@/libs/format";
import { rememberPendingPayment } from "@/libs/pending-payment";
import { useSession } from "@/hooks/use-auth";
import { useBookingCheckout, useBookingQuote, useCreateBooking, useServiceSlots } from "@/hooks/use-services";
import { TIME_WINDOWS } from "@/types/services";
import type { BookingDraft, ServiceDetail } from "@/types/services";

/** Seven bookable days starting today, which is as far ahead as a slot grid stays useful. */
function nextDays(count = 7) {
  const today = new Date();
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() + i);
    return date.toISOString().slice(0, 10);
  });
}

const dayLabel = (iso: string) => {
  const date = new Date(`${iso}T00:00:00`);
  const today = new Date().toISOString().slice(0, 10);
  if (iso === today) return "Today";
  return date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
};

const timeLabel = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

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
  const [day, setDay] = useState<string | null>(null);
  const [startAt, setStartAt] = useState<string | null>(null);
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

  const draft: BookingDraft = useMemo(
    () => ({
      packageId,
      addons: Object.entries(addonQty)
        .filter(([, qty]) => qty > 0)
        .map(([addonId, quantity]) => ({ addonId, quantity })),
      startAt,
      locationAddress: address.trim() || null,
      customerNote: note.trim() || null,
      // The day the customer picked is their answer to "when?", and on a
      // by-request listing it is the only one there is -- `startAt` stays
      // null because no slot was ever offered.
      preferredDate: !needsSlot ? day : null,
      preferredTimeWindow: !needsSlot && day ? timeWindow : null,
    }),
    [packageId, addonQty, startAt, address, note, day, timeWindow, needsSlot],
  );

  const quote = useBookingQuote(service.id, draft);
  // Only ask for slots when the service can have them. A by-request listing
  // with no appointment length has nothing to offer and the empty answer
  // was being read as a full diary.
  const slots = useServiceSlots(service.id, canOfferSlots ? day : null, { packageId });

  const onBook = async () => {
    if (!session) {
      router.push(`/login?next=/services/${service.id}`);
      return;
    }
    if (needsPackage && !packageChosen) {
      toast.error("Choose a package to continue.");
      return;
    }
    if (needsSlot && !startAt) {
      toast.error("Pick a time for your booking.");
      return;
    }
    if (!needsSlot && !day) {
      toast.error("Pick the day you'd like it done.");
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
        toast.success(`Request sent. ${service.title} will confirm.`);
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
          {service.packages.length > 1 && (
            <button
              type="button"
              onClick={() => onPackageChange(null)}
              className="press mt-2 text-xs font-medium text-accent hover:underline"
            >
              Change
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
                  className={cn(inputClass, "h-9 w-16 text-center")}
                />
              </div>
            ))}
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
              What time suits you? {service.title} confirms the exact time.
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

      <label className="mb-4 block">
        <span className="mb-1.5 block text-sm font-semibold">Where</span>
        <input
          className={inputClass}
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          maxLength={500}
          placeholder="Street or landmark"
        />
      </label>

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
            {quote.isPending && <p className="text-xs text-muted">Pricing this…</p>}
            <p className="pt-1 text-xs text-muted">
              An estimate — the final amount is confirmed when the booking is created.
            </p>
          </dl>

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
                      Once {service.title} accepts, you pay{" "}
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
          disabled={busy || !priceReady}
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
