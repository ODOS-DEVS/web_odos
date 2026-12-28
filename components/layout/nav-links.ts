/**
 * The marketplace's browse destinations, in one place.
 *
 * The desktop browse row and the mobile menu are different presentations of the
 * same list; defining it twice is how the two drift apart, which is how a route
 * ends up reachable on a laptop and not on a phone.
 *
 * `Orders` is deliberately absent. It is an account destination, not a browse
 * one, and it is reachable from the account menu, the mobile menu's account
 * block and the footer. Keeping it here put a signed-out visitor's most
 * prominent nav row one tap from a login wall.
 */
export type NavLink = {
  href: string;
  label: string;
  /** Short line shown in the mobile menu, where there is room to say more. */
  hint?: string;
};

/**
 * Everything a shopper can browse.
 *
 * Categories are not in this list: both presentations give them the live
 * category names rather than one flat link — a dropdown on desktop, an inline
 * block in the mobile menu. `/services` is appended at runtime, only when a
 * provider has actually listed something; see `CategoryNav`.
 */
export const BROWSE_LINKS: NavLink[] = [
  { href: "/products", label: "All products", hint: "The whole catalogue" },
  { href: "/deals", label: "Deals", hint: "Everything reduced right now" },
  { href: "/campaigns", label: "Campaigns", hint: "Seasonal events on ODOS" },
  { href: "/stores", label: "Stores", hint: "Browse independent vendors" },
  { href: "/market", label: "Markets", hint: "The markets vendors trade in" },
];

/** Shown after a divider: help rather than shopping. */
export const SUPPORT_LINKS: NavLink[] = [
  { href: "/help", label: "Help", hint: "Support and answers" },
];

export const SERVICES_LINK: NavLink = {
  href: "/services",
  label: "Services",
  hint: "Book a provider near you",
};

/**
 * The explore-and-learn hub: videos, guides, spotlights and what's new.
 *
 * A first-class destination rather than a help link -- it is where shoppers,
 * sellers and providers discover what ODOS can do, not where they go when
 * something has gone wrong -- so it sits at the end of the browse row, before
 * the divider, and is always shown (the hub explains itself when it is empty).
 */
export const RESOURCES_LINK: NavLink = {
  href: "/resources",
  label: "Resources",
  hint: "Videos, guides and what's new on ODOS",
};

/** The browse row in order: shopping destinations, Services when live, then Resources. */
export function browseLinks(hasServices: boolean): NavLink[] {
  return [...BROWSE_LINKS, ...(hasServices ? [SERVICES_LINK] : []), RESOURCES_LINK];
}

/**
 * Whether `pathname` is inside `href`.
 *
 * `/` matches only itself — every path starts with it, so prefix matching would
 * mark the home link active on every page of the site.
 */
export function isActivePath(pathname: string, href: string): boolean {
  const path = href.split("?")[0];
  if (path === "/") return pathname === "/";
  return pathname === path || pathname.startsWith(`${path}/`);
}
