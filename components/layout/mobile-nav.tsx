"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CalendarCheck, Heart, Menu, Package, Store, User } from "lucide-react";
import { Drawer } from "@/components/ui/drawer";
import { Media } from "@/components/ui/media";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { useCategories } from "@/hooks/use-catalog";
import { useServices } from "@/hooks/use-services";
import { useSession } from "@/hooks/use-auth";
import { useSellerCenterTarget } from "@/hooks/use-vendor";
import { cn } from "@/libs/cn";
import { browseLinks, isActivePath, SUPPORT_LINKS } from "./nav-links";

/**
 * The phone's browse menu.
 *
 * The header used to stack three rows on a phone -- brand and icons, search,
 * then a horizontally scrolling browse strip -- and the third was the worst of
 * them: a row of links you had to swipe sideways to read, pinned to the top of
 * every screen, with no indication of how much was off-screen. Everything it
 * held now lives behind one button, in a panel where each destination gets a
 * full line and a sentence saying what is there.
 *
 * Categories are listed with their own names and photos rather than as a single
 * "Categories" link, because naming the seven things ODOS sells is more use
 * than naming the page that names them.
 */
export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const session = useSession();
  const { href: vendorHref, label: vendorLabel } = useSellerCenterTarget();
  const { data: categoryData } = useCategories();
  const services = useServices({ limit: 1 });

  const categories = categoryData ?? [];
  const hasServices = (services.data?.length ?? 0) > 0;
  const links = browseLinks(hasServices);

  const rowClass = "press flex items-center gap-3 rounded-lg px-3 py-3 text-left hover:bg-surface-muted";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        aria-expanded={open}
        className="press grid size-9 shrink-0 place-items-center rounded-full hover:bg-surface-muted min-[320px]:size-10 md:hidden"
      >
        <Menu className="size-5" aria-hidden />
      </button>

      <Drawer open={open} onClose={() => setOpen(false)} side="left" title="Browse ODOS" labelId="mobile-nav-title">
        {/* One handler for every destination in the panel: a tap that navigates
            has to shut it, or coming back from the new page finds it still
            covering the screen. Delegated rather than repeated per link so a
            row added later cannot forget to close it. */}
        <div
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a")) setOpen(false);
          }}
          className="flex-1 overflow-y-auto overscroll-contain px-3 py-3"
        >
          <nav aria-label="Browse">
            <ul>
              {links.map((link) => {
                const active = isActivePath(pathname, link.href);
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(rowClass, active && "bg-surface-muted")}
                    >
                      <span className="min-w-0">
                        <span className={cn("block text-[15px] font-medium", active && "font-semibold")}>
                          {link.label}
                        </span>
                        {link.hint && <span className="mt-0.5 block text-xs text-muted">{link.hint}</span>}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {categories.length > 0 && (
            <>
              <p className="mt-6 border-t border-line px-3 pt-4 text-[13px] font-medium text-muted">
                Shop by category
              </p>
              <ul className="mt-1">
                {categories.map((category) => (
                  <li key={category.id}>
                    <Link href={`/categories/${category.slug}`} className={rowClass}>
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
              <Link href="/categories" className={cn(rowClass, "text-sm font-semibold")}>
                All categories
              </Link>
            </>
          )}

          <p className="mt-6 border-t border-line px-3 pt-4 text-[13px] font-medium text-muted">Your account</p>
          <ul className="mt-1">
            {/* Orders and saved items are account destinations rather than browse
                ones, which is why they are here and not in the row above. A
                signed-out visitor still sees them: both routes explain
                themselves and offer a login, which is a better answer than
                pretending they do not exist. */}
            <li>
              <Link href="/orders" className={rowClass}>
                <Package className="size-5 shrink-0 text-muted" aria-hidden />
                <span className="text-sm font-medium">Your orders</span>
              </Link>
            </li>
            <li>
              <Link href="/account?tab=bookings" className={rowClass}>
                <CalendarCheck className="size-5 shrink-0 text-muted" aria-hidden />
                <span className="text-sm font-medium">Your bookings</span>
              </Link>
            </li>
            <li>
              <Link href="/wishlist" className={rowClass}>
                <Heart className="size-5 shrink-0 text-muted" aria-hidden />
                <span className="text-sm font-medium">Saved items</span>
              </Link>
            </li>
            <li>
              <Link href={session ? "/account" : "/login"} className={rowClass}>
                <User className="size-5 shrink-0 text-muted" aria-hidden />
                <span className="text-sm font-medium">{session ? "Personal account" : "Log in or sign up"}</span>
              </Link>
            </li>
            <li>
              <Link href={vendorHref} className={rowClass}>
                <Store className="size-5 shrink-0 text-muted" aria-hidden />
                <span className="text-sm font-medium">{vendorLabel}</span>
              </Link>
            </li>
          </ul>

          <ul className="mt-5 border-t border-line pt-2">
            {SUPPORT_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={cn(rowClass, "text-sm font-medium")}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* The theme toggle moved off the phone's icon row to make space for the
            menu button; this is where it went, rather than away. */}
        <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3">
          <span className="text-sm text-muted">Appearance</span>
          <ThemeToggle />
        </div>
      </Drawer>
    </>
  );
}
