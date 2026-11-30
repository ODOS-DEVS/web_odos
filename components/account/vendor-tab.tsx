"use client";

import Link from "next/link";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Layers, MapPin, Store, Wrench } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/field";
import { TogglePill } from "@/components/ui/toggle-pill";
import { useSession } from "@/hooks/use-auth";
import { useQueryParam } from "@/hooks/use-query-param";
import { RegionCitySelect } from "@/components/ui/region-city-select";
import { cn } from "@/libs/cn";
import { useMarkets } from "@/hooks/use-catalog";
import { useApplyAsVendor } from "@/hooks/use-vendor-application";
import type { BusinessOffering } from "@/services/vendor.service";

/**
 * A Ghana Card number is printed on the card as `GHA-123456789-0`: the fixed `GHA` prefix, nine
 * digits, then a single check digit.
 *
 * The field formats as it is typed rather than validating after the fact, so the value in the box
 * is always the format the card shows. Only the ten digits are ever taken from the input — the
 * prefix and both hyphens are supplied here — which means a paste of `GHA-123456789-0`,
 * `GHA 123456789 0` or a bare `1234567890` all land on the same stored value.
 */
const GHANA_CARD_DIGITS = 10;

const ghanaCardDigits = (value: string) => value.replace(/[^0-9]/g, "").slice(0, GHANA_CARD_DIGITS);

/** `""` until a digit is typed, so an untouched field shows its placeholder rather than a bare `GHA-`. */
const formatGhanaCard = (value: string): string => {
  const digits = ghanaCardDigits(value);
  if (!digits) return "";
  if (digits.length <= 9) return `GHA-${digits}`;
  return `GHA-${digits.slice(0, 9)}-${digits.slice(9)}`;
};

const isCompleteGhanaCard = (value: string) => ghanaCardDigits(value).length === GHANA_CARD_DIGITS;

/**
 * The three ways to trade on ODOS, in the applicant's words.
 *
 * `offerings` is the API's own vocabulary and is sent verbatim, so there is no
 * mapping to drift. "Both" is a union rather than a third kind of business,
 * which is why a salon selling products and doing hair is one account and one
 * store rather than two.
 */
const BUSINESS_TYPES = [
  {
    id: "products",
    offerings: ["products"] as BusinessOffering[],
    icon: Store,
    label: "Sell products",
    description: "I sell physical or digital products through an ODOS store.",
    examples: "Fashion, electronics, furniture, beauty products, groceries",
  },
  {
    id: "services",
    offerings: ["services"] as BusinessOffering[],
    icon: Wrench,
    label: "Offer services",
    description: "Customers find, contact and book me for work I do.",
    examples: "Electricians, plumbers, photographers, tailors, tutors, caterers",
  },
  {
    id: "both",
    offerings: ["products", "services"] as BusinessOffering[],
    icon: Layers,
    label: "Both",
    description: "I sell products and offer services from the same business.",
    examples: "A salon selling products and styling hair; a shop that also repairs",
  },
] as const;

const BUSINESS_CATEGORIES = [
  "Fashion & Accessories",
  "Beauty & Personal Care",
  "Electronics",
  "Home & Living",
  "Food & Grocery",
  "Sports & Fitness",
  "Kids & Family",
  "General Merchandising",
] as const;

type ApplicationStatus = "none" | "pending" | "approved" | "rejected";

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  none: "Not Applied",
  pending: "Pending review",
  approved: "Approved",
  rejected: "Rejected",
};

const STATUS_TONE: Record<ApplicationStatus, BadgeTone> = {
  none: "accent",
  pending: "warning",
  approved: "success",
  rejected: "danger",
};

function UploadSlot({
  label,
  buttonLabel,
  preview,
  onPick,
}: {
  label: string;
  buttonLabel: string;
  preview: string | null;
  onPick: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onPick(file);
    event.target.value = "";
  };

  return (
    <div>
      <p className="mb-2 text-sm font-medium">{label}</p>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="press block aspect-square w-full overflow-hidden rounded-xl bg-surface-muted bg-cover bg-center"
        style={preview ? { backgroundImage: `url(${preview})` } : undefined}
        aria-label={buttonLabel}
      />
      <input ref={inputRef} type="file" accept="image/*" onChange={onChange} className="sr-only" />
      <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} className="mt-2 w-full">
        {buttonLabel}
      </Button>
    </div>
  );
}

function VendorApplicationForm({ onClose, onSubmitted }: { onClose: () => void; onSubmitted: () => void }) {
  const submit = useApplyAsVendor();
  const markets = useMarkets();

  const [offerings, setOfferings] = useState<BusinessOffering[]>(["products"]);
  const [businessName, setBusinessName] = useState("");
  const [businessCategory, setBusinessCategory] = useState<(typeof BUSINESS_CATEGORIES)[number] | null>(null);
  const [businessDescription, setBusinessDescription] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");

  const [storeName, setStoreName] = useState("");
  const [storeDescription, setStoreDescription] = useState("");
  const [region, setRegion] = useState("Greater Accra");
  const [city, setCity] = useState("");

  // The one identity detail ODOS verifies a vendor against. Held in the printed format.
  const [ghanaCardNumber, setGhanaCardNumber] = useState("");

  const [locationInput, setLocationInput] = useState("");
  const [preferredMarket, setPreferredMarket] = useState<string | null>(null);

  const [logo, setLogo] = useState<{ file: File; preview: string } | null>(null);
  const [banner, setBanner] = useState<{ file: File; preview: string } | null>(null);
  const [shopPhoto, setShopPhoto] = useState<{ file: File; preview: string } | null>(null);

  /** Reads a data URL for the preview while keeping the original file for the upload. */
  const pickImage = (setter: (value: { file: File; preview: string }) => void) => (file: File) => {
    const reader = new FileReader();
    reader.onload = () => setter({ file, preview: reader.result as string });
    reader.readAsDataURL(file);
  };

  const canSubmit =
    businessName.trim() &&
    businessCategory &&
    businessDescription.trim() &&
    phoneNumber.trim() &&
    storeName.trim() &&
    storeDescription.trim() &&
    city.trim() &&
    isCompleteGhanaCard(ghanaCardNumber) &&
    locationInput.trim() &&
    preferredMarket;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;
    submit.mutate(
      {
        offerings,
        businessName,
        businessCategory,
        businessDescription,
        phoneNumber,
        region,
        city,
        storeName,
        storeDescription,
        storeLocation: locationInput,
        marketId: preferredMarket,
        ghanaCardNumber,
        logo: logo?.file ?? null,
        banner: banner?.file ?? null,
        shopPhoto: shopPhoto?.file ?? null,
      },
      {
        onSuccess: () => {
          toast.success("Vendor application submitted — we'll email you once it's reviewed.");
          onSubmitted();
        },
        onError: (error) =>
          toast.error(error instanceof Error ? error.message : "We couldn't submit your application. Please try again."),
      },
    );
  };

  return (
    <form onSubmit={onSubmit} className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="press mt-0.5 grid size-7 shrink-0 place-items-center rounded-full hover:bg-surface-muted"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <div>
            <h2 className="text-lg font-semibold tracking-normal">Become a Vendor</h2>
            <p className="mt-1 text-sm text-muted">
              Submit your business and store details once. Customers keep the same account, and approved vendors unlock
              store management in the same app.
            </p>
          </div>
        </div>
        <Badge tone="accent" className="shrink-0">
          Not Applied
        </Badge>
      </div>

      {/* First, because it decides what the rest of the form should ask for.
          Until now every application was product-shaped, so a plumber had to
          register as a shop and was approved into one. */}
      <div className="mt-6">
        <h3 className="text-sm font-semibold">What do you want to do on ODOS?</h3>
        <p className="mt-1 text-sm text-muted">
          This decides how customers find and engage you. You can add the other one later.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {BUSINESS_TYPES.map((type) => {
            const selected =
              offerings.length === type.offerings.length &&
              type.offerings.every((value) => offerings.includes(value));
            return (
              <button
                key={type.id}
                type="button"
                onClick={() => setOfferings([...type.offerings])}
                aria-pressed={selected}
                className={cn(
                  "press rounded-2xl border p-4 text-left transition-colors",
                  selected ? "border-accent bg-accent-soft" : "border-line hover:border-foreground/40",
                )}
              >
                <type.icon
                  className={cn("size-5", selected ? "text-accent" : "text-muted")}
                  aria-hidden
                />
                <p className="mt-2 text-sm font-semibold">{type.label}</p>
                <p className="mt-1 text-xs leading-5 text-muted">{type.description}</p>
                <p className="mt-2 text-[11px] leading-4 text-muted">{type.examples}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 space-y-5">
        <h3 className="text-sm font-semibold">Business information</h3>
        <Field
          id="businessName"
          label="Business Name *"
          placeholder="eg. Irma Fashion House"
          required
          value={businessName}
          onChange={(e) => setBusinessName(e.target.value)}
        />
        <div>
          <p className="mb-1.5 text-sm font-medium">Business Category *</p>
          <div className="flex flex-wrap gap-2">
            {BUSINESS_CATEGORIES.map((category) => (
              <TogglePill key={category} selected={businessCategory === category} onClick={() => setBusinessCategory(category)}>
                {category}
              </TogglePill>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="businessDescription" className="mb-1.5 block text-sm font-medium">
            Business Description *
          </label>
          <textarea
            id="businessDescription"
            rows={3}
            required
            placeholder="Tell ODOS what you sell and how your business operates."
            value={businessDescription}
            onChange={(e) => setBusinessDescription(e.target.value)}
            className={cn(inputClass, "h-auto min-h-24 resize-none py-3")}
          />
        </div>
        <Field
          id="businessPhone"
          label="Phone Number *"
          type="tel"
          placeholder="eg. 0241234568"
          required
          value={phoneNumber}
          onChange={(e) => setPhoneNumber(e.target.value)}
        />
      </div>

      <div className="mt-8 space-y-5 border-t border-line pt-6">
        <h3 className="text-sm font-semibold">Store setup</h3>
        <Field
          id="storeName"
          label="Store Name *"
          placeholder="eg. The name customers will see"
          required
          value={storeName}
          onChange={(e) => setStoreName(e.target.value)}
        />
        <div>
          <label htmlFor="storeDescription" className="mb-1.5 block text-sm font-medium">
            Store Description *
          </label>
          <textarea
            id="storeDescription"
            rows={3}
            required
            placeholder="eg. Optional short summary"
            value={storeDescription}
            onChange={(e) => setStoreDescription(e.target.value)}
            className={cn(inputClass, "h-auto min-h-24 resize-none py-3")}
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <RegionCitySelect
            idPrefix="vendor"
            required
            cityLabel="City"
            region={region}
            city={city}
            onRegionChange={setRegion}
            onCityChange={setCity}
          />
        </div>
      </div>

      <div className="mt-8 space-y-4 border-t border-line pt-6">
        <div>
          <h3 className="text-sm font-semibold">Verification</h3>
          <p className="mt-0.5 text-xs text-muted">
            Only the ODOS verification team sees this. It is never shown on your storefront, and we never
            ask for a photo of your card.
          </p>
        </div>
        <Field
          id="ghanaCardNumber"
          label="Ghana Card number *"
          placeholder="GHA-123456789-0"
          hint={<span className="text-muted">as printed on your card</span>}
          inputMode="numeric"
          autoComplete="off"
          required
          value={ghanaCardNumber}
          onChange={(e) => setGhanaCardNumber(formatGhanaCard(e.target.value))}
          error={
            ghanaCardNumber && !isCompleteGhanaCard(ghanaCardNumber)
              ? "A Ghana Card number has ten digits, like GHA-123456789-0."
              : undefined
          }
        />
      </div>

      <div className="mt-8 space-y-4 border-t border-line pt-6">
        <div>
          <h3 className="text-sm font-semibold">Where is your store</h3>
          <p className="mt-0.5 text-xs text-muted">
            Pinpoint your GhanaPost GPS (eg. GA-143-2301), describe the landmark, or use the buttons below — you never need
            to enter map pins, ODOS handles that for you.
          </p>
        </div>
        <Field
          id="location"
          label="GhanaPost GPS or Landmark *"
          placeholder="eg. GA-143-2301 or Accra Mall (King Road)"
          required
          value={locationInput}
          onChange={(e) => setLocationInput(e.target.value)}
        />
        <Button type="button" variant="accent" size="lg" className="w-full" onClick={() => toast("Finding your location on the map…")}>
          Find on map
        </Button>
        <Button type="button" variant="outline" size="lg" className="w-full" onClick={() => toast("Using your current location…")}>
          I&apos;m at my store
        </Button>
        <div className="grid aspect-video place-items-center rounded-xl bg-surface-muted">
          <div className="flex flex-col items-center gap-1.5 text-muted">
            <MapPin className="size-6" aria-hidden />
            <span className="text-xs">Map preview</span>
          </div>
        </div>
        <p className="text-center text-xs text-muted">
          Tip: if &quot;Find on map&quot; marks your GPS code, stand at your shop and tap &quot;I&apos;m at my store&quot;.
        </p>
      </div>

      <div className="mt-8 border-t border-line pt-6">
        <p className="mb-2 text-sm font-medium">Preferred Market *</p>
        <div className="flex flex-wrap gap-2">
          {(markets.data ?? []).map((market) => (
            <TogglePill key={market.id} selected={preferredMarket === market.id} onClick={() => setPreferredMarket(market.id)}>
              {market.name}
            </TogglePill>
          ))}
        </div>
      </div>

      <div className="mt-8 border-t border-line pt-6">
        <h3 className="text-sm font-semibold">Store visuals</h3>
        <p className="mt-0.5 text-xs text-muted">Upload a clean store logo and banner so your storefront feels trustworthy from day one.</p>
        <div className="mt-4 grid grid-cols-3 gap-3">
          <UploadSlot label="Store logo" buttonLabel="Upload logo" preview={logo?.preview ?? null} onPick={pickImage(setLogo)} />
          <UploadSlot label="Store Banner" buttonLabel="Upload Banner" preview={banner?.preview ?? null} onPick={pickImage(setBanner)} />
          <UploadSlot
            label="Store Phone"
            buttonLabel="Upload Shop Photo"
            preview={shopPhoto?.preview ?? null}
            onPick={pickImage(setShopPhoto)}
          />
        </div>
      </div>

      <Button type="submit" variant="accent" size="lg" className="mt-8 w-full" disabled={!canSubmit || submit.isPending}>
        {submit.isPending ? "Submitting…" : "Submit Vendor Application"}
      </Button>
    </form>
  );
}

export function VendorTab() {
  const user = useSession()?.user;
  const [submitted, setSubmitted] = useState(false);

  // Kept in the URL (like the outer account tab) so a refresh or shared link doesn't drop the open form.
  const [applyParam, setApplyParam] = useQueryParam("apply");
  const applying = applyParam === "1";
  const setApplying = (next: boolean) => setApplyParam(next ? "1" : null);

  const baseStatus: ApplicationStatus = user?.vendor_status === "pending" || user?.vendor_status === "under_review"
    ? "pending"
    : user?.vendor_status === "approved"
      ? "approved"
      : user?.vendor_status === "rejected"
        ? "rejected"
        : "none";
  const status: ApplicationStatus = submitted ? "pending" : baseStatus;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-accent/40 bg-accent-soft text-accent">
          <Store className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Become a Vendor</p>
          <p className="mt-0.5 text-sm text-muted">Apply once and manage your store from the same ODOS account after approval.</p>
        </div>
        {status === "none" && (
          <button
            type="button"
            onClick={() => setApplying(true)}
            className="press flex shrink-0 items-center gap-1 rounded-full border border-line px-4 py-2 text-sm font-medium hover:border-foreground"
          >
            Apply
            <ChevronRight className="size-4" aria-hidden />
          </button>
        )}
        {status === "approved" && (
          <Link
            href="/seller"
            className="press flex shrink-0 items-center gap-1 rounded-full border border-line px-4 py-2 text-sm font-medium hover:border-foreground"
          >
            Seller Center
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        )}
        {status === "pending" || status === "rejected" ? (
          <Badge tone={STATUS_TONE[status]} className="shrink-0">
            {STATUS_LABEL[status]}
          </Badge>
        ) : null}
      </div>

      {applying && (
        <VendorApplicationForm
          onClose={() => setApplying(false)}
          onSubmitted={() => {
            setSubmitted(true);
            setApplying(false);
          }}
        />
      )}
    </div>
  );
}
