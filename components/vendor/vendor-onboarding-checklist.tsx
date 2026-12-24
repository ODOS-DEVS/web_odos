"use client";

import { useId } from "react";
import Link from "next/link";
import { BookOpen, Check, ChevronRight, X } from "lucide-react";
import { cn } from "@/libs/cn";
import { useVendorOnboarding } from "@/hooks/use-vendor-onboarding";

/**
 * "Get your store ready": what a new store still has to do before shoppers
 * see a finished shop. Every tick comes from the store's own records (see
 * `libs/vendor-onboarding`), each step links to the page that does it and to
 * the guide that explains it, and the whole thing goes away for good once the
 * required steps are done — or sooner, if the vendor hides it.
 */
export function VendorOnboardingChecklist() {
  const onboarding = useVendorOnboarding();
  const headingId = useId();
  const progressId = useId();

  if (!onboarding.ready || onboarding.complete || onboarding.dismissed) return null;

  const { items, doneCount, total } = onboarding;
  const next = items.find((item) => !item.done && !item.optional) ?? items.find((item) => !item.done);

  return (
    <section aria-labelledby={headingId} className="rounded-xl border border-line bg-surface">
      <div className="flex items-start gap-3 px-4 pt-4 sm:px-5">
        <div className="min-w-0 flex-1">
          <h3 id={headingId} className="text-[15px] font-semibold">
            Get your store ready
          </h3>
          <p id={progressId} className="mt-0.5 text-sm text-muted">
            <span className="font-medium text-foreground tabular-nums">
              {doneCount} of {total}
            </span>{" "}
            done. Finish these so shoppers find a complete store.
          </p>
        </div>
        <button
          type="button"
          onClick={onboarding.dismiss}
          aria-label="Hide the setup checklist"
          title="Hide the setup checklist"
          className="press -mt-1.5 -mr-2 grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <div
        role="progressbar"
        aria-labelledby={progressId}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={doneCount}
        className="mx-4 mt-3 h-1.5 overflow-hidden rounded-full bg-surface-muted sm:mx-5"
      >
        <div
          className="h-full rounded-full bg-success transition-[width] duration-500 motion-reduce:transition-none"
          style={{ width: `${(doneCount / total) * 100}%` }}
        />
      </div>

      <ol className="mt-3 divide-y divide-line border-t border-line">
        {items.map((item) => {
          const isNext = item === next;
          return (
            <li key={item.id} className="flex gap-3 px-4 py-3.5 sm:px-5">
              <span
                className={cn(
                  "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border",
                  item.done ? "border-success bg-success text-background" : "border-line text-transparent",
                )}
                aria-hidden
              >
                <Check className="size-3" strokeWidth={3} />
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn("text-sm font-medium", item.done && "text-muted")}>
                  {item.title}
                  <span className="sr-only">{item.done ? " (done)" : " (to do)"}</span>
                  {item.optional && !item.done && <span className="ml-1.5 font-normal text-muted">Optional</span>}
                </p>
                {!item.done && <p className="mt-0.5 text-[13px] leading-5 text-muted">{item.detail}</p>}
                {!item.done && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <Link
                      href={item.href}
                      className={cn(
                        "press inline-flex min-h-11 items-center gap-1 rounded-lg px-3.5 text-sm font-medium sm:min-h-9",
                        isNext
                          ? "bg-foreground text-background hover:bg-foreground/90"
                          : "border border-line hover:bg-surface-muted",
                      )}
                    >
                      {item.action}
                      <ChevronRight className="size-4" aria-hidden />
                    </Link>
                    <Link
                      href={`/resources/${item.guide.slug}`}
                      className="press inline-flex min-h-11 items-center gap-1.5 text-[13px] text-muted underline-offset-4 hover:text-foreground hover:underline sm:min-h-9"
                    >
                      <BookOpen className="size-3.5 shrink-0" aria-hidden />
                      <span>
                        Guide<span className="sr-only">:</span> <span className="text-foreground/80">{item.guide.title}</span>
                      </span>
                    </Link>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
