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
          body: "ODOS is a marketplace. Independent sellers list and sell their own products, and each one fulfils and delivers the orders they receive. Your purchase contract for the goods is with the seller. ODOS runs the platform, handles payment, and holds both sides to the rules below.",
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
          body: "An order total is calculated on our servers at checkout and is what you are charged. One order may include items from several sellers; each part is fulfilled and delivered separately by the seller concerned.",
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
          body: "Describe what you sell accurately, keep stock and prices current, fulfil orders you accept, and handle returns within the stated terms. You arrange delivery and keep the delivery fee. Commission is deducted from your settlement at the rate shown in your seller wallet. We may suspend a shop that repeatedly fails these.",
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
            "Delivery is priced per shop, and the fee you are quoted at checkout is the fee you " +
            "pay — it is recorded on your order at the time you place it, so a shop changing its " +
            "rates afterwards never changes what you were charged.",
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

/** Becoming a vendor, again in ODOS's own published words. */
export const SELL_ON_ODOS: LegalDocument = {
  slug: "sell",
  title: "Sell on ODOS",
  lede: "Open a shop on a marketplace that already has the shoppers.",
  sections: [
    {
      heading: "How to start",
      blocks: [
        {
          kind: "text",
          body:
            "Apply from your profile. Once approved you get a storefront, product and stock " +
            "management, order handling, customer messaging and a wallet to withdraw from.",
        },
      ],
    },
    {
      heading: "Getting paid",
      blocks: [
        {
          kind: "text",
          body:
            "Earnings land in your ODOS wallet as orders complete, and you withdraw from there. " +
            "Order totals are calculated on our servers, so what a shopper pays and what you are " +
            "owed come from the same arithmetic.",
        },
      ],
    },
  ],
};

export const SUPPORT_DOCUMENTS = [RETURNS_POLICY, SELL_ON_ODOS] as const;

