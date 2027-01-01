import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/legal/legal-document-view";
import { ButtonLink } from "@/components/ui/button";
import { ACCOUNT_DELETION } from "@/libs/legal-content";
import { pageMetadata } from "@/libs/page-metadata";

export const metadata: Metadata = pageMetadata({
  title: ACCOUNT_DELETION.title,
  description: ACCOUNT_DELETION.lede,
  path: "/delete-account",
});

export default function DeleteAccountPage() {
  return <LegalDocumentView document={ACCOUNT_DELETION} action={<ButtonLink href="/account">Open your account</ButtonLink>} />;
}
