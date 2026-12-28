import type { BusinessOffering } from "@/services/vendor.service";
import {
  Banknote,
  BarChart3,
  Bell,
  CalendarClock,
  CreditCard,
  Handshake,
  Images,
  LayoutDashboard,
  LayoutGrid,
  Megaphone,
  MessageSquare,
  Package,
  RotateCcw,
  Settings,
  ShoppingBag,
  Star,
  Store,
  Ticket,
  Truck,
  Users,
  Warehouse,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

/** Counts the sidebar can surface as a badge, resolved once in the shell. */
export type VendorNavCountKey = "orders" | "returns" | "chats" | "lowStock" | "notifications" | "bookings";

export type VendorNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Badge source. Absent means the item never shows a count. */
  count?: VendorNavCountKey;
  /** Matches nested routes too, e.g. /seller/orders/123. */
  nested?: boolean;
  /**
   * The business this belongs to. Absent means it serves both.
   *
   * Tagged from what each page is actually built on, not from what it sounds
   * like: `/seller/customers` is derived entirely from product orders, so it
   * is permanently empty for a service-only vendor and is marked "products"
   * until a service customer directory exists.
   */
  requires?: BusinessOffering;
  /**
   * The page answers for itself when the business does not offer this yet,
   * so the section guard must let it through.
   *
   * Only `/seller/services` sets this, and it is the reason the opt-in works
   * at all: that page *is* how a product-only vendor switches services on.
   * Guarding it meant the refusal screen's own "Start offering services"
   * button pointed back at the screen showing it, and the panel that does the
   * switching never rendered. A vendor could not turn services on from
   * anywhere in the UI.
   */
  selfGuards?: boolean;
};

export type VendorNavGroup = { label: string; items: VendorNavItem[] };

export const VENDOR_NAV: VendorNavGroup[] = [
  {
    label: "Overview",
    items: [
      { href: "/seller", label: "Dashboard", icon: LayoutDashboard },
      { href: "/seller/analytics", label: "Analytics", icon: BarChart3 },
    ],
  },
  {
    label: "Selling",
    items: [
      { href: "/seller/orders", label: "Orders", icon: ShoppingBag, count: "orders", nested: true , requires: "products"},
      { href: "/seller/products", label: "Products", icon: Package, nested: true , requires: "products"},
      { href: "/seller/inventory", label: "Inventory", icon: Warehouse, count: "lowStock" , requires: "products"},
      { href: "/seller/returns", label: "Returns", icon: RotateCcw, count: "returns" , requires: "products"},
      // Separate from Returns on purpose: a return is a request about goods, a refund
      // is money already owed. They come from different tables and need different actions.
      { href: "/seller/refunds", label: "Refunds", icon: Banknote, requires: "products" },
    ],
  },
  {
    label: "Services",
    items: [
      { href: "/seller/services", label: "Service listings", icon: Wrench, nested: true , requires: "services", selfGuards: true },
      { href: "/seller/bookings", label: "Bookings", icon: CalendarClock, count: "bookings" , requires: "services"},
      { href: "/seller/projects", label: "Past work", icon: Images, requires: "services" },
      { href: "/seller/team", label: "Team", icon: Users, requires: "services" },
    ],
  },
  {
    label: "Marketing",
    items: [
      { href: "/seller/vouchers", label: "Vouchers", icon: Ticket , requires: "products"},
      { href: "/seller/campaigns", label: "Campaigns", icon: Megaphone , requires: "products"},
      { href: "/seller/flash-sales", label: "Flash sales", icon: Zap , requires: "products"},
      { href: "/seller/sections", label: "Storefront", icon: LayoutGrid , requires: "products"},
    ],
  },
  {
    label: "Customers",
    items: [
      { href: "/seller/customers", label: "Customers", icon: Users , requires: "products"},
      { href: "/seller/chats", label: "Messages", icon: MessageSquare, count: "chats" },
      { href: "/seller/reviews", label: "Reviews", icon: Star },
  { href: "/seller/negotiations", label: "Negotiations", icon: Handshake , requires: "products"},
    ],
  },
  {
    label: "Business",
    items: [
      { href: "/seller/wallet", label: "Earnings", icon: CreditCard },
      { href: "/seller/store", label: "Store profile", icon: Store },
      { href: "/seller/delivery", label: "Delivery", icon: Truck , requires: "products"},
      { href: "/seller/notifications", label: "Notifications", icon: Bell, count: "notifications" },
      { href: "/seller/settings", label: "Settings", icon: Settings },
    ],
  },
];

/**
 * The navigation for one business, with everything it does not do removed.
 *
 * A plumber has no inventory, no returns and no flash sales; a shop has no
 * bookings calendar. Showing either an always-empty section is how a
 * dashboard stops feeling like it was built for them.
 *
 * Groups left with nothing are dropped rather than rendered as a bare
 * heading.
 */
export function visibleVendorNav(offerings: BusinessOffering[]): VendorNavGroup[] {
  const does = new Set(offerings.length ? offerings : ["products"]);
  return VENDOR_NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.requires || does.has(item.requires)),
  })).filter((group) => group.items.length > 0);
}

const ALL_ITEMS = VENDOR_NAV.flatMap((group) => group.items);

/**
 * The nav item a path belongs to, longest match first so `/seller/orders/123`
 * resolves to Orders rather than to the dashboard at `/seller`.
 */
export function vendorNavItemFor(pathname: string): VendorNavItem | undefined {
  return [...ALL_ITEMS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
}

export function isVendorNavItemActive(item: VendorNavItem, pathname: string) {
  if (pathname === item.href) return true;
  return Boolean(item.nested) && pathname.startsWith(`${item.href}/`);
}

/**
 * The page title for a path. Longest match wins so `/seller/orders/123` resolves to Orders
 * rather than to Dashboard, whose href is a prefix of every route here.
 */
export function vendorPageTitle(pathname: string) {
  const match = ALL_ITEMS.filter((item) => isVendorNavItemActive(item, pathname)).sort(
    (a, b) => b.href.length - a.href.length,
  )[0];
  return match?.label ?? "Seller Center";
}
