# ODOS — page improvement tracker

Statuses follow the brief. A page is only **FULLY VERIFIED** where the change
was confirmed against staging by re-fetching and diffing the rendered output —
not because it compiled.

| Page | Route | Role | Problem found | Change | Status |
|---|---|---|---|---|---|
| Product listing | `/products` | shopper | Rendered every match server-side; 1.86MB | Progressive reveal, 24/batch | **FULLY VERIFIED** |
| Home | `/` | shopper | Prefetched 203 products to render 25 cards | Bounded, recency-ordered query | **FULLY VERIFIED** |
| Home | `/` | shopper | "Best deals" vanished when bounded (my regression) | Flash placement queried directly | **FULLY VERIFIED** |
| Product detail | `/products/[id]` | shopper | Prefetched whole catalogue for 4 related items; no canonical | Bounded category slice; canonical added | **FULLY VERIFIED** |
| Checkout (API) | `POST /orders` | shopper | Validated the product, never its shop | Store sellability guard | **IMPLEMENTED** ¹ |
| Cart | `/cart` | shopper | Closed shop's items looked ordinary; failed at Pay | Warning, disabled checkout, corrected totals | **IMPLEMENTED** ¹ |
| SEO (11 routes) | various | public | No canonical anywhere | Canonicals; search `noindex` | **FULLY VERIFIED** |
| Checkout | `/checkout` | shopper | Indexable, unlike every sibling | `noindex` | **FULLY VERIFIED** |

¹ Behaviour verified in the shipped bundle and against the API. The full
journey — a real suspended shop, a real cart, a real payment — needs a seeded
scenario on staging and has not been exercised end to end.

## Audited, no change needed

| Area | Finding |
|---|---|
| Order totals, item pricing, stock | Server recomputes and stores its own figures; client prices never trusted |
| Receipt `/orders/[id]/receipt` | Gated on `isOrderPaid`, `noindex`. Holds. |
| Mixed-package notice | `{n} of {total} is/are …` reads correctly — a grep split the line and I misread it first |
| Home empty sections | `popular` is guarded and hides when empty, which is correct |

## Not reviewed

- 59 remaining shopper/seller routes
- All 73 admin routes
- Every tab, drawer and modal inside `/account` and `/seller/*`

Nothing about visual design, layout, spacing, typography or responsive
behaviour has been assessed on any page. See the blocked note in the final
report.
