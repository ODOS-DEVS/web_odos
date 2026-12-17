import Link from "next/link";
import { ArrowRight } from "lucide-react";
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
      {eyebrow && <div className="mb-2 sm:mb-2.5">{eyebrow}</div>}
      <div className="flex items-baseline justify-between gap-3 sm:gap-4">
        <Tag className="min-w-0 text-lg leading-tight font-semibold min-[360px]:text-[1.35rem] sm:text-3xl">{title}</Tag>
        {href && (
          hrefAsButton ? (
            <ButtonLink
              href={href}
              variant="accent"
              size="sm"
              className="group inline-flex shrink-0"
            >
              {hrefLabel}
              <ArrowRight
                className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden
              />
            </ButtonLink>
          ) : (
            <Link
              href={href}
              className="group -my-2 inline-flex shrink-0 items-center gap-1 py-2 text-[11px] font-semibold min-[360px]:text-xs sm:text-sm sm:font-medium hover:text-accent"
            >
              {hrefLabel}
              <ArrowRight
                className="size-3.5 transition-transform duration-200 sm:size-4 group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
          )
        )}
      </div>
      {description && (
        <p className="mt-1.5 max-w-xl text-[13px] leading-5 text-muted min-[360px]:text-sm sm:mt-2 sm:text-base sm:leading-6">
          {description}
        </p>
      )}
    </div>
  );
}
