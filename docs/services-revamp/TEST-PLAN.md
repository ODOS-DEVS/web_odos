# ODOS Services — staging test brief

Hand this whole file to the tester. It is written to be pasted as a prompt.

---

## Your mission

Test the **ODOS Services marketplace** on staging, end to end, across all three
sides: **customer**, **vendor (provider)**, and **admin**. Services only — do
not test the product marketplace, delivery, loyalty, or wallet top-ups except
where a service booking touches them.

You are testing a feature that is **already built and already believed to
work**. Your job is to find where that belief is wrong. Do not confirm happy
paths and stop. The interesting failures here are at boundaries: who is
allowed to do a thing, what happens when two people do it at once, and whether
money moves exactly once.

Work through the suites below in order — later ones depend on state the
earlier ones create.

---

## Access

Paul will give you logins. You need **six** distinct accounts (five, if one admin holds both bands); ask for any you
are missing rather than improvising:

| Role | Why |
|---|---|
| Customer A | Books, raises disputes |
| Customer B | Proves one customer cannot see another's records |
| Vendor A | An approved service provider with live listings |
| Vendor B | Proves one vendor cannot reach another's bookings |
| Admin (services band) | Approves providers and listings |
| Admin (**finance** band) | **Required** for the dispute desk — a services-band admin cannot open it |

Those last two may be the same person if they hold both bands. Confirm which
bands the admin account actually has before reporting a permission failure.

**Staging backend:** `https://appbe-staging.odos.market`
**Staging storefront:** _(ask Paul — not recorded in the repo)_
**Staging admin dashboard:** _(ask Paul — not recorded in the repo)_

### Two hazards — read before you start

1. **`ODOS_ADMIN/.env` points at PRODUCTION** (`https://appbe.odos.market/api`).
   If you run the admin dashboard locally without overriding that, you will be
   clicking against live data, including approving real vendors and settling
   real disputes. Point it at `https://appbe-staging.odos.market/api` first and
   verify in the network tab that calls go to **appbe-staging** before you
   touch anything.

2. **The admin's `vercel.json` CSP may block all API calls.** Its
   `connect-src` allows only `https://odos-backend.onrender.com`, a
   decommissioned backend. If the deployed admin shows network errors on every
   request, that is this, not the feature — report it once as a single
   infrastructure finding and move to testing the admin locally instead of
   filing one bug per screen.

### Ground rules

- **Staging only.** Never point anything at `appbe.odos.market`.
- **Do not fix anything.** Report it. If you think a fix is trivial, say so and
  still leave it.
- Settling a dispute **moves money in the staging ledger**. That is expected
  and is part of what you are testing, but note the booking reference each time
  so the trail is reconstructable.
- If a precondition is missing (no service categories, no approved provider,
  no active listing), say so and ask — do not create data through the API to
  work around a broken UI, because the broken UI is the finding.

---

## What is new, and most worth hammering

Four things changed on 18 Dec 2026. Regressions are most likely here:

1. **`changes_requested`** — a reviewer can now ask a provider for one more
   thing instead of refusing them.
2. **Quotation attachments** — photos and documents on an enquiry thread.
3. **Dispute case records** — a real complaint, reply, and evidence, replacing
   a bare status flip.
4. **Application form pre-fill** — it previously claimed to pre-fill and did
   not.

Everything else listed below is older and was working; test it anyway, because
the above touched shared files.

---

## Suite A — Vendor activates services

| # | Step | Expect |
|---|---|---|
| A1 | As a product-only vendor, open the vendor Services section | An invitation to start offering services, not an error or an empty table |
| A2 | Click "Start offering services" | Services switched on. A workspace, **not** approval — you can draft but not publish |
| A3 | Click it again / reload | Idempotent. Does not duplicate, does not move a verified provider backwards |
| A4 | Check the review queue as admin | This store must **not** appear as a pending application — switching on is not applying |
| A5 | Submit the application (trades, coverage, credentials, portfolio) | Goes to pending; admin sees it in the queue, oldest first |
| A6 | While pending, try to submit a listing for review | Refused. Drafting stays open |

## Suite B — The three-way decision (**new**)

| # | Step | Expect |
|---|---|---|
| B1 | As admin, open the application, click **Ask for more**, leave the reason blank | Refused — "say what the vendor still needs to provide" |
| B2 | Enter a reason, submit | Status becomes "Waiting on them". Vendor is notified |
| B3 | As the vendor, open the Services page | An **amber** banner quoting the request. **Not red, not "couldn't approve"** — this is the core of the change. Report immediately if it reads as a rejection |
| B4 | Click "Update application" | **Every previous answer is already filled in** — trades, areas, credentials, bio, years. This is the bug that was fixed; an empty form is a regression |
| B5 | Change one field, resubmit | Returns to pending. The request message disappears |
| B6 | As admin, check the portfolio | **The portfolio images survived the resubmit.** The API replaces this list wholesale, so an empty submit used to delete reviewed work |
| B7 | Now **Turn down** with a reason | Vendor sees a **red** banner with the reason, and an "Apply again" action. The earlier amber request must be gone |
| B8 | Reapply, then **Approve** | Vendor becomes verified. **Both** old messages cleared — no stale refusal or request anywhere |
| B9 | Filter the admin queue by "Waiting on us" vs "Waiting on them" | Two different lists. A `changes_requested` store must not sit in the work queue |

## Suite C — Listings

| # | Step | Expect |
|---|---|---|
| C1 | Create a listing, save as draft | Draft. Not publicly visible |
| C2 | Visit the listing's public URL while draft / pending / paused | Not reachable by a customer in any of those states |
| C3 | Submit for review → admin approves | Becomes active and publicly bookable |
| C4 | As the vendor, try to set your own listing to `active` | **Refused.** A provider cannot self-approve. Try it through the API too, not just the UI |
| C5 | Admin rejects a listing with no reason | Refused — a reason is required |
| C6 | Build a package menu: several tiers, inclusions, minimum quantity | Saves, reorders, deactivates. Check the customer sees the tiers in the right order |
| C7 | Add add-ons; add 11 images | Image cap is 10 and the eleventh is refused with a readable message, not a 500 |
| C8 | Set availability rules and an exception (a closed day) | The customer's slot list reflects both |

## Suite D — Customer discovery and storefront

| # | Step | Expect |
|---|---|---|
| D1 | Browse `/services`, filter by category, search a trade | Results match. Filters that the API cannot support should not be offered |
| D2 | Open a service detail page | What it is, what it costs, what is included, and how to proceed are all clear without scrolling for them |
| D3 | Open the provider's store, switch Products ↔ Services | Both storefronts, one identity. Branding and verification badge consistent across the two |
| D4 | On a phone-sized viewport, compare packages and complete a booking | The whole journey is usable. Pay particular attention to the package comparison |

## Suite E — Booking, payment, escrow

Confirm with Paul **which payment mode staging uses** before testing payment.

| # | Step | Expect |
|---|---|---|
| E1 | Book an *instant* service: pick a slot, pay | Confirmed. Money held by ODOS, not paid to the vendor |
| E2 | Book a *request* service | Provider accepts → then you pay → confirmed. Not confirmed before payment |
| E3 | Open the booking screen and abandon it | The slot is **not** reserved forever; it returns to the calendar after the payment deadline |
| E4 | Two customers book the same slot | The second is refused with a readable message, not a 500 |
| E5 | **Tamper with the price** — intercept the booking request and change the amount | Server ignores it entirely. The charge is what the listing says. This is the single most important test in this suite |
| E6 | Provider marks the work complete | Customer is asked to confirm. **Funds are not released** |
| E7 | As the **provider**, try to release your own funds | Impossible through any route you can find |
| E8 | Customer confirms | Vendor wallet credited once. Check the figure: it should be the total minus 1% commission |
| E9 | Confirm again / double-click | Credited **once**, not twice |
| E10 | Leave a review | One per booking, only after completion. A second attempt is refused |

## Suite F — Enquiries, negotiation, attachments (**new**)

| # | Step | Expect |
|---|---|---|
| F1 | Find a quote-priced service, click through to ask for a price | An enquiry form, **not** a checkout and not the generic vendor chat |
| F2 | **Attach photos with the enquiry**, submit | Enquiry sent *and* photos land on the thread. If the upload fails, the message must say the enquiry was still sent — not that the whole thing failed |
| F3 | As the provider, open the enquiry | You can see the brief **and the photos** |
| F4 | Provider attaches a sketch or document back | Appears on the thread, attributed to the provider — **not** to the customer. Check the labels carefully in both directions |
| F5 | Attach a PDF | Renders as a download link with its filename, not a broken image |
| F6 | Try to delete the *other* side's file | **Refused.** You may only remove your own |
| F7 | Provider sends a price; customer counters; provider counters; customer accepts | Every offer is kept and visible, superseded ones included. The thread shows who offered what |
| F8 | After acceptance, try to attach another file | **Refused** — a settled price keeps the basis it was agreed on |
| F9 | Check the booking the acceptance created | Exactly the agreed price. Not the original, not a recalculation |
| F10 | Let an offer expire, then try to accept it | Refused. No booking created |
| F11 | Double-click accept | One booking, not two |
| F12 | As an unrelated customer, open the quotation's URL directly | **404, not 403.** A 403 confirms the thread exists and leaks that this customer approached this provider |

## Suite G — Disputes (**new**)

| # | Step | Expect |
|---|---|---|
| G1 | On a completed, paid booking, click "Something's wrong" | A real form: reason, description, what you want done, evidence. **Not** a bare "are you sure" |
| G2 | Submit a 5-word description | Refused — needs at least 20 characters |
| G3 | Raise it properly with photos | Booking becomes disputed. Reference shown. The UI must say the money is **held**, not refunded |
| G4 | Wait past the 48-hour auto-release window (or ask Paul to move the clock) | **The provider is not paid.** A disputed booking must drop out of the auto-release sweep. This is the guarantee the whole feature exists for |
| G5 | As the provider, open the booking | You can read the accusation and the evidence, and respond |
| G6 | Provider responds | Customer sees the reply. Both sides see the same record |
| G7 | As the **claimant**, try to also file the response | Refused — you raised it, you cannot also answer it |
| G8 | As the **provider**, try to withdraw the dispute | Refused — only the person who raised it may withdraw |
| G9 | Raise a second dispute on the same booking | Refused |
| G10 | As a **services-band** admin, open the Disputes tab | **Refused** — this is behind the finance band |
| G11 | As a **finance** admin, open the case | Both accounts, evidence grouped by side, and **the amount actually held** shown prominently. Check that figure against the booking |
| G12 | Note whether the provider replied | A case with no reply must be flagged as such, not silently presented as balanced |
| G13 | Try to settle with an empty note | Refused — the note is the audit trail |
| G14 | Settle as **"work stands"** | Hold released to the vendor wallet. Amount and commission correct. Both parties notified |
| G15 | Settle another as **"does not stand"** | Hold **not** released. Funds stay for the refund process |
| G16 | After settling, try to add evidence | Refused |
| G17 | Both sides re-read the settled case | Each sees the outcome **and the reasoning**. A decision with no explanation is a finding |
| G18 | Try to dispute a booking whose funds already released | Refused, with a message pointing at support |

## Suite H — Authorization (do not skip)

Test these through the **API**, not just the UI. A hidden button is not a
permission check.

| # | Attempt | Expect |
|---|---|---|
| H1 | Customer calls a vendor-only services endpoint | Refused |
| H2 | Vendor B reads Vendor A's bookings, quotations, or listings | Refused |
| H3 | Vendor approves their own provider application | Impossible |
| H4 | Customer releases held funds directly | Impossible |
| H5 | Admin posts an offer or a file into a quotation thread as a party | Refused — an admin is not a party to the deal |
| H6 | Non-finance admin resolves a dispute | Refused |
| H7 | Replay a payment webhook | No duplicate transaction, no double credit |
| H8 | Treat an unpaid booking as paid | Impossible |
| H9 | Customer B opens Customer A's booking by id | 404 |

## Suite I — Notifications

Spot-check, do not exhaustively enumerate. For each of: enquiry received,
price proposed, counter-offer, booking confirmed, payment taken, work
completed, confirmation requested, **application request for more info**,
**dispute raised**, **dispute answered**, **dispute settled** —

- it arrives in-app for the right party, and
- tapping it goes to the **relevant record**, not a generic list.

---

## Known and expected — do not report these

- **The mobile app is out of scope** and deliberately untouched. In particular
  `screens/services/[serviceId].tsx` routes quote-priced services to a screen
  that does not exist. This is a known defect, already recorded, and is next
  on the backlog. Do not file it.
- **There are no deposits or milestone payments.** Services take the full
  amount into escrow. This is a deliberate architectural decision, not a gap.
- **Providers cannot raise disputes** — customers only. A provider's
  protection against a silent customer is the 48-hour auto-release; their
  recourse in a dispute is the right of reply.
- Two pre-existing eslint warnings in the admin (`AdminDashboardPage`,
  `AdvancedAnalyticsDashboardPage`) about unused disable directives.

---

## How to report

One file, grouped by suite. For each finding:

```
[Suite + number] [Severity: blocker / major / minor / polish]
What I did:        exact steps, with the account used
What I expected:   and why
What happened:     with the response body or a screenshot
Reference:         booking number, quotation reference, dispute reference, store slug
```

Rank by severity, not by the order you found them. Lead your summary with
**anything where money moved wrongly or a permission boundary held open** —
those outrank every UI issue in this document.

If a whole suite is blocked (no approved provider, no categories, admin cannot
reach the API), stop, say so, and ask. Do not fabricate a workaround and test
the workaround.
