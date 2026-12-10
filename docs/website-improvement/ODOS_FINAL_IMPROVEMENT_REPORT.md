# ODOS — improvement report

Covers the work done so far against the website-wide audit brief. It is an
interim report: most of the brief has not been attempted, and the reasons are
set out at the end rather than buried.

## By the numbers

| | |
|---|---:|
| Routes discovered | **140** (67 shopper/seller, 73 admin) + 375 API paths |
| Pages reviewed | 8 |
| Pages improved | 8 |
| Pages fully verified against staging | 6 |
| Bugs found | 11 |
| Bugs fixed | 9 |
| Bugs open | 3 |
| Suspected bugs dismissed as my own error | 4 |

## What changed, measured

| Page | Before | After | Change |
|---|---:|---:|---:|
| `/products` | 1,858,288 B | 616,483 B | **−67%** |
| `/products/[id]` | 491,127 B | 171,061 B | **−65%** |
| `/` | 752,640 B | 486,437 B | **−35%** |

All three had the same cause: fetching and serialising far more than the page
displays. On the mobile data most ODOS shoppers pay for, this was the single
most expensive thing the site did.

## The one that mattered most

**Checkout validated the product and never the shop behind it.** A suspended or
deleted store's items left the catalogue immediately — but anything already in
a cart, or on a page opened a minute before, still went through and was
charged. The shopper paid a shop in no position to deliver.

The function looked thorough, which is what made it easy to miss: product
exists, is active, has status `active`, has the stock. Every one correct. The
shop was never part of the question.

Fixed on both sides. The server refuses the order (`backend#44`); the cart says
so before the shopper reaches payment (`web#46`). Either alone leaves a gap —
server-only means a wasted checkout journey, client-only means a stale page
still gets through.

## Security and integrity

Audited and found **sound**, recorded so nobody re-audits them: the server
recomputes subtotal, discount and total from the database, compares them
against what the browser claimed, refuses any mismatch over a penny, and stores
its own figure. Each line's unit price is checked against the server's resolved
price. Stock, availability and active status are all validated.

One hardening: `/checkout` was the only page behind a shopper's session without
`noindex`.

## Mistakes I made

Listed because an audit that hides them is worth less.

1. **I broke "Best deals"** bounding the home query. The flash-tagged product
   is not among the newest 48, so filtering that slice found nothing. Caught by
   diffing rendered sections, not by the build — which was happy either way.
2. **Three false findings** from my own measurement errors: a favicon `<link>`
   read as a malformed `sizes` attribute, a 422 body counted as "1 product",
   and a failed request recorded as a 100% improvement.
3. **A test that tested my comment.** It searched the function source for
   "suspended" and failed on the comment explaining the guard.
4. **A misread line.** `{n} of {total} is/are` looked like a pluralisation bug
   until I read the unsplit line.

## Open

| # | Severity | Finding |
|---|---|---|
| 8 | MEDIUM | `?category=` duplicates `/categories/<slug>`; folded onto `/products` for now, but the category page is the better home |
| 9 | MEDIUM | Exactly **one product** in the catalogue carries a placement tag; `?section=popular`, `?section=flash`, `?section=recommendations` all return 0. A whole merchandising surface is unused. Content gap, not code. |
| 10 | LOW | `/market` measured 673KB then 191KB; unexplained, needs a stable reading |

## What has not been attempted, and why

**Nothing about visual design has been assessed on any page.** Not layout,
spacing, typography, hierarchy, component consistency, or responsive behaviour.
That is the bulk of the brief.

This environment has no browser automation. I can read markup, fetch pages,
measure payloads and run builds. I cannot see a rendered page, test it at
390px, tab through a form, or measure LCP, INP and CLS. Phases 8, 11 and 12 and
the screenshot requirements in Phase 15 are blocked outright, and redesigning
a page I cannot look at would be exactly the guesswork the brief rules out.

**96 of the 140 screens are behind authentication** — the seller centre and the
whole admin app. Without a staging vendor and admin login they can be read as
source but not exercised.

### To unblock

- **Playwright or the Chrome DevTools MCP** — opens the design, responsive,
  accessibility and Core Web Vitals phases, and produces the before/after
  screenshots the brief asks for.
- **A staging vendor login and an admin login** — opens 96 screens.
