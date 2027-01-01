import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/legal/legal-document-view";
import { RETURNS_POLICY } from "@/libs/legal-content";
import { pageMetadata } from "@/libs/page-metadata";

export const metadata: Metadata = pageMetadata({
  title: "Returns, refunds and delivery",
  description:
    "How to return an item on ODOS, when refunds arrive, and what delivery costs. Written from the policy ODOS already publishes.",
  path: "/returns",
});

export default function ReturnsPage() {
  return <LegalDocumentView document={RETURNS_POLICY} />;
}
