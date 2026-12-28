"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { Media } from "@/components/ui/media";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useCategories } from "@/hooks/use-catalog";
import { useServices } from "@/hooks/use-services";
import { cn } from "@/libs/cn";
import { browseLinks, isActivePath, SUPPORT_LINKS } from "./nav-links";

const linkClass =
  "relative shrink-0 rounded-md px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

/** A 2px rule on the header's bottom edge under the current destination. */
const activeClass =
  "text-foreground after:absolute after:inset-x-3 after:-bottom-2 after:h-0.5 after:rounded-full after:bg-foreground";

/**
 * Which row item you are looking at.
 *
 * The row previously styled every item identically whichever page you were on,
 * so the most-used navigation on the site never answered "where am I". The
 * underline is doubled with `aria-current` rather than left to colour
 * alone.
 */
function BrowseLink({ href, label, active }: { href: string; label: string; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        linkClass,
        "font-medium",
        active ? activeClass : "text-foreground/75 hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
}

/**
 * The live category taxonomy, as a menu.
 *
 * ODOS has seven categories, which is small enough to show in full — so the
 * menu lists the real ones with their own photos rather than sending everyone
 * to a directory page first. Hidden entirely when the catalogue has no
 * categories, which is also what keeps it out of the way if an admin empties
 * the taxonomy.
 */
function CategoriesMenu({ active }: { active: boolean }) {
  const { data, isPending } = useCategories();
  const categories = data ?? [];

  /**
   * Hidden only when the catalogue genuinely has no categories.
   *
   * Not while the query is still in flight: the header renders from the layout,
   * which sits outside each page's `HydrationBoundary`, so this query always
   * starts empty on the server however much the page below prefetched. Keying
   * the trigger's existence on `data` therefore removed it from every
   * server-rendered page and added it back a moment after hydration, shifting
   * the whole browse row sideways under the pointer.
   */
  if (!isPending && categories.length === 0) return null;

  return (
    <Popover>
      <PopoverTrigger
        className={cn(
          linkClass,
          "inline-flex items-center gap-1 font-medium",
          active ? activeClass : "text-foreground/75 hover:text-foreground",
        )}
        aria-current={active ? "page" : undefined}
      >
        Categories
        <ChevronDown className="size-3.5" aria-hidden />
      </PopoverTrigger>
      <PopoverContent className="w-[min(32rem,calc(100vw-2rem))] p-2">
        <ul className="grid grid-cols-2 gap-0.5" aria-busy={isPending || undefined}>
          {/* The trigger can be opened before the taxonomy has arrived, so the
              panel has to have something to say in the meantime. */}
          {isPending &&
            Array.from({ length: 6 }, (_, i) => (
              <li key={`skeleton-${i}`} className="flex items-center gap-3 p-2">
                <span className="size-10 shrink-0 animate-pulse rounded-lg bg-surface-muted" />
                <span className="h-3.5 w-24 animate-pulse rounded bg-surface-muted" />
              </li>
            ))}
          {categories.map((category) => (
            <li key={category.id}>
              <Link
                href={`/categories/${category.slug}`}
                className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-surface-muted"
              >
                <Media
                  src={category.imageUrl}
                  name={category.name}
                  sizes="40px"
                  className="size-10 shrink-0 rounded-lg"
                />
                <span className="min-w-0 truncate text-sm font-medium">{category.name}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link
          href="/categories"
          className="mt-1 block border-t border-line px-3 pt-3 pb-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground"
        >
          All categories
        </Link>
      </PopoverContent>
    </Popover>
  );
}

/** Browse row: categories, then the shopping destinations, then a divider and help. */
export function CategoryNav() {
  const pathname = usePathname();

  /**
   * Services appears only when there is something to find there.
   *
   * It sat in the main nav with no listings behind it, so the most prominent
   * route on the site led to an empty page -- which reads as a broken
   * marketplace rather than a young one.
   *
   * Driven by the live count rather than a flag someone has to remember to
   * flip, so the first provider to list brings the nav item back on their own.
   * Asking for one row is enough to answer the question and cheap enough to sit
   * in a header that renders on every page; the long staleTime on this query
   * means it is one request a session, not one a navigation.
   */
  const services = useServices({ limit: 1 });
  const hasServices = (services.data?.length ?? 0) > 0;

  const links = browseLinks(hasServices);

  return (
    <>
      <CategoriesMenu active={isActivePath(pathname, "/categories")} />
      {links.map((link) => (
        <BrowseLink
          key={link.href}
          href={link.href}
          label={link.label}
          active={isActivePath(pathname, link.href)}
        />
      ))}
      <span className="mx-2 h-4 w-px shrink-0 bg-line" aria-hidden />
      {SUPPORT_LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={isActivePath(pathname, link.href) ? "page" : undefined}
          className={cn(
            linkClass,
            isActivePath(pathname, link.href)
              ? activeClass
              : "text-muted hover:text-foreground",
          )}
        >
          {link.label}
        </Link>
      ))}
    </>
  );
}
