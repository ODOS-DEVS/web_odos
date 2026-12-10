import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/legal/legal-document-view";
import { TERMS_OF_SERVICE } from "@/libs/legal-content";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The agreement between you, ODOS and the sellers on it.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return <LegalDocumentView document={TERMS_OF_SERVICE} />;
}
