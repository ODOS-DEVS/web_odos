import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock, Mail, MapPin, MessageCircle, Phone, ShieldCheck, TreePalm, Star, Truck } from "lucide-react";
import type { ReactNode } from "react";
import type { Store } from "@/types/catalog";
import { formatMoneyCompact } from "@/libs/format";
import { ButtonLink } from "@/components/ui/button";
import { SaveStoreButton } from "@/components/store/save-store-button";
import { ShareStoreButton } from "@/components/store/share-store-button";
import { ReportButton } from "@/components/safety/report-button";
import { VerifiedBadge, VerifiedNote } from "@/components/store/verified-badge";
import { Media } from "@/components/ui/media";

/** Cover image + identity row. Only the logo overlaps the cover; the name sits fully below it. */
export function StoreHeader({ store }: { store: Store }) {
  const place = [store.city, store.region].filter(Boolean).join(", ");

  return (
    <>
      <div className="relative h-44 overflow-hidden rounded-2xl bg-surface-muted sm:h-64">
        <Media src={store.bannerUrl ?? store.logoUrl} name={store.name} priority sizes="100vw" className="size-full" />
        {/* Soft top scrim keeps the back control legible over any banner. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-linear-to-b from-black/25 to-transparent" aria-hidden />
        <Link
          href="/stores"
          className="press absolute top-3 left-3 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-surface py-2 pr-3.5 pl-3 text-xs font-medium shadow-sm min-[360px]:top-4 min-[360px]:left-4 min-[360px]:pr-4 min-[360px]:text-sm hover:bg-surface"
        >
          <ArrowLeft className="size-4" aria-hidden />
          All stores
        </Link>
      </div>

      <header className="relative px-0 min-[400px]:px-3 sm:px-8">
        <Media
          src={store.logoUrl}
          name={store.name}
          priority
          sizes="112px"
          className="-mt-8 size-16 shrink-0 rounded-xl bg-surface ring-4 ring-background min-[360px]:-mt-10 min-[360px]:size-20 min-[400px]:-mt-12 min-[400px]:size-24 min-[400px]:rounded-2xl sm:-mt-14 sm:size-28"
          imgClassName="object-cover"
        />

        {/* Full-width below the logo, not squeezed beside it. */}
        <div className="mt-3 min-w-0 min-[400px]:mt-4">
          {/* Name + rating pill on one line, like a marketplace shop header (Etsy, Depop). */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            {/* The badge lives inside the heading so it wraps with the name rather than
                orphaning onto its own line on a narrow screen. */}
            <h1 className="max-w-full text-xl leading-tight font-bold break-words tracking-[-0.03em] min-[360px]:text-2xl min-[400px]:text-3xl sm:text-4xl">
              {store.name}
              {store.verificationStatus === "verified" && <VerifiedBadge size="lg" className="ml-1.5" />}
            </h1>
            <span className="inline-flex items-center gap-1 text-sm font-medium tabular-nums">
              {/* UX-026: a star beside "New" read as a rating. The star now
                  appears only when there is a rating. */}
              {store.rating > 0 ? (
                <>
                  <Star className="size-3.5 fill-current text-warning" aria-hidden />
                  {store.rating.toFixed(1)}
                </>
              ) : (
                "New on ODOS"
              )}
            </span>
          </div>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted sm:text-[15px]">
            {store.category && <span>{store.category}</span>}
            {place && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5 shrink-0" aria-hidden />
                {place}
              </span>
            )}
          </p>
          {store.verificationStatus === "verified" && <VerifiedNote className="mt-2.5" />}
        </div>

        {/* In-app chat stays available even when the vendor has not published external contact details. */}
        <div className="mt-3 flex w-full flex-wrap gap-2 min-[400px]:mt-4 sm:w-auto">
            <SaveStoreButton store={store} className="flex-1 sm:flex-none" />
            <ShareStoreButton store={store} className="flex-1 sm:flex-none" />
            <ButtonLink href={`/stores/${store.slug}/chat`} variant="accent" size="sm" className="flex-1 sm:flex-none">
              <MessageCircle className="size-4" aria-hidden />
              Chat
            </ButtonLink>
            {store.whatsappUrl && (
              <ButtonLink href={store.whatsappUrl} target="_blank" rel="noopener noreferrer" variant="outline" size="sm" className="flex-1 sm:flex-none">
                <MessageCircle className="size-4" aria-hidden />
                WhatsApp
              </ButtonLink>
            )}
            {store.phone && (
              <ButtonLink href={`tel:${store.phone}`} variant="outline" size="icon" aria-label={`Call ${store.name}`}>
                <Phone className="size-4" aria-hidden />
              </ButtonLink>
            )}
            {!store.whatsappUrl && store.email && (
              <ButtonLink href={`mailto:${store.email}`} variant="outline" size="icon" aria-label={`Email ${store.name}`}>
                <Mail className="size-4" aria-hidden />
              </ButtonLink>
            )}
        </div>
        <ReportButton target="store" targetId={store.id} className="mt-1" />
      </header>
    </>
  );
}

function Cell({
  icon,
  label,
  children,
  href,
  ariaLabel,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
  href?: string;
  ariaLabel?: string;
}) {
  const content = (
    <>
      <span className="hidden shrink-0 text-muted min-[400px]:block">{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="mt-0.5 text-sm leading-snug font-medium">{children}</dd>
      </div>
    </>
  );

  const className = "flex items-center gap-3 bg-surface p-3 min-[400px]:p-4";

  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ariaLabel}
      className={`${className} press hover:bg-surface-muted`}
    >
      {content}
    </a>
  ) : (
    <div className={className}>{content}</div>
  );
}

/**
 * The four facts a shopper scans first: rating, place, delivery, availability.
 * A services-only provider delivers nothing, so it says how booking is paid
 * instead of quoting a delivery fee.
 */
export function StoreInfoBar({ store, servicesOnly = false }: { store: Store; servicesOnly?: boolean }) {
  const destination =
    store.latitude !== null && store.longitude !== null
      ? `${store.latitude},${store.longitude}`
      : [store.address, store.city, store.region, "Ghana"].filter(Boolean).join(", ");
  const directionsHref = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;

  return (
    <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line min-[320px]:grid-cols-2 lg:grid-cols-4">
      <Cell icon={<Star className="size-5" aria-hidden />} label="Rating">
        {store.rating > 0 ? <span className="tabular-nums">{store.rating.toFixed(1)} / 5</span> : "New on ODOS"}
      </Cell>
      <Cell
        icon={<MapPin className="size-5" aria-hidden />}
        label="Location"
        href={directionsHref}
        ariaLabel={`Get directions to ${store.name} in Google Maps`}
      >
        {store.city ?? "Ghana"}
      </Cell>
      {servicesOnly ? (
        <Cell icon={<ShieldCheck className="size-5" aria-hidden />} label="Payment">
          Held until the job is done
        </Cell>
      ) : (
        <Cell icon={<Truck className="size-5" aria-hidden />} label="Delivery">
          <span className="tabular-nums">
            {store.deliveryFeeFrom === null ? (store.deliveryBadge ?? "At checkout") : store.deliveryFeeFrom === 0 ? "Free" : `From ${formatMoneyCompact(store.deliveryFeeFrom)}`}
          </span>
        </Cell>
      )}
      <Cell icon={store.isOnVacation ? <TreePalm className="size-5" aria-hidden /> : <Clock className="size-5" aria-hidden />} label="Status">
        {store.isOnVacation ? (
          "On vacation"
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="size-4 text-success" aria-hidden />
            {servicesOnly ? "Taking bookings" : "Taking orders"}
          </span>
        )}
      </Cell>
    </dl>
  );
}
