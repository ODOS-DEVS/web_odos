/**
 * The phone's bottom chrome (UX-010 / ODOS-11, -12, -14).
 *
 * Below 640px the storefront has a bottom tab bar. The Help launcher sits
 * above it, and on a product page so does the sticky "Add to cart" bar. These
 * helpers decide where each one shows, so the rules can be tested without
 * a DOM.
 */
export type MobileTab = "home" | "categories" | "search" | "cart" | "account";

/** Pages where bottom chrome would sit on top of the page's own primary action. */
const NO_TAB_BAR = [/^\/checkout/, /^\/payment/];

export function showMobileTabBar(pathname: string): boolean {
  return !NO_TAB_BAR.some((pattern) => pattern.test(pathname));
}

/** Pages where the floating Help launcher would cover the thing the shopper came to press. */
const NO_HELP_LAUNCHER = [/^\/assistant$/, /^\/stores\/[^/]+\/chat$/, /^\/checkout/, /^\/cart$/, /^\/payment/];

export function showHelpLauncher(pathname: string): boolean {
  return !NO_HELP_LAUNCHER.some((pattern) => pattern.test(pathname));
}

export function activeMobileTab(pathname: string): MobileTab | null {
  if (pathname === "/") return "home";
  if (pathname.startsWith("/categories")) return "categories";
  if (pathname === "/products") return "search";
  if (pathname === "/cart") return "cart";
  if (
    pathname.startsWith("/account") ||
    pathname.startsWith("/orders") ||
    pathname.startsWith("/wishlist") ||
    pathname.startsWith("/notifications")
  ) {
    return "account";
  }
  return null;
}
