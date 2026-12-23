"use client";

import { Megaphone } from "lucide-react";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryError } from "@/components/ui/query-error";
import { CampaignCard } from "@/components/home/campaign-card";
import { useCampaigns } from "@/hooks/use-catalog";

/** Every live campaign; scheduling and visibility are decided server-side. */
export function CampaignsIndexView() {
  const campaigns = useCampaigns();

  if (campaigns.isPending) {
    return (
      <Container className="py-10">
        <div className="h-96 animate-pulse rounded-2xl bg-surface-muted" aria-busy="true" />
      </Container>
    );
  }
  if (campaigns.isError) {
    return (
      <Container className="py-10">
        <QueryError error={campaigns.error} onRetry={() => campaigns.refetch()} />
      </Container>
    );
  }

  const rows = campaigns.data ?? [];

  return (
    <Container className="py-8 sm:py-12">
      <header className="mb-10">
        <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Campaigns</h1>
        <p className="mt-2 max-w-xl text-[15px] leading-7 text-muted">Shopping events running on ODOS right now.</p>
      </header>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="size-10 text-muted" aria-hidden />}
          title="No campaigns running"
          description="Seasonal sales and shopping events will appear here when they go live."
        />
      ) : (
        // Stacked full-width rather than a two-up grid: this is the same large card the
        // homepage shows, and halving its width would make it a different component.
        <div className="mx-auto flex max-w-5xl flex-col gap-8">
          {rows.map((campaign, index) => (
            <CampaignCard
              as="h2"
              key={campaign.id}
              campaign={campaign}
              source="campaigns"
              priority={index === 0}
            />
          ))}
        </div>
      )}
    </Container>
  );
}

