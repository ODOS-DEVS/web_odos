# ODOS — Complete page and feature inventory

Built from the routing tables of the three deployed apps, plus the live API
schema. Counts are generated, not estimated.

| Surface | Routes | Source of truth |
|---|---:|---|
| Shopper web + seller centre (`web_odos`) | 67 | `app/**/page.tsx` |
| Admin (`ODOS_ADMIN`) | 73 | `src/routes/*.tsx` |
| Backend API (`ODOS_MOBILE_BACKEND`) | 375 paths | live `openapi.json` |

Routes alone understate the surface: `/account` and `/seller/*` carry tabbed
sub-views, and several flows are drawers or modals with no route of their own.
Those are listed under their host route rather than counted separately.

---

## 1. Shopper web — public

| Route | Purpose | Auth | Status |
|---|---|---|---|
| `/` | Home: categories, campaigns, products, stores, feed | public | AUDIT COMPLETED |
| `/products` | All products, filters + sort | public | **IMPROVED** |
| `/products/[id]` | Product detail, gallery, reviews, purchase | public | NOT REVIEWED |
| `/categories`, `/categories/[slug]` | Category browse | public | NOT REVIEWED |
| `/stores`, `/stores/[slug]` | Store directory and storefront | public | NOT REVIEWED |
| `/stores/[slug]/sections/[sectionSlug]` | Store collection | public | NOT REVIEWED |
| `/stores/[slug]/chat` | Message a store | login required | NOT REVIEWED |
| `/services`, `/services/[id]` | Service marketplace | public | NOT REVIEWED |
| `/market` | Market browse | public | AUDIT COMPLETED |
| `/deals`, `/campaigns`, `/campaigns/[slug]` | Promotions | public | NOT REVIEWED |
| `/help`, `/help/chat` | Support centre, ODOS chat | mixed | **IMPROVED** |
| `/privacy`, `/terms` | Policies | public | **IMPROVED** |
| `/assistant` | Ask ODOS | public | NOT REVIEWED |

## 2. Shopper web — account and purchase

| Route | Purpose | Status |
|---|---|---|
| `/login`, `/signup`, `/forgot-password`, `/reset-password` | Auth | **IMPROVED** |
| `/verify-email`, `/verify-phone` | Verification | **IMPROVED** |
| `/cart`, `/checkout`, `/checkout/success`, `/payment/return` | Purchase | **IMPROVED** |
| `/orders`, `/orders/[id]`, `/orders/[id]/receipt` | Orders | NOT REVIEWED |
| `/account` (+ tabs: profile, addresses, payment, security, chats, help) | Account | **PARTIALLY IMPROVED** |
| `/account/saved-stores`, `/wishlist` | Saved | NOT REVIEWED |
| `/account/negotiations`, `/account/negotiations/[id]` | Price negotiation | NOT REVIEWED |
| `/notifications` | Notifications | NOT REVIEWED |

## 3. Seller centre (`/seller/*`) — 23 routes

Dashboard, analytics, orders (+detail), products (+new, +detail), inventory,
sections, store, services, bookings, customers, reviews, returns, refunds,
negotiations (+detail), vouchers, campaigns (+submit), flash-sales, delivery,
wallet, team, chats, notifications, settings.

Status: **NOT REVIEWED** except `/seller/store` (certificate card) and
`/seller/chats` (ODOS messaging), both improved.

## 4. Admin (73 routes)

Dashboard, analytics (+full), users, vendors, vendor-applications, stores,
products, services, categories, markets, orders (+delivery-ops), payouts,
finance, refunds, returns, reviews, notifications, promo-banners,
merchandising-campaigns, flash-sale-events, vouchers, negotiations,
support-chats, roles, administrators, audit, guide-videos, delivery-settings,
settings, setup-admin, accept-invitation.

Most areas have a compact view and a `/full` view, several with detail routes.

Status: **NOT REVIEWED** except `/stores/full` (verification queue, shop
recovery), improved.

---

## Known gaps found during inventory

- **Mobile app parity.** `/seller/*` has 23 routes against 27 mobile vendor
  screens; the delta has not been catalogued.
- **Tabs and drawers are uncounted.** `/account` alone carries six.
- **`*` catch-all** exists in the admin router; its not-found handling has not
  been reviewed.
