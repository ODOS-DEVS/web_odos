"use client";

import Link from "next/link";
import { useServices } from "@/hooks/use-services";

const linkClass =
  "press shrink-0 rounded-full px-3 py-1.5 text-sm text-muted hover:bg-surface-muted hover:text-foreground";

const primaryLinks = [
  { href: "/products", label: "All products" },
  { href: "/deals", label: "Deals" },
  { href: "/stores", label: "Stores" },
  { href: "/market", label: "Market" },
  { href: "/orders", label: "Orders" },
];

// Was `href: "#"` — a nav item that scrolled nowhere. Points at the help centre now.
const secondaryLinks = [{ href: "/help", label: "Help" }];

/** Browse row: fixed product/store links, then a divider, then resource links. */
export function CategoryNav() {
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

  return (
    <>
      {primaryLinks.map((link) => (
        <Link key={link.href} href={link.href} className={`${linkClass} font-medium text-foreground`}>
          {link.label}
        </Link>
      ))}
      {hasServices && (
        <Link href="/services" className={`${linkClass} font-medium text-foreground`}>
          Services
        </Link>
      )}
      <span className="mx-2 h-4 w-px shrink-0 bg-line" aria-hidden />
      {secondaryLinks.map((link) => (
        <Link key={link.label} href={link.href} className={linkClass}>
          {link.label}
        </Link>
      ))}
    </>
  );
}
