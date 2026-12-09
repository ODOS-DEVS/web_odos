# ODOS — performance report

Measured against `staging.odos.market` with `curl`. Every number here was
observed; none is estimated. **Core Web Vitals (LCP, INP, CLS) are not in this
report** — they require a real browser, which this environment does not have.
See "What is not measured" at the end.

## Baseline sweep — server HTML weight and TTFB

| Route | HTTP | Bytes | TTFB |
|---|---:|---:|---:|
| `/products` | 200 | **1,859,531** | 1.13s |
| `/` | 200 | **753,498** | 1.20s |
| `/market` | 200 | **672,783** | 1.01s |
| `/stores` | 200 | 112,773 | 0.49s |
| `/categories` | 200 | 76,040 | 0.82s |
| `/deals` | 200 | 64,980 | 0.44s |
| `/privacy` | 200 | 62,861 | 0.46s |
| `/help` | 200 | 61,173 | 0.41s |
| `/services` | 200 | 50,124 | 0.43s |
| `/cart` | 200 | 45,278 | 0.45s |
| `/checkout` | 200 | 44,255 | 0.46s |
| `/seller` | 200 | 19,947 | 0.52s |

Three pages are one to two orders of magnitude heavier than the rest. That is
the finding; the rest of the site is in reasonable shape.

## CRITICAL — `/products` shipped the entire catalogue

**Root cause.** `ProductsView` rendered `results` in full. Every product
matching the filters was server-rendered on first paint, and the count grew
linearly with the catalogue.

**Contributing factor.** `ProductCard` passes no `sizes` to `Media`, so each
card inherited a viewport-relative default. With `fill`, Next emits the whole
candidate ladder — ten widths up to 3840px — for cards that are never wider
than ~360 CSS px. The grid is 1 / 3 / 4 columns inside a `max-w-7xl`
container, so widths above ~1080 are unreachable on a product card.

**Measured, before and after:**

| | Before | After | Change |
|---|---:|---:|---:|
| Page HTML | 1,858,288 B | 616,483 B | **−67%** |
| Cards server-rendered | 190 | 24 | −87% |
| `srcSet` bytes | 317,870 B | 40,152 B | −87% |
| `srcSet` share of page | 17% | 6.5% | |

**Fix.** Progressive reveal, 24 at a time (three complete rows of the
four-column grid). Batches rather than `?page=2`, because a filtered result set
is a train of thought and a page boundary loses someone's place in it; the
filters already live in the URL so deep links are unaffected.

The reveal resets on filter/sort change, adjusted **during render** against a
remembered signature rather than in an effect — an effect would paint the new
results at the old limit and then correct itself, flashing too many cards and
wasting a render of each.

Shipped: web_odos#37.

## HIGH — `/` prefetched the whole catalogue to render 25 cards

**Root cause.** The home page warmed `catalogQueries.products()` with no bound.
All 190 products were fetched, dehydrated into the HTML and shipped on every
visit so the page could filter them client-side.

| | Before | After | Change |
|---|---:|---:|---:|
| Page HTML | 752,640 B | 486,437 B | **−35%** |
| Flight payload | 433,106 B | 162,553 B | −62% |
| Product records serialised | 203 | 61 | −70% |

**The bound is a sort as much as a filter.** The default listing is ordered by
`sort_order, title`, so a plain `limit` would have made "New arrivals" the
newest of the *alphabetically first* few. An age window makes the API order by
`created_at desc`. 90 days is the endpoint's own ceiling.

Shipped: web_odos#39.

### A regression I introduced, and caught

Bounding the query made the **"Best deals" section disappear**. Not the age
window — the one flash-tagged product in the catalogue is well inside it — but
the `limit`: it is not among the 48 most recent, so filtering that slice for
the tag found nothing.

The lesson is the general one. A section that finds its subject by filtering
an unrelated page's slice works only while that slice happens to be the whole
catalogue, and would have broken again the next time anyone touched the bound.
The flash placement is now asked for directly.

Caught by diffing the rendered section headings before and after. The build
was perfectly happy either way, which is the point: **compiling is not
evidence**.

Shipped: web_odos#40. Verified — all six home sections present, matching the
original render.

## Still open

- **`/products` is still 616 KB.** The remaining weight is the dehydrated query
  cache: all 190 products are prefetched so filtering can run client-side.
  Moving filtering server-side would cut this again, but it changes how filters
  behave and needs its own change.
- **`/market`** measured 673 KB in the first sweep and 191 KB on re-measure;
  the earlier figure is unexplained and needs a stable reading before any work.
- **`/` is still 486 KB.** The remaining flight payload is 61 product records
  plus stores, categories, campaigns and the feed. Further cuts mean moving the
  home sections to purpose-built endpoints rather than slicing a product list.
- **The image ladder is still ten widths.** Constraining `deviceSizes` /
  `imageSizes` in `next.config.ts` would trim every image-bearing page, but
  hero, banner and gallery images legitimately need the large end, so it needs
  per-surface `sizes` rather than a blanket cut.
- **TTFB ~1.1–1.2s** on the heavy pages. Not investigated; likely the same
  prefetch volume.

## What is not measured

This environment has no browser automation. The following parts of the brief
could not be executed and are **not** claimed:

- Largest Contentful Paint, Interaction to Next Paint, Cumulative Layout Shift.
- Real-device or viewport-width rendering checks.
- JavaScript execution cost, hydration time, re-render counts.
- Browser console errors.

The page-weight and TTFB numbers above are a real proxy for LCP on slow
connections, and the 67% reduction is a genuine improvement — but it is not an
LCP measurement and should not be reported as one.
