"use client";

import { useState } from "react";
import { Ticket, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import type { AppliedVoucher } from "@/hooks/use-repriced-voucher";
import { useSavedVouchers } from "@/hooks/use-vouchers";
import { toOrderItems } from "@/libs/checkout";
import { cn } from "@/libs/cn";
import { formatMoney } from "@/libs/format";
import { ApiError } from "@/services/http";
import { vouchersService, type VoucherPreview } from "@/services/vouchers.service";
import type { CartLine } from "@/types/cart";

function formatVoucherDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return "";
  }
}

export function VoucherCard({
  lines,
  subtotal,
  shipping,
  appliedVoucher,
  onApplyVoucher,
  onRemoveVoucher,
}: {
  lines: CartLine[];
  subtotal: number;
  shipping: number | null;
  appliedVoucher: VoucherPreview | null;
  onApplyVoucher: (voucher: AppliedVoucher) => void;
  onRemoveVoucher: () => void;
}) {
  const [code, setCode] = useState("");
  const [isApplying, setIsApplying] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const { vouchers: savedVouchers, isPending: walletPending } = useSavedVouchers();

  const applyCode = async (rawCode: string) => {
    const trimmed = rawCode.trim().toUpperCase();
    if (!trimmed) return;

    setIsApplying(true);
    try {
      const items = toOrderItems(lines);
      const preview = await vouchersService.preview({
        voucher_code: trimmed,
        items,
        shipping_amount: shipping ?? 0,
      });
      onApplyVoucher({ ...preview, items });
      toast.success(`Voucher ${preview.code} applied`);
      setCode("");
      setWalletOpen(false);
    } catch (err) {
      // The server's refusal is the answer — its message names the actual
      // reason (expired, limit reached, items not eligible). An earlier
      // version "recovered" here by regex-guessing a discount from the reward
      // text and applying it anyway, which the order endpoint then rejected
      // at the final step — a checkout dead end instead of an honest no.
      // A 422 is a malformed request on our side, not an answer about the
      // code — never show its validation text ("Field required") to a shopper.
      toast.error(
        err instanceof ApiError && err.status !== 422
          ? err.message
          : "We couldn’t check that code. Please try again.",
      );
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <>
      {/* Sits inside the order summary, so it is a labelled group rather than another boxed card. */}
      <section aria-labelledby="voucher-heading">
        <div className="flex items-center justify-between gap-3">
          <h3 id="voucher-heading" className="text-sm font-medium text-foreground">
            Voucher or promo code
          </h3>
          <button
            type="button"
            onClick={() => setWalletOpen(true)}
            className="-my-2 inline-flex min-h-11 items-center text-[13px] font-medium text-muted underline underline-offset-2 hover:text-foreground sm:min-h-0"
          >
            Your saved vouchers
          </button>
        </div>

        {appliedVoucher ? (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-line bg-surface-muted/60 px-3 py-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Badge tone="accent">{appliedVoucher.code}</Badge>
                <span className="truncate text-xs font-medium text-foreground">{appliedVoucher.reward_text}</span>
              </div>
              <p className="mt-1 text-xs text-success">
                −{formatMoney(appliedVoucher.discount_amount)} discount applied
              </p>
            </div>
            <button
              type="button"
              onClick={onRemoveVoucher}
              aria-label="Remove voucher"
              className="press grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-line hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ) : (
          <div className="mt-3 flex gap-2">
            <input
              type="text"
              aria-label="Voucher code"
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              placeholder="Enter code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyCode(code);
                }
              }}
              className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-base text-foreground outline-none transition placeholder:text-muted focus:border-foreground focus:ring-1 focus:ring-foreground sm:h-10 sm:text-sm"
            />
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={!code.trim() || isApplying}
              onClick={() => applyCode(code)}
              className="h-11 px-4 sm:h-10"
            >
              {isApplying ? "Applying…" : "Apply"}
            </Button>
          </div>
        )}

      </section>

      <Drawer
        open={walletOpen}
        onClose={() => setWalletOpen(false)}
        title="Your saved vouchers"
        labelId="voucher-wallet-heading"
      >
        <div className="flex-1 overflow-y-auto p-5">
          {walletPending ? (
            <div className="space-y-3" aria-busy="true">
              {[0, 1].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-xl bg-surface-muted" />
              ))}
            </div>
          ) : savedVouchers.length === 0 ? (
            <div className="py-16 text-center">
              <div className="mx-auto grid size-12 place-items-center rounded-full bg-surface-muted">
                <Ticket className="size-6 text-muted" aria-hidden />
              </div>
              <p className="mt-3 text-sm font-semibold">No saved vouchers</p>
              <p className="mt-1 text-xs text-muted">
                Claim vouchers on store pages or promotions to use them at checkout.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {savedVouchers.map((voucher) => {
                const eligible = voucher.minSpend <= 0 || subtotal >= voucher.minSpend;
                const isSelected = appliedVoucher?.code.toUpperCase() === voucher.code.toUpperCase();

                return (
                  <div
                    key={voucher.id}
                    className={cn(
                      "rounded-xl border p-4 transition-colors",
                      isSelected
                        ? "border-foreground ring-1 ring-foreground"
                        : eligible
                          ? "border-line bg-surface hover:border-foreground/40"
                          : "border-line/60 bg-surface-muted/40 opacity-60",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-[13px] font-semibold text-foreground">
                        {voucher.code}
                      </span>
                      <Badge tone="accent">{voucher.label}</Badge>
                    </div>

                    <p className="mt-2 text-lg font-semibold tracking-tight">{voucher.rewardText}</p>

                    <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted">
                      <span>{voucher.minSpend > 0 ? `Min spend ${formatMoney(voucher.minSpend)}` : "No minimum spend"}</span>
                      {voucher.expiresAt && <span>Valid until {formatVoucherDate(voucher.expiresAt)}</span>}
                    </p>

                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-line/60 pt-3">
                      {!eligible ? (
                        <span className="text-xs text-muted">
                          Spend {formatMoney(voucher.minSpend - subtotal)} more to qualify
                        </span>
                      ) : (
                        <span className="text-xs text-success">Eligible for this order</span>
                      )}

                      {isSelected ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-11 sm:h-9"
                          onClick={() => {
                            onRemoveVoucher();
                            setWalletOpen(false);
                          }}
                        >
                          Remove
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="accent"
                          size="sm"
                          className="h-11 px-5 sm:h-9 sm:px-3.5"
                          disabled={!eligible || isApplying}
                          onClick={() => applyCode(voucher.code)}
                        >
                          Apply
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Drawer>
    </>
  );
}

