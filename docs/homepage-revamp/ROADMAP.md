# ODOS homepage revamp — audit and roadmap

Branch: `feature/homepage-revamp`, cut from `develop` at `0b8098e`.
Audit date: 17 Dec 2026, against **both** backends — production
(`appbe.odos.market`, what shoppers see) and staging
(`appbe-staging.odos.market`, what `.env.local` points local dev at). They hold
different data; see section 2.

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

Measured against both APIs, not assumed from the design. **Local development
talks to staging**, so anything built against what the dev server shows must be
checked against the production column before it is believed.

| Thing | Production | Staging |
|---|---|---|
| Categories | **7** | **9** |
| Markets | 6 | 6 |
| Stores | **8** | **7** |
| Products | 100+ (the endpoint pages at 100) | 100+ |
| Products with a real markdown | **2**; 1 at ≥20% off | **1** |
| Products carrying a placement tag | **1 of 100** (`flash-sale`) | — |
| Promo banners scheduled | **0** | **0** |
| Campaigns live | **1** ("New Arrivals", 40 products) | **1** |
| Active flash-sale events | **0** | **0** |
| Service listings | **0** | **0** |
| Service categories | **0** | **50** |
| Campaign tags defined | **15**, with **0** products tagged | — |

Production's seven categories are Books & Stationery, Gents, Ladies Fashion,
Home & Furniture, Beauty & Cosmetics, Hair & Wigs and Baby & Toddler. Markets are
Spintex, Dome, Lapaz, Mallam, Tesano and Mataheko.

Staging's two extra categories are the reason this distinction is in the
document rather than a footnote. `/catalog/categories` there returns
**Electricians** and **Web & app developers** — service categories, leaking into
the product taxonomy, each with zero products. They render in the header menu
and the category strip as ordinary categories, and every one of them leads to an
empty product page. Production is clean today, but it is one admin action away
from the same state, which is why the "hide categories with nothing in them"
rule in phase 2 is a correctness requirement and not a polish item.

Product counts per production category, which the same rule depends on:

| Category | Products |
|---|---|
| Home & Furniture | 100 |
| Beauty & Cosmetics | 58 |
| Gents | 19 |
| Ladies Fashion | 16 |
| Baby & Toddler | 12 |
| Hair & Wigs | 9 |
| **Books & Stationery** | **0** |

Books & Stationery is live, is one of the three tiles in the hero collage, and
sells nothing.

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
| `useRecordProductView` (`hooks/use-feed.ts`) | **Correction to an earlier draft of this file, which said it was never called.** It *is* called, from `ProductView`. What is true is narrower: it returns early for signed-out shoppers, because the API attributes events to a user. So `recently_viewed` and the recommendation signal are fed only by shoppers who are logged in, and a marketplace's traffic mostly is not. |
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

## 4a. Decisions taken

**Backend `product_count`** — implemented on `feat/category-product-count` in
`ODOS_MOBILE_BACKEND`, **committed and not deployed**. `/catalog/categories`
now reports how many products each category holds, counted with the same
filters the listing applies so the number and the page cannot drift. The field
is `int | None`, never `int = 0`: a client hides a category on `0`, so "not
counted" has to be distinguishable from "empty". The cache key is versioned,
because entries written before the field existed would otherwise be served for
a full TTL after deploy and read as uncounted. 9 tests; backend suite 839
passed, 37 skipped.

The web reads that count when present and probes per category when absent, so
nothing waits on the deploy and a partial rollout (staging ahead of production,
or the reverse) cannot hide the taxonomy. After deploy the probes stop by
themselves.

**Books & Stationery** — hidden by the rule above, not deleted. Whether to
stock it or deactivate it is an operations decision; the homepage simply stops
advertising it meanwhile. Deactivating it in the admin would be the tidier
outcome, since it also removes it from `/categories` and the header menu.

**Services** — confirmed off the homepage. Zero listings on both backends.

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
- **Curated collections** ("Back to School Essentials", "Gifts Under GH₵200"
  and so on). The mechanism for these already exists and is admin-managed, which
  is exactly what the brief asks for: `/catalog/campaign-tags` defines fifteen
  of them — `back-to-school`, `made-in-ghana`, `payday`, `student`,
  `weekend-market` among them — and `/catalog/deal-products?campaign_tag=` filters
  by them. What does not exist is supply. Measured against production, all
  fifteen tags return **zero** products; nobody has tagged anything.

  So a collections row would render nothing today, and the alternative — hand-
  writing collection definitions in the frontend — is the hardcoding the brief
  explicitly forbids. The honest move is to leave the taxonomy to fill up. When
  an admin tags a first product, a row gated on live counts becomes worth
  building and will have something to show; building it now would ship an empty
  section and a set of count probes to prove it.
- **A low-stock badge on product cards.** Stock is 5 on 72 of 100 products and
  1–4 on another 27, so a badge at any useful threshold appears on essentially
  every card. Each number would be true and the page as a whole would read as
  manufactured scarcity. See the note in `product-card.tsx`.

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
8. **Homepage administration** — built in full. See section 8.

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
- **Homepage administration spans three repositories.** The admin API already
  managed promo banners, campaigns, flash-sale events, markets and categories —
  most of the homepage's *content*. What did not exist was control of the page
  itself. See section 8.

## 8. Homepage administration

Built across three repositories, none of them deployed:

| Repo | Branch | What it adds |
|---|---|---|
| `ODOS_MOBILE_BACKEND` | `feat/homepage-layout` | `homepage_layouts` table, public read, admin draft/publish/restore |
| `web_odos` | `feature/homepage-revamp` | the storefront renders the published arrangement |
| `ODOS_ADMIN` | `feature/homepage-layout` | the screen that arranges it |

**The model.** One row per layout, not one per section: administrators reason
about "the home page" and publish it as a unit. A draft is the working copy
(exactly one, enforced by a partial unique index — two drafts means two people
overwriting each other). Publishing copies the draft into a new published row
and archives only the arrangement it supersedes, so correcting a heading today
cannot cancel a campaign scheduled for next week.

**Resolution always has an answer.** A scheduled layout whose window contains
now beats the standing one; the standing one beats nothing; nothing means the
storefront renders the order it was built with. Verified in the real failure
mode: against a backend without this deployed, `/catalog/homepage-layout`
404s and the home page renders its full built-in order.

**Validation is the other half of safety.** A layout that validates is a
layout that renders, so the schema refuses the rest: unknown sections, a
section twice, every section switched off, a schedule ending before it starts,
an item limit on a section that shows no list.

**What an administrator can change:** which sections appear, their order, their
headings and descriptions, how many items each shows, which categories, stores
or products lead a section, and when an arrangement takes effect and reverts.
What they cannot do is break the page.
