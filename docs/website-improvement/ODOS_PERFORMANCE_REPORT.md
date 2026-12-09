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

## Still open

- **`/products` is still 616 KB.** The remaining weight is the dehydrated query
  cache: all 190 products are prefetched so filtering can run client-side.
  Moving filtering server-side would cut this again, but it changes how filters
  behave and needs its own change.
- **`/` at 753 KB and `/market` at 673 KB** have the same shape of problem and
  have not been fixed.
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
