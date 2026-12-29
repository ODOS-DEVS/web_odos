import { Check } from "lucide-react";
import type { FulfilmentStatus } from "@/types/order";
import type { StepEvidence } from "@/libs/orders";
import { progressSteps, statusLabel } from "@/libs/orders";
import { cn } from "@/libs/cn";
import { formatDate } from "@/libs/format";

/**
 * Horizontal progress for one package, ticked from what was recorded rather than inferred
 * from where the package has got to.
 *
 * It used to take the current status and fill in every earlier step, so "Out for delivery"
 * always painted Confirmed and Preparing as done whether or not either had happened — and
 * a package can reach "out for delivery" without them, because the courier and admin routes
 * write the status directly instead of stepping through it.
 *
 * Now a tick means there is a record, and shows when. A step with no record stays hollow
 * even when later ones are ticked, so a skipped stage is visible instead of papered over.
 * A delayed package has left the happy path and claims nothing beyond what it can prove.
 */
export function StatusTimeline({
  status,
  evidence,
  collecting = false,
}: {
  status: FulfilmentStatus;
  evidence: StepEvidence[];
  collecting?: boolean;
}) {
  const delayed = status === "delayed";
  const steps = progressSteps(collecting);
  const reached = delayed ? -1 : steps.findIndex((step) => step === status);
  const lastProven = evidence.reduce((last, step, index) => (step ? index : last), -1);

  return (
    <ol className="grid grid-cols-4 gap-2" aria-label="Package progress">
      {steps.map((step, index) => {
        const proven = evidence[index];
        const done = Boolean(proven);
        // Reached without a record: show the gap rather than claiming the step.
        const skipped = !proven && index < lastProven;
        const current = !done && !skipped && index === reached && !delayed;

        return (
          <li key={step} className="min-w-0" aria-current={current ? "step" : undefined}>
            <div className="flex items-center">
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors duration-300",
                  done && "border-success bg-success text-background",
                  !done && current && "border-accent bg-surface",
                  !done && !current && "border-line bg-surface",
                  delayed && index === reached + 1 && "border-danger",
                )}
              >
                {done && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
              </span>
              {index < steps.length - 1 && (
                <span
                  className={cn(
                    "h-0.5 flex-1 transition-colors duration-300",
                    evidence[index + 1] || done ? "bg-success" : "bg-line",
                  )}
                  aria-hidden
                />
              )}
            </div>
            <p className={cn("mt-2 text-xs leading-tight", done ? "font-medium" : "text-muted")}>
              {statusLabel(step, collecting)}
            </p>
            {proven ? (
              <p className="mt-0.5 text-[11px] leading-tight text-muted tabular-nums">
                {formatDate(proven.at)}
              </p>
            ) : (
              skipped && <p className="mt-0.5 text-[11px] leading-tight text-muted">Not recorded</p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
