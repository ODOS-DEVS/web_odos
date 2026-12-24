"use client";

import Link from "next/link";
import { ArrowLeft, BadgeCheck, MapPin, Share2, Star } from "lucide-react";
import { toast } from "sonner";
import { Container } from "@/components/ui/container";
import { Media } from "@/components/ui/media";
import { cn } from "@/libs/cn";
import type { ServiceDetail } from "@/types/services";

/**
 * Who is doing the work, before anything else: the business's own cover
 * photograph edge to edge, their mark and name set over it, and a band of
 * the few numbers that say whether to trust them.
 *
 * The cover is the store's banner. Without one, the listing's first photo or
 * finished job stands in, and without those a quiet tint, never a stock image.
 */
export function ProviderHero({ service }: { service: ServiceDetail }) {
  const provider = service.provider;
  const name = provider?.name ?? service.providerName ?? service.title;
  const cover = provider?.coverUrl ?? service.projects[0]?.coverUrl ?? service.images[0] ?? null;
  const verified = (provider?.verification ?? service.providerVerification) === "verified";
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

  const stats = providerStats(service, verified);

  return (
    <header>
      <div className="relative isolate h-[20rem] overflow-hidden bg-neutral-900 sm:h-[27rem] lg:h-[33rem]">
        {cover ? (
          <Media src={cover} name={name} priority sizes="100vw" className="absolute inset-0 bg-neutral-900" />
        ) : (
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(90% 120% at 80% 0%, color-mix(in oklab, var(--accent) 55%, transparent) 0%, transparent 60%), linear-gradient(160deg, #2a2620 0%, #14120f 100%)",
            }}
          />
        )}
        {/* Two layers: a light veil so white type holds on a bright photo, and
            a deep floor where the name sits. */}
        <span aria-hidden className="absolute inset-0 bg-black/15" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

        <Container className="relative flex h-full flex-col justify-between pt-4 pb-16 sm:pt-6 sm:pb-20">
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/services"
              className="press inline-flex items-center gap-1.5 rounded-full bg-black/35 px-3.5 py-2 text-sm font-medium text-white backdrop-blur-md hover:bg-black/55 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
            >
              <ArrowLeft className="size-4" aria-hidden />
              All services
            </Link>
            <button
              type="button"
              onClick={share}
              className="press inline-flex items-center gap-1.5 rounded-full bg-black/35 px-3.5 py-2 text-sm font-medium text-white backdrop-blur-md hover:bg-black/55 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
            >
              <Share2 className="size-4" aria-hidden />
              Share
            </button>
          </div>

          <div className="flex items-end gap-4 sm:gap-6">
            <Media
              src={provider?.logoUrl}
              name={name}
              sizes="128px"
              className="size-20 shrink-0 rounded-2xl bg-white shadow-md ring-2 ring-white/90 sm:size-28 lg:size-32"
            />
            <div className="min-w-0 pb-1 text-white">
              {city && (
                <p className="mb-1.5 inline-flex items-center gap-1 text-xs font-medium text-white/80 sm:text-sm">
                  <MapPin className="size-3.5" aria-hidden />
                  {city}
                </p>
              )}
              <p className="flex items-center gap-2 sm:gap-3">
                {provider ? (
                  <Link
                    href={`/stores/${provider.slug}/services`}
                    className="truncate rounded-md text-3xl font-bold tracking-tight [text-shadow:0_2px_24px_rgba(0,0,0,0.35)] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-white sm:text-5xl lg:text-6xl"
                  >
                    {name}
                  </Link>
                ) : (
                  <span className="truncate text-3xl font-bold tracking-tight sm:text-5xl lg:text-6xl">{name}</span>
                )}
                {verified && (
                  <span title="Verified: ODOS checked this provider's credentials" className="inline-flex shrink-0">
                    <BadgeCheck className="size-7 fill-accent text-white sm:size-9" aria-hidden />
                    <span className="sr-only">Verified provider</span>
                  </span>
                )}
              </p>
              {provider?.headline && (
                <p className="mt-1.5 line-clamp-2 max-w-2xl text-sm text-white/85 sm:text-lg">{provider.headline}</p>
              )}
            </div>
          </div>
        </Container>
      </div>

      {stats.length > 0 && (
        <Container>
          <dl
            className={cn(
              "relative z-10 -mt-10 grid gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-[0_18px_50px_-20px_rgba(0,0,0,0.35)] sm:-mt-12",
              stats.length === 1 ? "grid-cols-1" : stats.length === 3 ? "grid-cols-3" : "grid-cols-2",
              stats.length >= 4 && "sm:grid-cols-4",
            )}
          >
            {stats.map((stat) => (
              <div key={stat.label} className="flex min-w-0 flex-col justify-center bg-surface px-3 py-3.5 sm:px-6 sm:py-5">
                {/* The label comes first for assistive tech; the number leads visually. */}
                <dt className="order-2 mt-0.5 text-xs text-muted sm:text-sm">{stat.label}</dt>
                <dd className="order-1 flex items-center gap-1.5 text-xl font-bold tracking-tight tabular-nums min-[400px]:text-2xl sm:text-3xl">
                  {stat.icon}
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </Container>
      )}
    </header>
  );
}

type Stat = { value: string; label: string; icon?: React.ReactNode };

/** Only numbers the platform actually knows; a missing one is left out, never zero-filled. */
function providerStats(service: ServiceDetail, verified: boolean): Stat[] {
  const provider = service.provider;
  const stats: Stat[] = [];
  const reviews = provider?.reviewCount ?? service.reviewCount;
  const rating = provider?.rating && provider.rating > 0 ? provider.rating : service.rating;
  if (reviews > 0 && rating) {
    stats.push({
      value: rating.toFixed(1),
      label: `from ${reviews} review${reviews === 1 ? "" : "s"}`,
      icon: <Star className="size-5 fill-warning text-warning sm:size-6" aria-hidden />,
    });
  }
  const jobs = provider?.completedJobs ?? 0;
  if (jobs > 0) stats.push({ value: jobs.toLocaleString("en-GB"), label: `job${jobs === 1 ? "" : "s"} completed on ODOS` });
  const years = provider?.yearsExperience ?? 0;
  if (years > 0) stats.push({ value: String(years), label: `year${years === 1 ? "" : "s"} in the trade` });
  if (verified) {
    stats.push({
      value: "Verified",
      label: "credentials checked by ODOS",
      icon: <BadgeCheck className="size-5 text-accent sm:size-6" aria-hidden />,
    });
  }
  const since = provider?.memberSince ? new Date(provider.memberSince) : null;
  if (since && !Number.isNaN(since.getTime()) && stats.length < 4) {
    stats.push({ value: String(since.getFullYear()), label: "on ODOS since" });
  }
  return stats.slice(0, 4);
}
