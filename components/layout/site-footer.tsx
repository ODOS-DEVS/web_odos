import Link from "next/link";
import { Container } from "@/components/ui/container";
import { ContactUsButton } from "@/components/layout/contact-drawer";
import { FooterAccountLinks } from "@/components/layout/footer-account-links";
import CONFIG from "@/utils/config";

/**
 * Every link here goes somewhere that exists and holds something.
 *
 * Three things were wrong with the previous arrangement:
 *
 * - **"Flash deals" pointed at `/products?tag=flash`**, a filter roughly one
 *   product in the catalogue satisfies, so the footer's second shopping link
 *   opened a near-empty grid. `/deals` is the real destination and was buried
 *   under "Help". ("New arrivals" keeps its tag: that one is derived from the
 *   creation date and matches 82 products in 100.)
 * - **Deals and Market sat under Help**, which is where someone looks when
 *   something has gone wrong, not when they want to shop.
 * - **The Seller Center was missing**, so a vendor arriving on the home page
 *   had no route to their own shop from the footer. `/sell` is where you
 *   apply; `/seller` is where you work.
 *
 * Deliberately absent: an "About ODOS" link, because there is no /about page —
 * inventing a destination is worse than omitting one, and writing a company
 * page is not this branch's work. Social links are absent for the same reason:
 * no ODOS account is recorded anywhere in the codebase, and guessing a handle
 * would send shoppers to someone else's profile.
 */
const columns = [
  {
    title: "Shop",
    links: [
      { href: "/products", label: "All products" },
      { href: "/categories", label: "Categories" },
      { href: "/deals", label: "Deals" },
      { href: "/products?tag=new", label: "New arrivals" },
      { href: "/stores", label: "Stores" },
      { href: "/market", label: "Markets" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/orders", label: "Track an order" },
      { href: "/wishlist", label: "Saved items" },
    ],
  },
  {
    // "Sell" twice over named only half the audience. A plumber or caterer
    // looking for a way in reads this column and the page behind it, and both
    // described a shop -- so the services side of the marketplace was
    // invisible to the people it was built for.
    title: "Sell on ODOS",
    links: [
      { href: "/sell", label: "Sell or offer services" },
      { href: "/seller", label: "Seller Center" },
    ],
  },
  {
    title: "Help",
    links: [
      { href: "/help", label: "Help Centre" },
      { href: "/resources", label: "Resources and guides" },
      { href: "/help#faq", label: "FAQs" },
      { href: "/returns", label: "Returns & delivery" },
    ],
  },
  // The footer is where people look for these, and until now it was the one
  // place on the site that did not have them.
  {
    title: "Legal",
    links: [
      { href: "/terms", label: "Terms of service" },
      { href: "/privacy", label: "Privacy policy" },
      { href: "/delete-account", label: "Delete your account" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-surface-muted/40 sm:mt-24">
      <Container className="grid grid-cols-2 gap-x-8 gap-y-10 py-12 sm:grid-cols-3 sm:py-14 lg:grid-cols-[1.6fr_repeat(5,minmax(0,1fr))]">
        <div className="col-span-2 max-w-sm sm:col-span-3 lg:col-span-1">
          <Link href="/" className="inline-flex min-h-11 items-center text-2xl font-bold tracking-[-0.04em]">
            odos<span className="text-accent">.</span>
          </Link>
          <p className="mt-3 text-sm leading-6 text-muted">
            Shop from many local vendors and check out once. Follow
            every part of your order to your door, or collect it yourself.
          </p>
        </div>
        {columns.map((column) => (
          <div key={column.title}>
            <h2 className="text-sm font-semibold">{column.title}</h2>
            <ul className="mt-2 sm:mt-3.5 sm:space-y-2.5">
              {/* Whoever is reading decides what the Account column offers first. */}
              {column.title === "Account" && (
                <FooterAccountLinks className="inline-flex min-h-11 items-center text-sm text-muted transition-colors hover:text-foreground sm:min-h-0" />
              )}
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-11 items-center text-sm text-muted transition-colors hover:text-foreground sm:min-h-0"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Container>
      <div className="border-t border-line">
        <Container className="flex flex-wrap items-center justify-between gap-3 py-5 text-xs text-muted">
          <span>
            © {new Date().getUTCFullYear()} {CONFIG.SITE_NAME}. All rights reserved.
          </span>
          <ContactUsButton />
        </Container>
      </div>
    </footer>
  );
}
