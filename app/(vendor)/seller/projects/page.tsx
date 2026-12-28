import type { Metadata } from "next";
import { VendorProjectsView } from "@/components/vendor/services/vendor-projects-view";

export const metadata: Metadata = { title: "Past work" };

export default function SellerProjectsPage() {
  return <VendorProjectsView />;
}
