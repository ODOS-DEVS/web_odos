import Link from "next/link";
import { Container } from "@/components/ui/container";
import { AccountMenu } from "./account-menu";
import { CartButton } from "./cart-button";
import { CategoryNav } from "./category-nav";
import { FavoritesButton } from "./favorites-button";
import { MobileNav } from "./mobile-nav";
import { NotificationsButton } from "./notifications-button";
import { SearchForm } from "./search-form";
import { ThemeToggle } from "./theme-toggle";

/**
 * The site chrome.
 *
 * Two rows on a laptop -- identity, search and account on one; browse on the
 * other -- and two on a phone, where the browse row collapses into `MobileNav`
 * and the search gets a line of its own. The phone used to carry all three,
 * which made the sticky header 9rem of a 667px screen before any content.
 */
export function SiteHeader() {
  return (
    // Translucent chrome: content scrolls underneath a blurred layer instead of an opaque bar.
    <header className="sticky top-0 z-40 short:static border-b border-line bg-background/80 backdrop-blur-xl backdrop-saturate-150">
      <Container className="flex h-16 items-center gap-1 min-[320px]:gap-2 sm:gap-6">
        <MobileNav />

        <Link
          href="/"
          className="-my-2 py-2 text-xl font-bold tracking-[-0.04em] min-[320px]:text-2xl"
          aria-label="ODOS home"
        >
          odos<span className="text-accent">.</span>
        </Link>

        <SearchForm className="mx-auto hidden max-w-xl flex-1 md:block" />

        <div className="ml-auto flex items-center gap-0 min-[320px]:gap-1 md:ml-0">
          {/* Appearance and saved items are one tap away inside the phone menu
              instead, which is what buys the menu button its place on the row. */}
          <ThemeToggle className="hidden md:grid" />
          <span className="hidden md:inline-flex">
            <FavoritesButton />
          </span>
          <CartButton />
          <NotificationsButton />
          <AccountMenu />
        </div>
      </Container>

      <Container className="pb-3 md:hidden">
        <SearchForm />
      </Container>

      {/* On a phone this row's contents are in the menu; rendering both would
          give every destination two tab stops and read it twice. */}
      <nav aria-label="Browse" className="hidden border-t border-line/60 md:block">
        <Container className="no-scrollbar flex items-center gap-0.5 overflow-x-auto py-2">
          <CategoryNav />
        </Container>
      </nav>
    </header>
  );
}
