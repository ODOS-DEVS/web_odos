"use client";

import { LabelledField } from "@/components/vendor/labelled-field";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ExternalLink, ImagePlus, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { QueryError } from "@/components/ui/query-error";
import { RegionCitySelect } from "@/components/ui/region-city-select";
import { StoreLocationFields } from "@/components/vendor/store/store-location-fields";
import { StoreVerificationCard } from "@/components/vendor/store/verification-card";
import { PageHeader, Panel, PanelHeader, StickyActionBar } from "@/components/vendor/vendor-ui";
import { cn } from "@/libs/cn";
import { useCategories } from "@/hooks/use-catalog";
import { useSaveVendorStoreProfile, useVendorStoreProfile } from "@/hooks/use-vendor-store";
import { WEEKDAYS, type BusinessHours } from "@/types/vendor";
import { refreshStorefront } from "@/libs/storefront-cache";
import { getAccessToken } from "@/libs/auth-session";

const DEFAULT_HOURS: BusinessHours = Object.fromEntries(
  WEEKDAYS.map((day) => [day, { open: "09:00", close: "17:00", closed: day === "sunday" }]),
);

/** Label text names only the control; the hint is its description (UX-018). */
const Labelled = LabelledField;

function ImageField({
  label,
  currentUrl,
  file,
  onPick,
  aspect,
}: {
  label: string;
  currentUrl: string | null;
  file: File | null;
  onPick: (file: File | null) => void;
  aspect: string;
}) {
  // One object URL per picked file, released when the file changes or the field unmounts.
  const localUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (localUrl) URL.revokeObjectURL(localUrl);
  }, [localUrl]);
  const preview = localUrl ?? currentUrl;
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium">{label}</p>
      <label
        className={cn(
          "press block cursor-pointer overflow-hidden rounded-xl border border-dashed border-line hover:border-foreground focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-foreground",
          aspect,
        )}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- Remote store imagery and local previews.
          <img src={preview} alt={file ? `New ${label.toLowerCase()} preview` : `Current ${label.toLowerCase()}`} className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center gap-1 text-sm text-muted">
            <ImagePlus className="size-5" aria-hidden />
          </span>
        )}
        <input type="file" accept="image/*" aria-label={`Choose a ${label.toLowerCase()} image`} className="sr-only" onChange={(e) => onPick(e.target.files?.[0] ?? null)} />
      </label>
      {file && (
        <button type="button" onClick={() => onPick(null)} className="press mt-1 inline-flex min-h-11 items-center text-sm text-muted hover:text-foreground sm:min-h-0 sm:text-xs">
          Undo
        </button>
      )}
    </div>
  );
}

/** A text field with a visible "Clear" — clearing a contact is a privacy action, so it gets a button. */
function ClearableInput({
  value,
  onChange,
  what,
  ...rest
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
  what: string;
}) {
  return (
    <div className="relative">
      <input {...rest} className={cn(inputClass, value && "pr-20")} value={value} onChange={(e) => onChange(e.target.value)} />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={`Clear ${what}`}
          className="press absolute top-1/2 right-1 h-10 -translate-y-1/2 rounded-lg px-3 text-xs font-medium text-muted hover:bg-surface-muted hover:text-foreground"
        >
          Clear
        </button>
      )}
    </div>
  );
}

export function StoreProfileView() {
  const query = useVendorStoreProfile();
  const save = useSaveVendorStoreProfile();
  const { data: categories } = useCategories();

  const [form, setForm] = useState<Record<string, string>>({});
  const [vacation, setVacation] = useState<boolean | null>(null);
  const [contactPublicEdit, setContactPublic] = useState<boolean | null>(null);
  const [hours, setHours] = useState<BusinessHours | null>(null);
  const [logo, setLogo] = useState<File | null>(null);
  const [banner, setBanner] = useState<File | null>(null);
  /**
   * Latitude, longitude and market are not strings, so they do not fit the
   * generic `form` record above. Null means "not touched yet" and falls back
   * to the stored value, matching how `value()` behaves for the text fields.
   */
  const [place, setPlace] = useState<{
    latitude?: number | null;
    longitude?: number | null;
    marketId?: string | null;
  }>({});
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<{ field: "name" | "description"; message: string } | null>(null);

  if (query.isError) {
    return <QueryError title="We couldn't load your store" error={query.error} onRetry={() => query.refetch()} />;
  }
  if (query.isPending || !query.data) {
    return <div className="h-96 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />;
  }

  const store = query.data;
  // Uncontrolled-until-touched: the stored value shows until the vendor edits that field.
  const value = (key: string, fallback: string | null) => form[key] ?? fallback ?? "";
  const set = (key: string, next: string) => setForm((f) => ({ ...f, [key]: next }));
  const onVacation = vacation ?? store.isOnVacation;
  const contactPublic = contactPublicEdit ?? store.contactPublic;
  const currentHours = hours ?? store.businessHours ?? DEFAULT_HOURS;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setFieldError(null);

    const fail = (field: "name" | "description", message: string) => {
      setFieldError({ field, message });
      document.getElementById(`store-${field}`)?.focus();
    };

    const name = value("name", store.name).trim();
    const description = value("description", store.description).trim();
    if (name.length < 2) return fail("name", "Your store name needs at least 2 characters.");
    if (description.length < 12) return fail("description", "The description needs at least 12 characters.");
    // The application form accepts up to 1000 characters but this endpoint caps at 255, so a
    // description written at sign-up can be too long to save here. Say so instead of 422-ing.
    if (description.length > 255) {
      return fail(
        "description",
        `Your description is ${description.length} characters — shorten it to 255 or fewer to save.`,
      );
    }

    save.mutate(
      {
        name,
        description,
        category: value("category", store.category),
        region: value("region", store.region),
        city: value("city", store.city),
        marketId: place.marketId !== undefined ? place.marketId : store.marketId,
        latitude: place.latitude !== undefined ? place.latitude : store.latitude,
        longitude: place.longitude !== undefined ? place.longitude : store.longitude,
        audienceSlugs: store.audienceSlugs,
        location: value("location", store.location) || null,
        phone: value("phone", store.phone) || null,
        email: value("email", store.email).trim(),
        instagramUrl: value("instagramUrl", store.instagramUrl) || null,
        facebookUrl: value("facebookUrl", store.facebookUrl) || null,
        tiktokUrl: value("tiktokUrl", store.tiktokUrl) || null,
        twitterUrl: value("twitterUrl", store.twitterUrl) || null,
        whatsappUrl: value("whatsappUrl", store.whatsappUrl) || null,
        websiteUrl: value("websiteUrl", store.websiteUrl) || null,
        isOnVacation: onVacation,
        contactPublic,
        vacationMessage: value("vacationMessage", store.vacationMessage) || null,
        businessHours: currentHours,
        logo,
        banner,
      },
      {
        onSuccess: () => {
          // The public storefront is cached on the server; expire it so the
          // change (contact details especially) shows there at once (UX-029).
          void refreshStorefront(getAccessToken()).catch(() => {});
          toast.success("Store profile saved");
          setLogo(null);
          setBanner(null);
        },
        onError: (e) => setError(e instanceof Error ? e.message : "We couldn't save your store."),
      },
    );
  };

  const renderFieldError = (field: "name" | "description") =>
    fieldError?.field === field ? (
      <p id={`store-${field}-error`} role="alert" className="mt-1.5 text-sm text-danger">
        {fieldError.message}
      </p>
    ) : null;
  const invalid = (field: "name" | "description") =>
    fieldError?.field === field ? { "aria-invalid": true as const, "aria-errormessage": `store-${field}-error` } : {};

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <PageHeader
        title="Store profile"
        description="What shoppers see on your storefront. Changes go live immediately."
        actions={
          <a
            href={`/stores/${store.slug}`}
            target="_blank"
            rel="noreferrer"
            className="press inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line bg-surface px-4 py-2 text-sm font-medium hover:border-foreground sm:min-h-10"
          >
            <ExternalLink className="size-4" aria-hidden />
            View storefront
          </a>
        }
      />

      {/* Above the profile fields: an unverified vendor needs the badge and its
          limits first, and the withdrawal limit especially should not be met as a
          refusal at the moment they try to take out money they have earned. */}
      <StoreVerificationCard profile={store} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <div id="details" className="scroll-mt-20">
          <Panel>
            <PanelHeader title="Business details" />
            <div className="space-y-4 p-4 sm:p-5">
              <div>
                <Labelled label="Store name">
                  <input id="store-name" {...invalid("name")} className={inputClass} value={value("name", store.name)} onChange={(e) => set("name", e.target.value)} maxLength={160} required />
                </Labelled>
                {renderFieldError("name")}
              </div>
              <div>
              <Labelled
                label="Description"
                hint={`${value("description", store.description).length} / 255 characters.`}
              >
                <textarea
                  id="store-description"
                  {...invalid("description")}
                  className={cn(inputClass, "h-24 resize-y py-3")}
                  value={value("description", store.description)}
                  onChange={(e) => set("description", e.target.value)}
                  required
                />
              </Labelled>
              {renderFieldError("description")}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Labelled label="Business category">
                  <select className={inputClass} value={value("category", store.category)} onChange={(e) => set("category", e.target.value)} required>
                    {!categories?.some((c) => c.name === value("category", store.category)) && (
                      <option value={value("category", store.category)}>{value("category", store.category)}</option>
                    )}
                    {categories?.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </Labelled>
              </div>
              {/* D19: the stored contact details are shown as they are, so the
                  vendor can see exactly what the switch below would publish
                  — including a login email copied at approval — and change or
                  clear it. */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Labelled label="Business phone" hint="Use a shop number, not your personal one, if you plan to show it.">
                  <ClearableInput type="tel" inputMode="tel" autoComplete="tel" value={value("phone", store.phone)} onChange={(v) => set("phone", v)} maxLength={30} what="phone number" />
                </Labelled>
                <Labelled label="Business email" hint="Leave empty to have none.">
                  <ClearableInput type="email" inputMode="email" autoComplete="email" value={value("email", store.email)} onChange={(v) => set("email", v)} maxLength={255} what="email" />
                </Labelled>
                <Labelled label="WhatsApp link" hint="For example https://wa.me/233241234567.">
                  <ClearableInput type="url" value={value("whatsappUrl", store.whatsappUrl)} onChange={(v) => set("whatsappUrl", v)} maxLength={255} placeholder="https://wa.me/" what="WhatsApp link" />
                </Labelled>
              </div>
              {/* UX-023 / D10: contacts are private unless the vendor opts in.
                  Approval used to copy the owner's login email and personal
                  phone onto the public store page. */}
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-4 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5 size-5 shrink-0 accent-[var(--accent)] sm:size-4"
                  checked={contactPublic}
                  onChange={(e) => setContactPublic(e.target.checked)}
                />
                <span>
                  <span className="block font-medium">Show my phone, email and WhatsApp on my store page</span>
                  <span className="mt-0.5 block text-muted">
                    Off by default. The phone, email and WhatsApp above appear on your store page only after you save
                    this page with the switch on. Shoppers can always reach you through ODOS chat, which keeps your
                    number private.
                    {contactPublic && !store.contactConfirmedAt && " Check the details above, then save to publish them."}
                  </span>
                </span>
              </label>
            </div>
          </Panel>
          </div>

          <Panel>
            <PanelHeader title="Where you are" />
            <div className="space-y-4 p-4 sm:p-5">
              <RegionCitySelect
                region={value("region", store.region)}
                city={value("city", store.city)}
                onRegionChange={(next) => {
                  set("region", next);
                  set("city", "");
                }}
                onCityChange={(next) => set("city", next)}
              />
              <StoreLocationFields
                address={value("location", store.location)}
                latitude={place.latitude !== undefined ? place.latitude : store.latitude}
                longitude={place.longitude !== undefined ? place.longitude : store.longitude}
                marketId={place.marketId !== undefined ? place.marketId : store.marketId}
                onChange={({ address: nextAddress, ...rest }) => {
                  // The address is a plain string and lives in `form`; the rest
                  // are not, so they live in `place`.
                  if (nextAddress !== undefined) set("location", nextAddress);
                  if (Object.keys(rest).length) setPlace((current) => ({ ...current, ...rest }));
                }}
              />
            </div>
          </Panel>

          <div id="opening-hours" className="scroll-mt-20">
          <Panel>
            <PanelHeader title="Opening hours" />
            {/* Phones: the day and its Open switch on one line, the two times
                sharing the line below. From sm everything sits in one row. */}
            <ul className="divide-y divide-line">
              {WEEKDAYS.map((day) => {
                const entry = currentHours[day] ?? { open: "09:00", close: "17:00", closed: false };
                return (
                  <li key={day} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 sm:flex sm:px-5">
                    <span className="text-sm font-medium capitalize sm:w-24 sm:shrink-0">{day}</span>
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-muted sm:min-h-0 sm:text-xs">
                      <input
                        type="checkbox"
                        checked={!entry.closed}
                        onChange={(e) => setHours({ ...currentHours, [day]: { ...entry, closed: !e.target.checked } })}
                        className="size-5 accent-[var(--accent)] sm:size-4"
                      />
                      Open<span className="sr-only"> on {day}</span>
                    </label>
                    <div className="col-span-2 flex min-w-0 items-center gap-2 sm:col-span-1">
                      <input
                        type="time"
                        aria-label={`${day} opening time`}
                        value={entry.open}
                        disabled={entry.closed}
                        onChange={(e) => setHours({ ...currentHours, [day]: { ...entry, open: e.target.value } })}
                        className={cn(inputClass, "h-11 min-w-0 flex-1 px-3 disabled:opacity-40 sm:h-9 sm:w-28 sm:flex-none")}
                      />
                      <span className="shrink-0 text-xs text-muted">to</span>
                      <input
                        type="time"
                        aria-label={`${day} closing time`}
                        value={entry.close}
                        disabled={entry.closed}
                        onChange={(e) => setHours({ ...currentHours, [day]: { ...entry, close: e.target.value } })}
                        className={cn(inputClass, "h-11 min-w-0 flex-1 px-3 disabled:opacity-40 sm:h-9 sm:w-28 sm:flex-none")}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Panel>
          </div>

          <Panel>
            <PanelHeader title="Links" />
            <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5">
              {([
                ["instagramUrl", "Instagram", store.instagramUrl],
                ["facebookUrl", "Facebook", store.facebookUrl],
                ["tiktokUrl", "TikTok", store.tiktokUrl],
                ["twitterUrl", "X / Twitter", store.twitterUrl],
                ["websiteUrl", "Website", store.websiteUrl],
              ] as const).map(([key, label, current]) => (
                <Labelled key={key} label={label}>
                  <input className={inputClass} type="url" inputMode="url" autoCapitalize="none" value={value(key, current)} onChange={(e) => set(key, e.target.value)} maxLength={255} placeholder="https://" />
                </Labelled>
              ))}
            </div>
          </Panel>
        </div>

        <div className="space-y-5">
          <div id="branding" className="scroll-mt-20">
          <Panel>
            <PanelHeader title="Branding" />
            <div className="space-y-4 p-4 sm:p-5">
              <ImageField label="Logo" currentUrl={store.logoUrl} file={logo} onPick={setLogo} aspect="aspect-square w-28" />
              <ImageField label="Cover banner" currentUrl={store.bannerUrl} file={banner} onPick={setBanner} aspect="aspect-[3/1] w-full" />
            </div>
          </Panel>
          </div>

          <Panel>
            <PanelHeader title="Availability" />
            <div className="space-y-3 p-4 sm:p-5">
              <label className="flex cursor-pointer items-start gap-3 py-1 text-sm">
                <input
                  type="checkbox"
                  checked={onVacation}
                  onChange={(e) => setVacation(e.target.checked)}
                  className="mt-0.5 size-5 shrink-0 accent-[var(--accent)] sm:size-4"
                />
                <span>
                  <span className="font-medium">Vacation mode</span>
                  <span className="mt-0.5 block text-xs text-muted">
                    Shoppers can still open your store and products, but can&apos;t order until you turn this off.
                  </span>
                </span>
              </label>
              {onVacation && (
                <Labelled label="Message to shoppers">
                  <textarea
                    className={cn(inputClass, "h-20 resize-y py-3")}
                    value={value("vacationMessage", store.vacationMessage)}
                    onChange={(e) => set("vacationMessage", e.target.value)}
                    maxLength={500}
                    placeholder="Back on the 14th — thanks for your patience."
                  />
                </Labelled>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Status" />
            <div className="flex items-center gap-2 px-4 py-4 text-sm sm:px-5">
              <Store className="size-4 text-muted" aria-hidden />
              <span className="capitalize">{store.status.replace(/_/g, " ")}</span>
            </div>
          </Panel>

          {error && (
            <p role="alert" className="rounded-xl bg-danger-soft p-4 text-sm text-danger">
              {error}
            </p>
          )}

          <Button type="submit" size="lg" className="hidden w-full lg:inline-flex" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save store profile"}
          </Button>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {save.isPending ? "Saving store profile…" : ""}
      </p>

      {/* Below lg the form is one long column: Save stays pinned at the bottom of the screen. */}
      <StickyActionBar className="lg:hidden">
        <Button type="submit" className="w-full sm:w-auto" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save store profile"}
        </Button>
      </StickyActionBar>
    </form>
  );
}
