import type { Metadata } from "next";
import { VendorTeamView } from "@/components/vendor/services/vendor-team-view";

export const metadata: Metadata = { title: "Team" };

export default function SellerTeamPage() {
  return <VendorTeamView />;
}
