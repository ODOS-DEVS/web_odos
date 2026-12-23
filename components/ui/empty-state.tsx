import type { ReactNode } from "react";
import { cn } from "@/libs/cn";

/** Quiet bordered "nothing here" block — no results, empty cart, gated content, etc. */
export function EmptyState({
  icon,
  iconBadge,
  title,
  as: Heading = "h3",
  description,
  action,
  role,
  className,
}: {
  icon: ReactNode;
  /** Wrap the icon in a soft circle badge (used for gated/auth-style states). */
  iconBadge?: boolean;
  title: string;
  /**
   * The heading level for the title.
   *
   * h3 by default, which is right when an empty state sits inside a section
   * that already has its own heading. Where the empty state *is* the page --
   * an empty wishlist, a catalogue with no services yet -- it is the only
   * content on screen, and h3 left those pages with no level-one heading at
   * all.
   */
  as?: "h1" | "h2" | "h3";
  description?: string;
  action?: ReactNode;
  /** e.g. "alert" for an error state, so assistive tech announces it immediately. */
  role?: string;
  className?: string;
}) {
  return (
    <div role={role} className={cn("grid place-items-center rounded-xl border border-line px-6 py-16 text-center sm:py-20", className)}>
      {iconBadge ? <span className="grid size-14 place-items-center rounded-full bg-surface-muted">{icon}</span> : icon}
      <Heading className="mt-4 text-lg font-semibold tracking-tight">{title}</Heading>
      {description && <p className="mt-1.5 max-w-sm text-sm leading-6 text-muted">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
