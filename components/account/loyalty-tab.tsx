"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Award, Gift, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { inputClass } from "@/components/ui/field";
import { QueryError } from "@/components/ui/query-error";
import { useLoyalty, useRedeemPoints } from "@/hooks/use-loyalty";
import { cn } from "@/libs/cn";
import { AccountSection } from "./account-section";
import { formatDateTime, formatMoney } from "@/libs/format";
import { POINTS_PER_GHS } from "@/types/loyalty";

const TIER_LABEL: Record<string, string> = {
  bronze: "Bronze",
  silver: "Silver",
  gold: "Gold",
  platinum: "Platinum",
};

function RedeemForm({ totalPoints }: { totalPoints: number }) {
  const redeem = useRedeemPoints();
  const [points, setPoints] = useState<number | "">(POINTS_PER_GHS);

  const amount = typeof points === "number" ? points : 0;
  // The backend rejects anything below one cedi's worth, or not a whole multiple of it.
  const invalid = amount < POINTS_PER_GHS || amount % POINTS_PER_GHS !== 0 || amount > totalPoints;

  const onRedeem = () =>
    redeem.mutate(amount, {
      onSuccess: (result) => {
        // A rejected amount comes back as 200 with `success: false`, not an error status.
        if (result.success) toast.success(result.message);
        else toast.error(result.message);
      },
      onError: (error) => toast.error(error instanceof Error ? error.message : "We couldn't redeem those points."),
    });

  return (
    <AccountSection
      title="Redeem points"
      description={`${POINTS_PER_GHS} points = ${formatMoney(1)}. Redeemed points are added to your ODOS Wallet.`}
    >
      <div className="flex max-w-md flex-col gap-2.5 sm:flex-row">
        <input
          type="number"
          inputMode="numeric"
          min={POINTS_PER_GHS}
          step={POINTS_PER_GHS}
          max={totalPoints}
          value={points}
          onChange={(e) => setPoints(e.target.value ? Number(e.target.value) : "")}
          aria-label="Points to redeem"
          className={cn(inputClass, "sm:flex-1")}
        />
        <Button type="button" variant="accent" onClick={onRedeem} disabled={invalid || redeem.isPending} className="w-full sm:w-auto">
          {redeem.isPending ? "Redeeming…" : `Redeem ${formatMoney(amount / POINTS_PER_GHS)}`}
        </Button>
      </div>

      {amount > totalPoints && <p role="alert" className="mt-2 text-xs text-danger">You only have {totalPoints} points.</p>}
    </AccountSection>
  );
}

export function LoyaltyTab() {
  const { account, history } = useLoyalty();

  if (account.isPending) {
    return (
      <div className="space-y-5" aria-busy="true">
        <div className="h-36 animate-pulse rounded-xl bg-surface-muted" />
        <div className="h-32 animate-pulse rounded-xl bg-surface-muted" />
      </div>
    );
  }

  if (account.isError) {
    return <QueryError error={account.error} onRetry={() => account.refetch()} title="We couldn’t load your rewards" />;
  }

  const data = account.data;
  if (!data) return null;

  const { benefits } = data;

  return (
    <div>
      <AccountSection
        title="Points balance"
        action={<Badge tone="accent">{TIER_LABEL[data.tier] ?? data.tier}</Badge>}
      >
        <p className="text-3xl font-bold tracking-[-0.03em] tabular-nums sm:text-4xl">{data.totalPoints.toLocaleString()}</p>
        <p className="mt-1 text-sm text-muted">Worth {formatMoney(data.pointsValue)}</p>

        <div className="mt-6 max-w-md">
          <div className="flex items-center justify-between text-[13px] text-muted">
            <span>Progress to the next tier</span>
            <span className="tabular-nums">{Math.round(data.tierProgressPercent)}%</span>
          </div>
          <div
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-muted"
            role="progressbar"
            aria-label="Tier progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(data.tierProgressPercent)}
          >
            <div className="h-full rounded-full bg-foreground" style={{ width: `${data.tierProgressPercent}%` }} />
          </div>
          <p className="mt-2 text-[13px] text-muted">
            Lifetime spend <span className="tabular-nums">{formatMoney(data.lifetimeSpend)}</span>
          </p>
        </div>

        {/* What the tier gives, as a plain list -- three icon cards made these
            look like marketing tiles rather than facts about the account. */}
        <dl className="mt-7 grid grid-cols-1 divide-y divide-line border-y border-line text-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="flex items-center gap-3 py-3 sm:px-4 sm:first:pl-0">
            <Gift className="size-4 shrink-0 text-muted" aria-hidden />
            <div>
              <dt className="text-[13px] text-muted">Tier discount</dt>
              <dd className="font-medium tabular-nums">{benefits.discountPercent}% off</dd>
            </div>
          </div>
          <div className="flex items-center gap-3 py-3 sm:px-4">
            <Award className="size-4 shrink-0 text-muted" aria-hidden />
            <div>
              <dt className="text-[13px] text-muted">Points on every order</dt>
              <dd className="font-medium tabular-nums">{benefits.pointsMultiplier}× points</dd>
            </div>
          </div>
          <div className="flex items-center gap-3 py-3 sm:px-4">
            <Truck className="size-4 shrink-0 text-muted" aria-hidden />
            <div>
              <dt className="text-[13px] text-muted">Free delivery</dt>
              <dd className="font-medium tabular-nums">
                {benefits.freeShippingThreshold > 0 ? `Over ${formatMoney(benefits.freeShippingThreshold)}` : "Not yet"}
              </dd>
            </div>
          </div>
        </dl>
      </AccountSection>

      <RedeemForm totalPoints={data.totalPoints} />

      <AccountSection title="Points history">
        {history.isPending ? (
          <div className="space-y-2" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-surface-muted" />
            ))}
          </div>
        ) : (history.data ?? []).length === 0 ? (
          <EmptyState
            icon={<Award className="size-6 text-muted" aria-hidden />}
            iconBadge
            title="No points yet"
            description="You'll earn points on every order you place."
            className="py-10"
          />
        ) : (
          <ul className="divide-y divide-line">
            {(history.data ?? []).map((tx) => (
              <li key={tx.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm font-medium break-words">{tx.reason}</p>
                  <p className="text-xs text-muted">{formatDateTime(tx.createdAt)}</p>
                </div>
                <span className={cn("shrink-0 font-medium tabular-nums", tx.points >= 0 ? "text-success" : "text-muted")}>
                  {tx.points >= 0 ? "+" : "−"}
                  {Math.abs(tx.points).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </AccountSection>
    </div>
  );
}
