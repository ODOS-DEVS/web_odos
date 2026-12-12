import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/legal/legal-document-view";
import { SELL_ON_ODOS } from "@/libs/legal-content";

export const metadata: Metadata = {
  title: "Sell on ODOS",
  description:
    "Open a shop on ODOS: a storefront, stock and order management, customer messaging and a wallet to withdraw from.",
  alternates: { canonical: "/sell" },
};

export default function SellPage() {
  return <LegalDocumentView document={SELL_ON_ODOS} />;
}
