"use client";

import type { ReactNode } from "react";
import { riderCanBeFollowed } from "@/libs/live-tracking";
import { visitLead } from "@/libs/order-arrival";
import { packageIsGoingBack } from "@/libs/orders";
import { shopNames } from "@/libs/delivery-quote";
import type { OrderPackage } from "@/types/order";
import { LivePackageDelivery, PackageDelivery } from "./package-delivery";

/** One ODOS rider bringing several shops' packages at once: one map and one code for all of them. */
export function VisitTogether({ orderId, packages, addPin }: { orderId: string; packages: OrderPackage[]; addPin?: ReactNode }) {
  // One the shopper turned down at the door goes back, and its own card says so.
  const staying = packages.filter((pkg) => !packageIsGoingBack(pkg));
  const kept = staying.length ? staying : packages;
  const lead = visitLead(kept);
  const code = kept.find((pkg) => pkg.delivery?.dropoffCode)?.delivery?.dropoffCode ?? null;
  const arrived = kept.every((pkg) => pkg.status === "delivered");
  const headingId = `visit-${packages[0].id}`;

  return (
    <section aria-labelledby={headingId} className="overflow-hidden rounded-xl border border-line bg-surface">
      <header className="border-b border-line px-4 py-3.5 last:border-b-0 sm:px-5">
        <h2 id={headingId} className="text-[15px] font-semibold">
          {arrived ? (kept.length > 1 ? "Arrived together" : "Arrived") : "Arriving together, in one visit"}
        </h2>
        <p className="mt-0.5 text-sm leading-6 text-muted">
          {arrived
            ? shopNames(kept)
            : `One ODOS rider collects from ${shopNames(kept)}, then comes to you.`}
        </p>
      </header>
      {lead?.delivery &&
        (riderCanBeFollowed(lead.delivery.status, "shopper") ? (
          <LivePackageDelivery
            orderId={orderId}
            packageId={lead.id}
            delivery={lead.delivery}
            storeName={shopNames(kept)}
            code={code}
            together
            addPin={addPin}
          />
        ) : (
          <div className="p-4 sm:p-5">
            <PackageDelivery delivery={lead.delivery} />
          </div>
        ))}
    </section>
  );
}
