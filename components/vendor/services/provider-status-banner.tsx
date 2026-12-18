"use client";

import { BadgeCheck, Clock, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ProviderServicesState } from "@/types/services";

/**
 * Where this vendor stands, and what to do about it.
 *
 * Four states, not three. "Pending" splits in two: a vendor who submitted an
 * application is waiting on us, but a store switched on before applications
 * existed is also marked pending with nothing behind it — and telling those
 * apart is the difference between "we're checking" and a vendor waiting
 * forever on a review that has nothing to read.
 *
 * Returns null once verified and nothing is outstanding. A banner that
 * congratulates you on every visit is noise.
 */
export function ProviderStatusBanner({
  state,
  onApply,
}: {
  state: ProviderServicesState;
  onApply: () => void;
}) {
  if (!state.servicesEnabled) return null;

  // Turned down. Say why, and make applying again the obvious next move —
  // the whole point of keeping the reason.
  if (state.rejectionReason) {
    return (
      <div className="rounded-2xl border border-danger/30 bg-danger-soft p-4">
        <div className="flex flex-wrap items-start gap-3">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-danger">
              ODOS couldn&apos;t approve you as a service provider yet
            </p>
            <p className="mt-1 text-sm text-danger/90">{state.rejectionReason}</p>
            <p className="mt-2 text-xs text-danger/80">
              Fix what&apos;s above and send it again — your drafts are untouched.
            </p>
          </div>
          <Button type="button" size="sm" onClick={onApply}>
            Apply again
          </Button>
        </div>
      </div>
    );
  }

  // Applied, waiting on us.
  if (state.verification === "pending" && state.applied) {
    return (
      <div className="rounded-2xl border border-warning/30 bg-warning-soft p-4">
        <div className="flex flex-wrap items-start gap-3">
          <Clock className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-warning">We&apos;re checking your application</p>
            <p className="mt-1 text-sm text-warning/90">
              Keep building your listings in the meantime. You can submit them for review as soon
              as this is approved.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Never applied — including the legacy store sitting at `pending` with
  // nothing behind it. Both need the same invitation.
  if (!state.canSubmitListings) {
    return (
      <div className="rounded-2xl border border-accent/30 bg-accent-soft p-4">
        <div className="flex flex-wrap items-start gap-3">
          <BadgeCheck className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">One step before customers can see your work</p>
            <p className="mt-1 text-sm text-muted">
              ODOS checks every service provider. It&apos;s short — you&apos;re already a verified
              vendor, so we only need to know about the work itself.
            </p>
          </div>
          <Button type="button" size="sm" onClick={onApply}>
            Apply to offer services
          </Button>
        </div>
      </div>
    );
  }

  return null;
}
