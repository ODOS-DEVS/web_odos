"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { Bell, BellRing } from "lucide-react";
import { useSession } from "@/hooks/use-auth";
import { usePriceAlertStatus, useTogglePriceAlert } from "@/hooks/use-shopper-alerts";
import { formatMoney } from "@/libs/format";
import { cn } from "@/libs/cn";

type Props = {
  productId: string;
  /**
   * `full` is for the product page: a labelled button with a line of
   * explanation under it. `compact` is a single 44px-tall button for list rows
   * (wishlist), where space is tight.
   */
  variant?: "full" | "compact";
  className?: string;
};

/**
 * "Tell me if the price drops."
 *
 * Self-contained: reads and writes its own state, so it can be dropped into a
 * product page or a wishlist row with only a product id. The reference price
 * is whatever checkout would charge right now, decided on the server — the
 * button never sends one.
 *
 * Signed out it is a sign-in link that comes back to the same page, because an
 * alert has to belong to an account to reach anyone.
 */
export function PriceAlertToggle({ productId, variant = "full", className }: Props) {
  const session = useSession();
  const pathname = usePathname();
  const status = usePriceAlertStatus(productId);
  const toggle = useTogglePriceAlert();

  const watching = Boolean(status.data?.active);
  const compact = variant === "compact";

  const buttonClass = cn(
    "press inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-60",
    compact ? "px-3" : "w-full px-4 sm:w-auto",
    watching
      ? "border-foreground bg-surface-muted text-foreground"
      : "border-line bg-surface text-foreground hover:border-foreground/40",
  );

  if (!session) {
    const next = encodeURIComponent(pathname || "/");
    return (
      <div className={className}>
        <Link href={`/login?next=${next}`} className={buttonClass}>
          <Bell className="size-4 shrink-0" aria-hidden />
          <span>{compact ? "Price alert" : "Tell me if the price drops"}</span>
        </Link>
        {!compact && <p className="mt-2 text-[13px] text-muted">Sign in to get a notification when it gets cheaper.</p>}
      </div>
    );
  }

  const onClick = () => {
    const watch = !watching;
    toggle.mutate(
      { productId, watch },
      {
        onSuccess: (alert) => {
          if (watch && alert) {
            toast.success(`We'll tell you if it drops below ${formatMoney(alert.priceAtSubscription)}`);
          } else if (!watch) {
            toast.success("Price alert turned off");
          }
        },
        onError: (error) =>
          toast.error(error instanceof Error ? error.message : "We couldn't change that price alert. Try again."),
      },
    );
  };

  const label = compact
    ? watching
      ? "Alert on"
      : "Price alert"
    : watching
      ? "Price alert on"
      : "Tell me if the price drops";

  return (
    <div className={className}>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={watching}
        disabled={status.isPending || toggle.isPending}
        aria-label={compact ? (watching ? "Turn off price alert" : "Tell me if the price drops") : undefined}
        className={buttonClass}
      >
        {watching ? <BellRing className="size-4 shrink-0" aria-hidden /> : <Bell className="size-4 shrink-0" aria-hidden />}
        <span>{label}</span>
      </button>
      {!compact && (
        <p className="mt-2 text-[13px] text-muted" aria-live="polite">
          {watching && status.data?.priceAtSubscription != null
            ? `We'll send a notification if it drops below ${formatMoney(status.data.priceAtSubscription)}.`
            : "Get a notification when this gets cheaper."}
        </p>
      )}
    </div>
  );
}
