import type { KeyboardEvent, ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/libs/cn";

/** Title row at the top of every portal page, with optional actions on the right. */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h2>
        {description && <p className="mt-1 max-w-[70ch] text-sm leading-6 text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-xl border border-line bg-surface", className)}>{children}</div>;
}

/** A panel's title row. `meta` is a quiet qualifier beside the title ("Last 30 days"). */
export function PanelHeader({ title, meta, action }: { title: string; meta?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
      <h3 className="flex min-w-0 items-baseline gap-2 text-sm font-semibold">
        <span className="truncate">{title}</span>
        {meta && <span className="shrink-0 text-xs font-normal text-muted">{meta}</span>}
      </h3>
      {action}
    </div>
  );
}

/** A quiet text link in a panel header ("View all", "Manage"). */
export function PanelLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="press -my-2 inline-flex min-h-11 shrink-0 items-center text-[13px] font-medium text-muted underline-offset-4 hover:text-foreground hover:underline sm:min-h-0">
      {children}
    </Link>
  );
}

/**
 * Secondary facts about a row, spaced apart instead of strung together with
 * separators. Falsy items are dropped, so callers can pass conditionals.
 */
export function MetaList({ items, className }: { items: ReactNode[]; className?: string }) {
  const shown = items.filter((item) => item !== null && item !== undefined && item !== false && item !== "");
  if (shown.length === 0) return null;
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-3 gap-y-0.5", className)}>
      {shown.map((item, index) => (
        <span key={index} className="min-w-0">
          {item}
        </span>
      ))}
    </span>
  );
}

/** A headline number. `tone` tints the value when it represents work owed or a problem. */
export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: "default" | "accent" | "warning" | "danger" | "success";
  className?: string;
}) {
  const valueTone = {
    default: "text-foreground",
    accent: "text-accent",
    warning: "text-warning",
    danger: "text-danger",
    success: "text-success",
  }[tone];

  return (
    <div className={cn("rounded-xl border border-line bg-surface p-4 sm:p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-muted">{label}</p>
        {icon && <span className="shrink-0 text-muted">{icon}</span>}
      </div>
      <p className={cn("mt-1.5 text-2xl font-semibold tracking-tight tabular-nums", valueTone)}>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

/** Horizontally scrollable wrapper so a wide table never makes the page scroll sideways. */
export function TableScroll({ children }: { children: ReactNode }) {
  return (
    <div className="relative -mx-4 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
      <div className="min-w-[44rem]">{children}</div>
    </div>
  );
}

export function SkeletonRows({ count = 5, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)} aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-16 animate-pulse rounded-xl bg-surface-muted" />
      ))}
    </div>
  );
}

export function StatGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-28 animate-pulse rounded-xl bg-surface-muted" />
      ))}
    </div>
  );
}

/** Search box used across the portal's list pages. */
export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
  icon,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  label: string;
  icon: ReactNode;
}) {
  return (
    <div className="relative min-w-0 flex-1">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">{icon}</span>
      <input
        type="search"
        value={value}
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded-lg border border-line bg-surface pr-3 pl-9 text-base placeholder:text-muted/70 focus:border-foreground focus:outline-none sm:h-10 sm:text-sm"
      />
    </div>
  );
}

export function Select({
  value,
  onChange,
  label,
  options,
}: {
  value: string;
  onChange: (next: string) => void;
  label: string;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      value={value}
      aria-label={label}
      onChange={(event) => onChange(event.target.value)}
      className="h-11 max-w-full min-w-0 shrink-0 rounded-lg border border-line bg-surface px-3 text-base focus:border-foreground focus:outline-none sm:h-10 sm:text-sm"
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/**
 * Segmented control for queue tabs and period switches.
 *
 * Arrow keys move between options (roving tabindex), the way a tab list is
 * expected to behave. On phones the options are 40px tall and the row scrolls
 * sideways inside itself rather than pushing the page wider.
 */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (next: T) => void;
  options: { value: T; label: string; count?: number }[];
  label: string;
  className?: string;
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    const edge = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : null;
    if (!step && edge === null) return;
    event.preventDefault();
    const current = options.findIndex((option) => option.value === value);
    const next = edge ?? (current + step + options.length) % options.length;
    onChange(options[next].value);
    const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=tab]");
    buttons[next]?.focus();
  };
  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn("no-scrollbar inline-flex max-w-full overflow-x-auto rounded-lg bg-surface-muted p-0.5", className)}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cn(
              "press inline-flex min-h-10 shrink-0 items-center rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground sm:min-h-8",
              active ? "bg-surface text-foreground ring-1 ring-line" : "text-muted hover:text-foreground",
            )}
          >
            {option.label}
            {typeof option.count === "number" && option.count > 0 && (
              <span className="ml-1.5 text-muted tabular-nums">{option.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * A row of counts that share one frame, split by hairlines, the way an
 * operations tool shows queue sizes. Cells can act as filters.
 */
export function CountStrip({ children, className }: { children: ReactNode; className?: string }) {
  // Phones: one row that scrolls sideways inside its frame, so six counts do
  // not stack into a wall of boxes above the list they filter. From `sm` the
  // cells sit in a grid as before.
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <div
        className={cn(
          "no-scrollbar flex snap-x gap-px overflow-x-auto bg-line sm:grid sm:grid-cols-3 sm:overflow-visible xl:grid-cols-6",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function CountCell({
  icon,
  label,
  value,
  tone,
  active = false,
  pressed,
  onClick,
}: {
  icon?: ReactNode;
  label: string;
  value: ReactNode;
  tone?: "success" | "warning" | "danger";
  active?: boolean;
  /** Set when the cell is a toggle filter, so it announces its state. */
  pressed?: boolean;
  onClick?: () => void;
}) {
  const color = tone === "danger" ? "text-danger" : tone === "warning" ? "text-warning" : tone === "success" ? "text-success" : "";
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick, ...(pressed !== undefined ? { "aria-pressed": pressed } : {}) } : {})}
      className={cn(
        "relative flex min-w-[8.5rem] shrink-0 snap-start flex-col gap-1 px-4 py-3 text-left sm:min-w-0",
        active ? "bg-surface-muted" : "bg-surface",
        onClick &&
          "press hover:bg-surface-muted focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground",
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-muted">
        {icon && <span className={cn("shrink-0", color || "text-muted/70")}>{icon}</span>}
        <span className="truncate">{label}</span>
      </span>
      <span className={cn("text-xl font-semibold tracking-tight tabular-nums", color)}>{value}</span>
      {active && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-foreground" aria-hidden />}
    </Tag>
  );
}

/**
 * The save row of a long editor. On phones it sticks to the bottom of the
 * viewport (above the home indicator) so the primary action is always one tap
 * away; from `sm` it sits in the flow like any other row. Put it last in the
 * form so it never covers the final field.
 */
export function StickyActionBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-background/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:backdrop-blur-none",
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * A labelled row of a stacked-on-phones table: label on the left, value on the
 * right. Used where a desktop table becomes cards below `md`.
 */
export function StackedField({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 items-baseline justify-between gap-3 text-sm", className)}>
      <dt className="shrink-0 text-[13px] text-muted">{label}</dt>
      <dd className="min-w-0 text-right break-words tabular-nums">{children}</dd>
    </div>
  );
}
