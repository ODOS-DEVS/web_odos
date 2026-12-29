import { Navigation } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { directionsUrl } from "@/libs/directions";
import { packageCode } from "@/libs/order-arrival";
import { clockTime } from "@/libs/live-tracking";
import type { Store } from "@/types/catalog";
import type { Order, OrderPackage } from "@/types/order";
import { PackageCode } from "./package-code";

/** Where to collect an order, how to get there, and the code to say at the counter. */
export function CollectPanel({ order, pkg, store }: { order: Order; pkg: OrderPackage; store?: Store }) {
  const code = packageCode(pkg);
  const { street, city, region } = order.address;
  // The order carries the shop's address from checkout, for a shop that isn't listed any more.
  const shop = store ?? { latitude: null, longitude: null, address: street, city, region };
  const readyAt = pkg.status === "ready_to_collect" ? null : clockTime(pkg.readyBy);

  return (
    <div className="grid gap-x-8 gap-y-4 border-b border-line p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
      <div className="min-w-0">
        <p className="text-xl font-semibold tracking-[-0.02em] break-words sm:text-2xl" role="status">
          {pkg.status === "ready_to_collect" ? "Ready to collect" : "We'll tell you when it's ready to collect"}
        </p>
        {readyAt && <p className="mt-1 text-[15px] font-medium text-accent">The shop expects to have it ready about {readyAt}</p>}
        <address className="mt-3 text-sm leading-6 text-muted not-italic">
          <span className="block font-medium text-foreground">{pkg.storeName}</span>
          {[shop.address, shop.city, shop.region].filter(Boolean).join(", ")}
        </address>
        <ButtonLink href={directionsUrl(shop)} target="_blank" rel="noopener noreferrer" variant="outline" className="mt-3">
          <Navigation className="size-4" aria-hidden />
          Get directions
        </ButtonLink>
      </div>
      {code && <PackageCode orderId={order.id} packageId={pkg.id} state={code} collecting />}
    </div>
  );
}
