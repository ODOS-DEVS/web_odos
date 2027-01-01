"use client";

import { AccountSection } from "./account-section";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Check, Copy, Ticket } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { inputClass } from "@/components/ui/field";
import { useSavedVouchers } from "@/hooks/use-vouchers";
import { cn } from "@/libs/cn";
import { formatMoneyCompact } from "@/libs/format";
import type { SavedVoucher } from "@/types/voucher";

function formatVoucherDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function RedeemForm() {
  const { redeem } = useSavedVouchers();
  const [code, setCode] = useState("");

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    redeem.mutate(code, {
      onSuccess: (result) => {
        if (result === "ok") {
          toast.success("Voucher added to your wallet");
          setCode("");
        } else if (result === "already-redeemed") {
          toast.error("You've already redeemed this code");
        } else {
          toast.error("That code isn't valid or has expired");
        }
      },
      onError: () => toast.error("We couldn't redeem that code. Please try again."),
    });
  };

  return (
    <AccountSection title="Redeem a code" description="Got a code from a store or a promotion? Add it here and it’s saved for checkout.">
    <form onSubmit={onSubmit} aria-label="Redeem a voucher code">
      <div className="flex max-w-md flex-col gap-2.5 sm:flex-row">
        <input
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="Enter voucher code"
          aria-label="Voucher code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className={cn(inputClass, "sm:flex-1")}
        />
        <Button type="submit" variant="primary" disabled={!code.trim() || redeem.isPending} className="w-full sm:w-auto">
          {redeem.isPending ? "Redeeming…" : "Redeem"}
        </Button>
      </div>
    </form>
    </AccountSection>
  );
}

function SavedVoucherCard({ voucher }: { voucher: SavedVoucher & { status: string } }) {
  const usable = voucher.status === "active";
  // The wallet also calls a voucher its shop has paused "expired"; only a past date is.
  const expired = Boolean(voucher.expiresAt && new Date(voucher.expiresAt) < new Date());
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(voucher.code);
      setCopied(true);
      toast.success("Code copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy the code");
    }
  };

  return (
    <div className="flex min-w-0 flex-col justify-between rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className={cn("min-w-0 text-xl font-semibold tracking-tight break-words", !usable && "text-muted")}>{voucher.rewardText}</p>
        <Badge tone={usable ? "accent" : "neutral"} className="shrink-0">{usable ? voucher.label : voucher.status === "used" ? "Used" : expired ? "Expired" : "Not available"}</Badge>
      </div>
      <p className="mt-1 text-sm text-muted">
        {voucher.minSpend > 0 ? `Min spend ${formatMoneyCompact(voucher.minSpend)}` : "No minimum spend"}
      </p>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
        <p className="text-[13px] text-muted tabular-nums">
          {voucher.expiresAt ? `${expired ? "Expired" : "Expires"} ${formatVoucherDate(voucher.expiresAt)}` : "No end date"}
        </p>
        {usable && (
          <button
            type="button"
            onClick={onCopy}
            aria-label={`Copy code ${voucher.code}`}
            className="press inline-flex h-9 max-w-full items-center gap-1.5 rounded-lg border border-dashed border-line px-3 text-xs font-semibold hover:border-foreground pointer-coarse:h-11"
          >
            {copied ? <Check className="size-3.5 shrink-0" aria-hidden /> : <Copy className="size-3.5 shrink-0" aria-hidden />}
            <span className="truncate">{voucher.code}</span>
          </button>
        )}
      </div>
    </div>
  );
}

export function VouchersTab() {
  const saved = useSavedVouchers().vouchers;
  // The ones that still work come first.
  const vouchers = [...saved].sort((a, b) => Number(b.status === "active") - Number(a.status === "active"));

  return (
    <div>
      <RedeemForm />

      <AccountSection title="Saved vouchers">
      {vouchers.length === 0 ? (
        <EmptyState
          icon={<Ticket className="size-6 text-muted" aria-hidden />}
          iconBadge
          title="No vouchers yet"
          description="Vouchers you save from a store, or redeem with a code, will show up here."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {vouchers.map((voucher) => (
            <SavedVoucherCard key={voucher.id} voucher={voucher} />
          ))}
        </div>
      )}
      </AccountSection>
    </div>
  );
}
