import { ADMIN_URL, SHOP_URL, type Role } from "./env";

/**
 * Every route the layout sweep visits. `:key` segments are filled from discover.ts at runtime; a route
 * whose id can't be discovered is reported as "skipped (no id)", never silently dropped.
 *
 * Shopper/seller lists mirror app/(store), app/(auth) and app/(vendor); admin mirrors
 * ODOS_ADMIN/src/routes/AppRoutes.tsx + adminFullRoutes.tsx. Keep them in sync when pages are added.
 */
export type Area = "public" | "shopper" | "seller" | "admin";
export type SweepRoute = { area: Area; path: string; origin: string };

export const AREA_ROLE: Record<Area, Role | null> = { public: null, shopper: "shopper", seller: "vendor", admin: "admin" };

const shop = (area: Area, paths: string[]): SweepRoute[] => paths.map((path) => ({ area, path, origin: SHOP_URL }));
const admin = (area: Area, paths: string[]): SweepRoute[] => paths.map((path) => ({ area, path, origin: ADMIN_URL }));

export const ROUTES: SweepRoute[] = [
  ...shop("public", [
    "/",
    "/categories",
    "/categories/:category",
    "/products",
    "/products/:product",
    "/stores",
    "/stores/:store",
    "/stores/:store/services",
    "/stores/:storeWithSection/sections/:section",
    "/market",
    "/deals",
    "/campaigns",
    "/campaigns/:campaign",
    "/services",
    "/services/:service",
    "/resources",
    "/resources/:resource",
    "/resources/search?q=order",
    "/products?q=bag", // header search lands here (there is no /search page)
    "/help",
    "/sell",
    "/terms",
    "/privacy",
    "/login",
    "/signup",
    "/forgot-password",
    "/cart",
  ]),
  ...admin("public", ["/login"]),
  ...shop("shopper", [
    "/account",
    "/account?tab=address",
    "/account?tab=payment",
    "/account?tab=wallet",
    "/account?tab=loyalty",
    "/account?tab=bookings",
    "/account?tab=quotes",
    "/account?tab=returns",
    "/account?tab=chats",
    "/account?tab=reviews",
    "/account?tab=vouchers",
    "/account?tab=saved-stores",
    "/account?tab=help",
    "/account?tab=vendor",
    "/account/saved-stores",
    "/account/negotiations",
    "/account/negotiations/:negotiation",
    "/account/bookings/:booking",
    "/cart",
    "/checkout",
    "/orders",
    "/orders/:order",
    "/orders/:order/receipt",
    "/notifications",
    "/wishlist",
    "/returns",
    "/resources/saved",
    "/assistant",
    "/help/chat",
    "/stores/:store/chat",
  ]),
  ...shop("seller", [
    "/seller",
    "/seller/analytics",
    "/seller/bookings",
    "/seller/campaigns",
    "/seller/campaigns/:vendorCampaign/submit",
    "/seller/chats",
    "/seller/customers",
    "/seller/delivery",
    "/seller/flash-sales",
    "/seller/inventory",
    "/seller/negotiations",
    "/seller/negotiations/:vendorNegotiation",
    "/seller/notifications",
    "/seller/orders",
    "/seller/orders/:vendorOrder",
    "/seller/products",
    "/seller/products/new",
    "/seller/products/:vendorProduct",
    "/seller/projects",
    "/seller/refunds",
    "/seller/returns",
    "/seller/reviews",
    "/seller/sections",
    "/seller/services",
    "/seller/settings",
    "/seller/store",
    "/seller/team",
    "/seller/vouchers",
    "/seller/wallet",
  ]),
  ...admin("admin", [
    "/dashboard",
    "/analytics",
    "/analytics-dashboard",
    "/audit",
    "/categories",
    "/delivery-settings",
    "/email-outbox",
    "/finance",
    "/flash-sale-events",
    "/markets",
    "/merchandising-campaigns",
    "/notifications",
    "/orders",
    "/payouts",
    "/products",
    "/promo-banners",
    "/resources/library",
    "/resources/sections",
    "/resources/categories",
    "/resources/suggestions",
    "/resources/analytics",
    "/resources/guided-videos",
    "/resources/new",
    "/resources/:adminResource/edit",
    "/resources/:adminResource/preview",
    "/returns",
    "/reviews",
    "/settings",
    "/stores",
    "/support-chats",
    "/users",
    "/vendor-applications",
    "/vendors",
    "/vouchers",
    "/administrators/full",
    "/analytics/full",
    "/categories/full",
    "/categories/full/new",
    "/categories/full/:adminCategory/studio",
    "/finance/full",
    "/flash-sale-events/full",
    "/markets/full",
    "/merchandising-campaigns/full",
    "/negotiations/full",
    "/notifications/full",
    "/orders/delivery-ops",
    "/orders/full",
    "/orders/full/:adminOrder",
    "/payouts/full",
    "/payouts/full/:adminPayout",
    "/products/full",
    "/products/full/new",
    "/products/full/:adminProduct",
    "/products/full/:adminProduct/studio",
    "/promo-analytics/full",
    "/promo-banners/full",
    "/promo-banners/full/new",
    "/promo-banners/full/:adminBanner/studio",
    "/refunds/full",
    "/returns/full",
    "/returns/full/:adminReturn",
    "/reviews/full",
    "/reviews/full/:adminReview",
    "/roles/full",
    "/services/full",
    "/stores/full",
    "/stores/full/:adminStore",
    "/support-chats/full",
    "/users/full",
    "/users/full/:adminUser",
    "/vendor-applications/full",
    "/vendor-applications/full/:adminApplication",
    "/vendors/full",
    "/vendors/full/:adminVendor",
    "/vouchers/full",
    "/vouchers/full/:adminVoucher",
  ]),
];

/** Fills `:key` placeholders; returns null when an id is missing. */
export function resolvePath(path: string, ids: Record<string, string | undefined>): string | null {
  let missing = false;
  const out = path.replace(/:([A-Za-z]+)/g, (_, key: string) => {
    const value = ids[key];
    if (!value) missing = true;
    return encodeURIComponent(value ?? "");
  });
  return missing ? null : out;
}

/** File-system friendly name for screenshots/results. */
export function routeSlug(route: SweepRoute): string {
  const base = route.path === "/" ? "home" : route.path.replace(/^\//, "");
  const prefix = route.origin.includes("admin") && route.area === "public" ? "admin-" : "";
  return (prefix + base).replace(/[?&=]/g, "_").replace(/[/:]/g, "~").replace(/[^A-Za-z0-9_~.-]/g, "");
}
