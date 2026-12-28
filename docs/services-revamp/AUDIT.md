# ODOS Services — audit

Branch: `feature/services-complete-revamp`, cut from `develop` at `0b8098e`.
Audit date: 17 Dec 2026, against both backends and all four applications.

The headline: **Services is not missing. It is built, tested, and starved.**

---

## 1. What already exists

### Backend — substantial and green

| | |
|---|---|
| Tables | **13** — `service_categories`, `services`, `service_images`, `service_packages`, `service_addons`, `service_availability_rules`, `service_availability_exceptions`, `provider_team_members`, `bookings`, `booking_addons`, `booking_status_events`, `service_quotations`, `service_reviews` |
| Domain modules | **10** — availability, booking lifecycle, booking state machine, earnings, escrow, maintenance, notifications, pricing, quotations |
| Routes | **36** across public, customer, provider and quotation routers, plus **11** admin endpoints |
| Tests | **198 passing**, across 10 dedicated test files |

The lifecycle is complete: discovery → slots → quote → booking → payment →
work → escrow release → review, with quotations as a parallel path for jobs
that need pricing first.

Payment is **KutanaPay**, the same collector the rest of ODOS uses. Escrow
holds funds and auto-releases after a 48-hour grace period. Eight notification
events are wired, covering both sides of every state change.

### Clients — all four exist

| App | Surface |
|---|---|
| Web (customer) | `/services`, `/services/[id]`, booking panel, quote request, review dialog, provider card |
| Web (customer account) | Bookings tab with escrow state |
| Web (vendor) | `/seller/services`, `/seller/bookings`, availability editor, team editor |
| Admin | `/services` — overview, category CRUD, listing approval, provider verification, offerings, dispute resolution |
| Mobile | `screens/services`, service detail, bookings list, booking detail, `serviceMarketplaceService` |

Admin UI covers all 11 admin endpoints one-for-one.

## 2. What is actually wrong

### The ecosystem has no supply, and the two environments each hold half of what it needs

| | Production | Staging |
|---|---|---|
| Service categories | **0** | **50** |
| Service listings | **0** | **0** |
| Stores offering services | **1** (Avantex, verification `pending`) | **0** |

**A real vendor is already waiting.** On production, Avantex has opted into
services and sits at `provider_verification: pending`. Production has no
service taxonomy at all, so even once verified they would be listing into a
category list that does not exist. `category_id` is nullable, so this does not
hard-block a listing — but it does mean nothing they list can be found by
category, which is how the catalogue is browsed.

Staging has the opposite problem: a full 50-category taxonomy and nobody to
use it.

### Consequences that follow from zero supply

- `/services` renders "No services listed yet" — correct, but it is the only
  thing the route has ever shown.
- The Services nav item is hidden sitewide, gated on a live count (ODOS-18).
  Correct behaviour, and it means the entire customer-facing surface is
  currently unreachable except by typing the URL.
- Nothing in the booking, escrow, quotation or review paths has ever run
  against real data in production.

### Defects found

| # | Severity | Where | What |
|---|---|---|---|
| S-01 | High | Production data | No service categories, so a verified provider has nothing to list under |
| S-02 | High | Production data | Avantex stuck at `provider_verification: pending` with no admin action taken |
| S-03 | Medium | `/services` | Two `h1` elements on one page ("Services" and the empty-state heading) |
| S-04 | Open question | Whole chain | The booking → payment → escrow → release path has never been exercised end to end against a real database |

More will surface in the stages below; this list is what the audit alone
proved.

## 3. What this is not

This is **not** a rebuild. The backend is tested and coherent, the clients
exist, and the admin tooling is complete. Treating it as greenfield would
throw away 198 passing tests and four working surfaces.

The work is: seed the taxonomy, prove the lifecycle actually runs, fix what
that proves broken, and make the customer-facing experience good enough to
deserve the traffic the nav gate is currently withholding.

## 4. Proposed stages

Each stage is implemented, tested, reported, and approved before the next
begins.

**Stage 1 — Make the ecosystem reachable.**
Seed the production service taxonomy from the 50 staging categories (via
admin, properly, not SQL). Verify Avantex. Confirm a provider can get from
"services enabled" to "listing submitted" without hitting a wall. Fix S-01,
S-02, S-03.

**Stage 2 — Prove the lifecycle end to end.**
Against a real Postgres: provider lists → admin approves → customer books →
pays → provider completes → escrow releases → customer reviews. Every state
transition, every notification, every permission boundary. Fix whatever this
breaks. This is where S-04 is answered.

**Stage 3 — Customer discovery.**
The `/services` catalogue: browsing by category, filters that match what the
API supports, search, location, empty and error states, responsive. Honest
about what the data can support, as with the homepage.

**Stage 4 — Customer booking experience.**
Service detail, slot selection, packages and add-ons, quote requests,
checkout, and the bookings tab. The flow a customer actually walks.

**Stage 5 — Vendor experience.**
Onboarding into services, listing management, availability, team, the bookings
queue, quotations, and earnings visibility.

**Stage 6 — Admin experience.**
Approval queue, verification, categories, disputes, and whatever Stage 2
proves is missing from the operator's view.

**Stage 7 — Mobile parity.**
What the Expo app shows against what the web now does. Scope decision: this
may be a separate piece of work.

**Stage 8 — Cross-cutting.**
Performance, accessibility, responsive sweep, SEO for service pages, and
documentation.

## 5. Open questions for you

1. **Is mobile in scope?** The Expo app has its own services screens. Stage 7
   assumes yes but it is a large surface and may deserve its own branch.
2. **Who seeds production categories?** The 50 on staging look sensible
   (Caterers, Cleaners, Electricians, Fitness trainers, Home & Repairs,
   Mechanics …). I can script the copy through the admin API, but it is a
   production write and needs your go-ahead.
3. **Avantex** is waiting on verification. Approving them is an operator
   decision, not mine.
