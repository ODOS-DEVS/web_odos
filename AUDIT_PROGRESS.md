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
| **ODOS-06** *(complete)* | A faster tier can no longer cost less than a slower one. Validated on the **merged** result, not the payload — a partial save sends one fee and means "leave the rest alone", so checking the payload alone would pass a lone express fee of 5 under a stored economy fee of 19. Fee edits only, so a shop already inverted can still toggle a tier off. Admin defaults get the same rule because every shop inherits them. | backend#48, web |
| **ODOS-18** | Services appears when there *are* services, driven by a live count rather than a flag somebody has to remember to flip. The first provider to list one brings it back on their own — so the feature is not hidden, it is gated on supply. | web |
| **ODOS-31** | Products live at readable addresses: `/products/6-wheel-remote-control-toy-delivery-vendor-product-c66f4a5ceff4`. The id stays on the end and stays the only thing looked up, so a rename cannot break a shared link and every URL already in the wild still resolves — 308 to the readable form, canonical points there. | web |
| **ODOS-02** | Vendor status had **three** answers for one account: `/seller` headed it "still being reviewed" over a body saying suspended, and `/account?tab=vendor` said "Not Applied" with a blank form. The cause was the domain — the account tab modelled four states and the wire has six, so `suspended` and `under_review` fell through a trailing `: "none"`. Five states in `libs/vendor-status.ts`, both screens derive from it, 14 tests. | web |
| **ODOS-07** | The snapshot already existed (title, image, unit price, **and** variant). The bug was the unconditional link, which sent shoppers reviewing old orders to a 404. Lines now report reachability — judged by the storefront rule, not by whether the row exists — and read "No longer available" with the snapshot intact. | backend#50, web |
| **ODOS-10** *(grid only)* | Stacked product grids were one column, wasting half the screen at mobile width and pushing everything past the second product off the fold. Two columns now; snap-scroll rails untouched. Titles were **already** `line-clamp-2` and price **already** unconditional. Card padding left alone — no browser here to judge it. | web |
| **ODOS-16** *(last bullet only)* | The "all caught up above a list" claim describes **correct** behaviour — the condition is already `unreadCount === 0`, and over a list of read items that is the news. The real bug was smaller: an empty page said both "all caught up" and "No notifications yet". Header now silent when there is nothing to catch up on. **The substantial part — server-rendering the first page of /orders and /notifications, pagination, timing logs, N+1 check — is not done.** | web |
| **ODOS-16** *(pagination)* | The ask was to paginate notifications at 20. **Both sides already did** — the backend pages with `has_more`, the service requests 20 and reads it. The real bug was that nothing ever asked for page two, so anyone past twenty notifications could not reach the rest. "Show older" now does, with the count of what is left. |
| **ODOS-30** | `/robots.txt` and `/sitemap.xml` were 404. Both exist now. The sitemap emits the **readable** product URLs from ODOS-31, matching what the site links and what the canonical says, so nothing competes with itself. Every source is fetched independently so one failing endpoint costs that section, never the build. | web |
| **ODOS-34** *(the parts that were missing)* | Most of this item was **already done**: the 404 already sent `noindex`, product JSON-LD already carried `offers.availability` and `priceCurrency: GHS` and a conditional `aggregateRating`, and store pages already had unique titles, descriptions and the banner as `og:image`. Genuinely added: a title on the 404 (it used the site's own, so a broken link looked like the homepage in a tab), `Organization` + `WebSite` with a `SearchAction` pointing at the real search, and `BreadcrumbList` on products with the category slug **looked up** rather than slugified. |
| **ODOS-22** *(two of four)* | The footer offered "Log in" and "Create an account" to people already signed in, on every page — it reads as though the site forgot them. Now session-aware. And there were **four** support addresses in play (`info@odos.market`, `support@odos.market`, `odos.support@gmail.com`, `odos.infos@gmail.com`); a shopper chasing an order could pick any, and three go somewhere nobody watches. One constant now. **Needs you:** the new content pages and the payment logos — see below. |

## Already fixed before this audit — skipped

| ID | Why |
|---|---|
| **ODOS-32** | **Not a bug, and "fixing" it would make accessibility worse.** `alt=""` is the spec's way to mark a decorative image, and every flagged image is a companion to its own visible text label inside the same link — `category-strip.tsx:17-18` puts the image and `<span>{category.name}</span>` in one `<Link>`, so the link is already named "Fashion" and the image is correctly skipped. Giving those images alt text would make a screen reader announce every tile twice. The product gallery is already right too: the main image carries `alt={product.name}` and each thumbnail sits in a button labelled "Show image N of M". Checked all five home components that render `<Media>` without `alt` — all five render the name as visible text. |
| **ODOS-21** | Theme *is* persisted: `libs/theme.ts` + `hooks/use-theme.ts:27` write `localStorage`, and an inline script in `app/layout.tsx` runs before paint so there is no flash. The audit's "no localStorage or cookie" is incorrect. |
| **ODOS-01** *(the two example products)* | `vendor-product-20c715e2f918` and `vendor-product-eefd664b3584` return **200** on both page and API. The underlying path was still open and is now closed. |
| **ODOS-35** *(partly)* | `/products` was cut 1,858KB → 616KB (−67%) in the 10 Dec release. The remaining ask — trimming the RSC payload — is still open. |
| **ODOS-36** *(partly)* | The accent token was fixed (`#cf4310` → `#c23d0e`, 4.07:1 → 4.58:1) and 16 public routes pass axe at 390px. Dark-mode muted greys are **not** verified. |

## Needs a decision

| ID | Decision |
|---|---|
| **ODOS-35** | Measured, not changed — see below. Two of its three asks would override measured decisions or risk regressing LCP blind. |
| **Suspension has no reason** | `admin/people.py` flips the status and closes the vendor's stores — nothing records *why*. So a suspended vendor can never be told. The ODOS-02 copy says so plainly rather than implying a note exists. Giving them a real answer needs a reason column plus an admin field, which is a decision about what admins should be required to write. |
| **ODOS-04** *(server half)* | A minimum price *per category*. Picking the number myself would delist vendors' products against a threshold nobody agreed. |

## Not started

*P0 is complete.*

**P1:** ODOS-11, ODOS-12, ODOS-13, ODOS-14, ODOS-15, ODOS-17, ODOS-19, ODOS-20, ODOS-22 — 9 items (ODOS-16 partly done)
**P2:** ODOS-32 (**43 of 43** homepage images have `alt=""`), ODOS-33, ODOS-34, ODOS-35, ODOS-36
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

## ODOS-35 — measured on production, 12 Dec

Numbers first, since the item is about weight:

| Page | HTML |
|---|---|
| `/products` | **609 KB** |
| `/categories/home-furniture` | 575 KB |
| `/` | 490 KB |
| `/deals` | 62 KB |

The audit's figures (616 / 580 KB) are accurate.

**What fills `/products`:** 193 distinct product ids are serialised to render
**24** cards — 201 description blobs and 884 Cloudinary URLs among them. So the
payload is ~8x what first paint needs, and the audit's diagnosis is right.

Three asks, three different answers:

1. **"Send only the first page in the RSC payload."** Correct, and the biggest
   win — but it is an architectural change, not a tweak. The products view
   loads the whole catalogue deliberately so it can filter in the browser, and
   `catalog.service.ts` documents the trade-off and the point at which it stops
   being reasonable. Moving filtering server-side is its own piece of work with
   its own testing; it should not ride along in an audit sweep.

2. **"Use `q_auto` instead of `q_95`."** Not done, deliberately.
   `libs/cloudinary-loader.ts` documents why q_95 was chosen with measurements:
   PSNR 46.5 dB against q_auto:best at 44.2, "a marketplace where the
   photograph is the product". `f_auto` already picks AVIF/WebP per browser,
   which is where most format savings come from. Overriding a measured quality
   decision with no browser here to judge the result is not an improvement, it
   is a coin flip.

3. **"The homepage preloads 20+ images; preload only the hero."** Confirmed:
   **19** image preloads. `hero.tsx` marks all 3 of its tiles `priority`
   unconditionally, store cards add 3 more, campaign cards more again. The ask
   is sound — 19 preloads compete with each other for the bandwidth the LCP
   image needs. **Not done, because the fix needs a measurement I cannot take
   here:** which element *is* the LCP varies by viewport, and stripping
   `priority` from the real one would make the number worse while looking like
   a fix. This wants a before/after LCP reading on a real browser.

## ODOS-22 — the two halves I did not write

**New pages (About, Contact, Sell on ODOS, Returns policy, Delivery info) and
social links.** Returns and Delivery are business policy -- timeframes, who pays
return postage, what condition goods must be in. Inventing those would put
promises on your site that nobody at ODOS agreed to and that support would then
have to honour. Social links need the real account handles. Give me the policy
text and the handles and these are quick.

**Payment method logos.** Not added, because I would be advertising what ODOS
accepts. The payments state is not uniform -- KutanaPay is live while Paystack
is deliberately still on test keys, which gates wallet top-ups -- so a row of
logos including cards could be claiming a method that does not currently
complete. Confirm which methods genuinely work in production and I will add
exactly those.

**The support address needs confirming.** `odos.market` has an MX record
(`mail.odos.market`), so the domain accepts mail, but whether `support@` is a
mailbox somebody reads is not something I can check from here. It is one
constant in `libs/odos-contact.ts` -- one line to change -- and it now appears
on receipts, so it is worth confirming before a customer relies on it.
