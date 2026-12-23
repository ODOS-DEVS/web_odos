"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutGrid, Search, ShoppingBag, User } from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { useSession } from "@/hooks/use-auth";
import { activeMobileTab, showMobileTabBar, type MobileTab } from "@/libs/mobile-chrome";
import { cn } from "@/libs/cn";
import { itemCount } from "@/libs/money-text";

/**
 * Bottom tab bar on phones (UX-010 / ODOS-11).
 *
 * Phones had no bottom navigation. The cart was a small header icon, and
 * going home or to categories meant opening the menu. The bar is 56px plus
 * the safe area and is hidden from 640px up. It renders a spacer of the same
 * height, so the footer and the end of every page scroll clear of it.
 */
export function MobileTabBar() {
  const pathname = usePathname();
  const { count } = useCart();
  const session = useSession();
  if (!showMobileTabBar(pathname)) return null;
  const active = activeMobileTab(pathname);

  const focusSearch = () => {
    const input = document.querySelector<HTMLInputElement>('header input[type="search"]');
    if (!input) return false;
    window.scrollTo({ top: 0, behavior: "smooth" });
    input.focus({ preventScroll: true });
    return true;
  };

  const tabs: { id: MobileTab; href: string; label: string; icon: typeof Home; badge?: number }[] = [
    { id: "home", href: "/", label: "Home", icon: Home },
    { id: "categories", href: "/categories", label: "Categories", icon: LayoutGrid },
    { id: "search", href: "/products", label: "Search", icon: Search },
    { id: "cart", href: "/cart", label: "Cart", icon: ShoppingBag, badge: count },
    { id: "account", href: session ? "/account" : "/login", label: session ? "Account" : "Log in", icon: User },
  ];

  return (
    <>
      <div aria-hidden className="h-[calc(3.5rem+env(safe-area-inset-bottom))] sm:hidden" />
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden no-print"
      >
        <ul className="grid h-14 grid-cols-5">
          {tabs.map(({ id, href, label, icon: Icon, badge }) => {
            const current = active === id;
            return (
              <li key={id}>
                <Link
                  href={href}
                  aria-current={current ? "page" : undefined}
                  aria-label={badge ? `${label}, ${itemCount(badge)}` : undefined}
                  onClick={(event) => {
                    if (id === "search" && focusSearch()) event.preventDefault();
                  }}
                  className={cn(
                    "press relative flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
                    current ? "text-accent" : "text-muted",
                  )}
                >
                  <span className="relative">
                    <Icon className="size-5" aria-hidden />
                    {badge ? (
                      <span className="absolute -top-1.5 -right-2.5 grid min-w-4.5 place-items-center rounded-full bg-accent px-1 text-[10px] leading-4.5 font-semibold text-accent-foreground tabular-nums">
                        {badge > 99 ? "99+" : badge}
                      </span>
                    ) : null}
                  </span>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
