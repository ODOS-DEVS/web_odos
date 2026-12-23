"use client";

import { LabelledField } from "@/components/vendor/labelled-field";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ExternalLink, ImagePlus, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { QueryError } from "@/components/ui/query-error";
import { RegionCitySelect } from "@/components/ui/region-city-select";
import { StoreLocationFields } from "@/components/vendor/store/store-location-fields";
import { StoreVerificationCard } from "@/components/vendor/store/verification-card";
import { PageHeader, Panel, PanelHeader } from "@/components/vendor/vendor-ui";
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
  const preview = file ? URL.createObjectURL(file) : currentUrl;
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium">{label}</p>
      <label className={cn("press block cursor-pointer overflow-hidden rounded-2xl border border-dashed border-line hover:border-foreground", aspect)}>
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- Remote store imagery and local previews.
          <img src={preview} alt="" className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center gap-1 text-sm text-muted">
            <ImagePlus className="size-5" aria-hidden />
          </span>
        )}
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => onPick(e.target.files?.[0] ?? null)} />
      </label>
      {file && (
        <button type="button" onClick={() => onPick(null)} className="press mt-1 text-xs text-muted hover:text-foreground">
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
          className="press absolute top-1/2 right-2 -translate-y-1/2 rounded-full px-3 py-1 text-xs font-medium text-muted hover:bg-surface-muted hover:text-foreground"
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

  if (query.isError) {
    return <QueryError title="We couldn't load your store" error={query.error} onRetry={() => query.refetch()} />;
  }
  if (query.isPending || !query.data) {
    return <div className="h-96 animate-pulse rounded-2xl bg-surface-muted" aria-busy="true" />;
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

    const name = value("name", store.name).trim();
    const description = value("description", store.description).trim();
    if (name.length < 2) return setError("Your store name needs at least 2 characters.");
    if (description.length < 12) return setError("The description needs at least 12 characters.");
    // The application form accepts up to 1000 characters but this endpoint caps at 255, so a
    // description written at sign-up can be too long to save here. Say so instead of 422-ing.
    if (description.length > 255) {
      return setError(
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
            className="press inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium hover:border-foreground"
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
          <Panel>
            <PanelHeader title="Business details" />
            <div className="space-y-4 p-5">
              <Labelled label="Store name">
                <input className={inputClass} value={value("name", store.name)} onChange={(e) => set("name", e.target.value)} maxLength={160} required />
              </Labelled>
              <Labelled
                label="Description"
                hint={`${value("description", store.description).length} / 255 characters.`}
              >
                <textarea
                  className={cn(inputClass, "h-24 resize-y py-3")}
                  value={value("description", store.description)}
                  onChange={(e) => set("description", e.target.value)}
                  required
                />
              </Labelled>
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
                  <ClearableInput type="tel" value={value("phone", store.phone)} onChange={(v) => set("phone", v)} maxLength={30} what="phone number" />
                </Labelled>
                <Labelled label="Business email" hint="Leave empty to have none.">
                  <ClearableInput type="email" value={value("email", store.email)} onChange={(v) => set("email", v)} maxLength={255} what="email" />
                </Labelled>
                <Labelled label="WhatsApp link" hint="For example https://wa.me/233241234567.">
                  <ClearableInput type="url" value={value("whatsappUrl", store.whatsappUrl)} onChange={(v) => set("whatsappUrl", v)} maxLength={255} placeholder="https://wa.me/" what="WhatsApp link" />
                </Labelled>
              </div>
              {/* UX-023 / D10: contacts are private unless the vendor opts in.
                  Approval used to copy the owner's login email and personal
                  phone onto the public store page. */}
              <label className="flex items-start gap-3 rounded-xl border border-line p-4 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 accent-[var(--accent)]"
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

          <Panel>
            <PanelHeader title="Where you are" />
            <div className="space-y-4 p-5">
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

          <Panel>
            <PanelHeader title="Opening hours" />
            <ul className="divide-y divide-line">
              {WEEKDAYS.map((day) => {
                const entry = currentHours[day] ?? { open: "09:00", close: "17:00", closed: false };
                return (
                  <li key={day} className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <span className="w-24 shrink-0 text-sm font-medium capitalize">{day}</span>
                    <label className="flex items-center gap-2 text-xs text-muted">
                      <input
                        type="checkbox"
                        checked={!entry.closed}
                        onChange={(e) => setHours({ ...currentHours, [day]: { ...entry, closed: !e.target.checked } })}
                        className="size-4 accent-[var(--accent)]"
                      />
                      Open
                    </label>
                    <input
                      type="time"
                      value={entry.open}
                      disabled={entry.closed}
                      onChange={(e) => setHours({ ...currentHours, [day]: { ...entry, open: e.target.value } })}
                      className={cn(inputClass, "h-9 w-28 disabled:opacity-40")}
                    />
                    <span className="text-xs text-muted">to</span>
                    <input
                      type="time"
                      value={entry.close}
                      disabled={entry.closed}
                      onChange={(e) => setHours({ ...currentHours, [day]: { ...entry, close: e.target.value } })}
                      className={cn(inputClass, "h-9 w-28 disabled:opacity-40")}
                    />
                  </li>
                );
              })}
            </ul>
          </Panel>

          <Panel>
            <PanelHeader title="Links" />
            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              {([
                ["instagramUrl", "Instagram", store.instagramUrl],
                ["facebookUrl", "Facebook", store.facebookUrl],
                ["tiktokUrl", "TikTok", store.tiktokUrl],
                ["twitterUrl", "X / Twitter", store.twitterUrl],
                ["websiteUrl", "Website", store.websiteUrl],
              ] as const).map(([key, label, current]) => (
                <Labelled key={key} label={label}>
                  <input className={inputClass} type="url" value={value(key, current)} onChange={(e) => set(key, e.target.value)} maxLength={255} placeholder="https://" />
                </Labelled>
              ))}
            </div>
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel>
            <PanelHeader title="Branding" />
            <div className="space-y-4 p-5">
              <ImageField label="Logo" currentUrl={store.logoUrl} file={logo} onPick={setLogo} aspect="aspect-square w-28" />
              <ImageField label="Cover banner" currentUrl={store.bannerUrl} file={banner} onPick={setBanner} aspect="aspect-[3/1] w-full" />
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Availability" />
            <div className="space-y-3 p-5">
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={onVacation}
                  onChange={(e) => setVacation(e.target.checked)}
                  className="mt-0.5 size-4 accent-[var(--accent)]"
                />
                <span>
                  <span className="font-medium">Vacation mode</span>
                  <span className="mt-0.5 block text-xs text-muted">
                    Your storefront stays visible but stops taking new orders.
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
                    placeholder="Back on the 14th — thanks for your patience!"
                  />
                </Labelled>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Status" />
            <div className="flex items-center gap-2 px-5 py-4 text-sm">
              <Store className="size-4 text-muted" aria-hidden />
              <span className="capitalize">{store.status.replace(/_/g, " ")}</span>
            </div>
          </Panel>

          {error && (
            <p role="alert" className="rounded-2xl bg-danger-soft p-4 text-sm text-danger">
              {error}
            </p>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save store profile"}
          </Button>
        </div>
      </div>
    </form>
  );
}
