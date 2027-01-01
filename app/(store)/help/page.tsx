import type { Metadata } from "next";
import { HelpView } from "@/components/help/help-view";
import { pageMetadata } from "@/libs/page-metadata";

export const metadata: Metadata = pageMetadata({
  title: "Help & support",
  description: "Answers about ordering, delivery, payment, vouchers and returns on ODOS.",
  path: "/help",
});

export default function HelpPage() {
  return <HelpView />;
}
