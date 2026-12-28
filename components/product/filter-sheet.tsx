"use client";

import { useState, type ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/libs/cn";

/**
 * Filters on phones and tablets live behind one button instead of stacking
 * three or four swiping chip rows above the first product. From `lg` the same
 * filters render inline in the sidebar, so `children` is mounted twice: once
 * in the sidebar (hidden below lg) and once in the sheet when it is open.
 *
 * Every filter is a link, so choosing one navigates; the sheet closes on any
 * link tap so the shopper lands on the new results, not on the sheet.
 */
export function FilterSheet({
  children,
  activeCount = 0,
  resultLabel,
  className,
  label = "Filters",
}: {
  children: ReactNode;
  activeCount?: number;
  /** e.g. "Show 24 products" on the sheet's footer button. */
  resultLabel?: string;
  className?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className={cn("lg:hidden", className)}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="press inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium hover:border-foreground"
      >
        <SlidersHorizontal className="size-4" aria-hidden />
        {label}
        {activeCount > 0 && (
          <span className="grid min-w-5 place-items-center rounded-full bg-foreground px-1.5 text-[11px] leading-5 font-semibold text-background tabular-nums">
            {activeCount}
          </span>
        )}
      </button>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={label}
        labelId="filter-sheet-title"
        footer={
          <Button size="lg" className="w-full" onClick={() => setOpen(false)}>
            {resultLabel ?? "Done"}
          </Button>
        }
      >
        <div
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a")) setOpen(false);
          }}
          className="[&_.filter-row]:mx-0 [&_.filter-row]:flex-wrap [&_.filter-row]:overflow-visible [&_.filter-row]:px-0"
        >
          {children}
        </div>
      </Sheet>
    </div>
  );
}
