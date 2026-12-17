# ODOS homepage revamp — audit and roadmap

Branch: `feature/homepage-revamp`, cut from `develop` at `0b8098e`.
Audit date: 17 Dec 2026, against the live API at `appbe.odos.market`.

This file records what the homepage is today, what the marketplace can actually
support, and the order the work happens in. It is written to be accurate rather
than flattering — the same standard as `AUDIT_PROGRESS.md`.

---

## 1. What the homepage renders today

Server component `app/(store)/page.tsx` prefetches ten queries into a hydrated
React Query cache, then `components/home/home-sections.tsx` renders, in order:

| # | Section | Component | Source |
|---|---|---|---|
| 1 | Hero — "One cart. Every vendor." | `hero.tsx` | `/catalog/categories` (3 tiles) |
| 2 | Shop by category | `category-strip.tsx` | `/catalog/categories` |
| 3 | Flash deals | inline | `/catalog/deal-products`, falling back to `?placement=flash-sale` |
| 4 | Promo banners | `promo-banners.tsx` | `/catalog/promo-banners` |
| 5 | Best deals | inline | **the same list as #3** |
| 6 | Stores near you | inline | `/catalog/stores`, first 6 |
| 7 | Deals collage | `promo-collage.tsx` | `/catalog/deal-products` + recent products |
| 8 | Featured campaigns | `featured-campaigns.tsx` | `/catalog/campaigns` |
| 9 | Personalised rows | `feed-sections.tsx` | `/home-feed/` |
| 10 | Popular right now | inline | client filter on `tags.includes("popular")` |
| 11 | New arrivals | inline | `/catalog/products?max_age_days=90&limit=48` |
| 12 | Markets near you | `market-near-you.tsx` | `/catalog/markets` |
| 13 | How it works | `how-it-works.tsx` | static |
| 14 | FAQ | `faq.tsx` | static, 8 questions |

Verified by rendering `/` locally: #4 and #10 do not appear at all, for the
reasons in section 2.

## 2. What the marketplace actually holds

Measured against the production API, not assumed from the design:

| Thing | Reality |
|---|---|
| Categories | **7**: Books & Stationery, Gents, Ladies Fashion, Home & Furniture, Beauty & Cosmetics, Hair & Wigs, Baby & Toddler |
| Markets | **6**: Spintex, Dome, Lapaz, Mallam, Tesano, Mataheko |
| Stores | **8** |
| Products | 100+ (`/catalog/products` pages at 100) |
| Products with a real markdown | **2** catalogue-wide; 1 at ≥20% off |
| Products carrying a placement tag | **1 of 100** (`flash-sale`) |
| Promo banners scheduled | **0** |
| Campaigns live | **1** ("New Arrivals", 40 products, not featured) |
| Active flash-sale events | **0** |
| Services / service categories | **0 and 0** — endpoints return 200 with `[]` |
| Campaign tags defined | **15** (`/catalog/campaign-tags`) with **0** products tagged |

Three consequences drive the whole plan:

1. **"Popular right now" can never render.** It filters for a `popular`
   placement tag that exactly zero products carry. It is not a styling problem;
   the section is structurally dead.
2. **"Flash deals" and "Best deals" are the same two products**, one of which
   is the `-99%` item whose discount is deliberately withheld (ODOS-04), so one
   of the two sections advertises a deal with no visible saving.
3. **"Stores near you" is not near anyone.** `/catalog/stores` accepts
   `market_slug`, `category` and `audience` — there is no latitude, longitude or
   distance anywhere in the API. The section shows the first six stores in the
   backend's own order under a proximity claim it cannot support.

## 3. Capability the frontend already has and does not use

| Capability | State |
|---|---|
| `/catalog/search` full-text | Used on `/products` only. The header is a plain GET form; no autocomplete anywhere. |
| `useRecordProductView` (`hooks/use-feed.ts`) | **Defined and never called.** No web visit has ever recorded a product view, so `recently_viewed` and the recommendation signal are fed by the mobile app alone. |
| `/home-feed/section/{key}` | Not called. Feed rows have no working "see all". |
| `/catalog/campaign-tags` | Not called. 15 ready-made collection tags, including `back-to-school`, `made-in-ghana` and `payday`. |
| `/catalog/promo-banners?placement=` | Placement filter not used. |
| `/catalog/campaigns?featured=true` | Featured filter not used; the client sorts instead. |

## 4. Section-by-section verdict

| Section | Verdict | Reasoning |
|---|---|---|
| Header | IMPROVE | Works. Needs campaigns, active states, a real mobile menu, and search that does something. |
| Hero | IMPROVE | Strong and on-brand. Gains search and a campaign tie-in. |
| Shop by category | IMPROVE | Real data, good shape. Gains counts and a guard against empty categories. |
| Flash deals + Best deals | **MERGE** | One section, "Deals you don't want to miss". |
| Promo banners | KEEP | Hiding when nothing is scheduled is correct behaviour, not a bug. |
| Deals collage | MERGE | Folds into the deals section rather than being a second deals surface. |
| Featured campaigns | KEEP + IMPROVE | Already links to per-campaign landing pages. Use `?featured=true`. |
| Stores near you | **REPLACE** | Rename to what it is, and give location an honest treatment. |
| Personalised rows | IMPROVE | Real data rendered as three identical stacked grids. Differentiate and wire "see all". |
| Popular right now | **REMOVE** | Dead, and duplicated by the feed's own "Popular picks". |
| New arrivals | KEEP + IMPROVE | Real and correct. |
| Markets near you | KEEP + IMPROVE | Genuinely differentiating; ODOS is the only one of its competitors organised around physical markets. |
| How it works | KEEP | Already covers the multi-vendor delivery explanation truthfully. |
| FAQ | IMPROVE | 8 questions → 6 plus a link to `/help`. |
| Footer | IMPROVE | Add Seller Center and About. Fix `?tag=flash` and `?tag=new`, which filter on tags almost nothing carries. |
| Recently viewed | **ADD** | Wire the hook that already exists. |
| Trending | **ADD** | From `/home-feed/`, which computes it server-side. |
| Curated collections | **ADD, gated** | The tag taxonomy exists; no product carries a tag. Must render from live counts or not at all. |

## 5. Deliberate non-goals

Each of these was asked for and is **not** being built, because building it would
mean inventing data ODOS does not have:

- **A services section.** Zero services and zero service categories exist. The
  nav already gates `/services` on a live count (ODOS-18); the homepage follows
  the same rule and stays silent until a provider lists something.
- **Frequently bought together.** No co-purchase data and no basket-analysis
  endpoint. Inventing pairings across vendors would also imply a combined
  delivery that checkout does not provide.
- **Gift finder.** An occasion/recipient/budget funnel over 100 products in 7
  categories returns a near-empty result for most paths. Revisit at catalogue
  scale.
- **Customer testimonials.** Reviews exist per product, but there is no endpoint
  for marketplace-wide reviews, and writing testimonials is forbidden.

## 6. Phases

Each phase is committed separately, with `tsc`, `eslint` and `vitest` green
before the next one starts.

1. **Foundation** — header and navigation, real search with autocomplete, hero.
2. **Category discovery** — the 7 real categories, with counts.
3. **Deals and campaigns** — merge the two deal sections, campaign landing links.
4. **Stores and markets** — featured stores, honest location handling, markets.
5. **Product discovery** — card consistency, trending, new arrivals, recently
   viewed (wiring the dead hook), recommendations, gated collections.
6. **Trust, FAQ and footer.**
7. **Design coherence, performance, SEO, accessibility, responsive QA.**
8. **Homepage administration** — scope decision required before starting; see
   below.

## 7. Architectural decisions

- **No new data layer.** Every section reads through `services/queries.ts` and
  the `hooks/` wrappers, and anything the server prefetches uses the identical
  query key — a different key is a cache miss that refetches the catalogue in
  the browser.
- **No new UI library.** Sections are built from `components/ui/*`
  (`Carousel`, `SectionHeading`, `Media`, `Price`, `Rating`, `Badge`, `Drawer`,
  `Command`) and the existing tokens. Per `ODOS_FIXES.md` rule 4, the visual
  identity does not change.
- **Sections hide rather than fill.** A section with nothing real to show
  renders nothing. No placeholder products, no invented campaigns.
- **Honest labels.** A heading claims only what the data supports —
  "near you" requires proximity, "trending" requires an engagement signal,
  "−40%" requires a real former price.
- **Homepage administration (phase 8) is not purely frontend work.** The admin
  API already manages promo banners, merchandising campaigns, flash-sale events,
  markets and categories — which is most of the homepage's merchandising. What
  does not exist is a generic section registry (enable, reorder, rename, set
  limits, preview, publish). That needs new backend tables, endpoints and
  permissions plus admin UI in a different repository, and is raised for a scope
  decision rather than assumed.
