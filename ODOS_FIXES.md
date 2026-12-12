# ODOS (odos.market) — Fix and Improvement Plan

Source: hands-on audit of the live site on 12 Dec 2026 (desktop and 390px mobile), logged out and logged in as a shopper whose vendor application is in a suspended state. The seller dashboard pages (`/seller/*`) could not be audited beyond the gate screen.

Observed stack: Next.js App Router frontend, Cloudinary for images, a Python API behind `/api/*` (returns FastAPI-style `{"detail":"Not Found"}`), Montserrat font, dark/light theme toggle.

---

## Instructions for Claude Code

1. Read the repository first. Map each item below to the actual files, routes, components and API endpoints before changing anything. If an item does not match the code (route renamed, already fixed), note it and skip it.
2. Work in priority order: P0, then P1, P2, P3. Section 7 is content and operations work for the team; do not try to fix it in code except where a code change is listed.
3. One item (or one tightly related group) per commit. Commit message format: `fix(area): short summary [ODOS-<id>]`.
4. Do not change the visual identity (colours, Montserrat, rounded cards, orange accent). Improve within it.
5. Reuse existing components and design tokens. Do not add a new UI library.
6. After each priority level, run the build, lint and type check, and any existing tests. Add tests where an item says so.
7. At the end, write `AUDIT_PROGRESS.md` listing each ID as done / skipped (with reason) / needs decision.

---

## P0 — Broken or misleading behaviour

### ODOS-01 Homepage and Deals link to products that 404
- **Where:** Homepage "Popular picks", `/deals` "Today's deals", and any server-built product rail.
- **Problem:** "Classic Men Sleeves" (`/products/vendor-product-20c715e2f918`, shown at -99%, GH₵1 from GH₵100) and "Men African Made Slipper" (`/products/vendor-product-eefd664b3584`) are listed but their pages return 404. They appear to belong to a vendor that is no longer active.
- **Fix:** Every listing query (home rails, deals, campaigns, search, category, store, market, "more like this") must filter on the same visibility rule the product page uses: product published, in stock or allowed backorder, and vendor active/approved. Put that rule in one shared function or DB view and use it everywhere. Invalidate cached rails (ISR/`revalidateTag`) when a product or vendor status changes.
- **Done when:** A script/test that crawls every product link on `/`, `/deals`, `/products`, `/campaigns/*` and `/stores/*` gets zero 404s. Suspending a vendor removes its products from all rails without a redeploy.

### ODOS-02 Vendor status is contradictory across the app
- **Where:** `/seller` gate screen, `/account?tab=vendor`, notifications.
- **Problem:** `/seller` heading says "Your application is still being reviewed" while the body says "Your vendor application is suspended". Its "View my application" button leads to `/account?tab=vendor`, which shows status "Not Applied" and an empty application form.
- **Fix:** One source of truth for vendor status (`not_applied | pending | approved | rejected | suspended`). Map each status to its own heading, body and action on both screens. Suspended: say so plainly, give the reason if stored, and a "Contact support" action. Pending: show submitted date and what happens next. "View my application" must show the submitted application read-only, not a blank form.
- **Done when:** Each status renders consistent copy on `/seller` and `/account?tab=vendor`; a unit test covers the status-to-copy mapping.

### ODOS-03 Vendor notifications shown in the shopper feed
- **Where:** Bell dropdown and `/notifications`.
- **Problem:** A shopper account sees "New order received… Tap to fulfil now" and "added GHS 0.99 to your vendor wallet" alongside its own order updates, even though the Seller Center says the vendor role is suspended.
- **Fix:** Tag notifications with an audience (`shopper | vendor | system`). The shopper bell and `/notifications` show shopper and system items only. Vendor items live in the Seller Center. Hide vendor items entirely while the vendor role is not approved.
- **Done when:** A shopper-only fixture user sees no vendor events; a vendor user sees them only in the Seller Center.

### ODOS-04 Placeholder prices and fake discounts are live
- **Where:** Products priced GH₵1 (for example "White Therapy Gluta…", "Classic Men Sleeves"), "-99%" badge, store cards showing "From GH₵1".
- **Fix (code):** Add server-side validation: minimum price per category (configurable), and a discount badge only when `compare_at_price > price` and the discount is at most a configurable ceiling (for example 90%). Exclude products below the minimum from public listings until a vendor fixes them. Add an admin report listing products that fail these checks.
- **Done when:** No public listing shows a price under the configured minimum or a discount badge over the ceiling.

### ODOS-05 "Featured" sort is just alphabetical
- **Where:** `/products` default sort.
- **Problem:** Results run 6-Wheel…, Active…, Advanced…, Almond…, Antique…, Aqua… — A to Z.
- **Fix:** Define Featured as a real ranking (for example a weighted score of admin boost, recency, sales, rating, has-images, in stock) or rename the option to "A–Z" and make "Newest" the default.

### ODOS-06 Checkout delivery pricing is illogical
- **Where:** `/checkout` step 2.
- **Problem:** Same-day (GH₵49) costs less than Express 1–2 days (GH₵50). Same-day says "Today" even at 2 am with no cut-off. The vendor line shows the internal slug "Izzy_fits" instead of "Izzy Fits".
- **Fix:** Enforce price ordering Standard ≤ Express ≤ Same-day when rates are set (validate in the vendor rate form and the API). Show the same-day cut-off ("Order by 2 pm for today") and hide the option after the cut-off. Use the store display name everywhere.

### ODOS-07 Order detail and review data point to dead or wrong entities
- **Where:** `/orders/[id]`, `/account?tab=reviews`, `/account?tab=returns`.
- **Problem:** Line items link to a product that now 404s. A review for vendor "Avantex" thanks "Avantex" while the product is unavailable.
- **Fix:** Order lines must store a snapshot (name, image, price, variant, vendor name) and render from it. If the live product is gone, show the snapshot without a link and mark it "No longer available".

---

## P1 — UX and flow

### ODOS-10 Mobile product grid is one column
- **Where:** All product grids under 640px.
- **Fix:** Two columns on mobile (`grid-cols-2`), tighter card padding, 2-line clamped titles, price always visible. Keep 3–4 columns on desktop.

### ODOS-11 Mobile navigation overflows
- **Where:** Header category row ("All products, Deals, Services, Stores, Ma…") and five header icons.
- **Fix:** On mobile, add a bottom tab bar (Home, Categories, Search, Cart with badge, Account). Move Notifications and theme toggle into the account menu. If the horizontal category row stays, add edge fade and scroll snap so it is obvious it scrolls.

### ODOS-12 Product page: buy controls far from view on mobile
- **Fix:** Sticky bottom bar on mobile with price, selected variant summary and "Add to cart". Disable it with a clear message until required variants are chosen.

### ODOS-13 Product page polish
- H1 contains a literal "…" ("Men's Leather Crocodile-Texture Multi-Strap…"). Render the full title in the DOM; clamp with CSS only.
- "Sold by, Izzy Fits" — remove the comma. "Sale of general merchandize" — store copy, but fix the UI label and add a spellcheck hint in the vendor form.
- Empty space under the image gallery on desktop: make the right column sticky or move Reviews up beside the gallery.
- Show an estimated delivery date range from the vendor's rates and the shopper's saved address ("Arrives Tue 15 – Thu 17 Dec to Legon").
- "No reviews yet" box: replace with a short line plus the store rating, so the area is not empty.

### ODOS-14 Floating Help button covers content
- **Where:** Every page, bottom right; covers "Contact us" in the footer, product cards on mobile and the account sidebar.
- **Fix:** Collapse to an icon-only circle on mobile, add bottom padding to the page equal to its height, hide it on checkout and when the footer is in view, and lift it above the mobile sticky bars.

### ODOS-15 Account area
- 14 tabs in one horizontal strip; on desktop "Vouchers", "Saved stores", "Help & Support", "Become a Vendor" are out of view and the active tab can be hidden. Replace with a left sidebar on desktop (grouped: Shopping / Money / Activity / Settings) and a list-style menu on mobile.
- The Profile tab mixes personal details, notification toggles (including vendor copy "until you fulfil the order") and privacy preferences on one long page with one Save button. Split into Profile, Notifications and Privacy; show vendor-only toggles only to approved vendors; save toggles instantly with a toast.
- Toggle switches need `role="switch"`, `aria-checked` and an accessible name.
- Expired voucher "ARCHIVE5" (expired 1 Mar 2026) is listed among active ones. Split Active and Expired.
- Rewards shows "0% off — On your tier". Show the next tier's benefit and how much is left to spend instead of a 0% benefit.
- Chats lists a thread with "No messages yet". Hide empty threads.

### ODOS-16 Loading states are slow and look broken
- **Where:** `/orders`, `/notifications` (skeleton for 5–10 s), `/wishlist`, `/account?tab=payment`.
- **Fix:** Fetch the first page of these on the server (React Server Components or route handler with session cookie) so the page arrives with data. Paginate notifications (20 per page). Add API timing logs; target under 300 ms p95 for `/api/orders` and `/api/notifications` (currently around 600 ms for orders and chat threads). Check for N+1 queries.
- `/notifications` shows "You're all caught up" above a list of items. Only show it when there are no unread items.

### ODOS-17 Seller Center gate and vendor application
- `/seller` gate screens have no header, logo or way back. Wrap them in the normal site layout.
- The logged-out `/seller` page should sell the idea: who can join, fees/commission, payout timing, what is needed (Ghana Card, photos), and a "Start application" button.
- The application form is one very long page. Make it a 4-step wizard (Business, Store, Verification, Visuals) with progress, autosaved drafts and a review step before submit.
- Duplicate "Become a Vendor" heading and card on `/account?tab=vendor&apply=1`; show one.
- "Business Description" and "Store Description" overlap; keep one or explain the difference.
- "Preferred Market" is required, but many vendors are not in a market. Make it optional with a "Not in a market" option.
- Add a public `/sell` landing page and link "Sell on ODOS" in the header account menu and footer.

### ODOS-18 Services and Markets with no supply
- `/services` is in the main nav but has no listings. Hide the nav item until at least N services are live (feature flag), or relabel "Services (coming soon)".
- "Markets near you" and `/market` show "Spintex — No vendors yet". Hide markets with zero active vendors from the homepage; on `/market` sort by vendor count.
- "Stores near you" and "Markets near you" do not use the shopper's location. Use the saved address region when logged in, or rename to "Featured stores" / "Markets".

### ODOS-19 Homepage
- Hero image grid has an empty cell (bottom left). Use a balanced 2×2, or let one tile span two rows.
- "Flash deals" and "Best deals" each show the same single product. Hide a rail with fewer than 4 items, and never show the same product in two rails above the fold.
- Flash deals need an end time and countdown, or should not be called flash deals.
- "Shop Gents — Customer favorite category" is a static label. Derive it from data or drop the subtitle.
- Duplicate headings "New Arrivals" (campaign) and "New arrivals" (rail). Rename one.

### ODOS-20 Auth pages
- The login and signup side panel uses Apple Watch, Nike and Xbox product photos that ODOS does not sell. Replace with real ODOS vendor products or neutral illustrations. One tile on `/login` renders as a thin cropped strip; fix its aspect ratio.
- Signup: add "By creating an account you agree to the Terms and Privacy Policy" with links. Show password rules under the field before submit, with live checks. Phone placeholder "eg. 0241234567" → "e.g. 024 123 4567"; validate Ghana numbers and normalise to +233.
- `/reset-password` opened directly shows an empty email field; prefill it from the forgot-password step (query param or session) and redirect to `/forgot-password` if missing. "Send me a new code" text fails contrast; add a resend timer.
- `/verify-email` logged out: fine, but say "Log in to finish verifying your email".

### ODOS-21 Theme preference not persisted
- Dark/light choice is not stored (no localStorage or cookie). Store it in a cookie and read it on the server to avoid a flash. Default to system preference.

### ODOS-22 Footer and trust signals
- When logged in, the footer still shows "Log in" and "Create an account". Swap for "My account" and "Orders".
- Add About, Contact, Sell on ODOS, Returns policy, Delivery info pages and social links.
- Show accepted payment methods (MTN MoMo, Telecel Cash, AirtelTigo, cards) as small logos.
- Support email is `info@odos.market` on `/help` but `support@odos.market` on the account Help tab. Use one, from a single config constant.

---

## P2 — SEO, accessibility, performance

### ODOS-30 robots.txt and sitemap
- `/robots.txt` and `/sitemap.xml` return 404. Add `app/robots.ts` and `app/sitemap.ts` (products, stores, categories, campaigns; regenerate on publish). Disallow `/account`, `/cart`, `/checkout`, `/orders`, `/seller`, `/notifications`, `/wishlist`.

### ODOS-31 Product URLs
- `/products/vendor-product-1d8dd282d2e0` → `/products/mens-leather-crocodile-texture-sandals-1d8dd2`. Keep the id suffix for uniqueness, 301 the old URLs, and update the canonical.

### ODOS-32 Image alt text
- All 43 images on the homepage and 15 of 16 on a product page have empty `alt`. Product images: product name (+ "image 2 of 5"). Store logos: "<Store> logo". Decorative images: `alt=""` with `aria-hidden` only where truly decorative.

### ODOS-33 Hotlinked image
- Homepage preloads an image from `imgs.search.brave.com`. Move it to Cloudinary. Ban external image hosts in `next.config` `images.remotePatterns` except Cloudinary.

### ODOS-34 Metadata
- 404 pages use the generic site title. Set "Page not found · ODOS" and `noindex`.
- Store and category pages: add unique `description` and `og:image` (store banner / category image).
- Product JSON-LD exists; add `offers.availability`, `priceCurrency: "GHS"`, `aggregateRating` when reviews exist, and `BreadcrumbList`. Add `Organization` and `WebSite` (with SearchAction) JSON-LD on the homepage.

### ODOS-35 Page weight
- `/products` HTML is about 616 KB and category pages about 580 KB, while only 24 cards render before "Show more". Send only the first page in the RSC payload and fetch more on demand. Check for full product objects (descriptions, all variants) being serialised into listing payloads.
- Cloudinary URLs use `q_95` with sharpening. Use `q_auto` and correct `sizes` so mobile does not get 256px+ images for 160px cards.
- The homepage preloads 20+ images. Preload only the hero (LCP) image.

### ODOS-36 Accessibility pass
- Check text contrast in dark mode: muted grey body copy, the "Help" nav item (looks disabled), "Send me a new code", and footer links. Target WCAG AA.
- Visible focus styles on cards, chips and toggles.
- Image carousels on cards: buttons are labelled, but the dots need `aria-current`.
- Cart icon label "Cart, 1 items" → "Cart, 1 item" (pluralise).

---

## P3 — Consistency and copy

### ODOS-40 Currency format
- Mixed "GH₵250", "GH₵250.00", "GHS 25 OFF", "GHS 1.00". Use one formatter everywhere (`Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS' })` with a GH₵ symbol override), including notifications and vouchers rendered by the API.

### ODOS-41 Copy clean-up
- Deals intro "never invented for the banner" — rewrite plainly ("Prices set by stores or ODOS sales").
- Order detail repeats "Delivered" three times (banner, status card, package). Keep the banner and the package timeline.
- Order history "Order confirmed received by customer" → "You confirmed delivery".
- Brand name casing: "Odos" vs "ODOS". Pick ODOS everywhere in UI copy.
- Store card shows "New" next to a "Verified" badge; also "Rating: New on ODOS". Show "No ratings yet".

### ODOS-42 Store page
- The banner crops the store logo artwork (Izzy Fits banner shows a cut-off wordmark). Add a banner crop tool in the vendor upload with a safe area guide, and use `object-position` defaults that keep the centre.
- Stores without a logo get a plain letter ("R" for Retro&Thrive). Generate a nicer fallback (initials on brand colour) and nudge the vendor to upload.

---

## 7. Content and operations (team, not code)

- Review listings that may need FDA Ghana approval: skin-whitening and glutathione products (one is named "…Injection"), and "BBL breast curve" supplement gummies. Decide a policy, add a restricted-category flag in admin, and require proof of registration for those categories.
- Remove test orders and GH₵1 test products from production; use a staging environment for payment tests.
- Ask vendors for consistent product photos (plain background, first image front-on).
- Write real answers for the FAQ and fill the About and Contact pages.

---

## Verification checklist (run at the end)

- [ ] Link crawler over public pages: zero internal 404s.
- [ ] `/robots.txt` and `/sitemap.xml` return 200 and validate.
- [ ] Lighthouse (mobile) on `/`, `/products`, a product page: Performance ≥ 80, Accessibility ≥ 95, SEO ≥ 95.
- [ ] At 390px width: two-column grid, bottom nav, sticky add-to-cart, Help button not covering content.
- [ ] Vendor status fixtures (`not_applied`, `pending`, `approved`, `rejected`, `suspended`) render consistent copy on `/seller` and `/account?tab=vendor`.
- [ ] Shopper-only user sees no vendor notifications.
- [ ] All prices use the shared formatter (grep for `GHS ` and hard-coded `GH₵` strings).
- [ ] Theme choice survives reload with no flash.
