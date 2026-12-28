/**
 * "Skip to content", the first stop for keyboard users: jumps past the
 * header and navigation to `<main id="main">`. Shared by the storefront and
 * the Seller Center (UX-036), whose sidebar cost about 26 tab stops per page.
 */
export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-foreground focus:px-4 focus:py-2 focus:text-sm focus:text-background"
    >
      Skip to content
    </a>
  );
}
