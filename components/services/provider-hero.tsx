"use client";

import Link from "next/link";
import { BadgeCheck, Briefcase, CalendarCheck, MapPin, Share2, Star } from "lucide-react";
import { toast } from "sonner";
import { Media } from "@/components/ui/media";
import { cn } from "@/libs/cn";
import type { ServiceDetail } from "@/types/services";

/**
 * Who is doing the work, before anything else: their cover, their mark, and
 * whether ODOS has checked their credentials.
 *
 * The cover is the store's banner. Without one, the listing's own first
 * photograph stands in, and without that a quiet tint -- never a stock image.
 */
export function ProviderHero({ service }: { service: ServiceDetail }) {
  const provider = service.provider;
  const name = provider?.name ?? service.providerName ?? service.title;
  const cover = provider?.coverUrl ?? service.images[0] ?? service.projects[0]?.coverUrl ?? null;
  const verified = (provider?.verification ?? service.providerVerification) === "verified";
  const rating = service.reviewCount > 0 ? service.rating : null;
  const city = provider?.city ?? service.providerCity;

  const share = async () => {
    const url = window.location.href.split("?")[0];
    try {
      if (navigator.share) {
        await navigator.share({ title: `${service.title} by ${name}`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      // Dismissing the share sheet is not an error worth reporting.
    }
  };

  return (
    <header>
      <div className="relative aspect-[16/9] overflow-hidden rounded-3xl bg-surface-muted sm:aspect-[21/8]">
        {cover ? (
          <Media src={cover} name={name} priority sizes="100vw" className="absolute inset-0" />
        ) : (
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(120% 140% at 85% 0%, var(--accent-soft) 0%, transparent 55%), radial-gradient(90% 120% at 0% 100%, var(--surface-muted) 0%, var(--surface) 70%)",
            }}
          />
        )}
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/45 to-transparent" />
        <button
          type="button"
          onClick={share}
          className="press absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3.5 py-2 text-sm font-medium text-white backdrop-blur-md hover:bg-black/60 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none sm:top-4 sm:right-4"
        >
          <Share2 className="size-4" aria-hidden />
          Share
        </button>
      </div>

      <div className="relative z-10 -mt-12 flex items-end gap-4 px-3 sm:-mt-16 sm:gap-5 sm:px-8">
        <Media
          src={provider?.logoUrl}
          name={name}
          sizes="128px"
          className="size-24 shrink-0 rounded-3xl shadow-lg ring-4 ring-background sm:size-32"
        />
        <div className="min-w-0 pb-1">
          {provider ? (
            <Link
              href={`/stores/${provider.slug}/services`}
              className="group inline-flex max-w-full items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span className="truncate text-xl font-bold tracking-tight group-hover:underline sm:text-2xl">{name}</span>
              {verified && <VerifiedMark />}
            </Link>
          ) : (
            <span className="inline-flex items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl">
              {name}
              {verified && <VerifiedMark />}
            </span>
          )}
          {provider?.headline && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{provider.headline}</p>}
        </div>
      </div>

      <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 px-3 text-sm sm:px-8" aria-label="About the provider">
        {rating !== null && (
          <li>
            <a href="#reviews" className="inline-flex items-center gap-1.5 hover:underline">
              <Star className="size-4 fill-warning text-warning" aria-hidden />
              <span className="font-semibold tabular-nums">{rating.toFixed(1)}</span>
              <span className="text-muted">
                {service.reviewCount} review{service.reviewCount === 1 ? "" : "s"}
              </span>
            </a>
          </li>
        )}
        {verified && (
          <Fact icon={BadgeCheck} className="text-accent">
            Credentials checked by ODOS
          </Fact>
        )}
        {provider?.yearsExperience ? (
          <Fact icon={Briefcase}>
            {provider.yearsExperience} year{provider.yearsExperience === 1 ? "" : "s"} in the trade
          </Fact>
        ) : null}
        {service.bookingCount > 0 && (
          <Fact icon={CalendarCheck}>
            {service.bookingCount} booking{service.bookingCount === 1 ? "" : "s"} done
          </Fact>
        )}
        {city && <Fact icon={MapPin}>{city}</Fact>}
      </ul>
    </header>
  );
}

function VerifiedMark() {
  return (
    <span title="Verified: ODOS checked this provider's credentials" className="inline-flex shrink-0">
      <BadgeCheck className="size-6 fill-accent text-background" aria-hidden />
      <span className="sr-only">Verified provider</span>
    </span>
  );
}

function Fact({
  icon: Icon,
  children,
  className,
}: {
  icon: typeof Star;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <li className="inline-flex items-center gap-1.5 text-muted">
      <Icon className={cn("size-4", className)} aria-hidden />
      {children}
    </li>
  );
}
