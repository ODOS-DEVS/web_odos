"use client";

import { ApiError } from "@/services/http";
import Link from "next/link";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { ChevronLeft, FileUp, ImagePlus, Layers, Store, Wrench, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink, buttonStyles } from "@/components/ui/button";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/field";
import { TogglePill } from "@/components/ui/toggle-pill";
import { useSession } from "@/hooks/use-auth";
import { useServiceCategories } from "@/hooks/use-services";
import { normaliseVendorStatus, vendorStatusCopy, type VendorStatus } from "@/libs/vendor-status";
import { useQueryParam } from "@/hooks/use-query-param";
import { RegionCitySelect } from "@/components/ui/region-city-select";
import { cn } from "@/libs/cn";
import { useMarkets } from "@/hooks/use-catalog";
import { useMyVendorApplication, useApplyAsVendor } from "@/hooks/use-vendor-application";
import { ChipListInput } from "@/components/ui/chip-list-input";
import { BusinessCategorySelect } from "@/components/account/business-category-select";
import { ServiceCategoryPicker } from "@/components/account/service-category-picker";
import { LocationPicker, type PickedLocation } from "@/components/ui/location-picker";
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

/** What the input shows: the digits, with the check-digit hyphen once there is one. */
const visibleGhanaCardDigits = (value: string): string => {
  const digits = ghanaCardDigits(value);
  if (digits.length <= 9) return digits;
  return `${digits.slice(0, 9)}-${digits.slice(9)}`;
};

const isCompleteGhanaCard = (value: string) => ghanaCardDigits(value).length === GHANA_CARD_DIGITS;

/**
 * The ten digits of a Ghana Card, with the fixed parts already on screen.
 *
 * The field used to take the whole string and strip anything that was not a
 * digit. The placeholder read `GHA-123456789-0`, so people typed G, then H,
 * then A — and nothing appeared, because none of them are digits. The field
 * looked broken until you happened to press a number, and more than one person
 * reported it as dead.
 *
 * Now `GHA-` sits in the field as a label rather than something to type, the
 * middle hyphen appears on its own after nine digits, and the only thing anyone
 * enters is the number printed on the card. Paste still works: a pasted
 * `GHA-123456789-0` keeps its digits and drops the rest.
 */
function GhanaCardField({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const digits = ghanaCardDigits(value);
  const incomplete = digits.length > 0 && digits.length < GHANA_CARD_DIGITS;

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor="ghanaCardNumber" className="text-sm font-medium">
          Ghana Card number *
        </label>
        <span className="text-xs text-muted">as printed on your card</span>
      </div>

      <div
        className={cn(
          "flex h-12 w-full items-center rounded-lg border bg-surface transition-colors duration-150",
          "focus-within:border-foreground hover:border-foreground/40",
          incomplete ? "border-danger focus-within:border-danger" : "border-line",
        )}
      >
        <span className="select-none pl-4 pr-1 text-base text-muted tabular-nums sm:text-sm" aria-hidden>
          GHA-
        </span>
        <input
          id="ghanaCardNumber"
          name="ghanaCardNumber"
          inputMode="numeric"
          autoComplete="off"
          required
          // Nine digits, the hyphen, then the check digit — 11 characters on screen.
          maxLength={GHANA_CARD_DIGITS + 1}
          aria-invalid={incomplete ? true : undefined}
          aria-describedby={incomplete ? "ghanaCardNumber-error" : undefined}
          placeholder="123456789-0"
          className="h-full min-w-0 flex-1 bg-transparent pr-4 text-base tabular-nums outline-none placeholder:text-muted/70 sm:text-sm"
          value={visibleGhanaCardDigits(value)}
          onChange={(e) => onChange(formatGhanaCard(e.target.value))}
        />
      </div>

      {incomplete && (
        <p id="ghanaCardNumber-error" role="alert" className="mt-1.5 text-xs text-danger">
          {GHANA_CARD_DIGITS - digits.length} more{" "}
          {GHANA_CARD_DIGITS - digits.length === 1 ? "digit" : "digits"} to go — a Ghana Card
          number has ten.
        </p>
      )}
    </div>
  );
}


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

/**
 * Where the work happens. Mirrors `LOCATION_MODES` in the backend's
 * `app/models/service.py` — the API rejects anything outside this set, and a
 * listing created later inherits terms the booking flow already understands.
 */
const LOCATION_MODES = [
  { value: "customer", label: "I travel to the customer", hint: "Plumbing, cleaning, repairs at their place" },
  { value: "provider", label: "They come to me", hint: "A salon, a studio, a workshop" },
  { value: "remote", label: "Online", hint: "Tutoring, design, consulting" },
  { value: "agreed", label: "We agree each time", hint: "Depends on the job" },
] as const;

/** Mirrors the caps the API enforces, so the form cannot offer more than it can send. */
const MAX_SERVICE_CATEGORIES = 5;
const MAX_SERVICE_AREAS = 20;
const MAX_QUALIFICATIONS = 10;
const MAX_PORTFOLIO_IMAGES = 6;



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
      <p className="mb-2 text-sm font-medium break-words">{label}</p>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="press block aspect-square w-full overflow-hidden rounded-xl bg-surface-muted bg-cover bg-center"
        style={preview ? { backgroundImage: `url(${preview})` } : undefined}
        // The button underneath does the same thing and carries the label, so
        // keyboard and screen-reader users meet it once rather than twice.
        tabIndex={-1}
        aria-hidden
      />
      <input ref={inputRef} type="file" accept="image/*" onChange={onChange} className="sr-only" tabIndex={-1} aria-hidden />
      <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} className="mt-2 h-auto min-h-9 w-full px-2 py-2 whitespace-normal pointer-coarse:min-h-11">
        {buttonLabel}
      </Button>
    </div>
  );
}

/**
 * Photographs of finished work — what a provider has instead of a shop front.
 *
 * Several at once, because one photo of a finished job proves very little and
 * the verification team is looking at these to decide whether someone does the
 * work they say they do.
 */
function PortfolioPicker({
  files,
  onChange,
  max,
}: {
  files: { file: File; preview: string }[];
  onChange: (next: { file: File; preview: string }[]) => void;
  max: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const full = files.length >= max;

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []).slice(0, max - files.length);
    event.target.value = "";
    if (!picked.length) return;

    // Read them all before setting state once: appending per file would make
    // each reader race the last one's result.
    Promise.all(
      picked.map(
        (file) =>
          new Promise<{ file: File; preview: string }>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve({ file, preview: reader.result as string });
            reader.readAsDataURL(file);
          }),
      ),
    ).then((read) => onChange([...files, ...read]));
  };

  return (
    <div>
      <div className="grid grid-cols-3 gap-3">
        {files.map((item, index) => (
          <div key={item.preview.slice(-40) + index} className="relative overflow-hidden rounded-xl border border-line">
            {/* A data: URL from the file the applicant just picked — nothing to optimise. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.preview} alt={`Your work, photo ${index + 1}`} className="aspect-square w-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(files.filter((_, position) => position !== index))}
              aria-label={`Remove photo ${index + 1}`}
              className="press absolute top-1 right-1 grid size-9 place-items-center rounded-full bg-foreground/75 text-background"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ))}

        {!full && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="press grid aspect-square place-items-center rounded-xl border border-dashed border-line text-muted hover:border-foreground"
          >
            <span className="flex flex-col items-center gap-1 text-xs">
              <ImagePlus className="size-5" aria-hidden />
              Add photo
            </span>
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={onPick}
      />
      <p className="mt-1.5 text-xs text-muted" aria-live="polite">
        {files.length} of {max}
      </p>
    </div>
  );
}

function VendorApplicationForm({ onClose, onSubmitted }: { onClose: () => void; onSubmitted: () => void }) {
  const submit = useApplyAsVendor();
  const markets = useMarkets();

  const [offerings, setOfferings] = useState<BusinessOffering[]>(["products"]);
  const [businessName, setBusinessName] = useState("");
  // A category slug from the catalogue. The API resolves it to the title that
  // admin screens and `stores.category` read.
  const [businessCategory, setBusinessCategory] = useState<string | null>(null);
  const [businessDescription, setBusinessDescription] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");

  const [storeName, setStoreName] = useState("");
  const [storeDescription, setStoreDescription] = useState("");
  const [region, setRegion] = useState("Greater Accra");
  const [city, setCity] = useState("");

  // The one identity detail ODOS verifies a vendor against. Held in the printed format.
  const [ghanaCardNumber, setGhanaCardNumber] = useState("");
  const [businessRegistrationNumber, setBusinessRegistrationNumber] = useState("");
  const [businessCertificate, setBusinessCertificate] = useState<File | null>(null);

  const [locationInput, setLocationInput] = useState("");
  // Optional throughout: a remote-only provider, or anyone the geocoder
  // cannot find, submits without it.
  const [storePin, setStorePin] = useState<PickedLocation | null>(null);
  const [preferredMarket, setPreferredMarket] = useState<string | null>(null);

  const [logo, setLogo] = useState<{ file: File; preview: string } | null>(null);
  const [banner, setBanner] = useState<{ file: File; preview: string } | null>(null);
  const [shopPhoto, setShopPhoto] = useState<{ file: File; preview: string } | null>(null);

  // Asked only of a business that offers services.
  const [serviceCategoryIds, setServiceCategoryIds] = useState<string[]>([]);
  const [serviceAreas, setServiceAreas] = useState<string[]>([]);
  const [locationModes, setLocationModes] = useState<string[]>([]);
  const [yearsExperience, setYearsExperience] = useState("");
  const [qualifications, setQualifications] = useState<string[]>([]);
  // Null until answered. False is a real answer -- a mobile trade has nowhere
  // for a customer to visit -- so it cannot be the starting value.
  const [hasPremises, setHasPremises] = useState<boolean | null>(null);
  const [portfolio, setPortfolio] = useState<{ file: File; preview: string }[]>([]);

  // Whether ODOS can actually take a service provider today. The application
  // requires a service category and there are none, so offering the choice
  // would be offering a dead end.
  const serviceCategories = useServiceCategories();
  // UX-006: only an answer of "no categories" hides the services options.
  // Loading or a failed request used to hide them as well, so a plumber saw a
  // shop-only form and was never told why.
  const servicesAvailable = !(serviceCategories.isSuccess && serviceCategories.data.length === 0);

  const sellsProducts = offerings.includes("products");
  const offersServices = offerings.includes("services");

  // Someone who travels has to say how far. Where they only work from their
  // own premises or online, coverage is not a question worth asking.
  const travels = locationModes.includes("customer") || locationModes.includes("agreed");
  // A shop always has an address. A provider only has one if they said so.
  const needsAddress = sellsProducts || hasPremises === true;

  /** Reads a data URL for the preview while keeping the original file for the upload. */
  const pickImage = (setter: (value: { file: File; preview: string }) => void) => (file: File) => {
    const reader = new FileReader();
    reader.onload = () => setter({ file, preview: reader.result as string });
    reader.readAsDataURL(file);
  };

  /**
   * What the form still needs, named.
   *
   * This used to be one long boolean, so the submit button simply went grey and
   * stayed grey. An applicant who believed the form was complete had no way to
   * find the one clause that disagreed -- and the clauses include things no
   * label points at, like a Ghana Card that is nine digits instead of ten, or a
   * market that was never picked because the question scrolled past.
   *
   * The list and the button now come from the same place, so the button cannot
   * be disabled for a reason the form refuses to say.
   */
  const requirements: { label: string; met: boolean }[] = [
    { label: "Business name", met: Boolean(businessName.trim()) },
    { label: "What your business does", met: Boolean(businessDescription.trim()) },
    { label: "Phone number", met: Boolean(phoneNumber.trim()) },
    // Named exactly as the fields above them are labelled. These read "Store
    // name" and "Store description" unconditionally, while the form calls them
    // "Trading name" and "Short introduction" for a business that does not sell
    // products -- so a plumber was told to fill in two fields that, by those
    // names, were nowhere on their form.
    {
      label: sellsProducts ? "Store name" : "Trading name",
      met: Boolean(storeName.trim()),
    },
    {
      label: sellsProducts ? "Store description" : "Short introduction",
      met: Boolean(storeDescription.trim()),
    },
    { label: "City", met: Boolean(city.trim()) },
    {
      label: `Ghana Card number (all ${GHANA_CARD_DIGITS} digits)`,
      met: isCompleteGhanaCard(ghanaCardNumber),
    },
    ...(sellsProducts
      ? [
          { label: "Business category", met: Boolean(businessCategory) },
          { label: "Preferred market", met: Boolean(preferredMarket) },
        ]
      : []),
    ...(needsAddress ? [{ label: "Business address", met: Boolean(locationInput.trim()) }] : []),
    ...(offersServices
      ? [
          { label: "At least one service category", met: serviceCategoryIds.length > 0 },
          { label: "Where you work (in person, online, or both)", met: locationModes.length > 0 },
          { label: "Whether you have premises customers visit", met: hasPremises !== null },
          ...(travels
            ? [{ label: "The areas you travel to", met: serviceAreas.length > 0 }]
            : []),
        ]
      : []),
  ];

  const missing = requirements.filter((requirement) => !requirement.met);
  const canSubmit = missing.length === 0;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;
    submit.mutate(
      {
        offerings,
        businessName,
        // A services-only business is never asked which shelf it belongs on.
        businessCategory: sellsProducts ? businessCategory : null,
        businessDescription,
        phoneNumber,
        region,
        city,
        storeName,
        storeDescription,
        storeLocation: needsAddress ? locationInput : "",
        storeLatitude: storePin?.latitude ?? null,
        storeLongitude: storePin?.longitude ?? null,
        marketId: sellsProducts ? preferredMarket : null,
        ghanaCardNumber,
        businessRegistrationNumber,
        businessCertificate,
        logo: logo?.file ?? null,
        banner: banner?.file ?? null,
        shopPhoto: sellsProducts ? (shopPhoto?.file ?? null) : null,
        ...(offersServices
          ? {
              serviceCategoryIds,
              serviceLocationModes: locationModes,
              // Only sent when it was asked, so an answer left over from a
              // changed mind does not travel with the application.
              serviceAreas: travels ? serviceAreas : [],
              qualifications,
              yearsExperience: yearsExperience.trim() ? Number(yearsExperience) : null,
              hasPhysicalPremises: hasPremises,
              portfolio: portfolio.map((item) => item.file),
            }
          : {}),
      },
      {
        onSuccess: () => {
          toast.success("Vendor application submitted — we'll email you once it's reviewed.");
          onSubmitted();
        },
        onError: (error) => {
          // UX-007: an application already on file is not a failure to retry.
          // Show its status instead of leaving the person on a 30-field form.
          if (error instanceof ApiError && error.status === 409) {
            toast.info("You've already applied. Here's where your application stands.");
            onSubmitted();
            return;
          }
          toast.error(error instanceof Error ? error.message : "We couldn't submit your application. Please try again.");
        },
      },
    );
  };

  return (
    <form onSubmit={onSubmit} aria-labelledby="vendor-application-heading" className="min-w-0 rounded-xl border border-line bg-surface p-4 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-2">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close the application"
            className="press -mt-1.5 -ml-2 grid size-10 shrink-0 place-items-center rounded-full hover:bg-surface-muted"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <div>
            {/* The card above already says "Become a Vendor"; a third copy of
                it here was UX-007. */}
            <h2 id="vendor-application-heading" className="text-lg font-semibold tracking-tight">Your application</h2>
            <p className="mt-1 text-sm text-muted">
              Submit your business and store details once. Customers keep the same account, and approved vendors unlock
              store management in the same app.
            </p>
          </div>
        </div>
      </div>

      {/* First, because it decides what the rest of the form should ask for.
          Until now every application was product-shaped, so a plumber had to
          register as a shop and was approved into one. */}
      <div className="mt-6">
        <h3 className="text-sm font-semibold">What do you want to do on ODOS?</h3>
        <p className="mt-1 text-sm text-muted">
          This decides how customers find and engage you. You can add the other one later.
        </p>
        {/* A path nobody can finish is worse than one that is not offered. ODOS has
            no service categories configured, and the application demands at least
            one, so picking "Offer services" led to a form that could never be
            submitted and would not say why. The options come back on their own the
            moment a service category exists -- same as the Services nav. */}
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {BUSINESS_TYPES.filter((type) => servicesAvailable || !type.offerings.includes("services")).map((type) => {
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
                  "press rounded-xl border p-4 text-left transition-colors",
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
        {serviceCategories.isError && offersServices && (
          <p role="alert" className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
            We couldn&apos;t load the service categories, so a services application can&apos;t be sent yet.
            <button
              type="button"
              onClick={() => void serviceCategories.refetch()}
              className="font-semibold underline underline-offset-4"
            >
              Try again
            </button>
          </p>
        )}
      </div>

      <div className="mt-6 space-y-5">
        <h3 className="text-sm font-semibold">Business information</h3>
        <Field
          id="businessName"
          label="Business name *"
          placeholder="eg. Irma Fashion House"
          autoComplete="organization"
          required
          value={businessName}
          onChange={(e) => setBusinessName(e.target.value)}
        />
        {sellsProducts && (
          <div>
            <p className="mb-1.5 text-sm font-medium">Business category *</p>
            <BusinessCategorySelect value={businessCategory} onChange={setBusinessCategory} required />
            <p className="mt-1.5 text-xs text-muted">
              Where shoppers will find your shop when they browse.
            </p>
          </div>
        )}
        <div>
          <label htmlFor="businessDescription" className="mb-1.5 block text-sm font-medium">
            Business description *
          </label>
          <textarea
            id="businessDescription"
            rows={3}
            required
            placeholder={
              offersServices && !sellsProducts
                ? "Tell ODOS what work you do, who you do it for, and how you work."
                : "Tell ODOS what you sell and how your business operates."
            }
            value={businessDescription}
            onChange={(e) => setBusinessDescription(e.target.value)}
            className={cn(inputClass, "h-auto min-h-24 resize-none py-3")}
          />
        </div>
        <Field
          id="businessPhone"
          label="Phone number *"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="eg. 0241234568"
          required
          value={phoneNumber}
          onChange={(e) => setPhoneNumber(e.target.value)}
        />
      </div>

      <div className="mt-8 space-y-5 border-t border-line pt-6">
        <h3 className="text-sm font-semibold">{sellsProducts ? "Store setup" : "Your public profile"}</h3>
        <Field
          id="storeName"
          label={sellsProducts ? "Store name *" : "Trading name *"}
          placeholder="eg. The name customers will see"
          required
          value={storeName}
          onChange={(e) => setStoreName(e.target.value)}
        />
        <div>
          <label htmlFor="storeDescription" className="mb-1.5 block text-sm font-medium">
            {sellsProducts ? "Store description *" : "Short introduction *"}
          </label>
          <textarea
            id="storeDescription"
            rows={3}
            required
            placeholder={
              sellsProducts
                ? "eg. Optional short summary"
                : "eg. One or two lines a customer reads before they contact you"
            }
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
        <GhanaCardField value={ghanaCardNumber} onChange={setGhanaCardNumber} />

        <Field
          label="Business registration number"
          id="businessRegistrationNumber"
          name="businessRegistrationNumber"
          placeholder="e.g. CS123456789"
          autoComplete="off"
          maxLength={120}
          value={businessRegistrationNumber}
          onChange={(e) => setBusinessRegistrationNumber(e.target.value.toUpperCase())}
          hint="Optional. Leave it blank if you are not registered."
        />

        {/* The evidence behind the number above. Optional at this stage, and the
            copy says what it buys rather than implying it is required: plenty of
            real traders in Ghana are unregistered, and the API accepts an
            application without one. */}
        <div>
          <p className="text-sm font-medium">Business certificate</p>
          <p className="mt-0.5 text-xs text-muted">
            Optional, and only ODOS sees it. Supplying it is what lets us verify your shop, which
            earns the verified badge and lifts the limits on new shops.
          </p>
          <label
            htmlFor="businessCertificate"
            className="press mt-2 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line p-4 hover:border-foreground"
          >
            <FileUp className="size-5 shrink-0 text-muted" aria-hidden />
            <span className="min-w-0 flex-1 text-sm">
              {businessCertificate ? (
                <span className="block truncate font-medium">{businessCertificate.name}</span>
              ) : (
                <span className="text-muted">Choose a file — PDF, JPG, PNG or WEBP, up to 10MB</span>
              )}
            </span>
            {businessCertificate ? (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setBusinessCertificate(null);
                }}
                aria-label={`Remove ${businessCertificate.name}`}
                className="press -my-3 inline-flex min-h-11 shrink-0 items-center px-2 text-sm font-medium text-muted underline-offset-4 hover:underline"
              >
                Remove
              </button>
            ) : null}
          </label>
          <input
            id="businessCertificate"
            name="businessCertificate"
            type="file"
            accept=".pdf,image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              // Checked here as well as server-side, so a slow upload is not how
              // someone discovers the file was always too big.
              if (file && file.size > 10 * 1024 * 1024) {
                toast.error(`That file is ${(file.size / 1024 / 1024).toFixed(1)}MB. The limit is 10MB.`);
                return;
              }
              setBusinessCertificate(file);
            }}
          />
        </div>
      </div>

      {offersServices && (
        <div className="mt-8 space-y-6 border-t border-line pt-6">
          <div>
            <h3 className="text-sm font-semibold">About the work you do</h3>
            <p className="mt-0.5 text-xs text-muted">
              This is what customers search by, and what the ODOS verification team reviews. Be
              specific — a provider nobody can categorise is a provider nobody finds.
            </p>
          </div>

          <div>
            <p className="mb-1.5 text-sm font-medium">What do you do? *</p>
            <ServiceCategoryPicker
              selected={serviceCategoryIds}
              onChange={setServiceCategoryIds}
              max={MAX_SERVICE_CATEGORIES}
            />
          </div>

          <div>
            <p className="mb-1.5 text-sm font-medium">Where does the work happen? *</p>
            <p className="mb-2 text-xs text-muted">Choose every one that applies.</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {LOCATION_MODES.map((mode) => {
                const selected = locationModes.includes(mode.value);
                return (
                  <button
                    key={mode.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setLocationModes(
                        selected
                          ? locationModes.filter((value) => value !== mode.value)
                          : [...locationModes, mode.value],
                      )
                    }
                    className={cn(
                      "press rounded-xl border p-3 text-left transition-colors",
                      selected ? "border-accent bg-accent-soft" : "border-line hover:border-foreground/40",
                    )}
                  >
                    <p className="text-sm font-medium">{mode.label}</p>
                    <p className="mt-0.5 text-xs text-muted">{mode.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Only worth asking of someone who travels. Demanding coverage from
              a salon that never leaves its chair just teaches people to type
              anything into a required box. */}
          {travels && (
            <ChipListInput
              id="serviceAreas"
              label="Areas you travel to"
              required
              hint="Towns, suburbs or neighbourhoods. Customers outside these won't be shown to you."
              placeholder="eg. Madina, East Legon, Tema"
              values={serviceAreas}
              onChange={setServiceAreas}
              max={MAX_SERVICE_AREAS}
            />
          )}

          <div>
            <p className="mb-1.5 text-sm font-medium">Can customers visit you? *</p>
            <p className="mb-2 text-xs text-muted">
              A shop, salon, studio or workshop with an address. &ldquo;No&rdquo; is a perfectly
              normal answer for a trade that works on the move.
            </p>
            <div className="flex flex-wrap gap-2">
              <TogglePill selected={hasPremises === true} onClick={() => setHasPremises(true)}>
                Yes, I have a place
              </TogglePill>
              <TogglePill selected={hasPremises === false} onClick={() => setHasPremises(false)}>
                No, I work on the move
              </TogglePill>
            </div>
          </div>

          <Field
            id="yearsExperience"
            label="Years doing this work"
            type="number"
            min={0}
            max={70}
            inputMode="numeric"
            placeholder="eg. 8"
            hint={<span className="text-muted">Shown on your profile. Leave blank if you&apos;d rather not say.</span>}
            value={yearsExperience}
            onChange={(e) => setYearsExperience(e.target.value)}
          />

          <ChipListInput
            id="qualifications"
            label="Certifications, licences or training"
            hint="Anything that backs up your work. Add them one at a time — the verification team reads these."
            placeholder="eg. Certified electrician (GhIE)"
            values={qualifications}
            onChange={setQualifications}
            max={MAX_QUALIFICATIONS}
            maxLength={200}
          />

          <div>
            <p className="text-sm font-medium">Photos of your work</p>
            <p className="mt-0.5 mb-3 text-xs text-muted">
              Up to {MAX_PORTFOLIO_IMAGES}. Finished jobs convince customers far better than a logo —
              this is a provider&apos;s shop front.
            </p>
            <PortfolioPicker files={portfolio} onChange={setPortfolio} max={MAX_PORTFOLIO_IMAGES} />
          </div>
        </div>
      )}

      {needsAddress && (
      <div className="mt-8 space-y-4 border-t border-line pt-6">
        <div>
          <h3 className="text-sm font-semibold">{sellsProducts ? "Where is your store" : "Where customers find you"}</h3>
          <p className="mt-0.5 text-xs text-muted">
            Describe it in your own words, then find it on the map if you can. ODOS reviewers and riders both
            use this.
          </p>
        </div>
        <Field
          id="location"
          label="GhanaPost GPS, address or landmark *"
          placeholder="eg. GA-143-2301 or Accra Mall (King Road)"
          autoComplete="off"
          required
          value={locationInput}
          onChange={(e) => setLocationInput(e.target.value)}
        />

        {/* Was three pieces of theatre: a "Find on map" button that fired a
            toast, an "I'm at my store" button that did the same, and an empty
            grey box captioned "Map preview". The backend has always had
            store_latitude/store_longitude and received neither. This is the
            same picker the address form uses, sending real coordinates.

            What the applicant typed above is never replaced by a match —
            it is the answer a reviewer reads, and a business name or
            landmark is often more useful than a geocoded street. */}
        <LocationPicker value={storePin} onChange={setStorePin} />
      </div>
      )}

      {/* Markets are physical marketplaces that stock goods. A provider who
          travels to the job does not trade from one. */}
      {sellsProducts && (
        <div className="mt-8 border-t border-line pt-6">
          <p id="preferred-market-label" className="mb-2 text-sm font-medium">Preferred market *</p>
          <div role="group" aria-labelledby="preferred-market-label" className="flex flex-wrap gap-2">
            {(markets.data ?? []).map((market) => (
              <TogglePill key={market.id} selected={preferredMarket === market.id} onClick={() => setPreferredMarket(market.id)}>
                {market.name}
              </TogglePill>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8 border-t border-line pt-6">
        <h3 className="text-sm font-semibold">{sellsProducts ? "Store visuals" : "How your profile looks"}</h3>
        <p className="mt-0.5 text-xs text-muted">
          {sellsProducts
            ? "Upload a clean store logo and banner so your storefront feels trustworthy from day one."
            : "A clear logo and banner so your profile looks like a real business from day one."}
        </p>
        <div className={cn("mt-4 grid grid-cols-2 gap-3", sellsProducts && "sm:grid-cols-3")}>
          <UploadSlot
            label={sellsProducts ? "Store logo" : "Logo or photo of you"}
            buttonLabel="Upload logo"
            preview={logo?.preview ?? null}
            onPick={pickImage(setLogo)}
          />
          <UploadSlot
            label={sellsProducts ? "Store banner" : "Cover image"}
            buttonLabel="Upload banner"
            preview={banner?.preview ?? null}
            onPick={pickImage(setBanner)}
          />
          {/* A photograph of the shop front, which a mobile trade has not got.
              They upload photos of finished work instead, further up. */}
          {sellsProducts && (
            <UploadSlot
              label="Shop photo"
              buttonLabel="Upload shop photo"
              preview={shopPhoto?.preview ?? null}
              onPick={pickImage(setShopPhoto)}
            />
          )}
        </div>
      </div>

      {missing.length > 0 && (
        <div className="mt-8 rounded-xl border border-line bg-surface-muted/50 p-4" aria-live="polite">
          <p className="text-sm font-semibold">
            {missing.length === 1 ? "One thing left" : `${missing.length} things left`}
          </p>
          <ul className="mt-2 space-y-1 text-sm text-muted">
            {missing.map((requirement) => (
              <li key={requirement.label}>{requirement.label}</li>
            ))}
          </ul>
        </div>
      )}

      <Button type="submit" variant="accent" size="lg" className="mt-4 w-full" disabled={!canSubmit || submit.isPending}>
        {submit.isPending
          ? "Submitting…"
          : sellsProducts
            ? "Submit vendor application"
            : "Submit provider application"}
      </Button>
    </form>
  );
}

export function VendorTab() {
  const user = useSession()?.user;
  const [submitted, setSubmitted] = useState(false);
  const applicationQuery = useMyVendorApplication();
  const application = applicationQuery.data ?? null;
  // UX-007: Apply was offered before /vendor/applications/me answered, so
  // someone who had already applied filled in the whole form and got a 409.
  const checkingApplication = applicationQuery.isPending && applicationQuery.fetchStatus !== "idle";

  // Kept in the URL (like the outer account tab) so a refresh or shared link doesn't drop the open form.
  const [applyParam, setApplyParam] = useQueryParam("apply");
  const applying = applyParam === "1";
  const setApplying = (next: boolean) => setApplyParam(next ? "1" : null);

  // Was a hand-rolled four-state ladder ending in `: "none"`, which quietly turned
  // a suspended vendor into somebody who had never applied -- "Not Applied" over a
  // blank form, while /seller said their application was under review. Five states
  // now, shared with the gate, so neither screen can represent fewer than exist.
  // The session can be older than the application (applied on another device,
  // or before this login was refreshed). The application on file wins.
  const sessionStatus = normaliseVendorStatus(user?.vendor_status);
  const baseStatus =
    sessionStatus === "not_applied" && application ? normaliseVendorStatus(application.status) : sessionStatus;
  const status: VendorStatus = submitted ? "pending" : baseStatus;
  // Cleared server-side the moment an application is resubmitted, so this is
  // never the reason some earlier attempt was turned down.
  const rejectionReason = user?.vendor_rejection_reason?.trim() || null;
  const copy = vendorStatusCopy(status, { reason: rejectionReason, submittedAt: application?.createdAt });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start gap-x-6 gap-y-4 border-b border-line pb-6">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
            <Store className="size-4 text-muted" aria-hidden />
            Sell on ODOS
          </h2>
          <p className="mt-1 max-w-prose text-sm leading-6 text-muted">
            Sell products or offer your services. Apply once and run it from this same ODOS
            account after approval.{" "}
            <Link href="/sell" className="text-foreground underline underline-offset-2">
              How selling works
            </Link>
          </p>
        </div>
        {checkingApplication ? (
          <span className="shrink-0 text-sm text-muted" aria-live="polite">
            Checking…
          </span>
        ) : copy.canApply ? (
          <button
            type="button"
            onClick={() => setApplying(true)}
            className={buttonStyles({ variant: "primary", size: "sm", className: "shrink-0 max-sm:h-11" })}
          >
            {status === "rejected" ? "Apply again" : "Start application"}
          </button>
        ) : null}
        {status === "approved" && (
          <Link
            href="/seller"
            className={buttonStyles({ variant: "outline", size: "sm", className: "shrink-0 max-sm:h-11" })}
          >
            Open Seller Center
          </Link>
        )}
        {status !== "not_applied" && status !== "approved" ? (
          <Badge tone={copy.tone} className="shrink-0">
            {copy.label}
          </Badge>
        ) : null}
      </div>

      {/* One panel for every status that has an application behind it, saying the same
          thing the /seller gate says because both read the same copy. This is what
          "View my application" lands on: previously a vendor arriving here from the
          gate saw "Not Applied" and a blank form, whatever their real status was. */}
      {status !== "not_applied" && !applying ? (
        <div
          className={`rounded-xl border p-5 sm:p-6 ${
            copy.tone === "danger"
              ? "border-danger/40 bg-danger-soft/30"
              : copy.tone === "warning"
                ? "border-warning/40 bg-warning-soft/30"
                : "border-line bg-surface"
          }`}
        >
          <p className="text-sm font-semibold">{copy.heading}</p>
          <p className="mt-1.5 text-sm break-words text-muted">{copy.body}</p>

          {application ? (
            <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 border-t border-line pt-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">Business name</dt>
                <dd className="mt-0.5 font-medium break-words">{application.businessName}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">
                  {application.offerings.includes("products") ? "Store name" : "Trading name"}
                </dt>
                <dd className="mt-0.5 font-medium break-words">{application.storeName}</dd>
              </div>
              {application.offerings.length > 0 && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted">What you sell</dt>
                  <dd className="mt-0.5 font-medium">{application.offerings.join(", ")}</dd>
                </div>
              )}
            </dl>
          ) : null}

          {copy.action && !copy.action.href.startsWith("/account") ? (
            <ButtonLink href={copy.action.href} variant="outline" className="mt-4">
              {copy.action.label}
            </ButtonLink>
          ) : null}
        </div>
      ) : null}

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
