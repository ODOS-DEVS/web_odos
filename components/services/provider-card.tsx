"use client";

import Link from "next/link";
import { Award, BadgeCheck, Briefcase, MapPin, ShieldCheck } from "lucide-react";
import { Media } from "@/components/ui/media";
import { locationModeLabel } from "@/libs/service-bookings";
import type { Store } from "@/types/catalog";

/**
 * Who the customer is actually hiring.
 *
 * A shop is judged on its products; a provider is judged on themselves. Until
 * the application started asking, there was nothing to show but a name, a town
 * and a star rating — which is very little to go on when the decision is
 * whether to let someone into your house.
 *
 * Everything here was given by the provider in order to be shown. Nothing from
 * the verification file appears: no Ghana Card, no registration number.
 */
export function ProviderCard({ store }: { store: Store }) {
  const verified = store.providerVerification === "verified";
  const areas = store.providerServiceAreas;
  const modes = store.providerLocationModes
    .map((mode) => locationModeLabel(mode))
    .filter((label) => label !== null);

  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="text-sm font-semibold">About the provider</h2>

      <Link href={`/stores/${store.slug}`} className="press mt-3 flex items-center gap-3">
        <Media src={store.logoUrl} name={store.name} sizes="48px" className="size-12 shrink-0 rounded-xl" />
        <span className="min-w-0">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-sm font-medium">{store.name}</span>
            {verified && <BadgeCheck className="size-4 shrink-0 text-success" aria-label="Credentials verified" />}
          </span>
          <span className="block truncate text-xs text-muted">
            {store.providerHeadline ?? ([store.city, store.region].filter(Boolean).join(", ") || "ODOS provider")}
          </span>
        </span>
      </Link>

      {store.providerBio && (
        <p className="mt-3 text-xs leading-5 whitespace-pre-line text-muted">{store.providerBio}</p>
      )}

      <dl className="mt-4 space-y-2.5 border-t border-line pt-4 text-xs">
        {store.providerYearsExperience !== null && store.providerYearsExperience > 0 && (
          <div className="flex items-start gap-2">
            <Briefcase className="mt-0.5 size-3.5 shrink-0 text-muted" aria-hidden />
            <dt className="sr-only">Experience</dt>
            <dd>
              {store.providerYearsExperience} year{store.providerYearsExperience === 1 ? "" : "s"} doing this work
            </dd>
          </div>
        )}

        {store.providerCredentials.length > 0 && (
          <div className="flex items-start gap-2">
            <Award className="mt-0.5 size-3.5 shrink-0 text-muted" aria-hidden />
            <dt className="sr-only">Certifications</dt>
            <dd>
              <ul>
                {store.providerCredentials.map((credential) => (
                  <li key={credential}>{credential}</li>
                ))}
              </ul>
              {/* Said plainly. A certificate a customer reads as checked, when
                  nobody has checked it, is worse than no certificate at all. */}
              <span className="mt-1 block text-muted">
                {verified ? "Checked by ODOS" : "As stated by the provider — not yet checked by ODOS"}
              </span>
            </dd>
          </div>
        )}

        {areas.length > 0 && (
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted" aria-hidden />
            <dt className="sr-only">Areas covered</dt>
            <dd>Travels to {areas.join(", ")}</dd>
          </div>
        )}

        {modes.length > 0 && (
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-muted" aria-hidden />
            <dt className="sr-only">Where the work happens</dt>
            <dd>{modes.join(" · ")}</dd>
          </div>
        )}

        {store.rating > 0 && (
          <div className="flex items-start gap-2">
            <BadgeCheck className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
            <dt className="sr-only">Rating</dt>
            <dd>{store.rating.toFixed(1)} average across their ODOS work</dd>
          </div>
        )}
      </dl>

      {store.providerPortfolioUrls.length > 0 && (
        <div className="mt-4 border-t border-line pt-4">
          <p className="text-xs font-medium">Their work</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {store.providerPortfolioUrls.slice(0, 6).map((url, index) => (
              <Media
                key={url}
                src={url}
                name={`${store.name} — work sample ${index + 1}`}
                sizes="96px"
                className="aspect-square w-full rounded-lg"
              />
            ))}
          </div>
        </div>
      )}

      <p className="mt-4 flex items-start gap-1.5 text-xs text-muted">
        <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Always agree the scope and price in writing before work starts.
      </p>
    </div>
  );
}
