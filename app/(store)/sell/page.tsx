import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/legal/legal-document-view";
import { SELL_ON_ODOS } from "@/libs/legal-content";

export const metadata: Metadata = {
  title: "Sell or offer services on ODOS",
  // Names both businesses, because this is what search results and shared
  // links show. "Open a shop on ODOS" told every tradesperson the marketplace
  // was for somebody else.
  description:
    "Sell products or offer your services on ODOS. A storefront with stock and order " +
    "management, or a bookable profile with a diary and quote requests — and one wallet to " +
    "withdraw from either way.",
  alternates: { canonical: "/sell" },
};

export default function SellPage() {
  return <LegalDocumentView document={SELL_ON_ODOS} />;
}
