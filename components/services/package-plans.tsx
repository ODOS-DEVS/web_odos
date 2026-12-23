"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, Clock, Minus } from "lucide-react";
import { cn } from "@/libs/cn";
import { formatDuration } from "@/libs/service-duration";
import { formatMoney } from "@/libs/format";
import type { ServicePackage } from "@/types/services";

/**
 * The menu laid out as plans, side by side, the way a studio lists its
 * packages: name, price, what it takes, and everything it includes.
 *
 * "Most complete" marks the package that includes the most, and only when
 * there are three or more and one clearly leads. It is a fact about the
 * menu, not a claim about what other customers chose.
 */
export function PackagePlans({
  packages,
  selectedId,
  onChoose,
}: {
  packages: ServicePackage[];
  selectedId: string | null;
  onChoose: (id: string) => void;
}) {
  const [comparing, setComparing] = useState(false);
  const plans = useMemo(() => packages.filter((p) => p.isActive), [packages]);

  const fullest = useMemo(() => {
    if (plans.length < 3) return null;
    const sorted = [...plans].sort((a, b) => b.inclusions.length - a.inclusions.length);
    return sorted[0].inclusions.length > sorted[1].inclusions.length ? sorted[0].id : null;
  }, [plans]);

  // Every inclusion across the menu, in the order it first appears.
  const allInclusions = useMemo(() => {
    const seen: string[] = [];
    for (const p of plans) for (const item of p.inclusions) if (!seen.includes(item)) seen.push(item);
    return seen;
  }, [plans]);
  const comparable =
    plans.length > 1 && allInclusions.some((item) => plans.some((p) => !p.inclusions.includes(item)));

  if (plans.length === 0) return null;

  const columns =
    plans.length === 1
      ? "max-w-md"
      : plans.length === 2
        ? "md:grid-cols-2 max-w-4xl"
        : plans.length === 3
          ? "md:grid-cols-3"
          : "md:grid-cols-2 xl:grid-cols-4";

  return (
    <section id="service-packages" aria-labelledby="packages-heading" className="scroll-mt-24">
      <h2 id="packages-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
        Packages
      </h2>
      <p className="mt-1.5 text-sm text-muted">Pick the one that fits. You can still add extras when you book.</p>

      <ul className={cn("mt-6 grid gap-4", columns)}>
        {plans.map((plan) => {
          const selected = plan.id === selectedId;
          const featured = plan.id === fullest;
          return (
            <li key={plan.id} className="flex">
              <article
                className={cn(
                  "relative flex w-full flex-col rounded-3xl border p-6 transition-colors",
                  featured ? "bg-foreground text-background border-foreground" : "bg-surface border-line",
                  selected && !featured && "border-accent ring-1 ring-accent",
                  selected && featured && "ring-2 ring-accent ring-offset-2 ring-offset-background",
                )}
              >
                {featured && (
                  <span className="absolute -top-3 left-6 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
                    Most complete
                  </span>
                )}
                <h3 className="text-lg font-semibold">{plan.name}</h3>
                {plan.description && (
                  <p className={cn("mt-1 text-sm leading-6", featured ? "text-background/70" : "text-muted")}>
                    {plan.description}
                  </p>
                )}

                <p className="mt-5 flex items-baseline gap-1.5">
                  <span className="text-4xl font-bold tracking-tight tabular-nums">{formatMoney(plan.price)}</span>
                  {plan.minQuantity > 1 && (
                    <span className={cn("text-sm", featured ? "text-background/70" : "text-muted")}>
                      each, min {plan.minQuantity}
                    </span>
                  )}
                </p>
                {plan.durationMinutes ? (
                  <p className={cn("mt-1.5 inline-flex items-center gap-1.5 text-sm", featured ? "text-background/70" : "text-muted")}>
                    <Clock className="size-3.5" aria-hidden />
                    {formatDuration(plan.durationMinutes)}
                  </p>
                ) : null}

                {plan.inclusions.length > 0 && (
                  <ul className={cn("mt-5 space-y-2.5 border-t pt-5 text-sm", featured ? "border-background/15" : "border-line")}>
                    {plan.inclusions.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <span
                          className={cn(
                            "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full",
                            featured ? "bg-accent text-accent-foreground" : "bg-success-soft text-success",
                          )}
                        >
                          <Check className="size-3" strokeWidth={3} aria-hidden />
                        </span>
                        <span className="leading-5">{item}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-auto pt-6">
                  <button
                    type="button"
                    onClick={() => onChoose(plan.id)}
                    aria-pressed={selected}
                    className={cn(
                      "press inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2",
                      featured || selected
                        ? "bg-accent text-accent-foreground hover:opacity-90"
                        : "border border-line bg-surface hover:border-foreground/50",
                    )}
                  >
                    {selected ? (
                      <>
                        <Check className="size-4" aria-hidden />
                        Chosen, continue to book
                      </>
                    ) : (
                      `Choose ${plan.name}`
                    )}
                  </button>
                </div>
              </article>
            </li>
          );
        })}
      </ul>

      {comparable && (
        <div className="mt-6">
          <button
            type="button"
            onClick={() => setComparing((v) => !v)}
            aria-expanded={comparing}
            aria-controls="package-compare"
            className="press inline-flex items-center gap-1.5 text-sm font-semibold hover:text-accent"
          >
            Compare what’s included
            <ChevronDown className={cn("size-4 transition-transform", comparing && "rotate-180")} aria-hidden />
          </button>
          {comparing && (
            <div id="package-compare" className="mt-4 overflow-x-auto rounded-2xl border border-line bg-surface">
              <table className="w-full min-w-[32rem] text-sm">
                <caption className="sr-only">What each package includes</caption>
                <thead>
                  <tr className="border-b border-line">
                    <th scope="col" className="p-4 text-left font-medium text-muted">
                      Included
                    </th>
                    {plans.map((plan) => (
                      <th key={plan.id} scope="col" className="p-4 text-center font-semibold">
                        <span className="block">{plan.name}</span>
                        <span className="block text-xs font-normal text-muted tabular-nums">{formatMoney(plan.price)}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {allInclusions.map((item) => (
                    <tr key={item} className="border-b border-line last:border-0">
                      <th scope="row" className="p-4 text-left font-normal">
                        {item}
                      </th>
                      {plans.map((plan) => (
                        <td key={plan.id} className="p-4 text-center">
                          {plan.inclusions.includes(item) ? (
                            <Check className="mx-auto size-4 text-success" aria-label="Included" />
                          ) : (
                            <Minus className="mx-auto size-4 text-muted/60" aria-label="Not included" />
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
