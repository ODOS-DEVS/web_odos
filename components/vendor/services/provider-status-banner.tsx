"use client";

import { BadgeCheck, Clock, MessageSquareWarning, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ProviderServicesState } from "@/types/services";

/**
 * Where this vendor stands, and what to do about it.
 *
 * Five states. "Pending" splits in two: a vendor who submitted an
 * application is waiting on us, but a store switched on before applications
 * existed is also marked pending with nothing behind it — and telling those
 * apart is the difference between "we're checking" and a vendor waiting
 * forever on a review that has nothing to read.
 *
 * `changes_requested` is checked first and deliberately rendered in the
 * warning treatment rather than the danger one. A reviewer asking for a
 * clearer certificate has not refused anybody, and showing that question in
 * red is how a vendor reads a rejection that was never sent.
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

  // A reviewer has asked for something. Checked before the refusal branch
  // because the two are different messages and this one must never be
  // rendered in the red, terminal treatment — the application is still open
  // and the vendor keeps whatever standing they had.
  if (state.verification === "changes_requested") {
    return (
      <div className="rounded-xl border border-warning/30 bg-warning-soft p-4">
        <div className="flex flex-wrap items-start gap-3">
          <MessageSquareWarning
            className="mt-0.5 size-5 shrink-0 text-warning"
            aria-hidden
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">
              ODOS needs one more thing before approving you
            </p>
            {state.changesRequested ? (
              <p className="mt-1 whitespace-pre-line text-sm text-foreground/85">
                {state.changesRequested}
              </p>
            ) : null}
            <p className="mt-2 text-xs text-foreground/80">
              Update your application and send it again. Your listings and drafts are untouched.
            </p>
          </div>
          <Button type="button" size="sm" className="h-11 w-full sm:h-9 sm:w-auto" onClick={onApply}>
            Update application
          </Button>
        </div>
      </div>
    );
  }

  // Turned down. Say why, and make applying again the obvious next move —
  // the whole point of keeping the reason.
  if (state.rejectionReason) {
    return (
      <div className="rounded-xl border border-danger/30 bg-danger-soft p-4">
        <div className="flex flex-wrap items-start gap-3">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">
              ODOS couldn&apos;t approve you as a service provider yet
            </p>
            <p className="mt-1 text-sm text-foreground/85">{state.rejectionReason}</p>
            <p className="mt-2 text-xs text-foreground/80">
              Fix what&apos;s above and send it again — your drafts are untouched.
            </p>
          </div>
          <Button type="button" size="sm" className="h-11 w-full sm:h-9 sm:w-auto" onClick={onApply}>
            Apply again
          </Button>
        </div>
      </div>
    );
  }

  // Applied, waiting on us.
  if (state.verification === "pending" && state.applied) {
    return (
      <div className="rounded-xl border border-warning/30 bg-warning-soft p-4">
        <div className="flex flex-wrap items-start gap-3">
          <Clock className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
          <div className="min-w-0 flex-1">
            {/* UX-019: approving a services application now carries its trades
                into this review, so there is nothing to re-enter. */}
            <p className="text-sm font-semibold">ODOS is checking your trade details</p>
            <p className="mt-1 text-sm text-foreground/85">
              You don&apos;t need to send anything again. Keep building your listings in the meantime,
              and submit them for review once this is approved.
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
      <div className="rounded-xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-start gap-3">
          <BadgeCheck className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">One step before customers can see your work</p>
            <p className="mt-1 text-sm text-muted">
              ODOS checks every service provider. It&apos;s short: you&apos;re already an approved
              vendor, so we only need your service details.
            </p>
          </div>
          <Button type="button" size="sm" className="h-11 w-full sm:h-9 sm:w-auto" onClick={onApply}>
            Apply to offer services
          </Button>
        </div>
      </div>
    );
  }

  return null;
}
