import type { Metadata } from "next";
import { SavedSearchesView } from "@/components/alerts/saved-searches-view";

// Private to the signed-in shopper, same as /account.
export const metadata: Metadata = { title: "Saved searches and alerts", robots: { index: false } };

/** Saved searches and price alerts. Linked from the account sidebar and from both kinds of notification. */
export default function SavedSearchesPage() {
  return <SavedSearchesView />;
}
