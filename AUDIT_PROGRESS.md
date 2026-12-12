# ODOS_FIXES.md — progress

Against the 12 Dec 2026 audit. One commit per item, `fix(area): summary [ODOS-NN]`.

Status: **5 of 30 done.** This file is the handover; it is accurate rather than
flattering.

---

## Done

| ID | What changed | Commit |
|---|---|---|
| **ODOS-01** | Five queries restated the product visibility rule and had fallen a condition behind. All now call `customer_visible_product_filters()`. | backend#47 |
| **ODOS-03** | Vendor events filtered out of the shopper bell unless the account is an approved vendor *right now*. Derived from kind, so no backfill and suspension takes effect immediately. | backend#47 |
| **ODOS-04** *(display half)* | Discounts above 90% are reported as no discount. The `-99%` badge is gone. Withheld rather than clamped — clamping prints `-90%` on something that is not 90% off. | web |
| **ODOS-05** | "Featured" scored rather than alphabetical. In-stock dominates; rating damped by review count so 5★ from 1 review loses to 4★ from 40 (134.8 vs 156.6); discount lift capped so a 99% badge cannot buy the top. | web |
| **ODOS-06** *(two of three)* | `Izzy_fits` → `Izzy Fits` at checkout. Same-day says when its cut-off has passed — the quote has carried `same_day_cutoff_passed` all along and nothing read it. | web |

## Already fixed before this audit — skipped

| ID | Why |
|---|---|
| **ODOS-21** | Theme *is* persisted: `libs/theme.ts` + `hooks/use-theme.ts:27` write `localStorage`, and an inline script in `app/layout.tsx` runs before paint so there is no flash. The audit's "no localStorage or cookie" is incorrect. |
| **ODOS-01** *(the two example products)* | `vendor-product-20c715e2f918` and `vendor-product-eefd664b3584` return **200** on both page and API. The underlying path was still open and is now closed. |
| **ODOS-35** *(partly)* | `/products` was cut 1,858KB → 616KB (−67%) in the 10 Dec release. The remaining ask — trimming the RSC payload — is still open. |
| **ODOS-36** *(partly)* | The accent token was fixed (`#cf4310` → `#c23d0e`, 4.07:1 → 4.58:1) and 16 public routes pass axe at 390px. Dark-mode muted greys are **not** verified. |

## Needs a decision

| ID | Decision |
|---|---|
| **ODOS-04** *(server half)* | A minimum price *per category*. Picking the number myself would delist vendors' products against a threshold nobody agreed. |
| **ODOS-06** *(third part)* | Enforcing Standard ≤ Express ≤ Same-day belongs in the vendor rate form and pricing API. The audit's example is a vendor's own numbers, so the fix is validation where they are entered, not a display patch. |
| **ODOS-31** | Slug URLs for products. Real SEO win; touches every existing link and needs 301s. |
| **ODOS-18** | Hiding `/services` and empty markets means hiding a feature you have built. Recommend relabelling over hiding. |

## Not started

**P0:** ODOS-02 (vendor status copy), ODOS-07 (order line snapshots)
**P1:** ODOS-10 … ODOS-20, ODOS-22 — 12 items
**P2:** ODOS-30 (robots/sitemap — confirmed 404), ODOS-31, ODOS-32 (**43 of 43** homepage images have `alt=""`), ODOS-33, ODOS-34, ODOS-35, ODOS-36
**P3:** ODOS-40, ODOS-41, ODOS-42

## Verification checklist

| Check | State |
|---|---|
| Link crawler, zero internal 404s | **not run** — the crawler needs a browser reinstall that was declined |
| `/robots.txt`, `/sitemap.xml` 200 | **failing** — both 404 (ODOS-30, not started) |
| Lighthouse mobile ≥ 80/95/95 | **not run** |
| 390px: 2-col grid, bottom nav, sticky add-to-cart | **not done** — ODOS-10/11/12 not started |
| Vendor status fixtures render consistently | **not done** — ODOS-02 not started |
| Shopper sees no vendor notifications | **done**, 6 tests |
| All prices use the shared formatter | **not done** — ODOS-40 not started |
| Theme survives reload without flash | **already true** |

## Section 7

Skipped as instructed — content and operations, no code changes listed.
