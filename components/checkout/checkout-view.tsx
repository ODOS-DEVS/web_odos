"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { AlertTriangle, Lock, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import type { DeliverySpeed } from "@/types/delivery";
import { RequireLogin } from "@/components/auth/require-login";
import { OrderSummary } from "@/components/cart/order-summary";
import { useBelowViewport } from "@/components/cart/use-below-viewport";
import { PinPicker } from "@/components/delivery/pin-picker";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { useSession } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { rememberPendingPayment } from "@/libs/pending-payment";
import { rememberPaymentWindow } from "@/libs/payment-window";
import { RegionCitySelect } from "@/components/ui/region-city-select";
import { lineUnitPrice } from "@/libs/cart";
import { toOrderItems } from "@/libs/checkout";
import { paymentUnavailableReason, preselectPaymentMethod } from "@/libs/payment-choice";
import { describeCheckoutProblem, type CheckoutProblem } from "@/libs/checkout-errors";
import { cn } from "@/libs/cn";
import type { MapPin } from "@/libs/map-pin";
import { formatMoney, titleFromSlugLike } from "@/libs/format";
import { useDeliveryQuote } from "@/hooks/use-delivery-quote";
import { useAddresses } from "@/hooks/use-addresses";
import { usePhoneVerification } from "@/hooks/use-phone-verification";
import { useCheckout, useWalletCheckout } from "@/hooks/use-orders";
import { useWallet } from "@/hooks/use-wallet";
import { usePaymentOptions } from "@/hooks/use-payment-options";
import { ApiError } from "@/services/http";
import type { VoucherPreview } from "@/services/vouchers.service";
import { ChoiceCard } from "./choice-card";
import { PaymentMethodPicker } from "./payment-method-picker";
import { VoucherCard } from "./voucher-card";

/**
 * One stage of checkout. The numbers are a real sequence (address, then
 * speed, then payment), so they stay; the box around each stage does not --
 * a rule between stages reads calmer than three stacked cards.
 */
function Step({ number, title, description, children }: { number: number; title: string; description?: string; children: ReactNode }) {
  const id = `checkout-step-${number}`;
  return (
    <section aria-labelledby={id} className="border-t border-line pt-7 pb-9 first:border-t-0 first:pt-0">
      <div className="flex items-baseline gap-3">
        <span className="grid size-6 shrink-0 translate-y-[-1px] place-items-center rounded-full border border-line text-xs font-semibold text-muted tabular-nums" aria-hidden>
          {number}
        </span>
        <div className="min-w-0">
          <h2 id={id} className="text-lg font-semibold tracking-tight">
            {title}
          </h2>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
      </div>
      <div className="mt-5 sm:pl-9">{children}</div>
    </section>
  );
}

function CheckoutForm() {
  const user = useSession()?.user;
  const { ready, lines, subtotal, count, clear, setQuantity, remove } = useCart();
  /** A line (or voucher) the API refused at checkout, shown in place with its fix. */
  const [problem, setProblem] = useState<CheckoutProblem | null>(null);
  const checkout = useCheckout();
  const walletCheckout = useWalletCheckout();
  const { balance: walletBalance, ready: walletReady } = useWallet();
  const { addresses, add: saveAddressToAccount } = useAddresses();
  const router = useRouter();

  const [name, setName] = useState(user?.full_name ?? "");
  const [phone, setPhone] = useState(user?.phone_number ?? "");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState(user?.city ?? "");
  const [region, setRegion] = useState<string>(user?.region ?? "Greater Accra");
  const [notes, setNotes] = useState("");
  // A typed address is kept on the account unless the shopper says otherwise,
  // so the next checkout offers it instead of asking again (STG-6).
  const [keepAddress, setKeepAddress] = useState(true);
  // The API saves an address only against a phone verified by SMS, so the
  // checkbox is only offered for one; otherwise it said "saved" and quietly
  // did nothing (STG-6).
  const { isVerified: phoneCanSave } = usePhoneVerification(phone, { linkToProfile: false });

  /**
   * Which saved address to deliver to — the one picked here, else the account default. `"new"`
   * means the shopper is typing a one-off address, so the fields below are theirs to fill.
   */
  const [addressChoice, setAddressChoice] = useState<string | null>(null);
  const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0];
  const selectedAddress =
    addressChoice === "new" ? undefined : (addresses.find((a) => a.id === addressChoice) ?? defaultAddress);

  // The form mirrors whichever saved address is selected; typing is only possible under "new".
  const usingSaved = Boolean(selectedAddress);
  const fullName = usingSaved ? selectedAddress!.fullName : name;
  const phoneNumber = usingSaved ? selectedAddress!.phone : phone;
  const streetLine = usingSaved ? selectedAddress!.street : street;
  const cityName = usingSaved ? selectedAddress!.city : city;
  const regionName = usingSaved ? selectedAddress!.region : region;

  // Kept per address, so a pin dropped for one is never sent with another.
  const [pins, setPins] = useState<Record<string, MapPin | null>>({});
  const pinKey = selectedAddress?.id ?? "new";
  const savedPin: MapPin | null =
    selectedAddress?.latitude != null && selectedAddress.longitude != null
      ? { latitude: selectedAddress.latitude, longitude: selectedAddress.longitude }
      : null;
  const pin = pins[pinKey] ?? savedPin;

  const [method, setMethod] = useState<DeliverySpeed>("economy");
  const [appliedVoucher, setAppliedVoucher] = useState<VoucherPreview | null>(null);
  const paymentOptions = usePaymentOptions();
  const [paymentMethodId, setPaymentMethodId] = useState<string | null>(null);

  // Region (not city) drives pricing, so typing a city doesn't fire a new quote per keystroke.
  const quote = useDeliveryQuote({
    subtotal,
    method,
    region: regionName,
    items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity, unitPrice: lineUnitPrice(l) })),
  });
  // Phones: the summary (and its Pay button) comes after all three steps. A
  // sticky bar keeps the total and Pay in reach until the summary is on screen.
  const [summaryRef, summaryBelow] = useBelowViewport<HTMLDivElement>([ready, lines.length]);

  if (!ready) return <div className="h-96 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />;

  if (lines.length === 0 && !checkout.isPending && !checkout.isSuccess) {
    return (
      <EmptyState
        icon={<ShoppingBag className="size-10 text-muted" aria-hidden />}
        title="Nothing to check out"
        description="Add something to your cart first."
        className="py-24"
        action={<ButtonLink href="/products">Browse products</ButtonLink>}
      />
    );
  }

  const shipping = quote.data?.shippingAmount ?? null;
  const discount = appliedVoucher?.discount_amount ?? 0;
  const rawTotal = subtotal + (shipping ?? 0);
  const total = Math.max(0, rawTotal - discount);
  const options = quote.data?.options.filter((o) => o.available) ?? [];
  /**
   * Same-day promises today, and at 2am it was still promising today.
   *
   * The quote has carried `same_day_cutoff_passed` all along and nothing read
   * it. Said out loud rather than silently dropping the option: a shopper who
   * came for same-day should learn why it is gone, not wonder whether the shop
   * stopped offering it.
   */
  const sameDayClosed = quote.data?.sameDayCutoffPassed ?? false;

  // Until the shopper picks one, preselect a method that can actually pay this
  // total — never an empty wallet (INT-006). The wallet stays in the list with
  // its balance and the reason it can't be used.
  const paymentContext = { total, walletBalance, walletReady };
  const pickerOptions = paymentOptions.map((m) => ({
    ...m,
    unavailableReason: paymentUnavailableReason(m, paymentContext, formatMoney),
  }));
  const paymentMethod =
    pickerOptions.find((m) => m.id === paymentMethodId) ?? preselectPaymentMethod(pickerOptions, paymentContext)!;

  const payingFromWallet = paymentMethod?.kind === "wallet";
  const shortOnWallet = payingFromWallet && walletReady && walletBalance < total;
  const placing = checkout.isPending || walletCheckout.isPending;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Never a dead click: say why rather than returning silently.
    if (shipping === null) {
      toast.error("We're still pricing delivery. Give it a moment and try again.");
      return;
    }

    if (!usingSaved && keepAddress && phoneCanSave) {
      const already = addresses.some(
        (a) =>
          a.street.trim().toLowerCase() === streetLine.trim().toLowerCase() &&
          a.city.trim().toLowerCase() === cityName.trim().toLowerCase(),
      );
      if (!already) {
        // Not awaited: the order must not wait on, or fail because of, a convenience.
        saveAddressToAccount({
          label: cityName.trim(),
          fullName: fullName.trim(),
          phone: phoneNumber.trim(),
          street: streetLine.trim(),
          city: cityName.trim(),
          region: regionName,
          latitude: pin?.latitude ?? null,
          longitude: pin?.longitude ?? null,
          isDefault: addresses.length === 0,
        }, {
          onError: () => toast.error("Your order went through, but we couldn't save that address. Add it from Account, then Addresses."),
        });
      }
    }

    const order = {
      source: "cart" as const,
      items: toOrderItems(lines),
      subtotal_amount: subtotal,
      shipping_amount: shipping,
      delivery_method: method,
      discount_amount: discount,
      total_amount: total,
      voucher_code: appliedVoucher?.code ?? null,
      address_full_name: fullName.trim(),
      address_phone: phoneNumber.trim(),
      address_street: streetLine.trim(),
      address_city: cityName.trim(),
      address_region: regionName,
      address_latitude: pin?.latitude ?? null,
      address_longitude: pin?.longitude ?? null,
      delivery_instructions: notes.trim() || null,
      // `payment_type` is free text on the API (≤30 chars).
      payment_type: paymentMethod.kind,
      payment_label: paymentMethod.label,
    };

    setProblem(null);
    const failed = (error: unknown) => {
      // A refusal about a line or the voucher (stock taken at checkout, a
      // per-customer flash limit, a voucher at its limit) is shown next to the
      // Pay button with the fix, not as a toast that vanishes.
      if (error instanceof ApiError && (error.status === 400 || error.status === 409)) {
        setProblem(describeCheckoutProblem(error.message, lines));
        // Pay may have been pressed on the phone's sticky bar, far from where
        // the problem is shown. Bring it (and its fix) on screen.
        requestAnimationFrame(() =>
          summaryRef.current?.scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
            block: "end",
          }),
        );
        return;
      }
      toast.error(error instanceof ApiError ? error.message : "We couldn’t start your payment. Please try again.");
    };

    // Paying from the wallet settles server-side straight away — there is no hosted page to send
    // the shopper to, so the order is final on return and the cart can be emptied here.
    if (paymentMethod.kind === "wallet") {
      walletCheckout.mutate(order, {
        onSuccess: ({ order: placed, message }) => {
          clear();
          toast.success(message || "Order placed");
          // The result screen, not the order page. Jumping straight to the
          // order showed a receipt for something the shopper never watched
          // happen -- "all I see is I have bought it". There it sees the same
          // chain as a card payment, with the seller's step still open.
          router.push(`/checkout/success?order=${encodeURIComponent(placed.id)}`);
        },
        onError: failed,
      });
      return;
    }

    // Opened now, while we are still inside the click, because a popup asked for
    // later -- once the checkout call comes back -- is blocked as unrequested.
    // It starts blank and is pointed at the provider when we have the URL.
    const payWindow = window.open("", "_blank");
    // Handed to the result screen so it can close this tab the moment the
    // charge is confirmed, the way the app's payment sheet dismisses itself.
    rememberPaymentWindow(payWindow);

    checkout.mutate(
      {
        ...order,
        // The address the provider returns the shopper to. The backend appends
        // this payment's reference before handing it to KutanaPay, so the
        // landing page knows exactly what to confirm rather than inferring it
        // from this browser's storage — which is what breaks when someone
        // starts on a laptop and approves the charge on their phone.
        callback_url: `${window.location.origin}/payment/return`,
        cancel_url: `${window.location.origin}/checkout`,
      },
      {
        onSuccess: (session) => {
          // Noted before either navigation, so an outstanding payment can be
          // picked back up even if this tab goes away.
          rememberPendingPayment(session.reference, "order");
          const result = `/checkout/success?reference=${encodeURIComponent(session.reference)}`;

          if (payWindow && !payWindow.closed) {
            // They pay next door; this tab waits on the result page and settles
            // itself the moment the charge lands. Nobody has to find their way
            // back to the site, which with KutanaPay they otherwise could not.
            payWindow.location.replace(session.authorization_url);
            router.push(result);
            return;
          }

          // Popup blocked. Hand the whole tab over, and let the stash bring
          // them to the result page whenever they next open the site.
          window.location.assign(session.authorization_url);
        },
        onError: (error) => {
          payWindow?.close();
          rememberPaymentWindow(null);
          failed(error);
        },
      },
    );
  };

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 items-start gap-6 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0">
        <Step number={1} title="Delivery address">
          {addresses.length > 0 && (
            <div className="mb-5 space-y-2.5">
              {addresses.map((address) => (
                <ChoiceCard
                  key={address.id}
                  name="address"
                  value={address.id}
                  checked={selectedAddress?.id === address.id}
                  onChange={setAddressChoice}
                  title={
                    <span className="flex items-center gap-2">
                      {address.label}
                      {address.isDefault && (
                        <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted">Default</span>
                      )}
                    </span>
                  }
                  description={
                    <>
                      <span className="block">{address.fullName}</span>
                      <span className="block">
                        {address.street}, {address.city}, {address.region}
                      </span>
                    </>
                  }
                />
              ))}
              <ChoiceCard
                name="address"
                value="new"
                checked={addressChoice === "new"}
                onChange={setAddressChoice}
                title="Deliver somewhere else"
                description="Use a one-off address for this order"
              />
            </div>
          )}

          {/* Rendered, not CSS-hidden: a `required` field inside a hidden block is invalid and
              unfocusable, which makes the browser refuse to submit the form and do nothing at all. */}
          {!usingSaved && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field id="name" label="Full name" autoComplete="name" autoCapitalize="words" enterKeyHint="next" required value={name} onChange={(e) => setName(e.target.value)} className="sm:col-span-2" />
              <Field id="phone" label="Phone number" type="tel" inputMode="tel" autoComplete="tel" enterKeyHint="next" placeholder="024 123 4567" required value={phone} onChange={(e) => setPhone(e.target.value)} />
              <Field id="street" label="Street address" autoComplete="address-line1" enterKeyHint="next" required value={street} onChange={(e) => setStreet(e.target.value)} className="sm:col-span-2" />
              <RegionCitySelect
                idPrefix="checkout"
                required
                cityLabel="City or town"
                region={region}
                city={city}
                onRegionChange={setRegion}
                onCityChange={setCity}
              />
              {phoneCanSave ? (
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-muted sm:col-span-2">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-[var(--accent)]"
                    checked={keepAddress}
                    onChange={(e) => setKeepAddress(e.target.checked)}
                  />
                  Save this address for next time
                </label>
              ) : (
                <p className="text-sm text-muted sm:col-span-2">
                  To save addresses for next time, verify this phone number in{" "}
                  <Link href="/account?tab=address" className="underline underline-offset-2">
                    your account&apos;s addresses
                  </Link>
                  .
                </p>
              )}
            </div>
          )}

          <div className={cn("border-line pb-6", usingSaved ? "mb-6 border-b" : "my-6 border-y pt-6")}>
            <PinPicker
              key={pinKey}
              value={pin}
              onChange={(next) => setPins((all) => ({ ...all, [pinKey]: next }))}
              region={regionName}
              removable={!savedPin}
            />
          </div>

          {/* Always available: delivery notes belong to this order, not to the saved address. */}
          <Field
            id="notes"
            label="Delivery notes"
            hint="Optional"
            placeholder="Landmark, gate code, leave with security…"
            autoComplete="off"
            enterKeyHint="done"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Step>

        <Step
          number={2}
          title="Delivery speed"
          description="Each vendor delivers their own package. The speed you choose applies to the whole order."
        >
          {quote.isPending || (quote.isFetching && !quote.data) ? (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2" aria-busy="true">
              {[0, 1].map((i) => (
                <div key={i} className="h-18 animate-pulse rounded-xl bg-surface-muted" />
              ))}
            </div>
          ) : quote.isError && !quote.data ? (
            <p role="alert" className="rounded-xl bg-danger-soft p-4 text-sm text-danger">
              We couldn’t price delivery. {quote.error instanceof ApiError ? quote.error.message : ""}{" "}
              <button type="button" onClick={() => quote.refetch()} className="font-medium underline underline-offset-2">
                Try again
              </button>
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {options.map((option) => (
                <ChoiceCard
                  key={option.id}
                  name="delivery"
                  value={option.id}
                  checked={method === option.id}
                  onChange={(next) => setMethod(next as DeliverySpeed)}
                  title={option.title}
                  description={
                    option.id === "same_day" && sameDayClosed
                      ? "Today’s cut-off has passed — this will arrive tomorrow"
                      : option.eta
                  }
                  trailing={option.amount === 0 ? <span className="text-success">Free</span> : formatMoney(option.amount)}
                />
              ))}
            </div>
          )}

          {quote.data && quote.data.packages.length > 0 && (
            <ul className="mt-5 space-y-2 text-sm">
              {quote.data.packages.map((pkg) => (
                <li key={pkg.storeId ?? pkg.storeName} className="flex justify-between gap-4">
                  <span className="min-w-0 truncate">
                      {/* The API sends the stored name, still slug-shaped for
                          some shops -- "Izzy_fits" was live on checkout. */}
                      {pkg.storeName ? titleFromSlugLike(pkg.storeName) : "Vendor"}
                    </span>
                  <span className="shrink-0 text-[13px] text-muted tabular-nums">{pkg.deliveryFee === 0 ? "Free delivery" : `${formatMoney(pkg.deliveryFee)} delivery`}</span>
                </li>
              ))}
            </ul>
          )}
        </Step>

        <Step number={3} title="Payment">
          <PaymentMethodPicker
            value={paymentMethod}
            options={pickerOptions}
            onChange={(method) => setPaymentMethodId(method.id)}
          />
        </Step>
      </div>

      <div ref={summaryRef} className="min-w-0 lg:sticky lg:top-40">
        <OrderSummary
          totals={{ items: subtotal, delivery: shipping, total: rawTotal, vendors: new Set(lines.map((l) => l.storeId)).size }}
          discount={discount}
          itemCount={count}
          lines={lines}
          voucher={
            <VoucherCard
              lines={lines}
              subtotal={subtotal}
              shipping={shipping}
              appliedVoucher={appliedVoucher}
              onApplyVoucher={setAppliedVoucher}
              onRemoveVoucher={() => setAppliedVoucher(null)}
            />
          }
        >
          <Button
            type="submit"
            size="lg"
            variant="accent"
            className="w-full"
            disabled={placing || shipping === null || shortOnWallet}
          >
            {placing
              ? payingFromWallet
                ? "Placing order…"
                : "Starting payment…"
              : `${payingFromWallet ? "Pay from wallet" : "Pay"} ${formatMoney(total)}`}
          </Button>
          {problem && (
            <div role="alert" className="mt-3 rounded-xl bg-danger-soft p-3 text-left text-sm">
              <p className="flex gap-2 text-foreground">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
                <span>{problem.message}</span>
              </p>
              <div className="mt-2 flex flex-wrap gap-2 pl-6">
                {problem.fix?.kind === "setQuantity" && problem.lineKey && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setQuantity(problem.lineKey!, (problem.fix as { quantity: number }).quantity);
                      setProblem(null);
                    }}
                  >
                    Change to {problem.fix.quantity}
                  </Button>
                )}
                {problem.fix?.kind === "remove" && problem.lineKey && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      remove(problem.lineKey!);
                      setProblem(null);
                    }}
                  >
                    Remove it from my order
                  </Button>
                )}
                {problem.fix?.kind === "removeVoucher" && appliedVoucher && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setAppliedVoucher(null);
                      setProblem(null);
                    }}
                  >
                    Remove the promo code
                  </Button>
                )}
                <Link href="/cart" className="inline-flex h-9 items-center text-sm font-medium underline underline-offset-2">
                  Review cart
                </Link>
              </div>
            </div>
          )}
          {shortOnWallet && (
            <p className="mt-2 text-center text-xs text-danger">
              Your wallet has {formatMoney(walletBalance)}. Top it up or choose another payment method.
            </p>
          )}
          <p className="mt-4 flex items-center justify-center gap-1.5 text-[13px] text-muted">
            <Lock className="size-3.5" aria-hidden />
            {payingFromWallet
              ? "Paid straight from your ODOS wallet balance."
              : "You’ll confirm the payment on the provider’s secure page."}
          </p>
          <p className="mt-1 text-center text-[13px] text-muted">
            Need to change something?{" "}
            <Link href="/cart" className="underline underline-offset-2 hover:text-foreground">
              Back to cart
            </Link>
          </p>
        </OrderSummary>
      </div>

      {/* Below lg: total and Pay in thumb reach. The tab bar and Help launcher
          are hidden on checkout, so this sits on the bottom edge. It submits
          the same form, and steps aside once the summary is on screen. */}
      <div
        className={cn(
          "fixed inset-x-0 bottom-0 z-30 border-t border-line bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl transition-transform duration-200 motion-reduce:transition-none lg:hidden no-print",
          summaryBelow ? "translate-y-0" : "pointer-events-none translate-y-full opacity-0",
        )}
        aria-hidden={!summaryBelow || undefined}
        inert={!summaryBelow || undefined}
      >
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
          <div className="min-w-0">
            <p className="text-[13px] text-muted">{discount > 0 ? "Total after discount" : "Total"}</p>
            <p className="truncate text-lg font-semibold tracking-tight tabular-nums">
              {shipping === null ? <span className="text-base font-normal text-muted">Pricing delivery…</span> : formatMoney(total)}
            </p>
          </div>
          <Button
            type="submit"
            size="lg"
            variant="accent"
            className="shrink-0"
            disabled={placing || shipping === null || shortOnWallet}
          >
            {placing ? (payingFromWallet ? "Placing order…" : "Starting payment…") : payingFromWallet ? "Pay from wallet" : "Pay now"}
          </Button>
        </div>
      </div>
    </form>
  );
}

export function CheckoutView() {
  return (
    <RequireLogin next="/checkout" message="Log in so we can place your order and let you track each vendor’s delivery.">
      <CheckoutForm />
    </RequireLogin>
  );
}
