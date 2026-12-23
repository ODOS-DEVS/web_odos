import type { Metadata } from "next";
import { SavedResourcesView } from "@/components/resources/saved-resources-view";

// Private to the reader, so it is never indexed.
export const metadata: Metadata = { title: "Your resources", robots: { index: false } };

export default function SavedResourcesPage() {
  return <SavedResourcesView />;
}
