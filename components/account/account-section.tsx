import type { ReactNode } from "react";
import { cn } from "@/libs/cn";

/**
 * A titled block inside an account tab.
 *
 * Account tabs used to wrap every block in its own bordered card, so a tab
 * read as a stack of identical boxes. Blocks are now separated the way a
 * settings page separates them: a heading, an optional line of context, and a
 * rule above every block but the first.
 */
export function AccountSection({
  title,
  description,
  action,
  children,
  className,
  headingLevel = "h2",
}: {
  title: ReactNode;
  description?: ReactNode;
  /** A small control aligned with the heading, e.g. "Add address". */
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
  headingLevel?: "h2" | "h3";
}) {
  const Heading = headingLevel;
  return (
    <section className={cn("border-t border-line py-8 first:border-t-0 first:pt-0 last:pb-0", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 max-w-prose">
          <Heading className="text-base font-semibold tracking-tight">{title}</Heading>
          {description && <p className="mt-1 text-sm leading-6 text-muted">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children && <div className="mt-5">{children}</div>}
    </section>
  );
}
