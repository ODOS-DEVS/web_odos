import type { Metadata } from "next";
import { VendorRefundsTab } from "@/components/vendor/vendor-refunds-tab";

export const metadata: Metadata = { title: "Refunds" };

export default function SellerRefundsPage() {
  return <VendorRefundsTab />;
}
