"use client";

import { Award, BadgeCheck, Briefcase, MapPin, Users } from "lucide-react";
import { Media } from "@/components/ui/media";
import { SectionHeading } from "@/components/ui/section-heading";
import { locationModeLabel } from "@/libs/service-bookings";
import { usePublicTeam } from "@/hooks/use-services";
import type { Store } from "@/types/catalog";

/**
 * Who this provider is, on their own page.
 *
 * The service detail page carries a compact version of this in its sidebar,
 * for the moment someone is deciding on one job. This is the fuller answer
 * for someone deciding on the business — including the people who actually
 * turn up, which only exists here because a profile has room for it.
 *
 * Everything shown was given by the provider in order to be shown. Nothing
 * from the verification file appears, and the team carries no contact
 * details: a customer reaches the business, not an individual employee.
 */
export function StoreProviderPanel({ store }: { store: Store }) {
  const team = usePublicTeam(store.id);
  const verified = store.providerVerification === "verified";
  const members = team.data ?? [];

  const modes = store.providerLocationModes
    .map((mode) => locationModeLabel(mode))
    .filter((label) => label !== null);

  const facts = [
    store.providerYearsExperience !== null && store.providerYearsExperience > 0
      ? {
          icon: <Briefcase className="size-4" aria-hidden />,
          label: "Experience",
          value: `${store.providerYearsExperience} year${store.providerYearsExperience === 1 ? "" : "s"} doing this work`,
        }
      : null,
    store.providerServiceAreas.length > 0
      ? {
          icon: <MapPin className="size-4" aria-hidden />,
          label: "Areas covered",
          value: store.providerServiceAreas.join(", "),
        }
      : null,
    modes.length > 0
      ? { icon: <Users className="size-4" aria-hidden />, label: "Where the work happens", value: modes.join(", ") }
      : null,
  ].filter((fact) => fact !== null);

  // A provider who filled none of this in gets no empty shell of a section.
  const hasAnything =
    facts.length > 0 ||
    store.providerCredentials.length > 0 ||
    store.providerPortfolioUrls.length > 0 ||
    members.length > 0 ||
    Boolean(store.providerBio);
  if (!hasAnything) return null;

  return (
    <section>
      <SectionHeading
        title="About this provider"
        description={store.providerHeadline ?? undefined}
      />

      <div className="mt-4 space-y-6 rounded-xl border border-line bg-surface p-5 sm:p-6">
        {verified && (
          <p className="flex items-center gap-2 text-sm text-success">
            <BadgeCheck className="size-4 shrink-0" aria-hidden />
            ODOS has checked this provider&apos;s credentials
          </p>
        )}

        {store.providerBio && (
          <p className="text-sm leading-7 whitespace-pre-line text-muted">{store.providerBio}</p>
        )}

        {facts.length > 0 && (
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {facts.map((fact) => (
              <div key={fact.label} className="flex items-start gap-2.5">
                <span className="mt-0.5 shrink-0 text-muted">{fact.icon}</span>
                <div className="min-w-0">
                  <dt className="text-xs text-muted">{fact.label}</dt>
                  <dd className="text-sm">{fact.value}</dd>
                </div>
              </div>
            ))}
          </dl>
        )}

        {store.providerCredentials.length > 0 && (
          <div className="flex items-start gap-2.5 border-t border-line pt-5">
            <Award className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
            <div className="min-w-0">
              <p className="text-xs text-muted">Certifications and training</p>
              <ul className="mt-1 space-y-0.5 text-sm">
                {store.providerCredentials.map((credential) => (
                  <li key={credential}>{credential}</li>
                ))}
              </ul>
              {/* Said plainly either way. A certificate a customer reads as
                  checked, when nobody has checked it, is worse than none. */}
              <p className="mt-1.5 text-xs text-muted">
                {verified ? "Checked by ODOS" : "As stated by the provider — not yet checked by ODOS"}
              </p>
            </div>
          </div>
        )}

        {members.length > 0 && (
          <div className="border-t border-line pt-5">
            <p className="text-xs text-muted">Who you might meet</p>
            <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {members.map((member) => (
                <li key={member.id} className="flex items-center gap-3">
                  <Media
                    src={member.avatarUrl}
                    name={member.fullName}
                    sizes="40px"
                    className="size-10 shrink-0 rounded-full"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{member.fullName}</p>
                    <p className="truncate text-xs text-muted">
                      {member.roleTitle ?? (member.specialties.join(", ") || "Team member")}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {store.providerPortfolioUrls.length > 0 && (
          <div className="border-t border-line pt-5">
            <p className="text-xs text-muted">Their work</p>
            <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
              {store.providerPortfolioUrls.map((url, index) => (
                <Media
                  key={url}
                  src={url}
                  name={`${store.name} — work sample ${index + 1}`}
                  sizes="(min-width:640px) 160px, 110px"
                  className="aspect-square w-full rounded-xl"
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
