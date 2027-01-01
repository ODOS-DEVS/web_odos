import type { Metadata } from "next";
import { SellView } from "@/components/legal/sell-view";
import { pageMetadata } from "@/libs/page-metadata";

export const metadata: Metadata = pageMetadata({
  title: "Sell or offer services on ODOS",
  // Names both businesses, because this is what search results and shared
  // links show. "Open a shop on ODOS" told every tradesperson the marketplace
  // was for somebody else.
  description:
    "Sell products or offer your services on ODOS. A storefront with stock and order " +
    "management, or a bookable profile with a diary and quote requests — and one wallet to " +
    "withdraw from either way.",
  path: "/sell",
});

export default function SellPage() {
  // The same facts as SELL_ON_ODOS in libs/legal-content.ts, laid out
  // as a page that makes a case rather than as a policy document.
  return <SellView />;
}
