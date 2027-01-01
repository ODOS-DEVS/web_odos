import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";

export function SectionHeading({
  title,
  description,
  href,
  hrefLabel = "See all",
  hrefAsButton,
  eyebrow,
  as: Tag = "h2",
}: {
  title: string;
  description?: string;
  href?: string;
  hrefLabel?: string;
  hrefAsButton?: boolean;
  eyebrow?: ReactNode;
  /**
   * Render as the page's level-one heading.
   *
   * Four pages -- services, help, wishlist and the assistant -- had no `h1` at
   * all, because every heading on them came through here and this always
   * emitted `h2`. A screen reader user landing on those pages was given a
   * document with no title and a hierarchy starting at level two.
   *
   * Opt-in rather than inferred: a page has exactly one level-one heading, and
   * only the page knows which of its sections is it.
   */
  as?: "h1" | "h2";
}) {
  return (
    <div className="mb-5 sm:mb-6">
      {eyebrow && <div className="mb-1.5 text-sm font-medium text-muted">{eyebrow}</div>}
      <div className="flex items-end justify-between gap-4">
        <Tag
          className={
            Tag === "h1"
              ? "min-w-0 text-3xl leading-tight font-bold tracking-[-0.03em] sm:text-4xl"
              : "min-w-0 text-xl leading-tight font-semibold tracking-tight sm:text-2xl"
          }
        >
          {title}
        </Tag>
        {href && (
          hrefAsButton ? (
            <ButtonLink href={href} variant="outline" size="sm" className="shrink-0">
              {hrefLabel}
            </ButtonLink>
          ) : (
            <Link
              href={href}
              className="-my-2 inline-flex shrink-0 items-center gap-0.5 py-2 text-sm font-medium text-muted transition-colors hover:text-foreground"
            >
              {hrefLabel}
              <ChevronRight className="size-4" aria-hidden />
            </Link>
          )
        )}
      </div>
      {description && (
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted sm:text-[15px]">
          {description}
        </p>
      )}
    </div>
  );
}
