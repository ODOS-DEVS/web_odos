"use client";

import { AccountSection } from "./account-section";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ArrowDownLeft, ArrowUpRight, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { QueryError } from "@/components/ui/query-error";
import { LogoPill, TogglePill } from "@/components/ui/toggle-pill";
import { usePaymentOptions } from "@/hooks/use-payment-options";
import { useTopUpWallet, useWallet } from "@/hooks/use-wallet";
import { formatDateTime, formatMoney } from "@/libs/format";
import {
  pendingPaymentServerSnapshot,
  pendingPaymentSnapshot,
  rememberPendingPayment,
  subscribePendingPayment,
} from "@/libs/pending-payment";
import { rememberPaymentWindow } from "@/libs/payment-window";
import { TopUpResult } from "./topup-result";
import { walletKindTag } from "@/libs/wallet-kinds";

const QUICK_AMOUNTS = [50, 100, 200, 500];

function TopUpForm() {
  const router = useRouter();
  const methods = usePaymentOptions().filter((m) => m.kind !== "wallet");
  const topUpMutation = useTopUpWallet();

  const [amount, setAmount] = useState<number | "">(100);
  const [methodId, setMethodId] = useState(methods[0]?.id);
  const method = methods.find((m) => m.id === methodId) ?? methods[0];

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!amount || amount <= 0 || !method) return;
    // Opened inside the click, before the async call, or the browser treats the
    // popup as unrequested and blocks it. Pointed at the provider once we have
    // the URL. See the same pattern in checkout-view.
    const payWindow = window.open("", "_blank");
    rememberPaymentWindow(payWindow);

    topUpMutation.mutate(
      {
        amount,
        payment_type: method.kind,
        payment_label: method.label,
        // Same return address as checkout: the backend appends this top-up's
        // reference, and /payment/return forwards to the wallet.
        callback_url: `${window.location.origin}/payment/return`,
        cancel_url: `${window.location.origin}/account?tab=wallet`,
      },
      {
        onSuccess: (session) => {
          rememberPendingPayment(session.reference, "topup");
          if (payWindow && !payWindow.closed) {
            payWindow.location.replace(session.authorizationUrl);
            // Stay on the wallet and confirm it here: verifying is what credits
            // the balance, so this tab has to be the one that comes back to it.
            router.replace(`/account?tab=wallet&topup=${encodeURIComponent(session.reference)}`);
            return;
          }
          window.location.assign(session.authorizationUrl);
        },
        onError: (error) => {
          payWindow?.close();
          rememberPaymentWindow(null);
          toast.error(error instanceof Error ? error.message : "We couldn't start your top-up. Please try again.");
        },
      },
    );
  };

  return (
    <AccountSection title="Top up" description="Add money to pay for orders and bookings without entering payment details each time.">
    <form onSubmit={onSubmit} className="max-w-lg" aria-label="Top up your wallet">
      <div className="flex flex-wrap gap-2">
        {QUICK_AMOUNTS.map((value) => (
          <TogglePill key={value} selected={amount === value} onClick={() => setAmount(value)}>
            {formatMoney(value)}
          </TogglePill>
        ))}
      </div>

      <div className="mt-4">
        <label htmlFor="amount" className="mb-1.5 block text-sm font-medium">
          Amount
        </label>
        <input
          id="amount"
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value ? Number(e.target.value) : "")}
          className={inputClass}
        />
      </div>

      {methods.length > 0 && (
        <div className="mt-4">
          <p id="topup-method" className="mb-2 text-sm font-medium">Pay with</p>
          <div role="group" aria-labelledby="topup-method" className="flex flex-wrap gap-2">
            {methods.map((m) => (
              <LogoPill key={m.id} selected={methodId === m.id} logo={m.logo} label={m.label} onClick={() => setMethodId(m.id)} className="pointer-coarse:min-h-11" />
            ))}
          </div>
        </div>
      )}

      <Button type="submit" variant="accent" size="lg" className="mt-6 w-full sm:w-auto" disabled={topUpMutation.isPending || !amount || !method}>
        {topUpMutation.isPending ? "Starting payment…" : `Top up ${amount ? formatMoney(Number(amount)) : ""}`}
      </Button>
    </form>
    </AccountSection>
  );
}

export function WalletTab() {
  const { wallet, balance, transactions, isError, error, refetch } = useWallet();
  // Set when the shopper returns from a hosted top-up, by the redirect in
  // TopUpForm or by PendingPaymentResumer picking up an unfinished one.
  const searchParams = useSearchParams();
  // Cleared by the dismiss below so the banner does not come back on every render.
  const [dismissed, setDismissed] = useState(false);
  // Same backfill as checkout: KutanaPay's dashboard redirect arrives with no
  // reference on it, so the stash written when the top-up started is what
  // names the payment to verify.
  const stashed = useSyncExternalStore(
    subscribePendingPayment,
    pendingPaymentSnapshot,
    pendingPaymentServerSnapshot,
  );
  const reference = dismissed
    ? null
    : searchParams.get("topup") ??
      (stashed?.kind === "topup" ? stashed.reference : null);

  return (
    <div>
      {reference && (
        <div className="mb-8">
          <TopUpResult reference={reference} onDismiss={() => setDismissed(true)} />
        </div>
      )}

      <AccountSection title="Available balance">
        {isError && !wallet ? (
          <QueryError error={error} onRetry={() => refetch()} title="We couldn’t load your wallet" />
        ) : !wallet ? (
          <div className="h-10 w-40 animate-pulse rounded-lg bg-surface-muted" aria-busy="true" />
        ) : (
          <p className="flex min-w-0 items-center gap-3 text-3xl font-bold tracking-[-0.03em] break-all tabular-nums sm:text-4xl">
            <Wallet className="size-6 shrink-0 text-muted" aria-hidden />
            {formatMoney(balance)}
          </p>
        )}
      </AccountSection>

      <TopUpForm />

      {transactions.length > 0 && (
        <AccountSection title="Recent activity">
          <ul className="divide-y divide-line">
            {transactions.map((tx) => {
              const credit = tx.amount >= 0;
              return (
                <li key={tx.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={
                        credit
                          ? "grid size-8 shrink-0 place-items-center rounded-full bg-success-soft text-success"
                          : "grid size-8 shrink-0 place-items-center rounded-full bg-surface-muted text-muted"
                      }
                    >
                      {credit ? <ArrowUpRight className="size-4" aria-hidden /> : <ArrowDownLeft className="size-4" aria-hidden />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium break-words">{tx.title}</p>
                      <p className="flex flex-wrap gap-x-3 text-[13px] text-muted">
                        {walletKindTag(tx.kind) && <span>{walletKindTag(tx.kind)}</span>}
                        <span>{formatDateTime(tx.createdAt)}</span>
                      </p>
                    </div>
                  </div>
                  <span className={credit ? "shrink-0 font-medium tabular-nums text-success" : "shrink-0 font-medium tabular-nums"}>
                    <span className="sr-only">{credit ? "Credit " : "Debit "}</span>
                    {credit ? "+" : "−"}
                    {formatMoney(Math.abs(tx.amount))}
                  </span>
                </li>
              );
            })}
          </ul>
        </AccountSection>
      )}
    </div>
  );
}
