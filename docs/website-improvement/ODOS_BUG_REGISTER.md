# ODOS — bug register

Defects found during the website audit. Every entry was reproduced against
`staging.odos.market` or the live API before being recorded.

| # | Severity | Area | Defect | Status |
|---|---|---|---|---|
| 1 | CRITICAL | `/products` | Rendered every matching product server-side; 1.86MB document growing linearly with the catalogue | **FIXED** web#37 |
| 2 | HIGH | `/` | Prefetched the whole catalogue (203 records) to render 25 cards | **FIXED** web#39 |
| 3 | HIGH | `/` | "Best deals" vanished when the product query was bounded — the one flash-tagged product is not among the newest 48 | **FIXED** web#40 |
| 4 | HIGH | `/products/[id]` | Prefetched the whole catalogue to show four related products; 491KB per product view | **FIXED** web#42 |
| 5 | HIGH | SEO | No public page declared a canonical URL | **FIXED** web#43 |
| 6 | HIGH | SEO | `/checkout` had no `robots` directive while every sibling was `noindex` — it was indexable | **FIXED** web#43 |
| 7 | MEDIUM | SEO | `/products?q=` search results were indexable; unbounded index bloat | **FIXED** web#43 |
| 8 | MEDIUM | IA | `?category=` duplicates `/categories/<slug>`; both serve the same content | **OPEN** — folded onto `/products` for now |
| 9 | MEDIUM | Data | Exactly one product in the catalogue carries a placement tag; `?section=popular`, `?section=flash`, `?section=recommendations` all return 0 | **OPEN** — content gap, not code |
| 11 | **CRITICAL** | Checkout | Checkout validated the product but never its shop — a suspended or deleted store's items could still be bought and charged | **FIXED** backend#44 |
| 10 | LOW | Perf | `/market` measured 673KB then 191KB; unexplained | **OPEN** — needs a stable reading |

## Verified sound — checked and found correct

Recorded so nobody re-audits them.

| Area | Finding |
|---|---|
| Order totals | The server recomputes subtotal, discount and total from the database, compares them against what the browser claimed, refuses on any mismatch over a penny, and **stores its own figure** rather than the client's. Frontend prices are never trusted. |
| Item pricing | Each line's `unit_price` is checked against the server's resolved price, including promotions and flash pricing. |
| Stock | Availability, active status and stock level are all validated at checkout, with the remaining quantity named in the message. |

## Defects investigated and dismissed

Recorded because a dismissed bug is worth the same as a fixed one to whoever
looks next.

| Suspected | Reality |
|---|---|
| `sizes="48x48"` malformed on image cards | A favicon `<link>`. Valid. My regex matched the first `sizes=` in the document. |
| `max_age_days=365` returns 1 product | The route caps the parameter at 90 and returns 422. `len()` counted the error body's single key. |
| `/products` 100% size reduction | The request had failed. A threshold check accepted `0 bytes` as success. |

## Verification method

No browser automation is available in this environment, so every finding above
was established from the served HTML, the live API, or the source — and every
fix was verified by re-fetching and diffing the rendered output, not by the
build passing. Bug 3 is the reason that distinction matters: the build was
happy in both states.
