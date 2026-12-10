import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/legal/legal-document-view";
import { PRIVACY_POLICY } from "@/libs/legal-content";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What ODOS collects, why, and what you can do about it.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return <LegalDocumentView document={PRIVACY_POLICY} />;
}
