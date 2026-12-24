"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Package, Wrench } from "lucide-react";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useVendorStore } from "@/hooks/use-vendor";
import { vendorNavItemFor } from "./vendor-nav";

/**
 * Refuses a seller-centre page that belongs to a business this vendor is not
 * running.
 *
 * Hiding the nav item is not enough on its own: a bookmark, a shared link, or
 * the browser's own history will still land someone on `/seller/inventory`
 * when they have no inventory, and the page would render an empty table as
 * though that were the answer. This says what is actually going on and offers
 * the way in.
 *
 * It is a courtesy, not a boundary. The API refuses these calls on its own --
 * `_provider_store` 403s a shop without services, and the product endpoints
 * answer for the store either way. This only avoids rendering a screen whose
 * data could never arrive.
 */
export function VendorSectionGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data: profile, isPending } = useVendorStore();

  const item = vendorNavItemFor(pathname);
  const requires = item?.requires;

  // Pages that answer for themselves are never refused here. `/seller/services`
  // is the only one, and it has to be: it is where a product-only vendor
  // switches services on. Refusing it sent them to a screen whose only button
  // led back to the same screen.
  if (item?.selfGuards) return <>{children}</>;

  // Nothing to check, or we do not know yet. Showing the page is the right
  // default: every store was products-only before business types existed, and
  // flashing a refusal before the answer arrives is worse than a brief wait.
  if (!requires || isPending || !profile) return <>{children}</>;

  const does = profile.offerings.length ? profile.offerings : ["products"];
  if (does.includes(requires)) return <>{children}</>;

  const wantsServices = requires === "services";

  return (
    <EmptyState
      icon={
        wantsServices ? (
          <Wrench className="size-10 text-muted" aria-hidden />
        ) : (
          <Package className="size-10 text-muted" aria-hidden />
        )
      }
      iconBadge
      title={
        wantsServices
          ? "Your business doesn't offer services yet"
          : "Your business doesn't sell products"
      }
      description={
        wantsServices
          ? "This is where your service listings and bookings would live. Switch services on and you can start listing the work you do."
          : // BIZ-015: the API refuses product creation for a services-only shop
            // (403), so say how to get products switched on rather than leave
            // the seller to find that out from a failed form.
            "Your shop is approved for services only, so there is no product catalogue, inventory or order book here. To sell products as well, ask ODOS support to review your shop for selling products."
      }
      action={
        wantsServices ? (
          <ButtonLink href="/seller/services">Start offering services</ButtonLink>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-4">
            <ButtonLink href="/help/chat">Ask ODOS support</ButtonLink>
            <Link
              href="/seller"
              className="inline-flex min-h-11 items-center text-sm font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              Back to your dashboard
            </Link>
          </div>
        )
      }
    />
  );
}
