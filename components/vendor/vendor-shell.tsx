"use client";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { VendorDelayedOrdersBanner } from "@/components/vendor/vendor-delayed-orders-banner";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, LockKeyhole, Menu, PanelsTopLeft, Store, X } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/libs/cn";
import { useNewOrderWatch } from "@/hooks/use-new-order-watch";
import { useMounted } from "@/hooks/use-mounted";
import { useSession } from "@/hooks/use-auth";
import { useVendorStatusCopy, useVendorStore } from "@/hooks/use-vendor";
import { useVendorPortalCounts } from "@/hooks/use-vendor-portal";
import { isVendorNavItemActive, vendorPageTitle, visibleVendorNav, type VendorNavCountKey } from "./vendor-nav";
import { SkipLink } from "@/components/layout/skip-link";
import { useScrollLockedEscape } from "@/hooks/use-scroll-locked-escape";

function NavList({ counts, onNavigate }: { counts: Record<VendorNavCountKey, number>; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { data: profile, isPending } = useVendorStore();
  // UX-020: this used to assume products until the store answered, so a
  // plumber's Seller Center opened on a shop menu (Products, Inventory, Flash
  // sales…) that was swapped out a few seconds later. Now it waits. If the
  // store request fails, it falls back to products, as before.
  if (isPending) {
    return (
      <div className="space-y-2 px-3" aria-busy="true" aria-label="Loading the Seller Center menu">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="h-8 animate-pulse rounded-lg bg-surface-muted" />
        ))}
      </div>
    );
  }
  const groups = visibleVendorNav(profile?.offerings ?? ["products"]);

  return (
    <nav className="space-y-5" aria-label="Seller Center">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="px-2.5 text-xs font-medium text-muted">{group.label}</p>
          <ul className="mt-1.5 space-y-px">
            {group.items.map((item) => {
              const active = isVendorNavItemActive(item, pathname);
              const count = item.count ? counts[item.count] : 0;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      // Taller rows in the phone drawer, where they are tapped rather than clicked.
                      "press flex items-center gap-2.5 rounded-lg px-2.5 text-sm focus-visible:outline-2 focus-visible:outline-foreground",
                      onNavigate ? "h-11" : "h-9",
                      active
                        ? "bg-surface-muted font-medium text-foreground"
                        : "text-foreground/75 hover:bg-surface-muted/60 hover:text-foreground",
                    )}
                  >
                    <item.icon className={cn("size-4 shrink-0", active ? "text-accent" : "text-muted")} aria-hidden />
                    <span className="flex-1 truncate">{item.label}</span>
                    {count > 0 && (
                      <span
                        className={cn(
                          "grid h-5 min-w-5 shrink-0 place-items-center rounded-md px-1.5 text-[11px] font-medium tabular-nums",
                          active ? "bg-surface text-foreground" : "bg-surface-muted text-muted",
                        )}
                      >
                        {count > 99 ? "99+" : count}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function StoreCard() {
  const { data: profile } = useVendorStore();
  const user = useSession()?.user;

  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-line px-2.5 py-2">
      {profile?.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- Remote store logos are not in the image config allowlist.
        <img src={profile.logoUrl} alt="" className="size-8 shrink-0 rounded-md object-cover" />
      ) : (
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-surface-muted text-muted">
          <Store className="size-4" aria-hidden />
        </span>
      )}
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{profile?.storeName ?? "Your store"}</p>
        <p className="truncate text-xs text-muted">{user?.email ?? "Seller Center"}</p>
      </div>
    </div>
  );
}

/** The seller workspace chrome: a persistent sidebar on desktop, a drawer below `lg`. */
export function VendorShell({ children }: { children: ReactNode }) {
  useNewOrderWatch();
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  // Escape closes it, the page behind stops scrolling, focus stays inside.
  useScrollLockedEscape(menuOpen, closeMenu, drawerRef);
  // Any navigation (including back/forward) closes the drawer. Adjusted
  // during render rather than in an effect, so it never paints open first.
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    if (menuOpen) setMenuOpen(false);
  }
  const mounted = useMounted();
  const session = useSession();
  const { isVendor, copy } = useVendorStatusCopy({
    reason: session?.user?.vendor_rejection_reason,
  });
  const counts = useVendorPortalCounts();
  // Same source the nav filters on, so the label and the sections can never
  // disagree about what this business does.
  const shellStore = useVendorStore();
  const sellsProducts = (shellStore.data?.offerings ?? ["products"]).includes("products");
  const offeringsKnown = !shellStore.isPending;
  const user = session?.user;

  // Until the client knows whether a session exists, show a skeleton rather than flashing a login prompt.
  if (!mounted) return <div className="min-h-screen animate-pulse bg-surface-muted" aria-busy="true" />;

  if (!session) {
    // UX-002: this was a bare card on an empty page, with no logo, no way back
    // and no h1. It now sits in the storefront chrome and says what the Seller
    // Center is, with "How selling works" pointing to /sell.
    return (
      <Gate
        title="Sell on ODOS"
        description="The Seller Center is where ODOS vendors and service providers run their shop: listings, orders, bookings and payouts. Log in to open yours, or see how selling works and apply."
        primary={{ href: `/login?next=${encodeURIComponent(pathname)}`, label: "Log in to your Seller Center" }}
        secondary={{ href: "/sell", label: "How selling works" }}
      />
    );
  }

  // Only `approved` opens the workspace — mirroring the mobile app, which turns pending,
  // under_review, rejected and suspended away from these screens. What the gate *says*
  // comes from `libs/vendor-status`, so it cannot contradict the account tab: this gate
  // used to head every applied status as "still being reviewed" while printing the real
  // status underneath, which read as nonsense to a suspended vendor.
  if (!isVendor) {
    return <Gate title={copy.heading} description={copy.body} primary={copy.action ?? undefined} />;
  }

  return (
    <div className="flex min-h-screen bg-background">
      <SkipLink />
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-4 overflow-y-auto border-r border-line bg-surface px-3 py-4 lg:flex">
        <Link href="/" className="press flex h-8 items-center gap-2 px-2.5 text-sm font-semibold">
          <PanelsTopLeft className="size-5 text-accent" aria-hidden />
          ODOS <span className="text-muted">Seller</span>
        </Link>
        <StoreCard />
        <NavList counts={counts} />
        <div className="mt-auto space-y-px border-t border-line pt-3">
          {/* "Selling" is the shop's word. A plumber in here is working, not
              selling, and the label sits directly above the switch back to
              shopping -- so it is the one line that names which mode you are in. */}
          <p className="px-2.5 pb-1 text-xs font-medium text-muted">
            {!offeringsKnown ? "\u00a0" : sellsProducts ? "You are selling" : "You are working"}
          </p>
          <Link
            href="/account"
            className="press flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium hover:bg-surface-muted"
          >
            <ArrowLeftRight className="size-4 shrink-0 text-muted" aria-hidden />
            Switch to shopping
          </Link>
          <Link href="/" className="press flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm text-foreground/75 hover:bg-surface-muted hover:text-foreground">
            <Store className="size-4 shrink-0 text-muted" aria-hidden />
            Browse the storefront
          </Link>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-background/90 px-3 backdrop-blur sm:gap-3 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={menuOpen}
            aria-haspopup="dialog"
            className="press grid size-11 shrink-0 place-items-center rounded-lg border border-line hover:bg-surface-muted lg:hidden"
          >
            <Menu className="size-4" aria-hidden />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-[15px] font-semibold">{vendorPageTitle(pathname)}</h1>
          <Link
            href="/account"
            className="press hidden h-9 shrink-0 items-center gap-2 rounded-lg border border-line px-3 text-sm font-medium hover:bg-surface-muted sm:inline-flex"
          >
            <ArrowLeftRight className="size-4 text-muted" aria-hidden />
            Shopping
          </Link>
          <ThemeToggle />
          <Link href="/seller/settings" className="press grid size-11 shrink-0 place-items-center rounded-full" aria-label="Settings">
            <UserAvatar name={user?.full_name ?? "Vendor"} avatarUrl={user?.avatar_url} sizes="36px" className="size-9 text-sm" />
          </Link>
        </header>

        <main id="main" className="mx-auto w-full max-w-[88rem] min-w-0 flex-1 px-4 pt-5 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-6 lg:px-8 lg:py-8">
          {/* Above the page, not inside it: an order waiting on this vendor matters
              whichever screen they happen to be on. */}
          <VendorDelayedOrdersBanner />
          {children}
        </main>
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close menu" tabIndex={-1} onClick={() => setMenuOpen(false)} className="absolute inset-0 bg-foreground/40 backdrop-blur-[1px]" />
          <div ref={drawerRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Seller Center menu" className="slide-in-left absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col gap-4 overflow-y-auto overscroll-contain border-r border-line bg-surface px-3 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-xl">
            <div className="flex items-center justify-between pl-2.5">
              <span className="flex items-center gap-2 text-sm font-semibold">
                <PanelsTopLeft className="size-5 text-accent" aria-hidden />
                ODOS <span className="text-muted">Seller</span>
              </span>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu" className="press grid size-11 place-items-center rounded-lg hover:bg-surface-muted">
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <StoreCard />
            <NavList counts={counts} onNavigate={() => setMenuOpen(false)} />
            <div className="mt-auto space-y-px border-t border-line pt-3">
              <Link
                href="/account"
                onClick={() => setMenuOpen(false)}
                className="press flex h-11 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium hover:bg-surface-muted"
              >
                <ArrowLeftRight className="size-4 shrink-0 text-muted" aria-hidden />
                Switch to shopping
              </Link>
              <Link href="/" onClick={() => setMenuOpen(false)} className="press flex h-11 items-center gap-2.5 rounded-lg px-2.5 text-sm text-foreground/75 hover:bg-surface-muted">
                <Store className="size-4 shrink-0 text-muted" aria-hidden />
                Browse the storefront
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Gate({
  title,
  description,
  primary,
  secondary,
}: {
  title: string;
  description: string;
  primary?: { href: string; label: string };
  secondary?: { href: string; label: string };
}) {
  return (
    // Inside the storefront header and footer, so whoever lands here (logged
    // out, pending, rejected or suspended) can get back to shopping (UX-002).
    <div className="flex min-h-screen flex-col">
      <SkipLink />
      <SiteHeader />
      <main id="main" className="mx-auto grid w-full max-w-xl flex-1 place-items-center px-4 py-16">
        <div className="w-full rounded-xl border border-line bg-surface p-8 text-center sm:p-10">
          <span className="mx-auto grid size-11 place-items-center rounded-lg bg-surface-muted text-muted">
            <LockKeyhole className="size-5" aria-hidden />
          </span>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted sm:text-base">{description}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {primary && (
              <ButtonLink href={primary.href} size="lg">
                {primary.label}
              </ButtonLink>
            )}
            {secondary && (
              <ButtonLink href={secondary.href} size="lg" variant="outline">
                {secondary.label}
              </ButtonLink>
            )}
          </div>
          {!secondary && (
            <p className="mt-6 text-sm text-muted">
              <Link href="/" className="font-medium text-foreground underline underline-offset-4">
                Back to shopping
              </Link>
            </p>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
