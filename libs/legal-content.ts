/**
 * The policies, as structured content rather than a wall of markup.
 *
 * Carried over word for word from `app/routes/public_pages.py` in the backend,
 * which has served these at `appbe.odos.market/privacy` and `/terms` since the
 * App Store required a reachable privacy URL. Nothing here is newly written:
 * these are live, reviewed policies, and rewording a legal document to make it
 * read nicer on a new page is not a design decision anyone should make on their
 * own.
 *
 * The website linked to `/terms` and `/privacy` relatively, which resolved
 * against the site's own origin and 404'd, because the only copies lived on the
 * API host. These pages are what those links were always meant to reach.
 *
 * If a policy changes it has to change in both places. There is no good way to
 * share a Python string with a TypeScript module across two deployments, so the
 * backend file carries a pointer back here.
 */

export type LegalBlock =
  | { kind: "text"; body: string }
  | { kind: "list"; items: { term?: string; body: string }[] };

export type LegalSection = {
  heading: string;
  blocks: LegalBlock[];
};

export type LegalDocument = {
  slug: "privacy" | "terms" | "returns" | "sell";
  title: string;
  lede: string;
  sections: LegalSection[];
};

/** Where legal questions go. Matches the backend's `LEGAL_EMAIL`. */
export const LEGAL_EMAIL = "odos.infos@gmail.com";
/** Where order questions go. Matches the backend's `SUPPORT_EMAIL`. */
export const SUPPORT_EMAIL = "odos.support@gmail.com";

export const PRIVACY_POLICY: LegalDocument = {
  slug: "privacy",
  title: "Privacy Policy",
  lede: "What ODOS collects, why, and what you can do about it.",
  sections: [
    {
      heading: "What we collect",
      blocks: [
        {
          kind: "list",
          items: [
            {
              term: "Account details",
              body: "your name, email and phone number, so you can sign in and so sellers can reach you about an order.",
            },
            { term: "Delivery addresses", body: "so orders can reach you." },
            {
              term: "Orders and payments",
              body: "what you bought, from whom, and whether payment succeeded.",
            },
            {
              term: "How you use the app",
              body: "products viewed and searched, used to improve what we recommend. You can turn personalisation off in the app.",
            },
            {
              term: "Location",
              body: "only if you allow it, to estimate delivery and, for sellers, to place a shop on a map. The app works without it.",
            },
          ],
        },
      ],
    },
    {
      heading: "If you ride with the ODOS Rider app",
      blocks: [
        {
          kind: "list",
          items: [
            {
              term: "Your application",
              body: "your name, phone number, Ghana Card, driving licence, selfie and vehicle details, so we can check who carries our customers’ orders. Only ODOS staff who approve riders can open your documents. A shop you agree to ride for sees your name, phone number and vehicle.",
            },
            {
              term: "Your location while you’re online",
              body: "about once a minute with the app open, to offer you deliveries near you. A shop sees how many minutes away you are, not where. We forget it when you go offline.",
            },
            {
              term: "Your location during a delivery",
              body: "shown to the shop and the customer waiting for it until the delivery is done, also when your phone is locked. To draw your route, your position is sent to a routing service without your name.",
            },
            {
              term: "Your pay",
              body: "what you earned, your mobile money number and your withdrawals, so we can pay you.",
            },
            {
              term: "Deleting your account",
              body: "you can do it in the app. Your application, documents, position and mobile money details are erased. Records of deliveries and payments stay, without your name on your account.",
            },
          ],
        },
      ],
    },
    {
      heading: "What we don’t do",
      blocks: [
        {
          kind: "text",
          body: "We do not sell your personal information. We do not use it for advertising outside ODOS.",
        },
      ],
    },
    {
      heading: "Who else sees it",
      blocks: [
        {
          kind: "list",
          items: [
            {
              term: "Sellers you buy from",
              body: "your name, delivery address and phone number, so they can deliver the order. Nothing else.",
            },
            {
              term: "Payment providers",
              body: "to take payment and issue refunds. Card details are handled by the provider and never stored by us.",
            },
            {
              term: "Messaging and email providers",
              body: "to send verification codes, receipts and order updates.",
            },
          ],
        },
      ],
    },
    {
      heading: "Your choices",
      blocks: [
        {
          kind: "list",
          items: [
            { body: "Edit or correct your details in the app at any time." },
            {
              body: "Turn off personalisation, analytics and each type of notification separately in the app.",
            },
            {
              body: "Delete your account from Profile, then Delete account. Your personal details are removed. Past orders are kept without your name, because they are also the seller’s record of the sale and are required for tax and accounting.",
            },
          ],
        },
      ],
    },
    {
      heading: "Keeping it safe",
      blocks: [
        {
          kind: "text",
          body: "Traffic is encrypted in transit. Passwords are stored hashed, never in a form we can read. Access to production data is limited to what operating the service requires.",
        },
      ],
    },
    {
      heading: "Children",
      blocks: [
        {
          kind: "text",
          body: "ODOS is not intended for children under 13, and we do not knowingly collect their information.",
        },
      ],
    },
  ],
};

export const TERMS_OF_SERVICE: LegalDocument = {
  slug: "terms",
  title: "Terms of Service",
  lede: "The agreement between you, ODOS and the sellers on it.",
  sections: [
    {
      heading: "What ODOS is",
      blocks: [
        {
          kind: "text",
          body: "ODOS is a marketplace. Independent sellers list and sell their own products, and each one packs the orders they receive. Orders are delivered by the seller or by an ODOS rider, or collected by you. Your purchase contract for the goods is with the seller. ODOS runs the platform, handles payment, and holds both sides to the rules below.",
        },
      ],
    },
    {
      heading: "Your account",
      blocks: [
        {
          kind: "text",
          body: "Keep your sign-in details to yourself and give accurate information, particularly your delivery address and phone number. You can delete your account from the app at any time.",
        },
      ],
    },
    {
      heading: "Orders and payment",
      blocks: [
        {
          kind: "text",
          body: "An order total is calculated on our servers at checkout and is what you are charged. One order may include items from several sellers; each seller fulfils their own part. Parts may be delivered separately by the seller concerned, or collected and brought together in one visit by an ODOS rider. Checkout shows which before you pay.",
        },
        {
          kind: "text",
          body: "You confirm delivery yourself. A seller cannot mark your order delivered on your behalf, and a seller is only paid once delivery is confirmed, automatically released after the stated window, or resolved by us where there is a dispute.",
        },
      ],
    },
    {
      heading: "Returns",
      blocks: [
        {
          kind: "text",
          body: "Eligible items may be returned within the stated period in the condition described. Refunds are issued to the original payment method or to your ODOS wallet once a return is verified.",
        },
      ],
    },
    {
      heading: "Loyalty points and your wallet",
      blocks: [
        {
          kind: "text",
          body: "Points are earned on delivered orders, at the rate shown in the app, and are calculated on the goods total rather than on delivery. They have no cash value on their own.",
        },
        {
          kind: "text",
          body: "Points can be redeemed for ODOS wallet credit in whole cedis. Wallet credit is spent in the app and cannot be withdrawn. If an order is refunded, the points it earned are reversed in proportion to the refund.",
        },
      ],
    },
    {
      heading: "If you sell on ODOS",
      blocks: [
        {
          kind: "text",
          body: "Describe what you sell accurately, keep stock and prices current, fulfil orders you accept, and handle returns within the stated terms. When your own rider delivers, you keep the delivery fee. When an ODOS rider delivers, the fee pays for that delivery. Commission is deducted from your settlement at the rate shown in your seller wallet. We may suspend a shop that repeatedly fails these.",
        },
      ],
    },
    {
      heading: "Acceptable use",
      blocks: [
        {
          kind: "text",
          body: "Don’t list illegal or counterfeit goods, misrepresent what you are selling, interfere with the service, or attempt to access accounts that are not yours.",
        },
      ],
    },
    {
      heading: "Changes",
      blocks: [
        {
          kind: "text",
          body: "These terms may change as the service does. Continuing to use ODOS after a change means you accept the revised terms.",
        },
      ],
    },
  ],
};

export const LEGAL_DOCUMENTS = [PRIVACY_POLICY, TERMS_OF_SERVICE] as const;

/**
 * Returns and delivery, in ODOS's own words.
 *
 * Carried over verbatim from the backend's `/support` page, same as the
 * policies above. The audit asked for a returns page and a delivery page, and
 * the honest way to write one is not to write one: return windows, who pays
 * postage and what condition goods must be in are commitments support has to
 * honour, and inventing them would put promises on the site that nobody at
 * ODOS agreed to.
 *
 * So this says exactly what ODOS already publishes and no more. Where the
 * existing text defers -- "the stated return period", "depends on how you
 * paid" -- the page defers too, rather than filling the gap with a number.
 */
export const RETURNS_POLICY: LegalDocument = {
  slug: "returns",
  title: "Returns, refunds and delivery",
  lede: "What happens when an order goes wrong, and how money finds its way back to you.",
  sections: [
    {
      heading: "Returns and refunds",
      blocks: [
        {
          kind: "text",
          body:
            "Eligible items can be returned within the stated return period in the condition " +
            "described. Start a return from the order screen. Refund timing depends on how you " +
            "paid — Mobile Money and card refunds are processed by the payment provider after " +
            "the return is verified.",
        },
      ],
    },
    {
      heading: "My order hasn't arrived",
      blocks: [
        {
          kind: "text",
          body:
            "You confirm delivery yourself — a seller cannot mark your order as delivered on " +
            "your behalf. If an order is marked out for delivery and nothing has arrived, open " +
            "the order and report the problem there. It goes to the seller and to us.",
        },
      ],
    },
    {
      heading: "Delivery charges",
      blocks: [
        {
          kind: "text",
          body:
            "Delivery is priced by distance and by how your order travels, and the fee you are quoted at checkout is the fee you " +
            "pay. It is recorded on your order at the time you place it, so a later change in " +
            "prices never changes what you were charged.",
        },
        {
          kind: "text",
          body:
            "A faster delivery option never costs less than a slower one. Where a shop offers " +
            "same-day delivery, the cut-off for ordering is shown at checkout.",
        },
      ],
    },
    {
      heading: "Payments",
      blocks: [
        {
          kind: "text",
          body:
            "We accept Mobile Money and cards. Every order total is calculated on our servers, " +
            "so the amount you are charged always matches the items in your order. Your ODOS " +
            "wallet holds refunds and store credit.",
        },
      ],
    },
  ],
};

/**
 * Becoming a vendor, again in ODOS's own published words.
 *
 * This page is the only doorway the site offers: the footer links to it under
 * "Sell on ODOS", and someone deciding whether ODOS is for them reads it before
 * they reach the application. It described a shop and nothing else -- "open a
 * shop", "product and stock management" -- so a plumber, caterer or tutor
 * reading it had every reason to conclude the marketplace was not for them,
 * while the application behind it has accepted services-only businesses all
 * along and the Seller Center adapts to them.
 */
export const SELL_ON_ODOS: LegalDocument = {
  slug: "sell",
  title: "Sell or offer services on ODOS",
  lede: "Bring your shop or your trade to a marketplace that already has the customers.",
  sections: [
    {
      heading: "Who ODOS is for",
      blocks: [
        {
          kind: "text",
          body:
            "Two kinds of business run on ODOS, and you choose which you are when you apply. " +
            "You can do one or both, and you can add the other later without applying again.",
        },
        {
          kind: "list",
          items: [
            {
              term: "Shops",
              body:
                "you sell physical or digital products. Fashion, electronics, furniture, " +
                "groceries, beauty. You get a storefront, stock and order management, and " +
                "delivery handled through ODOS.",
            },
            {
              term: "Service providers",
              body:
                "you sell your work rather than goods. Electricians, plumbers, caterers, " +
                "tailors, photographers, tutors, mechanics. You get a profile customers can " +
                "find and book, a diary, and quote requests \u2014 no stock, no shipping.",
            },
          ],
        },
      ],
    },
    {
      heading: "How to start",
      blocks: [
        {
          kind: "text",
          body:
            "Apply from your ODOS account. The form asks what you do and nothing you do not " +
            "need: a shop is asked about its category and market, a service provider about " +
            "the trades they work in, where the work happens, and whether customers come to " +
            "them. Everyone is asked for a Ghana Card number, which only the ODOS " +
            "verification team sees.",
        },
        {
          kind: "text",
          body:
            "Approval turns the same ODOS account into a Seller Center. You do not create a " +
            "second login, and you can switch back to shopping at any time.",
        },
      ],
    },
    {
      heading: "What it costs",
      blocks: [
        {
          kind: "text",
          body:
            "Applying is free and there is no monthly fee. ODOS takes a commission on what " +
            "you complete — the rate is shown in your Seller Center before you list " +
            "anything.",
        },
      ],
    },
    {
      heading: "Getting paid",
      blocks: [
        {
          kind: "text",
          body:
            "Earnings land in your ODOS wallet as orders complete, and you withdraw from " +
            "there. Order totals are calculated on our servers, so what a customer pays and " +
            "what you are owed come from the same arithmetic.",
        },
        {
          kind: "text",
          body:
            "Service bookings are paid up front and held by ODOS until the customer confirms " +
            "the work is done. That is the customer's protection and yours: the money is " +
            "already collected before you start, and it is released without you having to " +
            "chase anyone for it.",
        },
      ],
    },
  ],
};

export const SUPPORT_DOCUMENTS = [RETURNS_POLICY, SELL_ON_ODOS] as const;

