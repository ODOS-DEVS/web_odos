import type { Metadata } from "next";
import { VendorRefundsTab } from "@/components/vendor/vendor-refunds-tab";
import { PageHeader } from "@/components/vendor/vendor-ui";

export const metadata: Metadata = { title: "Refunds" };

export default function SellerRefundsPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="Refunds" description="Money ODOS is returning to customers on cancelled orders." />
      <VendorRefundsTab />
    </div>
  );
}
