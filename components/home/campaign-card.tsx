"use client";

import Link from "next/link";
import { Clock } from "lucide-react";
import { Media } from "@/components/ui/media";
import { campaignTiming } from "@/libs/campaign-timing";
import { cn } from "@/libs/cn";
import { inkFor } from "@/libs/contrast";
import { trackPromoClick, usePromoImpression } from "@/libs/promo-analytics";
import type { Campaign } from "@/types/catalog";

const DATE = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

const formatRange = (startsAt: string | null, endsAt: string | null): string | null => {
  const start = startsAt ? new Date(startsAt) : null;
  const end = endsAt ? new Date(endsAt) : null;
  const ok = (d: Date | null): d is Date => Boolean(d) && !Number.isNaN(d!.getTime());
  if (ok(start) && ok(end)) return `${DATE.format(start)} – ${DATE.format(end)}`;
  if (ok(end)) return `Until ${DATE.format(end)}`;
  if (ok(start)) return `From ${DATE.format(start)}`;
  return null;
};

/** One fact about the campaign: a quiet label on the left, the value beside it. */
function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-4 py-2.5">
      <dt className="w-24 shrink-0 text-[13px] text-muted">{label}</dt>
      <dd className="min-w-0 text-sm font-medium tabular-nums">{children}</dd>
    </div>
  );
}

/**
 * One campaign, as a large split card: artwork on the left, the pitch on the right.
 *
 * Full-bleed photograph down one half, a small tag sitting over it, and a panel opposite holding
 * the title, a quiet subtitle, and a short list of facts (when, what's inside). Every campaign renders through this
 * one component; only its content changes, so a Christmas sale and a Black Friday sale are the
 * same object with different words and artwork.
 *
 * The tag and the primary button are the only places the campaign's theme colour is used.
 * Tinting the whole panel, as this card used to, made the title unreadable on pale themes and
 * meant two campaigns side by side looked like two different components.
 */
export function CampaignCard({
  campaign,
  source = "home",
  className,
  priority = false,

  as: Heading = "h3",}: {
  campaign: Campaign;
  source?: string;
  className?: string;
  /** Set on the first slide so the artwork is not lazy-loaded above the fold. */
  priority?: boolean;
  /**
   * Heading level for the campaign title.
   *
   * h3 on the home page, where these sit under a section's h2. On /campaigns
   * the page heading is h1 and nothing sits between, so h3 skipped a level.
   */
  as?: "h2" | "h3";
}) {
  usePromoImpression("campaign", campaign.id, source);

  const timing = campaignTiming(campaign);
  const range = formatRange(campaign.startsAt, campaign.endsAt);
  const accent = campaign.themeColor ?? "var(--accent)";
  const ink = inkFor(campaign.themeColor);
  const onAccent = campaign.themeColor ? (ink === "light" ? "#fff" : "#111827") : "var(--background)";

  return (
    <Link
      href={`/campaigns/${campaign.slug}`}
      onClick={() => trackPromoClick("campaign", campaign.id, source)}
      aria-label={`${campaign.title} campaign`}
      className={cn(
        "group block overflow-hidden rounded-2xl border border-line bg-surface",
        "transition-colors duration-200 hover:border-foreground/30",
        className,
      )}
    >
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,0.92fr)_minmax(0,1fr)]">
        {/* Artwork. Fixed aspect on its own so a tall or wide upload is cropped, never stretched. */}
        <div className="relative">
          <Media
            src={campaign.bannerImageUrl ?? campaign.thumbnailImageUrl}
            name={campaign.title}
            sizes="(min-width: 768px) 45vw, 100vw"
            priority={priority}
            className="aspect-[4/3] w-full sm:aspect-[16/10] md:h-full md:min-h-[21rem] md:aspect-auto"
            imgClassName="object-cover"
          />

          <span
            className="absolute top-4 left-4 inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold"
            style={{ backgroundColor: accent, color: onAccent }}
          >
            {campaign.isFeatured ? "Featured" : "Campaign"}
          </span>

          {timing?.urgent && (
            <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-md bg-surface px-2.5 py-1 text-xs font-semibold">
              <Clock className="size-3.5" aria-hidden />
              {timing.label}
            </span>
          )}
        </div>

        {/* Pitch: title, then the facts as a short definition list. */}
        <div className="flex min-w-0 flex-col gap-5 p-6 sm:p-8 lg:p-10">
          <div className="min-w-0">
            <Heading className="text-2xl leading-tight font-bold tracking-[-0.03em] text-balance sm:text-[1.75rem]">
              {campaign.title}
            </Heading>
            {campaign.subtitle && (
              <p className="mt-1.5 line-clamp-2 text-sm text-muted">{campaign.subtitle}</p>
            )}
          </div>

          {campaign.description && (
            <p className="line-clamp-3 text-sm leading-6 text-muted">{campaign.description}</p>
          )}

          <dl className="divide-y divide-line border-y border-line">
            {range && <Fact label="Dates">{range}</Fact>}
            {timing && !timing.urgent && <Fact label="Time left">{timing.label}</Fact>}
            <Fact label="Products">
              {campaign.productCount > 0
                ? `${campaign.productCount} ${campaign.productCount === 1 ? "product" : "products"} from ODOS vendors`
                : "Products arriving soon"}
            </Fact>
          </dl>

          <span
            className="mt-auto inline-flex h-11 w-fit items-center rounded-lg px-5 text-sm font-semibold transition-opacity group-hover:opacity-90"
            style={{ backgroundColor: accent, color: onAccent }}
          >
            Shop the campaign
          </span>
        </div>
      </div>
    </Link>
  );
}
