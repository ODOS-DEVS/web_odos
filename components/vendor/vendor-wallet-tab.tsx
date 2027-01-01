"use client";

import { useState, type FormEvent } from "react";
import { Banknote, Landmark, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Drawer } from "@/components/ui/drawer";
import { Field } from "@/components/ui/field";
import { QueryError } from "@/components/ui/query-error";
import { TogglePill } from "@/components/ui/toggle-pill";
import {
  useRequestVendorWithdrawal,
  useSaveVendorPayoutDetails,
  useVendorPayoutInstitutions,
  useVendorWallet,
} from "@/hooks/use-vendor-ops";
import { formatDate, formatMoney } from "@/libs/format";
import type { VendorWallet } from "@/types/vendor";
import { walletKindTag } from "@/libs/wallet-kinds";
import { MetaList } from "@/components/vendor/vendor-ui";

/** Mirrors the API's vendor_withdrawal_minimum; the server enforces it either way. */
const WITHDRAWAL_MINIMUM = 20;

const WITHDRAWAL_TONE: Record<string, BadgeTone> = {
  pending: "warning",
  approved: "accent",
  processing: "accent",
  paid: "success",
  rejected: "danger",
  failed: "danger",
};

function PayoutDetailsForm({ wallet, onClose }: { wallet: VendorWallet; onClose: () => void }) {
  const saveDetails = useSaveVendorPayoutDetails();
  const [method, setMethod] = useState<"mobile_money" | "bank_transfer">(
    wallet.payoutMethodType === "bank_transfer" ? "bank_transfer" : "mobile_money",
  );
  const institutions = useVendorPayoutInstitutions(method);
  const [provider, setProvider] = useState(wallet.payoutProvider ?? "");
  const [accountName, setAccountName] = useState(wallet.payoutAccountName ?? "");
  const [accountNumber, setAccountNumber] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!provider) {
      toast.error(method === "mobile_money" ? "Choose the mobile money provider." : "Choose the bank.");
      return;
    }
    saveDetails.mutate(
      { payoutMethodType: method, payoutAccountName: accountName, payoutAccountNumber: accountNumber, payoutProvider: provider },
      {
        onSuccess: () => {
          toast.success("Payout details saved");
          onClose();
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn’t save those details."),
      },
    );
  };

  return (
    <form onSubmit={submit} className="flex-1 space-y-4 overflow-y-auto p-5">
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Payout method</legend>
        <div className="flex flex-wrap gap-2">
          <TogglePill
            selected={method === "mobile_money"}
            onClick={() => {
              setMethod("mobile_money");
              setProvider("");
            }}
          >
            <Smartphone className="mr-1 inline size-4" aria-hidden />
            Mobile money
          </TogglePill>
          <TogglePill
            selected={method === "bank_transfer"}
            onClick={() => {
              setMethod("bank_transfer");
              setProvider("");
            }}
          >
            <Landmark className="mr-1 inline size-4" aria-hidden />
            Bank transfer
          </TogglePill>
        </div>
      </fieldset>

      <div>
        <label htmlFor="payout-provider" className="mb-1.5 block text-sm font-medium">
          {method === "mobile_money" ? "Provider" : "Bank"}
        </label>
        <select
          id="payout-provider"
          value={provider}
          onChange={(e) => setProvider(e.target.value)}
          disabled={!institutions.data}
          className="h-12 w-full rounded-lg border border-line bg-surface px-4 text-base sm:text-sm focus:border-foreground focus:outline-none disabled:opacity-50"
          required
        >
          <option value="" disabled>
            {institutions.isPending ? "Loading…" : institutions.data ? "Choose one" : "Not loaded"}
          </option>
          {(institutions.data ?? []).map((inst) => (
            <option key={inst.code} value={inst.name}>
              {inst.name}
            </option>
          ))}
        </select>
        {institutions.isError && !institutions.data && (
          <p role="alert" className="mt-1.5 text-sm text-danger">
            We couldn’t load the list.{" "}
            <button type="button" onClick={() => institutions.refetch()} className="font-medium underline underline-offset-2">
              Try again
            </button>
          </p>
        )}
      </div>

      <Field
        id="payout-account-name"
        label="Account name"
        value={accountName}
        onChange={(e) => setAccountName(e.target.value)}
        placeholder="As registered with the provider"
        autoComplete="name"
        minLength={2}
        required
      />
      <Field
        id="payout-account-number"
        label={method === "mobile_money" ? "Mobile money number" : "Account number"}
        hint={
          wallet.payoutAccountNumberMasked ? (
            <span className="text-muted">currently {wallet.payoutAccountNumberMasked}</span>
          ) : undefined
        }
        value={accountNumber}
        onChange={(e) => setAccountNumber(e.target.value)}
        type={method === "mobile_money" ? "tel" : "text"}
        inputMode={method === "mobile_money" ? "tel" : "numeric"}
        autoComplete="off"
        placeholder={method === "mobile_money" ? "024 123 4567" : ""}
        minLength={4}
        required
      />

      <div className="flex gap-2 pt-1">
        <Button type="submit" className="grow sm:grow-0" disabled={saveDetails.isPending}>
          {saveDetails.isPending ? "Saving…" : "Save payout details"}
        </Button>
        <Button type="button" variant="ghost" onClick={onClose} disabled={saveDetails.isPending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function VendorWalletTab() {
  const wallet = useVendorWallet();
  const withdraw = useRequestVendorWithdrawal();

  const [editingPayout, setEditingPayout] = useState(false);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);

  if (wallet.isPending) return <div className="h-96 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />;
  if (wallet.isError) return <QueryError error={wallet.error} onRetry={() => wallet.refetch()} />;

  const w = wallet.data;
  if (!w) return null;

  const hasPayoutDetails = Boolean(w.payoutMethodType && w.payoutAccountNumberMasked);
  const requested = Number(amount);
  // Capped at what can leave now, not the whole balance: earnings from recent
  // deliveries are held until the return window closes (BIZ-007), and the API
  // refuses anything above `withdrawable_balance`.
  const withdrawable = w.withdrawableBalance;
  const amountValid = Number.isFinite(requested) && requested >= WITHDRAWAL_MINIMUM && requested <= withdrawable;
  const holdDays = w.earningsHoldDays ?? 14;

  const submitWithdrawal = () => {
    withdraw.mutate(
      { amount: requested, note: note || undefined },
      {
        onSuccess: () => {
          setConfirming(false);
          setAmount("");
          setNote("");
          toast.success("Withdrawal requested — ODOS reviews it before paying out.");
        },
        onError: (e) => {
          setConfirming(false);
          toast.error(e instanceof Error ? e.message : "We couldn’t submit that withdrawal.");
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="min-w-0 rounded-xl border border-line bg-surface p-3.5 sm:p-4">
          <p className="text-xs text-muted">Ready to withdraw</p>
          <p className="mt-1 text-lg font-semibold break-words tabular-nums sm:text-xl">{formatMoney(withdrawable)}</p>
          <p className="mt-0.5 text-xs text-muted">
            {w.heldBalance > 0 ? `+ ${formatMoney(w.heldBalance)} on hold` : "Nothing on hold"}
          </p>
        </div>
        <div className="min-w-0 rounded-xl border border-line bg-surface p-3.5 sm:p-4">
          <p className="text-xs text-muted">Pending withdrawals</p>
          <p className="mt-1 text-lg font-semibold break-words tabular-nums sm:text-xl">{formatMoney(w.pendingWithdrawalBalance)}</p>
          <p className="mt-0.5 text-xs text-muted">Awaiting ODOS review</p>
        </div>
        <div className="min-w-0 rounded-xl border border-line bg-surface p-3.5 sm:p-4">
          <p className="text-xs text-muted">Lifetime earnings</p>
          <p className="mt-1 text-lg font-semibold break-words tabular-nums sm:text-xl">{formatMoney(w.lifetimeEarnings)}</p>
          <p className="mt-0.5 text-xs text-muted">{formatMoney(w.totalWithdrawn)} withdrawn so far</p>
        </div>
        <div className="min-w-0 rounded-xl border border-line bg-surface p-3.5 sm:p-4">
          <p className="text-xs text-muted">ODOS commission</p>
          <p className="mt-1 text-lg font-semibold break-words tabular-nums sm:text-xl">{formatMoney(w.totalCommission)}</p>
          <p className="mt-0.5 text-xs text-muted">{(w.commissionRate * 100).toFixed(1)}% of goods sold</p>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <section
          id="payout-account"
          aria-labelledby="payout-account-heading"
          className="scroll-mt-20 rounded-xl border border-line bg-surface p-4 sm:p-5"
        >
          <h3 id="payout-account-heading" className="font-semibold tracking-normal">Payout account</h3>
          {hasPayoutDetails ? (
            <div className="mt-3 flex items-start justify-between gap-3 text-sm">
              <div className="min-w-0 break-words">
                <p className="flex flex-wrap gap-x-2 font-medium">
                  <span>{w.payoutProvider}</span>
                  <span className="tabular-nums">{w.payoutAccountNumberMasked}</span>
                </p>
                <MetaList
                  className="mt-0.5 text-muted"
                  items={[w.payoutAccountName, w.payoutMethodType === "bank_transfer" ? "Bank transfer" : "Mobile money"]}
                />
              </div>
              <Button size="sm" variant="outline" className="h-11 shrink-0 sm:h-9" onClick={() => setEditingPayout(true)}>
                Change
              </Button>
            </div>
          ) : (
            <div className="mt-3 text-sm">
              <p className="text-muted">Add where your money should go before requesting a withdrawal.</p>
              <Button size="sm" className="mt-3 h-11 w-full sm:h-9 sm:w-auto" onClick={() => setEditingPayout(true)}>
                Add payout details
              </Button>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
          <h3 className="font-semibold tracking-normal">Withdraw</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!hasPayoutDetails) {
                toast.error("Add your payout details first.");
                return;
              }
              if (!amountValid) {
                toast.error(
                  requested > withdrawable
                    ? `You can withdraw up to ${formatMoney(withdrawable)} right now.`
                    : `Withdrawals start at ${formatMoney(WITHDRAWAL_MINIMUM)}.`,
                );
                return;
              }
              setConfirming(true);
            }}
            className="mt-3 space-y-3"
          >
            <Field
              id="withdraw-amount"
              label={`Amount (${w.currency})`}
              hint={<span className="text-muted">min {formatMoney(WITHDRAWAL_MINIMUM)}</span>}
              type="number"
              min={WITHDRAWAL_MINIMUM}
              max={Math.max(withdrawable, WITHDRAWAL_MINIMUM)}
              step="0.01"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              required
            />
            <Field
              id="withdraw-note"
              label="Note"
              hint={<span className="text-muted">optional</span>}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={255}
              autoComplete="off"
            />
            {w.heldBalance > 0 && (
              <p className="rounded-lg bg-surface-muted p-3 text-xs leading-5 text-muted">
                <span className="font-medium text-foreground">{formatMoney(w.heldBalance)} is on hold.</span>{" "}
                Earnings from an order are released {holdDays} days after it’s delivered, once the
                customer’s return window has closed. Up to {formatMoney(withdrawable)} can be withdrawn now.
              </p>
            )}
            <Button
              type="submit"
              className="w-full sm:w-auto"
              aria-describedby={withdrawable < WITHDRAWAL_MINIMUM ? "withdraw-minimum-note" : undefined}
              disabled={withdraw.isPending || withdrawable < WITHDRAWAL_MINIMUM}
            >
              <Banknote className="size-4" aria-hidden />
              Request withdrawal
            </Button>
            {withdrawable < WITHDRAWAL_MINIMUM && (
              <p id="withdraw-minimum-note" className="text-xs text-muted">
                You need at least {formatMoney(WITHDRAWAL_MINIMUM)} ready to withdraw.
              </p>
            )}
          </form>
        </section>
      </div>

      {w.withdrawalRequests.length > 0 && (
        <section>
          <h3 className="mb-2 font-semibold tracking-normal">Withdrawal requests</h3>
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {w.withdrawalRequests.map((req) => (
              <li key={req.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium tabular-nums">{formatMoney(req.amount)}</p>
                  <MetaList
                    className="mt-0.5 text-xs text-muted"
                    items={[
                      req.payoutProvider ?? req.payoutMethodType,
                      <span key="acct" className="tabular-nums">{req.payoutAccountNumberMasked}</span>,
                      <time key="at" dateTime={req.createdAt}>{formatDate(req.createdAt)}</time>,
                    ]}
                  />
                  {(req.adminNote || req.transferFailureReason) && (
                    <p className="mt-0.5 text-xs break-words text-danger">{req.transferFailureReason ?? req.adminNote}</p>
                  )}
                </div>
                <Badge tone={WITHDRAWAL_TONE[req.status] ?? "neutral"} className="shrink-0">
                  {req.status.replace(/_/g, " ")}
                </Badge>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3 className="mb-2 font-semibold tracking-normal">Recent activity</h3>
        {w.recentTransactions.length > 0 ? (
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {w.recentTransactions.map((tx) => (
              <li key={tx.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium break-words sm:truncate">{tx.title}</p>
                  {walletKindTag(tx.kind) && <p className="mt-0.5 text-xs text-muted">{walletKindTag(tx.kind)}</p>}
                  <p className="mt-0.5 text-xs text-muted">
                    <time dateTime={tx.createdAt}>{formatDate(tx.createdAt)}</time>
                    {tx.commissionAmount !== null && tx.commissionAmount > 0 && (
                      <>, after {formatMoney(tx.commissionAmount)} commission</>
                    )}
                  </p>
                </div>
                <p className={`shrink-0 font-semibold tabular-nums ${tx.amount < 0 ? "" : "text-success"}`}>
                  {tx.amount < 0 ? "−" : "+"}
                  {formatMoney(Math.abs(tx.amount))}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-line bg-surface p-4 text-sm text-muted">
            Your share of each delivered order lands here, and withdrawals leave from here.
          </p>
        )}
      </section>

      <Drawer open={editingPayout} onClose={() => setEditingPayout(false)} title="Payout details" labelId="vendor-payout-details-heading">
        {editingPayout && <PayoutDetailsForm wallet={w} onClose={() => setEditingPayout(false)} />}
      </Drawer>

      <ConfirmDialog
        open={confirming}
        title={`Withdraw ${amountValid ? formatMoney(requested) : ""}?`}
        description={`It goes to ${w.payoutProvider ?? "your payout account"} ${w.payoutAccountNumberMasked ?? ""} once ODOS approves the request.`}
        confirmLabel={withdraw.isPending ? "Requesting…" : "Request withdrawal"}
        pending={withdraw.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={submitWithdrawal}
      />
    </div>
  );
}
