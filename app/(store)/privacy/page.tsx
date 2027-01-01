import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/legal/legal-document-view";
import { PRIVACY_POLICY } from "@/libs/legal-content";
import { pageMetadata } from "@/libs/page-metadata";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy",
  description: "What ODOS collects, why, and what you can do about it.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return <LegalDocumentView document={PRIVACY_POLICY} />;
}
